(() => {
  'use strict';

  // --- Sound Synthesizer (Web Audio API) ---
  class SoundFX {
    constructor() {
      this.enabled = true;
      this.ctx = null;
    }
    init() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
    }
    play(freq, duration = 0.08, type = 'sine', vol = 0.12) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    }
    move() { this.play(320, 0.05, 'triangle', 0.08); }
    bump() { this.play(130, 0.09, 'sawtooth', 0.07); }
    calibrate() {
      this.play(520, 0.08, 'sine', 0.12);
      setTimeout(() => this.play(780, 0.12, 'sine', 0.12), 60);
    }
    switchOn() { this.play(620, 0.08, 'square', 0.06); }
    undo() { this.play(240, 0.06, 'triangle', 0.08); }
    click() { this.play(480, 0.04, 'sine', 0.07); }
    startMusic() {
      if (!this.enabled || this.musicTimer) return;
      this.init();
      const notes = [220, 261.63, 329.63, 293.66];
      let step = 0;
      this.musicTimer = setInterval(() => {
        if (!this.enabled) return;
        this.play(notes[step % notes.length], 0.35, 'sine', 0.03);
        step++;
      }, 650);
    }
    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
    win() {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => this.play(f, 0.16, 'triangle', 0.12), i * 85);
      });
    }
  }

  const sfx = new SoundFX();

  // --- Level Definitions ---
  // Legend:
  // '#' = Wall
  // '.' = Floor
  // 'D' = Found Dock (target)
  // 'C' = Calibrator Pad (flips bot polarity)
  // 'S' = Switch (opens all gates 'G' while pressed)
  // 'G' = Laser Gate (passable only when at least one Switch is pressed)
  // 'B' = Pushable Crate
  // 'N' = Normal Bot (Cyan)
  // 'I' = Inverted Bot (Magenta - moves opposite to input)
  const LEVELS = [
    {
      name: 'Sector 01: First Signal',
      hint: 'Welcome! Guide the cyan bot to the green dock, or drag the blue book into the storage box.',
      par: 4,
      map: [
        '#######',
        '#..o..#',
        '#.N.D.#',
        '#..B..#',
        '#######'
      ]
    },
    {
      name: 'Sector 02: Dual Sync',
      hint: 'Both bots move together! Watch out for the moving blocker drone.',
      par: 9,
      blockers: [
        { x: 4, y: 1, dx: 0, dy: 1, minY: 1, maxY: 3 }
      ],
      map: [
        '#########',
        '#N.a...D#',
        '#..###..#',
        '#N..t.D.#',
        '#########'
      ]
    },
    {
      name: 'Sector 03: Polarity Flip',
      hint: 'The Magenta bot is Inverted—it moves in the OPPOSITE direction of your input!',
      par: 8,
      map: [
        '#########',
        '#N..k..D#',
        '#..###..#',
        '#D..p..I#',
        '#########'
      ]
    },
    {
      name: 'Sector 04: Re-Calibrate',
      hint: 'Step on the purple Calibrator Pad to flip a bot between Normal and Inverted.',
      par: 12,
      map: [
        '##########',
        '#I..C.o.D#',
        '#..####..#',
        '#N..a...D#',
        '##########'
      ]
    },
    {
      name: 'Sector 05: Cargo Bay',
      hint: 'Pushable crates block paths—or help you stop a bot in the right spot.',
      par: 14,
      map: [
        '##########',
        '#N..B...D#',
        '#...#....#',
        '#I..B...D#',
        '##########'
      ]
    },
    {
      name: 'Sector 06: Laser Gate',
      hint: 'Hold the amber Switch with a bot or crate to open the Laser Gate.',
      par: 16,
      map: [
        '##########',
        '#N..S.#.D#',
        '#.....G..#',
        '#N....#.D#',
        '##########'
      ]
    },
    {
      name: 'Sector 07: Mirror Maze',
      hint: 'Calibrate wisely! One bot may need to stay inverted while the other flips.',
      par: 18,
      map: [
        '###########',
        '#I...#...D#',
        '#..C.#....#',
        '#....G..S.#',
        '#N...#...D#',
        '###########'
      ]
    },
    {
      name: 'Sector 08: Master Calibration',
      hint: 'Three lost bots, crates, and a laser gate. Bring them all home!',
      par: 24,
      map: [
        '###########',
        '#N..B.S..D#',
        '#...#.#...#',
        '#I..C.G..D#',
        '#...#.#...#',
        '#N.......D#',
        '###########'
      ]
    },
    {
      name: 'Sector 09: Overdrive (Hard)',
      hint: 'HARD MODE: 5 objects, masked clues, 25 Energy max, and only 2 calibration attempts!',
      par: 22,
      hard: true,
      maxEnergy: 25,
      maxCalibAttempts: 2,
      map: [
        '###########',
        '#N.o.B.p.D#',
        '#..#.#.#..#',
        '#I.k.C.a.D#',
        '#..#.G.#..#',
        '#B..t..S.D#',
        '###########'
      ]
    }
  ];

  // --- DOM Elements ---
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const levelDisplay = document.getElementById('level-display');
  const movesDisplay = document.getElementById('moves-display');
  const parDisplay = document.getElementById('par-display');
  const scoreDisplay = document.getElementById('score-display');
  const energyDisplay = document.getElementById('energy-display');
  const sortedDisplay = document.getElementById('sorted-display');
  const storageDisplay = document.getElementById('storage-display');
  const attemptsDisplay = document.getElementById('attempts-display');
  const levelNameEl = document.getElementById('level-name');
  const levelHintEl = document.getElementById('level-hint');
  const cluesListEl = document.getElementById('clues-list');

  const OBJECT_CLUES = {
    book:  { colour: 'Blue',   size: 'Medium', shape: 'Rectangular', category: 'Stationery' },
    key:   { colour: 'Gold',   size: 'Small',  shape: 'Notched',     category: 'Access' },
    phone: { colour: 'Black',  size: 'Small',  shape: 'Slim',        category: 'Electronics' },
    bag:   { colour: 'Red',    size: 'Large',  shape: 'Rounded',     category: 'Carryall' },
    toy:   { colour: 'Brown',  size: 'Medium', shape: 'Plush',       category: 'Recreation' }
  };

  function updateClues() {
    if (!cluesListEl) return;
    if (items.length === 0) {
      cluesListEl.innerHTML = '<div class="clue-item">All lost objects in this sector have been found!</div>';
      return;
    }
    const lvl = LEVELS[currentLevelIdx];
    const isHard = !!lvl.hard;
    cluesListEl.innerHTML = items.map((it, idx) => {
      const c = OBJECT_CLUES[it.type];
      if (isHard) {
        return `<div class="clue-item">
          <strong>Item #${idx + 1}:</strong> Colour: ??? • Size: ${c.size} • Shape: ??? • Category: ${c.category}
        </div>`;
      }
      return `<div class="clue-item">
        <strong>Item #${idx + 1}:</strong> Colour: ${c.colour} • Size: ${c.size} • Shape: ${c.shape} • Category: ${c.category}
      </div>`;
    }).join('');
  }

  const winOverlay = document.getElementById('win-overlay');
  const winStatsEl = document.getElementById('win-stats');
  const failOverlay = document.getElementById('fail-overlay');
  const failReasonEl = document.getElementById('fail-reason');
  const levelsOverlay = document.getElementById('levels-overlay');
  const levelsGrid = document.getElementById('levels-grid');

  const btnMenu = document.getElementById('btn-menu');
  const btnUndo = document.getElementById('btn-undo');
  const btnRestart = document.getElementById('btn-restart');
  const btnLevels = document.getElementById('btn-levels');
  const btnCloseLevels = document.getElementById('btn-close-levels');
  const btnSound = document.getElementById('btn-sound');
  const btnReplay = document.getElementById('btn-replay');
  const btnWinMenu = document.getElementById('btn-win-menu');
  const btnNext = document.getElementById('btn-next');
  const btnFailRestart = document.getElementById('btn-fail-restart');
  const btnFailMenu = document.getElementById('btn-fail-menu');

  const mainMenuOverlay = document.getElementById('main-menu-overlay');
  const instructionsOverlay = document.getElementById('instructions-overlay');
  const exitOverlay = document.getElementById('exit-overlay');
  const btnMenuStart = document.getElementById('btn-menu-start');
  const btnMenuLevels = document.getElementById('btn-menu-levels');
  const btnMenuInstructions = document.getElementById('btn-menu-instructions');
  const btnMenuExit = document.getElementById('btn-menu-exit');
  const btnCloseInstructions = document.getElementById('btn-close-instructions');
  const btnReturnMenu = document.getElementById('btn-return-menu');

  // --- Game State ---
  let currentLevelIdx = 0;
  let grid = [];
  let rows = 0;
  let cols = 0;
  let tileSize = 56;
  let bots = [];
  let crates = [];
  let items = [];
  let totalItemsInLevel = 0;
  let blockers = [];
  let moves = 0;
  let score = 0;
  let history = [];
  let completedLevels = new Set();
  let lastDir = { dx: 0, dy: 1 };
  let particles = [];
  let won = false;
  let detectorLocked = false;
  let calibAttemptsLeft = Infinity;
  let energyLeft = Infinity;
  let draggedItem = null;

  const DIRS = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 }
  };

  // --- Initialization ---
  function loadLevel(idx) {
    currentLevelIdx = idx;
    const lvl = LEVELS[idx];
    const map = lvl.map;
    rows = map.length;
    cols = map[0].length;

    // Fit canvas nicely
    const maxW = 640;
    const maxH = 480;
    tileSize = Math.floor(Math.min(maxW / cols, maxH / rows));
    canvas.width = cols * tileSize;
    canvas.height = rows * tileSize;

    grid = [];
    bots = [];
    crates = [];
    items = [];
    blockers = (lvl.blockers || []).map(bl => ({ ...bl }));
    moves = 0;
    history = [];
    won = false;
    detectorLocked = false;
    calibAttemptsLeft = lvl.maxCalibAttempts ?? Infinity;
    energyLeft = lvl.maxEnergy ?? Infinity;
    particles = [];
    if (btnLockDetector) {
      btnLockDetector.disabled = false;
      btnLockDetector.textContent = '🔒 Lock Detector';
    }
    lastDir = { dx: 0, dy: 1 };

    for (let y = 0; y < rows; y++) {
      const row = [];
      for (let x = 0; x < cols; x++) {
        const ch = map[y][x];
        if (ch === 'N') {
          bots.push({ x, y, rx: x, ry: y, inverted: false, id: bots.length });
          row.push('.');
        } else if (ch === 'I') {
          bots.push({ x, y, rx: x, ry: y, inverted: true, id: bots.length });
          row.push('.');
        } else if (ch === 'B') {
          crates.push({ x, y, stored: 0, capacity: 2 });
          row.push('.');
        } else if (ch === 'o' || ch === 'k' || ch === 'p' || ch === 'a' || ch === 't') {
          const typeMap = { o: 'book', k: 'key', p: 'phone', a: 'bag', t: 'toy' };
          items.push({ x, y, type: typeMap[ch] });
          row.push('.');
        } else {
          row.push(ch);
        }
      }
      grid.push(row);
    }

    winOverlay.classList.add('hidden');
    if (failOverlay) failOverlay.classList.add('hidden');
    totalItemsInLevel = items.length;
    updateHUD();
    render();
  }

  function updateHUD() {
    const lvl = LEVELS[currentLevelIdx];
    levelDisplay.textContent = `${currentLevelIdx + 1} / ${LEVELS.length}`;
    movesDisplay.textContent = moves;
    parDisplay.textContent = lvl.par;
    if (scoreDisplay) scoreDisplay.textContent = score;
    if (energyDisplay) energyDisplay.textContent = energyLeft === Infinity ? '∞' : energyLeft;
    if (sortedDisplay) {
      const sortedCount = Math.max(0, totalItemsInLevel - items.length);
      sortedDisplay.textContent = `${sortedCount}/${totalItemsInLevel}`;
    }
    if (storageDisplay) {
      const used = crates.reduce((sum, c) => sum + c.stored, 0);
      const cap = crates.reduce((sum, c) => sum + c.capacity, 0);
      storageDisplay.textContent = `${used}/${cap}`;
    }
    if (attemptsDisplay) attemptsDisplay.textContent = calibAttemptsLeft === Infinity ? '∞' : calibAttemptsLeft;
    levelNameEl.textContent = lvl.name;
    levelHintEl.textContent = lvl.hint;
    updateClues();
  }

  function saveSnapshot() {
    history.push({
      bots: bots.map(b => ({ ...b })),
      crates: crates.map(c => ({ ...c })),
      items: items.map(it => ({ ...it })),
      moves
    });
  }

  function undo() {
    if (history.length === 0 || won) return;
    const prev = history.pop();
    bots = prev.bots;
    crates = prev.crates;
    items = prev.items;
    moves = prev.moves;
    sfx.undo();
    updateHUD();
    render();
  }

  function isSwitchPressed() {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (grid[y][x] === 'S') {
          if (bots.some(b => b.x === x && b.y === y) || crates.some(c => c.x === x && c.y === y)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function isSolid(x, y, gateOpen) {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return true;
    const tile = grid[y][x];
    if (tile === '#') return true;
    if (tile === 'G' && !gateOpen) return true;
    return false;
  }

  function spawnParticles(gx, gy, color, count = 12) {
    const cx = (gx + 0.5) * tileSize;
    const cy = (gy + 0.5) * tileSize;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 1.2 + Math.random() * 2.5;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color
      });
    }
  }

  function step(dirName) {
    if (won) return;
    const dir = DIRS[dirName];
    if (!dir) return;

    lastDir = dir;
    saveSnapshot();

    const gateOpen = isSwitchPressed();
    let anyMoved = false;
    let bumped = false;

    // Sort bots so we process front-most bots first in their movement direction
    // to avoid false collisions when two bots move in tandem.
    const order = [...bots].sort((a, b) => {
      const adx = a.inverted ? -dir.dx : dir.dx;
      const ady = a.inverted ? -dir.dy : dir.dy;
      return (b.x * adx + b.y * ady) - (a.x * adx + a.y * ady);
    });

    for (const bot of order) {
      const dx = bot.inverted ? -dir.dx : dir.dx;
      const dy = bot.inverted ? -dir.dy : dir.dy;
      const nx = bot.x + dx;
      const ny = bot.y + dy;

      if (isSolid(nx, ny, gateOpen)) {
        bumped = true;
        continue;
      }

      // Check if another bot or a moving blocker is at (nx, ny)
      if (
        bots.some(other => other.id !== bot.id && other.x === nx && other.y === ny) ||
        blockers.some(bl => bl.x === nx && bl.y === ny)
      ) {
        bumped = true;
        continue;
      }

      // Check if a crate is at (nx, ny)
      const crate = crates.find(c => c.x === nx && c.y === ny);
      if (crate) {
        const cx = crate.x + dx;
        const cy = crate.y + dy;
        const crateBlocked =
          isSolid(cx, cy, gateOpen) ||
          crates.some(c => c !== crate && c.x === cx && c.y === cy) ||
          bots.some(b => b.x === cx && b.y === cy);

        if (crateBlocked) {
          bumped = true;
          continue;
        }
        crate.x = cx;
        crate.y = cy;
      }

      bot.x = nx;
      bot.y = ny;
      anyMoved = true;

      // Check Calibrator Pad
      if (grid[ny][nx] === 'C') {
        bot.inverted = !bot.inverted;
        sfx.calibrate();
        spawnParticles(nx, ny, '#a855f7', 14);
      }

      // Collect Lost & Found Items (book, key, phone, bag, toy)
      const itemIdx = items.findIndex(it => it.x === nx && it.y === ny);
      if (itemIdx !== -1) {
        items.splice(itemIdx, 1);
        score += 100;
        sfx.switchOn();
        spawnParticles(nx, ny, '#fbbf24', 10);
        updateClues();
        updateHUD();
      }
    }

    if (anyMoved) {
      moves++;
      if (energyLeft !== Infinity) {
        energyLeft--;
        if (energyLeft <= 0 && !won) {
          showFailure('Out of Energy! Manage your moves more carefully.');
        }
      }
      sfx.move();
      if (!gateOpen && isSwitchPressed()) {
        sfx.switchOn();
      }

      // Move patrolling blockers & check collision with bots
      for (const bl of blockers) {
        const bnx = bl.x + bl.dx;
        const bny = bl.y + bl.dy;
        if (
          (bl.minY !== undefined && (bny < bl.minY || bny > bl.maxY)) ||
          isSolid(bnx, bny, gateOpen)
        ) {
          bl.dx = -bl.dx;
          bl.dy = -bl.dy;
        } else {
          bl.x = bnx;
          bl.y = bny;
        }
        if (bots.some(b => b.x === bl.x && b.y === bl.y)) {
          spawnParticles(bl.x, bl.y, '#f43f5e', 14);
          showFailure('Collision with a moving hazard drone!');
        }
      }

      updateHUD();
      checkWin();
    } else {
      history.pop();
      if (bumped) sfx.bump();
    }

    render();
  }

  function showFailure(reason) {
    won = true;
    sfx.bump();
    if (failReasonEl) failReasonEl.textContent = reason;
    if (failOverlay) failOverlay.classList.remove('hidden');
  }

  function showLevelComplete() {
    won = true;
    completedLevels.add(currentLevelIdx);
    score += 200;
    updateHUD();
    sfx.win();
    bots.forEach(b => spawnParticles(b.x, b.y, '#10b981', 18));

    const lvl = LEVELS[currentLevelIdx];
    const winTitle = document.getElementById('win-title');
    if (winTitle) {
      winTitle.textContent = `Level ${currentLevelIdx + 1} Completed!`;
    }
    winStatsEl.textContent = `Score: ${score} • Moves: ${moves} (Par: ${lvl.par})`;
    btnNext.style.display = currentLevelIdx < LEVELS.length - 1 ? 'inline-block' : 'none';
    setTimeout(() => {
      winOverlay.classList.remove('hidden');
    }, 280);
  }

  function checkWin() {
    const allDocked = bots.every(b => grid[b.y][b.x] === 'D');
    if (allDocked) {
      showLevelComplete();
    }
  }

  // --- Rendering ---
  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const gateOpen = isSwitchPressed();

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const px = x * tileSize;
        const py = y * tileSize;
        const tile = grid[y][x];

        // Base floor: clean futuristic Lost-and-Found bay tiles
        ctx.fillStyle = (x + y) % 2 === 0 ? '#0d1526' : '#101a2e';
        ctx.fillRect(px, py, tileSize, tileSize);

        // Subtle recessed panel & circuit seam
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
        ctx.strokeRect(px + 2, py + 2, tileSize - 4, tileSize - 4);

        if (tile === '#') {
          // Futuristic room wall / storage locker unit
          ctx.fillStyle = '#182235';
          ctx.fillRect(px + 1, py + 1, tileSize - 2, tileSize - 2);
          ctx.strokeStyle = '#2d3f5e';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 2, py + 2, tileSize - 4, tileSize - 4);

          // Decorative wall storage locker / shelf detail on outer walls
          if ((x + y) % 3 === 0) {
            ctx.fillStyle = '#22314a';
            ctx.fillRect(px + 7, py + 7, tileSize - 14, tileSize - 14);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(px + 10, py + 10, 6, 3);
          }
          ctx.lineWidth = 1;
        } else if (tile === 'D') {
          // Found Dock
          ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
          ctx.fillRect(px + 4, py + 4, tileSize - 8, tileSize - 8);
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 6, py + 6, tileSize - 12, tileSize - 12);
          ctx.lineWidth = 1;

          ctx.fillStyle = '#10b981';
          ctx.font = `bold ${Math.floor(tileSize * 0.24)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('DOCK', px + tileSize / 2, py + tileSize / 2);
        } else if (tile === 'C') {
          // Calibrator Pad
          ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
          ctx.beginPath();
          ctx.arc(px + tileSize / 2, py + tileSize / 2, tileSize * 0.34, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#a855f7';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.lineWidth = 1;

          ctx.fillStyle = '#e9d5ff';
          ctx.font = `${Math.floor(tileSize * 0.36)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⇄', px + tileSize / 2, py + tileSize / 2);
        } else if (tile === 'S') {
          // Switch
          ctx.fillStyle = gateOpen ? 'rgba(245, 158, 11, 0.35)' : 'rgba(245, 158, 11, 0.15)';
          ctx.fillRect(px + 8, py + 8, tileSize - 16, tileSize - 16);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 8, py + 8, tileSize - 16, tileSize - 16);
          ctx.lineWidth = 1;
        } else if (tile === 'G') {
          // Laser Gate
          if (!gateOpen) {
            ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
            ctx.fillRect(px + 4, py + 4, tileSize - 8, tileSize - 8);
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(px + 6, py + tileSize / 2);
            ctx.lineTo(px + tileSize - 6, py + tileSize / 2);
            ctx.stroke();
            ctx.lineWidth = 1;
          } else {
            ctx.strokeStyle = 'rgba(244, 63, 94, 0.3)';
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(px + 6, py + 6, tileSize - 12, tileSize - 12);
            ctx.setLineDash([]);
          }
        }
      }
    }

    // Futuristic Storage Boxes (Crates)
    for (const c of crates) {
      const px = c.x * tileSize;
      const py = c.y * tileSize;
      const pad = 6;
      const size = tileSize - pad * 2;

      // Box body
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(px + pad, py + pad, size, size, 6);
      ctx.fill();

      // Metallic border & inner recess
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.lineWidth = 1;

      // Storage label stripe
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(px + pad + 4, py + pad + 5, size - 8, 4);

      // Corner latches & Capacity readout
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(px + pad + 3, py + pad + size - 6, 5, 3);
      ctx.fillStyle = c.stored >= c.capacity ? '#f43f5e' : '#22d3ee';
      ctx.font = `bold ${Math.max(10, Math.floor(tileSize * 0.22))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${c.stored}/${c.capacity}`, px + tileSize / 2, py + tileSize / 2 + 5);
    }

    // Lost & Found Items (Books, Keys, Phones, Bags, Toys)
    const itemNow = performance.now();
    for (const it of items) {
      if (draggedItem && draggedItem.item === it) continue;
      const floatY = Math.sin(itemNow * 0.005 + it.x + it.y) * 2;
      const cx = (it.x + 0.5) * tileSize;
      const cy = (it.y + 0.5) * tileSize + floatY;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${Math.floor(tileSize * 0.44)}px sans-serif`;
      const iconMap = {
        book: '📘',
        key: '🔑',
        phone: '📱',
        bag: '🎒',
        toy: '🧸'
      };
      ctx.fillText(iconMap[it.type] || '📦', cx, cy);
      ctx.restore();
    }

    // Draw dragged item following cursor with movement glow effect
    if (draggedItem) {
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(draggedItem.px, draggedItem.py, tileSize * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${Math.floor(tileSize * 0.52)}px sans-serif`;
      const iconMap = { book: '📘', key: '🔑', phone: '📱', bag: '🎒', toy: '🧸' };
      ctx.fillText(iconMap[draggedItem.item.type] || '📦', draggedItem.px, draggedItem.py);
      ctx.restore();
    }

    // Moving Blockers (Hazard Drones)
    for (const bl of blockers) {
      const cx = (bl.x + 0.5) * tileSize;
      const cy = (bl.y + 0.5) * tileSize;
      const r = tileSize * 0.32;
      ctx.save();
      ctx.fillStyle = '#f59e0b';
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2D Robot Characters with Smooth Movement & Simple Animation
    const now = performance.now();
    for (const b of bots) {
      // Smoothly interpolate rendered position toward target grid cell
      b.rx += (b.x - b.rx) * 0.28;
      b.ry += (b.y - b.ry) * 0.28;

      const bob = Math.sin(now * 0.006 + b.id * 1.5) * 2.2;
      const cx = (b.rx + 0.5) * tileSize;
      const cy = (b.ry + 0.5) * tileSize + bob;
      const r = tileSize * 0.34;
      const color = b.inverted ? '#f43f5e' : '#22d3ee';
      const docked = grid[b.y][b.x] === 'D';

      // Antenna
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy - r - 6);
      ctx.stroke();
      ctx.fillStyle = (Math.sin(now * 0.008 + b.id) > 0) ? color : '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy - r - 7, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1;

      // Glow & Body
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = docked ? 18 : 10;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 10);
      ctx.fill();
      ctx.restore();

      // Visor
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.roundRect(cx - r * 0.72, cy - r * 0.35, r * 1.44, r * 0.65, 5);
      ctx.fill();

      // Blinking & Directional Eyes
      const blinking = (Math.floor(now / 180) + b.id * 7) % 24 === 0;
      const eyeOffsetX = (b.inverted ? -lastDir.dx : lastDir.dx) * 3;
      const eyeOffsetY = (b.inverted ? -lastDir.dy : lastDir.dy) * 2;
      ctx.fillStyle = docked ? '#10b981' : '#ffffff';
      if (blinking) {
        ctx.fillRect(cx - r * 0.3 - 3 + eyeOffsetX, cy - r * 0.02 + eyeOffsetY, 6, 1.5);
        ctx.fillRect(cx + r * 0.3 - 3 + eyeOffsetX, cy - r * 0.02 + eyeOffsetY, 6, 1.5);
      } else {
        ctx.beginPath();
        ctx.arc(cx - r * 0.3 + eyeOffsetX, cy - r * 0.02 + eyeOffsetY, 3.2, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.3 + eyeOffsetX, cy - r * 0.02 + eyeOffsetY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.04;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    requestAnimationFrame(render);
  }

  // --- Level Select UI ---
  function openLevels() {
    levelsGrid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const btn = document.createElement('button');
      btn.className = 'level-tile' + (completedLevels.has(idx) ? ' completed' : '');
      btn.innerHTML = `
        <div class="lt-num">SECTOR ${String(idx + 1).padStart(2, '0')} ${completedLevels.has(idx) ? '✓' : ''}</div>
        <div class="lt-name">${lvl.name.replace(/^Sector \d+:\s*/, '')}</div>
      `;
      btn.addEventListener('click', () => {
        levelsOverlay.classList.add('hidden');
        loadLevel(idx);
      });
      levelsGrid.appendChild(btn);
    });
    levelsOverlay.classList.remove('hidden');
  }

  // --- Event Listeners ---
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') { e.preventDefault(); step('up'); }
    else if (key === 'arrowdown' || key === 's') { e.preventDefault(); step('down'); }
    else if (key === 'arrowleft' || key === 'a') { e.preventDefault(); step('left'); }
    else if (key === 'arrowright' || key === 'd') { e.preventDefault(); step('right'); }
    else if (key === 'z') { undo(); }
    else if (key === 'r') { loadLevel(currentLevelIdx); }
  });

  document.querySelectorAll('.dpad-btn').forEach(btn => {
    btn.addEventListener('click', () => step(btn.dataset.dir));
  });

  btnMenu.addEventListener('click', () => {
    winOverlay.classList.add('hidden');
    levelsOverlay.classList.add('hidden');
    instructionsOverlay.classList.add('hidden');
    mainMenuOverlay.classList.remove('hidden');
  });

  btnMenuStart.addEventListener('click', () => {
    mainMenuOverlay.classList.add('hidden');
    loadLevel(0);
  });

  btnMenuLevels.addEventListener('click', () => {
    mainMenuOverlay.classList.add('hidden');
    openLevels();
  });

  btnMenuInstructions.addEventListener('click', () => {
    instructionsOverlay.classList.remove('hidden');
  });

  btnCloseInstructions.addEventListener('click', () => {
    instructionsOverlay.classList.add('hidden');
  });

  btnMenuExit.addEventListener('click', () => {
    mainMenuOverlay.classList.add('hidden');
    exitOverlay.classList.remove('hidden');
    window.close();
  });

  btnReturnMenu.addEventListener('click', () => {
    exitOverlay.classList.add('hidden');
    mainMenuOverlay.classList.remove('hidden');
  });

  btnUndo.addEventListener('click', undo);
  btnRestart.addEventListener('click', () => loadLevel(currentLevelIdx));
  btnLevels.addEventListener('click', openLevels);
  btnCloseLevels.addEventListener('click', () => levelsOverlay.classList.add('hidden'));
  btnReplay.addEventListener('click', () => loadLevel(currentLevelIdx));
  btnWinMenu.addEventListener('click', () => {
    winOverlay.classList.add('hidden');
    mainMenuOverlay.classList.remove('hidden');
  });
  btnFailRestart.addEventListener('click', () => loadLevel(currentLevelIdx));
  btnFailMenu.addEventListener('click', () => {
    failOverlay.classList.add('hidden');
    mainMenuOverlay.classList.remove('hidden');
  });
  btnNext.addEventListener('click', () => {
    if (currentLevelIdx < LEVELS.length - 1) {
      loadLevel(currentLevelIdx + 1);
    }
  });
  btnSound.addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    btnSound.textContent = sfx.enabled ? '🔊' : '🔇';
    if (sfx.enabled) sfx.startMusic();
    else sfx.stopMusic();
  });

  // Global button click sound & start ambient background music on first interaction
  document.addEventListener('click', (e) => {
    if (e.target.closest('button')) {
      sfx.click();
      sfx.startMusic();
    }
  });

  // Calibration Sliders: Frequency, Focus, Gain
  const sliderFrequency = document.getElementById('slider-frequency');
  const sliderFocus = document.getElementById('slider-focus');
  const sliderGain = document.getElementById('slider-gain');
  const valFrequency = document.getElementById('val-frequency');
  const valFocus = document.getElementById('val-focus');
  const valGain = document.getElementById('val-gain');
  const calibFeedback = document.getElementById('calib-feedback');
  const btnLockDetector = document.getElementById('btn-lock-detector');

  function isCalibrationCorrect() {
    const freq = Number(sliderFrequency.value);
    const focus = Number(sliderFocus.value);
    const gain = Number(sliderGain.value);
    return freq >= 20 && freq <= 40 && focus >= 8 && focus <= 20 && gain >= 50;
  }

  btnLockDetector.addEventListener('click', () => {
    if (detectorLocked || calibAttemptsLeft <= 0) return;
    if (isCalibrationCorrect()) {
      detectorLocked = true;
      score += 150;
      updateHUD();
      btnLockDetector.disabled = true;
      btnLockDetector.textContent = '🔒 Detector Locked';
      calibFeedback.className = 'calib-feedback correct';
      calibFeedback.textContent = '🔒 Calibration Locked & Confirmed!';
      sfx.calibrate();
    } else {
      if (calibAttemptsLeft !== Infinity) {
        calibAttemptsLeft--;
        if (calibAttemptsLeft <= 0) {
          btnLockDetector.disabled = true;
          btnLockDetector.textContent = '✕ No Attempts Left';
          showFailure('Out of calibration attempts!');
        } else {
          calibFeedback.className = 'calib-feedback incorrect';
          calibFeedback.textContent = `✕ Calibration Incorrect — ${calibAttemptsLeft} attempt(s) left`;
        }
        updateHUD();
      }
      sfx.bump();
    }
  });

  function updateCalibrationFeedback() {
    const freq = Number(sliderFrequency.value);
    const focus = Number(sliderFocus.value);
    const gain = Number(sliderGain.value);

    const issues = [];
    if (freq < 20 || freq > 40) issues.push('Frequency (20–40 Hz)');
    if (focus < 8 || focus > 20) issues.push('Focus (8–20)');
    if (gain < 50) issues.push('Gain (50–100%)');

    if (issues.length === 0) {
      calibFeedback.className = 'calib-feedback correct';
      calibFeedback.textContent = '✓ Calibration Correct — Signal Locked';
    } else {
      calibFeedback.className = 'calib-feedback incorrect';
      calibFeedback.textContent = `✕ Calibration Incorrect — Adjust ${issues.join(', ')}`;
    }
  }

  sliderFrequency.addEventListener('input', () => {
    calibSpeed = Number(sliderFrequency.value) / 100;
    valFrequency.textContent = `${sliderFrequency.value} Hz`;
    updateCalibrationFeedback();
  });

  sliderFocus.addEventListener('input', () => {
    calibGlow = Number(sliderFocus.value);
    valFocus.textContent = sliderFocus.value;
    updateCalibrationFeedback();
  });

  sliderGain.addEventListener('input', () => {
    calibVolume = Number(sliderGain.value) / 100;
    valGain.textContent = `${sliderGain.value}%`;
    updateCalibrationFeedback();
  });

  updateCalibrationFeedback();

  // Mouse Drag-and-Drop for Lost & Found Objects into Storage Boxes
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      px: ((e.clientX - rect.left) / rect.width) * canvas.width,
      py: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  }

  canvas.addEventListener('mousedown', (e) => {
    const { px, py } = getCanvasPos(e);
    const gx = Math.floor(px / tileSize);
    const gy = Math.floor(py / tileSize);
    const found = items.find(it => it.x === gx && it.y === gy);
    if (found) {
      draggedItem = { item: found, px, py };
      canvas.style.cursor = 'grabbing';
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    if (!draggedItem) return;
    const { px, py } = getCanvasPos(e);
    draggedItem.px = px;
    draggedItem.py = py;
  });

  window.addEventListener('mouseup', () => {
    if (!draggedItem) return;
    const gx = Math.floor(draggedItem.px / tileSize);
    const gy = Math.floor(draggedItem.py / tileSize);
    const targetBox = crates.find(c => c.x === gx && c.y === gy);

    if (targetBox && targetBox.stored < targetBox.capacity) {
      targetBox.stored++;
      const idx = items.indexOf(draggedItem.item);
      if (idx !== -1) items.splice(idx, 1);
      score += 100;
      sfx.switchOn();
      spawnParticles(gx, gy, '#10b981', 12);
      updateClues();
      updateHUD();
      if (items.length === 0 && !won) {
        showLevelComplete();
      }
    } else {
      sfx.bump();
    }

    draggedItem = null;
    canvas.style.cursor = 'default';
  });

  // Start!
  loadLevel(0);
})();

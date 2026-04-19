(function () {
  "use strict";

  /* ─── Config ─────────────────────────────────────────────── */
  const logic      = window.SnakeGameLogic;
  const GRID_SIZE  = 20;
  const BASE_SPEED = 180;   // ms — slow, comfortable start
  const MIN_SPEED  = 60;    // ms — fastest possible tick
  const SPEED_STEP = 5;     // ms shaved per point scored

  /* ─── DOM refs ───────────────────────────────────────────── */
  const el = {
    board:        document.getElementById("board"),
    score:        document.getElementById("score"),
    highScore:    document.getElementById("highScore"),
    statusBadge:  document.getElementById("statusBadge"),
    startBtn:     document.getElementById("startBtn"),
    pauseBtn:     document.getElementById("pauseBtn"),
    restartBtn:   document.getElementById("restartBtn"),
    overlay:      document.getElementById("overlay"),
    overlayTitle: document.getElementById("overlayTitle"),
    overlayBody:  document.getElementById("overlayBody"),
    overlayBtn:   document.getElementById("overlayBtn"),
    dirButtons:   document.querySelectorAll("[data-direction]"),
    foodBurst:    document.getElementById("foodBurst"),
  };

  /* ─── Key map ────────────────────────────────────────────── */
  const KEY_DIR = {
    ArrowUp:"up", ArrowDown:"down", ArrowLeft:"left", ArrowRight:"right",
    w:"up", W:"up", s:"down", S:"down", a:"left", A:"left", d:"right", D:"right",
  };

  /* ─── State ──────────────────────────────────────────────── */
  let cells      = [];
  let timerId    = null;
  let state      = logic.createInitialState({ gridSize: GRID_SIZE });
  let highScore  = parseInt(localStorage.getItem("snakeHighScore") || "0", 10);
  let lastFood   = null;  // track previous food position for burst animation

  /* ─── Audio (Web Audio API — no files needed) ────────────── */
  let audioCtx = null;

  function getAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
  }

  function playEat() {
    try {
      const ctx = getAudio();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.15);
    } catch (_) {}
  }

  function playGameOver() {
    try {
      const ctx = getAudio();
      [200, 160, 120].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.18);
        gain.gain.setValueAtTime(0.14, ctx.currentTime + i * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.25);
        osc.start(ctx.currentTime + i * 0.18);
        osc.stop(ctx.currentTime + i * 0.18 + 0.25);
      });
    } catch (_) {}
  }

  function playClick() {
    try {
      const ctx = getAudio();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "square";
      osc.frequency.setValueAtTime(300, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.06);
    } catch (_) {}
  }

  /* ─── Board setup ────────────────────────────────────────── */
  function createBoard() {
    const frag = document.createDocumentFragment();
    cells = [];
    el.board.style.setProperty("--grid-size", GRID_SIZE);
    el.board.innerHTML = "";

    for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.setAttribute("role", "gridcell");
      frag.appendChild(cell);
      cells.push(cell);
    }
    el.board.appendChild(frag);
  }

  /* ─── Speed helper ───────────────────────────────────────── */
  function tickInterval() {
    return Math.max(MIN_SPEED, BASE_SPEED - state.score * SPEED_STEP);
  }

  /* ─── High score ─────────────────────────────────────────── */
  function updateHighScore() {
    if (state.score > highScore) {
      highScore = state.score;
      localStorage.setItem("snakeHighScore", highScore);
    }
    el.highScore.textContent = highScore;
  }

  /* ─── Food burst animation ───────────────────────────────── */
  function triggerFoodBurst(foodPos) {
    if (!foodPos) return;
    const idx = foodPos.y * GRID_SIZE + foodPos.x;
    const cell = cells[idx];
    if (!cell) return;

    const rect = cell.getBoundingClientRect();
    const boardRect = el.board.getBoundingClientRect();
    el.foodBurst.style.left = (rect.left - boardRect.left + rect.width / 2) + "px";
    el.foodBurst.style.top  = (rect.top  - boardRect.top  + rect.height / 2) + "px";
    el.foodBurst.classList.remove("burst-active");
    // Force reflow
    void el.foodBurst.offsetWidth;
    el.foodBurst.classList.add("burst-active");
  }

  /* ─── Render ─────────────────────────────────────────────── */
  function render() {
    const snakeMap = new Map();
    const foodKey  = state.food ? logic.positionKey(state.food) : "";

    state.snake.forEach((part, i) => snakeMap.set(logic.positionKey(part), i));

    cells.forEach((cell, i) => {
      const x   = i % GRID_SIZE;
      const y   = Math.floor(i / GRID_SIZE);
      const key = `${x},${y}`;
      const si  = snakeMap.get(key);

      cell.className = "cell";
      if (si !== undefined) {
        cell.classList.add("snake");
        if (si === 0) cell.classList.add("head");
        // Tail fades slightly
        if (si === state.snake.length - 1 && state.snake.length > 1) cell.classList.add("tail");
      } else if (key === foodKey) {
        cell.classList.add("food");
      }
    });

    // Score
    el.score.textContent = state.score;
    updateHighScore();

    // Status badge
    const badges = { ready: "READY", running: "PLAYING", paused: "PAUSED", "game-over": "GAME OVER" };
    el.statusBadge.textContent = badges[state.status] || state.status.toUpperCase();
    el.statusBadge.dataset.status = state.status;

    // Buttons
    el.startBtn.disabled   = state.status === "running" || state.status === "paused";
    el.pauseBtn.disabled   = state.status === "ready"   || state.status === "game-over";
    el.pauseBtn.textContent = state.status === "paused" ? "Resume" : "Pause";
    el.restartBtn.disabled  = state.status === "ready";

    // Overlay
    renderOverlay();
  }

  function renderOverlay() {
    if (state.status === "running") {
      el.overlay.classList.remove("visible");
      return;
    }

    el.overlay.classList.add("visible");

    if (state.status === "ready") {
      el.overlayTitle.textContent = "SNAKE";
      el.overlayBody.innerHTML =
        `Eat the food. Grow longer.<br>Don't hit the walls or yourself.<br><br>` +
        `<span class="kbd">↑ ↓ ← →</span> or <span class="kbd">WASD</span> to move &nbsp;·&nbsp; <span class="kbd">Space</span> to pause`;
      el.overlayBtn.textContent = "Start Game";
      el.overlayBtn.onclick = () => { playClick(); startGame(); };
    } else if (state.status === "paused") {
      el.overlayTitle.textContent = "PAUSED";
      el.overlayBody.innerHTML = `Press <span class="kbd">Space</span> or Resume to continue.`;
      el.overlayBtn.textContent = "Resume";
      el.overlayBtn.onclick = () => { playClick(); togglePause(); };
    } else if (state.status === "game-over") {
      el.overlayTitle.textContent = "GAME OVER";
      el.overlayBody.innerHTML =
        `<div class="go-scores">
          <div class="go-score-item"><span>Score</span><strong>${state.score}</strong></div>
          <div class="go-score-item"><span>Best</span><strong>${highScore}</strong></div>
        </div>`;
      el.overlayBtn.textContent = "Play Again";
      el.overlayBtn.onclick = () => { playClick(); restartGame(); };
    }
  }

  /* ─── Timer ──────────────────────────────────────────────── */
  function syncTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    if (state.status === "running") {
      timerId = setInterval(tick, tickInterval());
    }
  }

  /* ─── Game actions ───────────────────────────────────────── */
  function startGame() {
    if (state.status === "game-over") {
      state = logic.createInitialState({ gridSize: GRID_SIZE, status: "running" });
    } else {
      state = { ...state, status: "running" };
    }
    lastFood = state.food ? { ...state.food } : null;
    syncTimer();
    render();
    el.board.focus();
  }

  function restartGame() {
    state = logic.createInitialState({ gridSize: GRID_SIZE, status: "running" });
    lastFood = state.food ? { ...state.food } : null;
    syncTimer();
    render();
    el.board.focus();
  }

  function togglePause() {
    if (state.status === "running") {
      state = { ...state, status: "paused" };
    } else if (state.status === "paused") {
      state = { ...state, status: "running" };
    }
    syncTimer();
    render();
    el.board.focus();
  }

  function setDirection(dir) {
    state = logic.queueDirection(state, dir);
    if (state.status === "ready") {
      startGame();
      return;
    }
    render();
    el.board.focus();
  }

  /* ─── Tick ───────────────────────────────────────────────── */
  function tick() {
    const prevScore = state.score;
    const prevFood  = state.food ? { ...state.food } : null;

    state = logic.stepGame(state, Math.random);

    // Ate food?
    if (state.score > prevScore) {
      playEat();
      triggerFoodBurst(prevFood);
      // Restart timer with new (faster) speed
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = setInterval(tick, tickInterval());
      }
    }

    if (state.status === "game-over") {
      syncTimer();
      playGameOver();
    }

    render();
  }

  /* ─── Event listeners ────────────────────────────────────── */
  el.startBtn.addEventListener("click", () => { playClick(); startGame(); });
  el.pauseBtn.addEventListener("click", () => { playClick(); togglePause(); });
  el.restartBtn.addEventListener("click", () => { playClick(); restartGame(); });

  el.dirButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      playClick();
      setDirection(btn.dataset.direction);
    });
  });

  document.addEventListener("keydown", (e) => {
    const dir = KEY_DIR[e.key];
    if (dir) { e.preventDefault(); setDirection(dir); return; }
    if (e.key === " ") { e.preventDefault(); togglePause(); return; }
    if (e.key === "Enter" && (state.status === "ready" || state.status === "game-over")) {
      e.preventDefault(); startGame();
    }
  });

  /* ─── Init ───────────────────────────────────────────────── */
  el.highScore.textContent = highScore;
  createBoard();
  render();
})();
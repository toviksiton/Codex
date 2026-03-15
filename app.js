import {
  GRID_SIZE,
  TICK_MS,
  createGame,
  getCellType,
  queueDirection,
  stepGame,
  togglePause,
} from "./snake-game.js";

const storageKey = "snake-best-score";

const els = {
  board: document.querySelector("#gameBoard"),
  score: document.querySelector("#scoreValue"),
  bestScore: document.querySelector("#bestScoreValue"),
  gameState: document.querySelector("#gameStateValue"),
  statusMessage: document.querySelector("#statusMessage"),
  pauseButton: document.querySelector("#pauseButton"),
  restartButton: document.querySelector("#restartButton"),
  directionButtons: [...document.querySelectorAll("[data-direction]")],
};

const state = {
  game: createGame(1),
  bestScore: Number(localStorage.getItem(storageKey) || 0),
  restartCount: 0,
};

let tickHandle = null;

init();

function init() {
  createBoard();
  bindEvents();
  syncScore();
  render();
  startLoop();
}

function createBoard() {
  const cells = [];

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      cells.push(
        `<div class="cell" data-x="${x}" data-y="${y}" role="gridcell" aria-label="Row ${y + 1} column ${x + 1}"></div>`,
      );
    }
  }

  els.board.innerHTML = cells.join("");
}

function bindEvents() {
  document.addEventListener("keydown", handleKeydown);
  els.pauseButton.addEventListener("click", handlePause);
  els.restartButton.addEventListener("click", restartGame);

  els.directionButtons.forEach((button) => {
    button.addEventListener("click", () => {
      applyDirection(button.dataset.direction);
    });
  });
}

function handleKeydown(event) {
  const directionMap = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    w: "up",
    W: "up",
    s: "down",
    S: "down",
    a: "left",
    A: "left",
    d: "right",
    D: "right",
  };

  const direction = directionMap[event.key];
  if (direction) {
    event.preventDefault();
    applyDirection(direction);
    return;
  }

  if (event.key === " " || event.code === "Space") {
    event.preventDefault();
    handlePause();
    return;
  }

  if (event.key === "r" || event.key === "R") {
    restartGame();
  }
}

function applyDirection(direction) {
  state.game = queueDirection(state.game, direction);
  render();
}

function handlePause() {
  state.game = togglePause(state.game);
  render();
}

function restartGame() {
  state.restartCount += 1;
  state.game = createGame(state.restartCount + 1);
  render();
}

function startLoop() {
  if (tickHandle) {
    window.clearInterval(tickHandle);
  }

  tickHandle = window.setInterval(() => {
    const nextGame = stepGame(state.game);

    if (nextGame === state.game) {
      return;
    }

    state.game = nextGame;
    syncScore();
    render();
  }, TICK_MS);
}

function syncScore() {
  if (state.game.score > state.bestScore) {
    state.bestScore = state.game.score;
    localStorage.setItem(storageKey, String(state.bestScore));
  }
}

function render() {
  renderBoard();
  renderHud();
}

function renderBoard() {
  const cells = els.board.children;

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const index = y * GRID_SIZE + x;
      const cell = cells[index];
      const cellType = getCellType(state.game, x, y);
      cell.className = "cell";

      if (cellType === "snake") {
        cell.classList.add("cell-snake");
      } else if (cellType === "head") {
        cell.classList.add("cell-head");
      } else if (cellType === "food") {
        cell.classList.add("cell-food");
      }
    }
  }
}

function renderHud() {
  els.score.textContent = String(state.game.score);
  els.bestScore.textContent = String(state.bestScore);

  if (state.game.isGameOver) {
    els.gameState.textContent = "Game over";
    els.statusMessage.textContent = "You crashed. Press Restart or tap R to play again.";
    els.pauseButton.textContent = "Pause";
    return;
  }

  if (state.game.isPaused) {
    els.gameState.textContent = "Paused";
    els.statusMessage.textContent = "Game paused. Press space or tap Pause to continue.";
    els.pauseButton.textContent = "Resume";
    return;
  }

  if (!state.game.isRunning) {
    els.gameState.textContent = "Ready";
    els.statusMessage.textContent = "Press any direction to start moving.";
    els.pauseButton.textContent = "Pause";
    return;
  }

  els.gameState.textContent = "Running";
  els.statusMessage.textContent = "Collect food, keep moving, and avoid walls or yourself.";
  els.pauseButton.textContent = "Pause";
}

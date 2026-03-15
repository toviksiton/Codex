export const GRID_SIZE = 16;
export const TICK_MS = 140;

export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITES = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export function createGame(seed = 1) {
  const center = Math.floor(GRID_SIZE / 2);
  const snake = [
    { x: center, y: center },
    { x: center - 1, y: center },
    { x: center - 2, y: center },
  ];

  const foodResult = placeFood(snake, seed);

  return {
    gridSize: GRID_SIZE,
    snake,
    direction: "right",
    queuedDirection: "right",
    food: foodResult.food,
    score: 0,
    isRunning: false,
    isPaused: false,
    isGameOver: false,
    seed: foodResult.seed,
  };
}

export function queueDirection(game, direction) {
  if (!DIRECTIONS[direction] || game.isGameOver) {
    return game;
  }

  const activeDirection = game.queuedDirection || game.direction;
  if (game.snake.length > 1 && OPPOSITES[activeDirection] === direction) {
    return game;
  }

  return {
    ...game,
    queuedDirection: direction,
    isRunning: true,
    isPaused: false,
  };
}

export function togglePause(game) {
  if (game.isGameOver || !game.isRunning) {
    return game;
  }

  return {
    ...game,
    isPaused: !game.isPaused,
  };
}

export function stepGame(game) {
  if (!game.isRunning || game.isPaused || game.isGameOver) {
    return game;
  }

  const direction = game.queuedDirection;
  const vector = DIRECTIONS[direction];
  const nextHead = {
    x: game.snake[0].x + vector.x,
    y: game.snake[0].y + vector.y,
  };
  const ateFood = positionsEqual(nextHead, game.food);
  const collisionBody = ateFood ? game.snake : game.snake.slice(0, -1);

  if (hitsBoundary(nextHead, game.gridSize) || hitsSnake(nextHead, collisionBody)) {
    return {
      ...game,
      direction,
      queuedDirection: direction,
      isGameOver: true,
      isRunning: false,
    };
  }

  const nextSnake = [nextHead, ...game.snake];
  if (!ateFood) {
    nextSnake.pop();
  }

  if (ateFood && nextSnake.length === game.gridSize * game.gridSize) {
    return {
      ...game,
      snake: nextSnake,
      direction,
      queuedDirection: direction,
      food: null,
      score: game.score + 1,
      isGameOver: true,
      isRunning: false,
      seed: game.seed,
    };
  }

  const foodResult = ateFood ? placeFood(nextSnake, game.seed) : { food: game.food, seed: game.seed };

  return {
    ...game,
    snake: nextSnake,
    direction,
    queuedDirection: direction,
    food: foodResult.food,
    score: game.score + (ateFood ? 1 : 0),
    seed: foodResult.seed,
  };
}

export function placeFood(snake, seed) {
  const occupied = new Set(snake.map(toKey));
  const openCells = [];

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const key = `${x},${y}`;
      if (!occupied.has(key)) {
        openCells.push({ x, y });
      }
    }
  }

  if (!openCells.length) {
    return { food: null, seed };
  }

  const nextSeed = nextRandomSeed(seed);
  const index = nextSeed % openCells.length;
  return {
    food: openCells[index],
    seed: nextSeed,
  };
}

export function getCellType(game, x, y) {
  if (game.food && game.food.x === x && game.food.y === y) {
    return "food";
  }

  const segmentIndex = game.snake.findIndex((segment) => segment.x === x && segment.y === y);
  if (segmentIndex === 0) {
    return "head";
  }
  if (segmentIndex > 0) {
    return "snake";
  }
  return "empty";
}

function hitsBoundary(position, gridSize) {
  return position.x < 0 || position.y < 0 || position.x >= gridSize || position.y >= gridSize;
}

function hitsSnake(position, snake) {
  return snake.some((segment) => positionsEqual(segment, position));
}

function positionsEqual(a, b) {
  return Boolean(a && b) && a.x === b.x && a.y === b.y;
}

function toKey(position) {
  return `${position.x},${position.y}`;
}

function nextRandomSeed(seed) {
  return (seed * 1664525 + 1013904223) >>> 0;
}

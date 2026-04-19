(function (root, factory) {
  const logic = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = logic;
  }

  root.SnakeGameLogic = logic;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DEFAULT_GRID_SIZE = 20;
  const DIRECTIONS = {
    up: { name: "up", x: 0, y: -1 },
    down: { name: "down", x: 0, y: 1 },
    left: { name: "left", x: -1, y: 0 },
    right: { name: "right", x: 1, y: 0 },
  };

  function createSeededRandom(seed) {
    let state = Math.floor(seed || 1) % 2147483647;
    if (state <= 0) state += 2147483646;
    return function random() {
      state = (state * 16807) % 2147483647;
      return (state - 1) / 2147483646;
    };
  }

  function clonePosition(position) {
    return { x: position.x, y: position.y };
  }

  function clonePositions(positions) {
    return positions.map(clonePosition);
  }

  function positionKey(position) {
    return `${position.x},${position.y}`;
  }

  function positionsMatch(first, second) {
    return first.x === second.x && first.y === second.y;
  }

  function normalizeDirection(direction) {
    if (typeof direction === "string") {
      return DIRECTIONS[direction.toLowerCase()] || null;
    }
    if (!direction) return null;
    return Object.values(DIRECTIONS).find((item) => item.x === direction.x && item.y === direction.y) || null;
  }

  function isOpposite(first, second) {
    return first.x + second.x === 0 && first.y + second.y === 0;
  }

  function getNextHead(snake, direction) {
    const head = snake[0];
    return { x: head.x + direction.x, y: head.y + direction.y };
  }

  function isOutOfBounds(position, gridSize) {
    return position.x < 0 || position.y < 0 || position.x >= gridSize || position.y >= gridSize;
  }

  function isCollision(position, snake) {
    return snake.some((part) => positionsMatch(position, part));
  }

  function createInitialSnake(gridSize) {
    const startX = Math.floor(gridSize / 2);
    const startY = Math.floor(gridSize / 2);
    return [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY },
    ];
  }

  function spawnFood(snake, gridSize, random) {
    const occupied = new Set(snake.map(positionKey));
    const available = [];
    const roll = random || Math.random;

    for (let y = 0; y < gridSize; y += 1) {
      for (let x = 0; x < gridSize; x += 1) {
        const position = { x, y };
        if (!occupied.has(positionKey(position))) available.push(position);
      }
    }

    if (available.length === 0) return null;
    const index = Math.min(available.length - 1, Math.floor(roll() * available.length));
    return clonePosition(available[index]);
  }

  function createInitialState(options) {
    const settings = options || {};
    const gridSize = settings.gridSize || DEFAULT_GRID_SIZE;
    const snake = settings.snake ? clonePositions(settings.snake) : createInitialSnake(gridSize);
    const direction = normalizeDirection(settings.direction) || DIRECTIONS.right;
    const hasFood = Object.prototype.hasOwnProperty.call(settings, "food");
    let food = null;

    if (hasFood) {
      food = settings.food ? clonePosition(settings.food) : null;
    } else {
      food = spawnFood(snake, gridSize, settings.random);
    }

    return {
      gridSize,
      snake,
      direction,
      nextDirection: direction,
      food,
      score: settings.score || 0,
      status: settings.status || "ready",
    };
  }

  function queueDirection(state, direction) {
    const requested = normalizeDirection(direction);
    if (!requested || state.status === "game-over") return state;
    if (isOpposite(requested, state.direction)) return state;
    return { ...state, nextDirection: requested };
  }

  function stepGame(state, random) {
    if (state.status !== "running") return state;

    const direction = state.nextDirection || state.direction;
    const nextHead = getNextHead(state.snake, direction);

    if (isOutOfBounds(nextHead, state.gridSize)) {
      return { ...state, direction, nextDirection: direction, status: "game-over" };
    }

    const eating = state.food && positionsMatch(nextHead, state.food);
    const bodyToCheck = eating ? state.snake : state.snake.slice(0, -1);

    if (isCollision(nextHead, bodyToCheck)) {
      return { ...state, direction, nextDirection: direction, status: "game-over" };
    }

    const nextBody = eating ? state.snake : state.snake.slice(0, -1);
    const snake = [nextHead, ...nextBody];
    const food = eating ? spawnFood(snake, state.gridSize, random) : state.food;

    return {
      ...state,
      snake,
      food,
      score: eating ? state.score + 1 : state.score,
      direction,
      nextDirection: direction,
      status: food === null ? "game-over" : "running",
    };
  }

  return {
    DEFAULT_GRID_SIZE,
    DIRECTIONS,
    createInitialState,
    createSeededRandom,
    getNextHead,
    isCollision,
    isOutOfBounds,
    positionKey,
    positionsMatch,
    queueDirection,
    spawnFood,
    stepGame,
  };
});

/* Rules for Snake. No page access, so it can be tested on its own. */
(function (root, make) {
  const api = make();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.SnakeLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const FRUIT = {
    mango: { points: 10, grow: 1 },
    jackfruit: { points: 50, grow: 3, life: 42 },
    chilli: { points: 15, grow: 1, life: 55, effect: "hot", lasts: 45 },
    coconut: { points: 10, grow: 1, life: 55, effect: "cool", lasts: 40 },
    lime: { points: 10, grow: -4, life: 55 },
  };
  const MODES = { garden: { wrap: false }, river: { wrap: true }, bamboo: { wrap: false, maze: true }, rush: { wrap: true, seconds: 60 } };
  const LEVEL_FRUIT = 8;
  const at = (p, x, y) => p[0] === x && p[1] === y;

  /* Fences are described on a 20 x 15 field and turned sideways for a tall one. */
  const MAPS = [
    [[4, 3, 5, 1], [11, 3, 5, 1], [4, 11, 5, 1], [11, 11, 5, 1]],
    [[5, 2, 1, 5], [14, 2, 1, 5], [5, 9, 1, 4], [14, 9, 1, 4], [9, 4, 2, 1], [9, 10, 2, 1]],
    [[3, 4, 6, 1], [3, 4, 1, 3], [11, 10, 6, 1], [16, 8, 1, 3], [12, 3, 4, 1], [4, 11, 4, 1]],
    [[3, 2, 1, 4], [7, 9, 1, 4], [7, 2, 1, 4], [12, 9, 1, 4], [12, 2, 1, 4], [16, 9, 1, 4], [3, 9, 1, 4], [16, 2, 1, 4]],
  ];
  function fences(level, w, h, keep) {
    const out = [], tall = h > w;
    for (const [x, y, a, b] of MAPS[(level - 1) % MAPS.length]) for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) {
      const c = tall ? [y + j, x + i] : [x + i, y + j];
      if (!keep.some((k) => at(k, c[0], c[1]))) out.push(c);
    }
    return out;
  }
  function runway(s, dir, n) {
    const [x, y] = s[0], out = [];
    for (let i = 1; i <= n; i++) out.push([x + dir[0] * i, y + dir[1] * i], [x + dir[0] * i + dir[1], y + dir[1] * i + dir[0]]);
    return out;
  }
  function create(mode, w, h, random) {
    const y = h >> 1, x = (w >> 1) - 3, m = MODES[mode] || MODES.garden;
    const s = { mode, w, h, wrap: m.wrap, snake: [[x, y], [x - 1, y], [x - 2, y], [x - 3, y]], dir: "right", queue: [], grow: 0, score: 0, eaten: 0, level: 1, walls: [], food: [], effect: null, left: m.seconds || 0, combo: 0, since: 99, dead: "", ticks: 0, tail: null, events: [] };
    if (m.maze) s.walls = fences(1, w, h, [...s.snake, ...runway(s.snake, DIR.right, 5)]);
    addFood(s, "mango", random || Math.random);
    return s;
  }
  const blocked = (s, x, y) => s.walls.some((p) => at(p, x, y)) || s.snake.some((p) => at(p, x, y)) || s.food.some((f) => f.x === x && f.y === y);
  function addFood(s, kind, random) {
    const free = [];
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (!blocked(s, x, y)) free.push([x, y]);
    if (!free.length) return false;
    const [x, y] = free[Math.min(free.length - 1, Math.floor(random() * free.length))];
    s.food.push({ kind, x, y, life: FRUIT[kind].life || 0 });
    return true;
  }
  function turn(s, name) {
    if (!DIR[name] || s.dead || s.queue.length > 1) return false;
    const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
    if (last === name || (DIR[last][0] + DIR[name][0] === 0 && DIR[last][1] + DIR[name][1] === 0)) return false;
    s.queue.push(name);
    return true;
  }
  function step(s, random) {
    random = random || Math.random;
    s.events = [];
    if (s.dead) return s;
    if (s.queue.length) s.dir = s.queue.shift();
    s.ticks++; s.since++;
    let [x, y] = s.snake[0];
    x += DIR[s.dir][0]; y += DIR[s.dir][1];
    if (s.wrap) { x = (x + s.w) % s.w; y = (y + s.h) % s.h; }
    if (x < 0 || y < 0 || x >= s.w || y >= s.h) { s.dead = "edge"; return s; }
    if (s.walls.some((p) => at(p, x, y))) { s.dead = "fence"; return s; }
    const f = s.food.find((q) => q.x === x && q.y === y);
    if (f) { const k = FRUIT[f.kind]; s.grow += k.grow; }
    const body = s.grow > 0 ? s.snake : s.snake.slice(0, -1);
    if (body.some((p) => at(p, x, y))) { s.dead = "self"; return s; }
    s.tail = s.snake[s.snake.length - 1];
    s.snake = [[x, y], ...body];
    if (s.grow > 0) s.grow--;
    while (s.grow < 0) { if (s.snake.length > 4) s.tail = s.snake.pop(); s.grow++; }
    if (s.effect && --s.effect.left <= 0) s.effect = null;
    s.food = s.food.filter((q) => q !== f && (!q.life || --q.life > 0));
    if (f) {
      const k = FRUIT[f.kind];
      s.combo = s.since <= 22 ? Math.min(5, s.combo + 1) : 1; s.since = 0;
      const got = k.points * s.combo * (s.effect && s.effect.kind === "hot" ? 2 : 1);
      s.score += got; s.eaten++;
      if (k.effect) s.effect = { kind: k.effect, left: k.lasts, of: k.lasts };
      s.events.push({ type: "eat", kind: f.kind, x, y, points: got, combo: s.combo });
      if (f.kind === "mango") {
        if (s.eaten % 4 === 0) addFood(s, ["jackfruit", "chilli", "coconut", "lime"][Math.floor(random() * 4) % 4], random);
        if (!addFood(s, "mango", random)) s.dead = "full";
      }
      if (MODES[s.mode].maze && s.eaten % LEVEL_FRUIT === 0) {
        s.level++;
        s.walls = fences(s.level, s.w, s.h, [...s.snake, ...s.food.map((q) => [q.x, q.y]), ...runway(s.snake, DIR[s.dir], 5)]);
        s.score += 100; s.events.push({ type: "level", level: s.level });
      }
    }
    return s;
  }
  function delay(s) {
    const base = Math.max(74, 158 - s.eaten * 1.9);
    return base * (s.effect ? (s.effect.kind === "hot" ? 0.72 : 1.45) : 1);
  }
  /* Shortest safe way to the nearest fruit, used by the snake on the start screen. */
  function steer(s) {
    const id = (x, y) => y * s.w + x, seen = new Map(), start = s.snake[0], q = [[start[0], start[1], null]];
    const solid = new Set([...s.walls, ...s.snake.slice(0, -1)].map((p) => id(p[0], p[1])));
    seen.set(id(start[0], start[1]), 1);
    let any = null;
    while (q.length) {
      const [x, y, first] = q.shift();
      if (first && s.food.some((f) => f.x === x && f.y === y)) return first;
      for (const name of [s.dir, "up", "left", "down", "right"]) {
        let a = x + DIR[name][0], b = y + DIR[name][1];
        if (s.wrap) { a = (a + s.w) % s.w; b = (b + s.h) % s.h; }
        if (a < 0 || b < 0 || a >= s.w || b >= s.h || solid.has(id(a, b)) || seen.has(id(a, b))) continue;
        seen.set(id(a, b), 1); any = first || name; q.push([a, b, first || name]);
      }
    }
    return any || s.dir;
  }
  return { DIR, FRUIT, MODES, create, turn, step, delay, steer, fences };
});

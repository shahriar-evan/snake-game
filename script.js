"use strict";
(() => {
  const L = window.SnakeLogic, $ = (s) => document.querySelector(s), INK = "#1c1206", DEMO = location.search === "?demo";
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const MODES = {
    garden: ["Garden", "The hedge bites back. Stay inside."],
    river: ["River", "Leave on one side, come back on the other."],
    bamboo: ["Bamboo", "New fences after every eight fruits."],
    rush: ["One minute", "Eat all you can in 60 seconds."],
  };
  const SKINS = [["Gokhra", "#ffc61a", "#d8321f", 0], ["Jal dhora", "#29a8e0", "#fff3d6", 150], ["Laudoga", "#8be04e", "#0b5f59", 400], ["Rani", "#ff5fa2", "#fff3d6", 800], ["Shankhini", "#fff3d6", "#1c1206", 1400], ["Kal nagini", "#5b2bd1", "#ffc61a", 2200]];
  const FRUIT = { mango: "Mango, +10", jackfruit: "Jackfruit, +50 and a long tail", chilli: "Chilli, faster and double points", coconut: "Coconut, slows him down", lime: "Lime, makes him shorter" };
  const EFFECT = { hot: ["Chilli! Double points", "#ff5a36"], cool: ["Coconut water, nice and slow", "#8be0ff"] };
  let sv = { mode: "garden", skin: 0, best: {}, mute: false };
  try { Object.assign(sv, JSON.parse(localStorage.getItem("snake-2")) || {}); if (!sv.best || typeof sv.best !== "object") sv.best = {}; const o = +localStorage.getItem("snakeHighScore"); if (o && !sv.best.garden) sv.best.garden = o; } catch (e) {}
  if (!MODES[sv.mode]) sv.mode = "garden";
  const save = () => { if (!DEMO) try { localStorage.setItem("snake-2", JSON.stringify(sv)); } catch (e) {} };
  const top = () => Math.max(0, ...Object.values(sv.best).map(Number).filter(Number.isFinite));
  if (!SKINS[sv.skin] || SKINS[sv.skin][3] > top()) sv.skin = 0;

  /* ---------- picture ---------- */
  const cv = $("#game"), g = cv.getContext("2d"), bg = document.createElement("canvas");
  let W = 20, H = 15, C = 40, D = 1, s, on = false, paused = false, acc = 0, last = 0, T = 0, bits = [], words = [], lumps = [], shake = 0, ending = 0;
  const seed = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);
  function size() {
    const tall = innerWidth <= 860, was = W;
    W = tall && innerHeight > innerWidth ? 15 : 20; H = W === 15 ? 20 : 15;
    const aw = tall ? innerWidth - 20 : innerWidth - Math.min(360, Math.max(290, innerWidth * .28)) - innerWidth * .12 - 20, ah = innerHeight - (tall ? (on ? 118 : 60) : 44);
    C = Math.max(12, Math.floor(Math.min(aw / (W + 1.7), ah / (H + 1.7)))); D = Math.min(2, devicePixelRatio || 1);
    const w = (W + 1.7) * C, h = (H + 1.7) * C;
    for (const c of [cv, bg]) { c.width = Math.round(w * D); c.height = Math.round(h * D); }
    cv.style.width = w + "px"; cv.style.height = h + "px"; paint();
    return was !== W;
  }
  const blob = (c, pts, fill, lw = .07, o = INK) => { c.beginPath(); pts(c); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = o; c.stroke(); } };
  const dot = (c, x, y, r, f, lw = 0) => blob(c, (k) => k.arc(x, y, r, 0, 7), f, lw);
  function paint() { /* the still part: border, field, plants */
    const c = bg.getContext("2d"), r = seed(77), w = W + 1.7, h = H + 1.7; c.setTransform(C * D, 0, 0, C * D, 0, 0); c.lineJoin = c.lineCap = "round";
    c.fillStyle = "#d8321f"; c.fillRect(0, 0, w, h);
    const edge = (n, put) => { for (let i = 0; i < n; i++) { c.save(); put(i); blob(c, (k) => { k.moveTo(-.46, .3); k.quadraticCurveTo(-.36, -.34, 0, -.36); k.quadraticCurveTo(.36, -.34, .46, .3); k.closePath(); }, i % 2 ? "#ffc61a" : "#fff3d6", .05); blob(c, (k) => { k.moveTo(-.2, .28); k.quadraticCurveTo(0, -.34, .2, .28); k.closePath(); }, i % 2 ? "#d8321f" : "#0b8a6f", .04); c.restore(); } };
    const nx = W + 1, ny = H + 1, sx = w / nx, sy = h / ny;
    edge(nx, (i) => c.translate((i + .5) * sx, .44)); edge(nx, (i) => { c.translate((i + .5) * sx, h - .44); c.rotate(Math.PI); });
    edge(ny, (i) => { c.translate(.44, (i + .5) * sy); c.rotate(-Math.PI / 2); }); edge(ny, (i) => { c.translate(w - .44, (i + .5) * sy); c.rotate(Math.PI / 2); });
    for (const [x, y] of [[.44, .44], [w - .44, .44], [.44, h - .44], [w - .44, h - .44]]) { blob(c, (k) => k.rect(x - .44, y - .44, .88, .88), "#1c1206", 0); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; dot(c, x + Math.cos(a) * .24, y + Math.sin(a) * .24, .1, "#ffc61a"); } dot(c, x, y, .13, "#d8321f"); }
    c.translate(.85, .85); const water = s && s.wrap;
    c.fillStyle = water ? "#35b3c4" : "#7cc13a"; c.fillRect(0, 0, W, H); c.fillStyle = water ? "#2ba6b8" : "#72b632"; for (let y = 0; y < H; y++) for (let x = y % 2; x < W; x += 2) c.fillRect(x, y, 1, 1);
    for (let i = 0; i < W * H / 5; i++) { const x = r() * (W - 1) + .5, y = r() * (H - 1) + .5, k = r(); c.save(); c.translate(x, y);
      if (water) { if (k < .14) { blob(c, (q) => { q.moveTo(0, 0); q.arc(0, 0, .42, .3, 5.9); q.closePath(); }, "#23905c", .05); if (k < .06) for (let a = 0; a < 6; a++) { c.save(); c.rotate(a * Math.PI / 3); blob(c, (q) => q.ellipse(0, -.17, .09, .17, 0, 0, 7), "#ffb3d1", .035); c.restore(); } } else blob(c, (q) => { q.moveTo(-.4, 0); q.quadraticCurveTo(-.2, -.16, 0, 0); q.quadraticCurveTo(.2, .16, .4, 0); }, null, .055, "rgba(255,255,255,.38)"); }
      else if (k < .72) blob(c, (q) => { for (const a of [-.17, 0, .17]) { q.moveTo(a * .5, .16); q.quadraticCurveTo(a, 0, a * 1.7, -.2); } }, null, .06, "#4b8f1e"); else { for (let a = 0; a < 5; a++) dot(c, Math.cos(a * 1.257) * .11, Math.sin(a * 1.257) * .11, .085, k < .86 ? "#fff3d6" : "#ff8fb8"); dot(c, 0, 0, .06, "#ffc61a"); }
      c.restore(); }
    blob(c, (k) => k.rect(0, 0, W, H), null, .12);
  }
  function fence(c, x, y) { for (const o of [.25, .75]) { blob(c, (k) => k.roundRect(x + o - .17, y + .03, .34, .94, .1), "#f1c24b", .065); blob(c, (k) => { k.moveTo(x + o - .16, y + .5); k.lineTo(x + o + .16, y + .5); }, null, .06); } blob(c, (k) => k.rect(x, y + .22, 1, .13), "#d8321f", .045); }
  const leaf = (c, x, y, a, l = .3) => { c.save(); c.translate(x, y); c.rotate(a); blob(c, (k) => { k.moveTo(0, 0); k.quadraticCurveTo(l * .5, -l * .45, l, 0); k.quadraticCurveTo(l * .5, l * .45, 0, 0); }, "#0b8a4a", .05); c.restore(); };
  const DRAW = {
    mango(c) { blob(c, (k) => { k.moveTo(.06, -.3); k.bezierCurveTo(.5, -.3, .48, .3, .06, .4); k.bezierCurveTo(-.34, .46, -.5, .04, -.26, -.14); k.bezierCurveTo(-.12, -.22, -.1, -.3, .06, -.3); }, "#ffb300", .075); blob(c, (k) => { k.moveTo(-.2, .06); k.quadraticCurveTo(-.24, .24, -.04, .27); }, null, .06, "#ff6a1a"); leaf(c, .05, -.29, -.5); },
    jackfruit(c) { blob(c, (k) => k.ellipse(0, .04, .4, .45, 0, 0, 7), "#a9c22e", .08); for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) if (x * x + y * y < 5.5) dot(c, x * .15 + (y % 2) * .06, y * .16 + .04, .042, "#4f6a0e"); blob(c, (k) => { k.moveTo(0, -.4); k.lineTo(.05, -.54); }, null, .09); leaf(c, .03, -.45, -.2, .28); },
    chilli(c) { blob(c, (k) => { k.moveTo(-.28, -.26); k.bezierCurveTo(-.36, .2, .1, .42, .44, .3); k.bezierCurveTo(.16, .22, .08, -.02, .02, -.28); k.closePath(); }, "#ec2a1c", .075); blob(c, (k) => { k.moveTo(-.33, -.24); k.quadraticCurveTo(-.13, -.44, .07, -.26); k.quadraticCurveTo(-.13, -.16, -.33, -.24); }, "#1d9a4a", .055); blob(c, (k) => { k.moveTo(-.13, -.34); k.lineTo(-.06, -.5); }, null, .075); },
    coconut(c) { dot(c, 0, .05, .4, "#3aa655", .08); blob(c, (k) => k.ellipse(0, -.14, .27, .13, 0, 0, 7), "#fff8ea", .06); blob(c, (k) => { k.moveTo(.04, -.14); k.lineTo(.2, -.52); k.lineTo(.36, -.52); }, null, .1, "#d8321f"); },
    lime(c) { dot(c, 0, 0, .37, "#c9e33a", .075); dot(c, 0, 0, .27, "#f3fbc0"); for (let i = 0; i < 6; i++) blob(c, (k) => { k.moveTo(0, 0); k.lineTo(Math.cos(i * 1.047) * .25, Math.sin(i * 1.047) * .25); }, null, .045, "#8fb31a"); },
  };
  function path(c, p) { c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); c.lineTo(p[p.length - 1][0], p[p.length - 1][1]); }
  function snake(c, t) {
    const [, A, B] = SKINS[sv.skin], near = (a, b, n) => { let d = a - b; if (s.wrap) { if (d > n / 2) d -= n; else if (d < -n / 2) d += n; } return d; };
    const u = [[s.snake[0][0] + .5, s.snake[0][1] + .5]], src = [...s.snake, s.tail || s.snake[s.snake.length - 1]];
    for (let i = 1; i < src.length; i++) u.push([u[i - 1][0] + near(src[i][0], src[i - 1][0], W), u[i - 1][1] + near(src[i][1], src[i - 1][1], H)]);
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], n = u.length, p = u.slice(); p[0] = mix(u[1], u[0], t); if (n > 2) p[n - 1] = mix(u[n - 1], u[n - 2], t);
    const d = L.DIR[s.dir], ang = Math.atan2(d[1], d[0]), hx = p[0][0], hy = p[0][1], hot = s.effect && s.effect.kind === "hot";
    const shifts = s.wrap ? [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]] : [[0, 0]];
    for (const [ox, oy] of shifts) { c.save(); c.translate(ox, oy); c.lineCap = c.lineJoin = "round";
      const st = (w, col, dash, off) => { c.beginPath(); path(c, p); c.setLineDash(dash || []); c.lineDashOffset = off || 0; c.lineWidth = w; c.strokeStyle = col; c.stroke(); c.setLineDash([]); };
      st(.86, INK); st(.7, A); c.lineCap = "butt"; st(.7, INK, [.07, .93], .6 - t); st(.62, B, [.32, .68], .47 - t); c.lineCap = "round"; st(.17, INK, [.001, .999], .31 - t); st(.09, A, [.001, .999], .31 - t);
      for (const l of lumps) { const i = Math.min(n - 1, l.i + t | 0); if (p[i]) { dot(c, p[i][0], p[i][1], .5, A, .08); dot(c, p[i][0], p[i][1], .24, B, .05); } }
      const q = p[n - 1], z = p[n - 2] || p[0], a = Math.atan2(q[1] - z[1], q[0] - z[0]); c.save(); c.translate(q[0], q[1]); c.rotate(a); blob(c, (k) => { k.moveTo(-.02, -.35); k.quadraticCurveTo(.4, -.26, .7, 0); k.quadraticCurveTo(.4, .26, -.02, .35); }, A, .08); c.restore();
      c.translate(hx, hy); c.rotate(ang); const f = s.food.find((o) => Math.abs(o.x + .5 - hx) + Math.abs(o.y + .5 - hy) < 2.4), open = f && !s.dead ? .3 : .02;
      if (!open || open < .1) if (T % 1700 < 420) blob(c, (k) => { k.moveTo(.5, 0); k.lineTo(.85, 0); k.lineTo(1.02, -.12); k.moveTo(.85, 0); k.lineTo(1.02, .12); }, null, .07, "#d8321f");
      blob(c, (k) => { k.moveTo(-.36, -.4); k.bezierCurveTo(.1, -.62, .56, -.46, .66, -open); k.lineTo(.2, 0); k.lineTo(.66, open); k.bezierCurveTo(.56, .46, .1, .62, -.36, .4); k.closePath(); }, hot ? "#ff5a36" : A, .09);
      blob(c, (k) => { k.moveTo(-.26, 0); k.quadraticCurveTo(-.05, -.16, .1, 0); k.quadraticCurveTo(-.05, .16, -.26, 0); }, B, .05);
      for (const m of [-1, 1]) { blob(c, (k) => k.ellipse(.16, m * .3, .22, .15, m * .25, 0, 7), "#fff", .065); if (s.dead && s.dead !== "time") blob(c, (k) => { k.moveTo(.09, m * .3 - .07); k.lineTo(.23, m * .3 + .07); k.moveTo(.23, m * .3 - .07); k.lineTo(.09, m * .3 + .07); }, null, .06); else dot(c, .2, m * .3, .085, INK); }
      c.restore(); }
  }
  function render(t) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0); g.setTransform(C * D, 0, 0, C * D, 0, 0); const j = Math.max(0, shake) * .3; g.translate(.85 + (Math.random() - .5) * j, .85 + (Math.random() - .5) * j); g.lineJoin = g.lineCap = "round";
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); s.walls.forEach((p) => fence(g, p[0], p[1]));
    for (const f of s.food) { const lim = L.FRUIT[f.kind].life; if (lim && f.life < 12 && T % 260 < 110) continue; const age = Math.min(1, (T - (f.t0 = f.t0 || T)) / 220), k = (.94 + Math.sin(T * .005 + f.x) * .05) * (f.kind === "jackfruit" ? 1.25 : 1.08) * (calm ? 1 : age * (2 - age)); g.save(); g.translate(f.x + .5, f.y + .5); blob(g, (q) => q.ellipse(0, .42, .32, .1, 0, 0, 7), "rgba(20,30,5,.25)", 0); g.scale(k, k); DRAW[f.kind](g); g.restore(); }
    snake(g, Math.min(1, t)); g.restore();
    for (const b of bits) { g.save(); g.translate(b.x, b.y); g.rotate(b.a); blob(g, (q) => q.ellipse(0, 0, .15, .09, 0, 0, 7), b.c, .035); g.restore(); }
    g.textAlign = "center"; g.font = '.86px "Lalezar",sans-serif'; for (const w of words) { g.globalAlpha = Math.min(1, w.l * 2.4); g.lineWidth = .2; g.strokeStyle = INK; const x = Math.max(1.4, Math.min(W - 1.4, w.x)); g.strokeText(w.t, x, w.y); g.fillStyle = "#fff3d6"; g.fillText(w.t, x, w.y); g.globalAlpha = 1; }
  }
  /* ---------- sound ---------- */
  let ac; const tone = (f, l, v = .1, d = 0, ty = "triangle", to) => { if (sv.mute || !on && !ending) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime + d, o = ac.createOscillator(), a = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + l); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + l); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + l); } catch (e) {} };
  /* ---------- play ---------- */
  const say = (t) => { const e = $("#toast"); e.textContent = t; e.classList.remove("on"); void e.offsetWidth; e.classList.add("on"); };
  function menu() {
    $("#modes").innerHTML = Object.keys(MODES).map((k) => `<button type="button" data-k="${k}" aria-pressed="${k === sv.mode}"><b>${MODES[k][0]}</b><em>${sv.best[k] ? "Best " + sv.best[k] : ""}</em><small>${MODES[k][1]}</small></button>`).join("");
    const b = top(), nx = SKINS.find((k) => k[3] > b); $("#skinTitle").textContent = SKINS[sv.skin][0] + (nx ? `. Score ${nx[3]} to unlock ${nx[0]}` : "");
    $("#skins").innerHTML = SKINS.map((k, i) => `<button type="button" data-i="${i}" class="${k[3] > b ? "lock" : ""}" aria-pressed="${i === sv.skin}" aria-label="${k[0]}${k[3] > b ? ", unlocks at " + k[3] : ""}" style="--a:${k[1]};--b:${k[2]}"></button>`).join("");
    $("#sound").textContent = sv.mute ? "Sound off" : "Sound on";
  }
  function hud() {
    $("#score").textContent = s.score; const b = sv.best[s.mode] || 0; $("#best").textContent = b ? s.score > b ? "New best!" : `Best ${b}` : MODES[s.mode][0];
    $("#info").textContent = s.mode === "rush" ? Math.ceil(Math.max(0, s.left)) + " seconds left" : s.mode === "bamboo" ? "Fence " + s.level : s.combo > 1 && s.since < 23 ? "×" + s.combo + " quick bites" : "";
    const e = $("#effect"); e.hidden = !s.effect; if (s.effect) { e.firstElementChild.textContent = EFFECT[s.effect.kind][0]; e.style.setProperty("--c", EFFECT[s.effect.kind][1]); e.lastElementChild.style.width = s.effect.left / s.effect.of * 100 + "%"; }
  }
  function idle() { s = L.create(sv.mode === "rush" ? "river" : sv.mode, W, H); if (!DEMO) return; let k = 9; const r = seed(k); for (let i = 0; i < 420 && !s.dead; i++) { L.turn(s, L.steer(s)); L.step(s, r); } s.food = [{ kind: "mango", x: 15, y: 4 }, { kind: "jackfruit", x: 4, y: 11, life: 99 }, { kind: "chilli", x: 17, y: 11, life: 99 }].filter((f) => !s.snake.some((p) => p[0] === f.x && p[1] === f.y)); }
  function start() { on = true; paused = false; ending = 0; document.body.classList.add("on"); $("#menu").hidden = true; $("#hud").hidden = false; $("#paused").hidden = true; size(); s = L.create(sv.mode, W, H); paint(); acc = 0; bits = []; words = []; lumps = []; hud(); cv.focus({ preventScroll: true }); scrollTo(0, 0); say("Go!"); tone(523, .12); tone(784, .2, .1, .12); }
  const WHY = { edge: "He ran into the hedge.", fence: "The bamboo did not move.", self: "He bit his own tail.", time: "The minute is over.", full: "Not one free square left. Perfect!", quit: "You called him home." };
  function over(why) {
    const m = s.mode, b = sv.best[m] || 0, before = top(), rec = s.score > b; if (rec) sv.best[m] = s.score; save(); on = false; ending = 1; if (why !== "time" && why !== "quit") { shake = calm ? 0 : 1; for (let i = 0; i < 16; i++) puff(s.snake[0], i % 2 ? SKINS[sv.skin][1] : "#4b8f1e"); tone(300, .5, .16, 0, "sawtooth", 60); } else [784, 659, 523].forEach((f, i) => tone(f, .2, .1, i * .13));
    const won = SKINS.filter((k) => k[3] > before && k[3] <= top()).map((k) => k[0]);
    setTimeout(() => { ending = 0; document.body.classList.remove("on"); $("#hud").hidden = true; $("#menu").hidden = false; const h = $("#title"); h.textContent = rec && s.score ? s.score + "! New best" : s.score + " points"; h.className = "over"; $("#lead").textContent = `${WHY[why]} ${s.eaten} ${s.eaten === 1 ? "fruit" : "fruits"} eaten.` + (won.length ? ` ${won.join(" and ")} can play now.` : ""); $("#play").textContent = "Play again"; menu(); size(); idle(); paint(); lumps = []; $("#play").focus({ preventScroll: true }); }, why === "quit" ? 0 : 1100);
  }
  const puff = (p, c) => bits.push({ x: p[0] + .5, y: p[1] + .5, vx: (Math.random() - .5) * 11, vy: (Math.random() - .7) * 9, a: Math.random() * 6, l: .7, c });
  function tick() {
    if (!on) L.turn(s, L.steer(s)); L.step(s); lumps = lumps.map((l) => ({ i: l.i + 1 })).filter((l) => l.i < s.snake.length - 1);
    for (const e of s.events) if (e.type === "eat") { lumps.push({ i: 1 }); for (let i = 0; i < 6; i++) puff([e.x, e.y], { mango: "#ffb300", jackfruit: "#a9c22e", chilli: "#ec2a1c", coconut: "#fff8ea", lime: "#c9e33a" }[e.kind]); if (on) { words.push({ x: e.x + .5, y: e.y, t: "+" + e.points, l: 1 }); tone(440 * Math.pow(1.122, e.combo), .12, .12, 0, "square"); tone(660 * Math.pow(1.122, e.combo), .16, .09, .07); if (e.kind !== "mango") say({ jackfruit: "Jackfruit!", chilli: "Hot!", coconut: "Ahh, cool", lime: "Shorter!" }[e.kind]); } } else if (on) { say("Fence " + e.level + ", +100"); [523, 659, 784].forEach((f, i) => tone(f, .2, .1, i * .1)); }
    if (on) { hud(); if (s.dead) over(s.dead); } else if (s.dead) { s = L.create(s.mode, W, H); lumps = []; }
  }
  function frame(t) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (t - last) / 1000); last = t; if (!paused) T = t; let k = 1;
    if (!paused && !ending && !(DEMO && !on) && !(calm && !on)) { if (on && s.mode === "rush") { const w = Math.ceil(s.left); s.left -= dt; if (s.left <= 0) { s.dead = "time"; over("time"); } else if (Math.ceil(s.left) !== w) { hud(); if (s.left < 5) tone(880, .07, .07); } } acc += dt * 1000; let d = L.delay(s); while (acc >= d && !s.dead) { acc -= d; tick(); d = L.delay(s); } k = s.dead ? 1 : acc / d; } else if (paused) k = acc / L.delay(s);
    if (!paused) { shake -= dt * 1.8; bits = bits.filter((b) => { b.l -= dt; b.vy += 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 6; return b.l > 0; }); words = words.filter((w) => { w.l -= dt * 1.1; w.y -= dt * 1.1; return w.l > 0; }); } render(k);
  }
  function pause(p) { if (!on || ending || p === paused) return; paused = p; $("#paused").hidden = !p; $("#pause").textContent = p ? "Carry on" : "Pause"; (p ? $("#resume") : cv).focus({ preventScroll: true }); }
  const KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };
  addEventListener("keydown", (e) => { const d = KEYS[e.key] || KEYS[e.key.toLowerCase()]; if (on && d && !e.metaKey && !e.ctrlKey) { e.preventDefault(); if (!paused) L.turn(s, d); } else if (on && (e.key === " " && document.activeElement.tagName !== "BUTTON" || e.key === "Escape" || e.key === "p")) { e.preventDefault(); pause(!paused); } });
  let p0 = null; cv.addEventListener("pointerdown", (e) => { p0 = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
  cv.addEventListener("pointermove", (e) => { if (!p0 || !on || paused) return; const x = e.clientX - p0[0], y = e.clientY - p0[1]; if (Math.max(Math.abs(x), Math.abs(y)) < 22) return; L.turn(s, Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up"); p0 = [e.clientX, e.clientY]; });
  ["pointerup", "pointercancel"].forEach((n) => cv.addEventListener(n, () => { p0 = null; }));
  $("#play").onclick = start; $("#pause").onclick = () => pause(!paused); $("#resume").onclick = () => pause(false); $("#quit").onclick = () => { if (!on || ending) return; paused = false; $("#paused").hidden = true; $("#pause").textContent = "Pause"; over("quit"); };
  $("#modes").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; sv.mode = b.dataset.k; save(); menu(); idle(); paint(); lumps = []; $(`#modes [data-k="${sv.mode}"]`).focus(); };
  $("#skins").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const k = SKINS[b.dataset.i]; if (k[3] > top()) { $("#skinTitle").textContent = `${k[0]} wakes up at ${k[3]} points in any game`; return; } sv.skin = +b.dataset.i; save(); menu(); $(`#skins [data-i="${sv.skin}"]`).focus(); };
  $("#sound").onclick = () => { sv.mute = !sv.mute; save(); menu(); };
  addEventListener("blur", () => pause(true)); document.addEventListener("visibilitychange", () => document.hidden && pause(true));
  addEventListener("resize", () => { if (on) { const w = W; size(); if (W !== w) { [W, H] = [H, W]; const a = innerWidth - 20, b = innerHeight - 118; C = Math.max(12, Math.floor(Math.min(a / (W + 1.7), b / (H + 1.7)))); for (const c of [cv, bg]) { c.width = Math.round((W + 1.7) * C * D); c.height = Math.round((H + 1.7) * C * D); } cv.style.width = (W + 1.7) * C + "px"; cv.style.height = (H + 1.7) * C + "px"; paint(); } } else { if (size()) idle(); paint(); } });
  for (const [k, t] of Object.entries(FRUIT)) { const li = document.createElement("li"), c = document.createElement("canvas"); c.width = c.height = 72; c.style.width = c.style.height = "36px"; const x = c.getContext("2d"); x.setTransform(58, 0, 0, 58, 36, 38); x.lineCap = x.lineJoin = "round"; DRAW[k](x); li.append(c, t); $("#fruit").append(li); }
  menu(); size(); idle(); paint(); window.__snake = { get s() { return s; }, get on() { return on; }, get paused() { return paused; } };
  requestAnimationFrame((t) => { last = T = t; frame(t); });
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();

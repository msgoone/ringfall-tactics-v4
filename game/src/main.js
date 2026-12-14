// BANNERLINE — turn-based tactics: capture 3 banners, each banner gives the
// holding squad +2 damage. 5 heroes, 4 classes (+cleric), 12 raiders max, 3 maps.
// Click a hero, click a blue tile to move, click a bracketed raider to preview,
// click it again to strike. Hold all 3 banners or defeat every raider to win.
import { COLS, ROWS, HERO_CLASSES, RAIDER_TYPES, HERO_SQUAD, MAPS, DRAFTS, TERRAIN_INFO } from './data.js';
import { roundRect, drawTerrainTile, drawBanner, drawUnit } from './art.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;
const BX = 14, BY = 118, TILE = 74;
const PX = 766, PW = 500;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = Number(params.get('seed') || 7);
function rng() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

let state;
let audioCtx = null;
let muted = false;
let particles = [];
let floaters = [];
let shake = 0;
let timeMs = 0;

function beep(freq, dur = 0.09, type = 'square', gain = 0.05) {
  if (muted || SHOT) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio is optional */ }
}

function makeUnit(side, kind, name, x, y, mods) {
  const base = side === 'hero' ? HERO_CLASSES[kind] : RAIDER_TYPES[kind];
  const u = {
    id: `${side}-${kind}-${x}-${y}-${Math.floor(rng() * 1e6)}`,
    side, kind, name, x, y,
    hp: base.hp + (side === 'hero' ? mods.hp : 0),
    maxHp: base.hp + (side === 'hero' ? mods.hp : 0),
    move: base.move + (side === 'hero' ? mods.move : 0),
    range: base.range,
    dmg: base.dmg + (side === 'hero' ? mods.dmg : 0),
    hit: base.hit + (side === 'hero' ? mods.hit : 0),
    color: base.color, dark: base.dark, label: base.label,
    gold: base.gold || 0,
    acted: false, moved: false, movedTiles: 0, flash: 0,
  };
  return u;
}

function newRun(mode) {
  return {
    mode, mapIndex: 0, turn: 1, gold: 0, kills: 0, captures: 0, flips: 0,
    mods: { dmg: 0, move: 0, hp: 0, hit: 0, banner: 2, goldMul: 1 },
    log: [], phase: 'hero', over: null, draft: null, startedAt: Date.now(),
  };
}

function loadMap(run, index) {
  const map = MAPS[index];
  const banners = [];
  const terrain = map.terrain.map((row, y) => [...row].map((code, x) => {
    if ('123'.includes(code)) banners.push({ x, y, letter: 'ABC'[Number(code) - 1], owner: 'none' });
    return code;
  }));
  const heroes = HERO_SQUAD.map((h, i) => makeUnit('hero', h.cls, h.name, map.heroes[i][0], map.heroes[i][1], run.mods));
  const raiders = map.raiders.map(([kind, x, y]) =>
    makeUnit('raider', kind, RAIDER_TYPES[kind].label, x, y, run.mods));
  return {
    ...run, mapIndex: index, mapName: map.name, terrain, banners,
    units: [...heroes, ...raiders], selectedId: heroes[0].id,
    previewId: null, hover: null, turn: 1, phase: 'hero', over: null, draft: null,
    log: [`${map.name}: capture the 3 banners or rout ${raiders.length} raiders.`],
  };
}

function unitAt(x, y) { return state.units.find(u => u.hp > 0 && u.x === x && u.y === y); }
function selected() { return state.units.find(u => u.id === state.selectedId); }
function alive(side) { return state.units.filter(u => u.side === side && u.hp > 0); }
function bannersHeld(side) { return state.banners.filter(b => b.owner === side).length; }
function bannerBuff(side) { return bannersHeld(side) * state.mods.banner; }
function terrainAt(x, y) { return state.terrain[y][x]; }
function passable(x, y, self) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  const code = terrainAt(x, y);
  if (code === 'W' || code === 'R') return false;
  const occ = unitAt(x, y);
  return !occ || occ === self;
}

// Breadth-first reachable tiles with path cost, for move wash and AI.
function reachable(unit) {
  const dist = new Map([[`${unit.x},${unit.y}`, 0]]);
  const queue = [[unit.x, unit.y]];
  while (queue.length) {
    const [x, y] = queue.shift();
    const d = dist.get(`${x},${y}`);
    if (d >= unit.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (!dist.has(key) && passable(nx, ny, unit)) { dist.set(key, d + 1); queue.push([nx, ny]); }
    }
  }
  dist.delete(`${unit.x},${unit.y}`);
  return dist;
}

function rangeOf(unit) {
  return unit.range + (unit.kind === 'archer' && terrainAt(unit.x, unit.y) === 'H' ? 1 : 0);
}
function manhattan(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
function inRange(attacker, target) { return manhattan(attacker, target) <= rangeOf(attacker); }

// Damage preview: every modifier named, so the player knows why.
function previewDamage(attacker, target) {
  const notes = [];
  let dmg = attacker.dmg;
  const buff = bannerBuff(attacker.side);
  if (buff) { dmg += buff; notes.push(`banners +${buff}`); }
  if (terrainAt(attacker.x, attacker.y) === 'H') { dmg += 1; notes.push('hill +1'); }
  if (attacker.kind === 'lancer' && attacker.movedTiles >= 3) { dmg += 3; notes.push('charge +3'); }
  const knightNear = state.units.some(u => u.side === target.side && u.kind === 'knight' && u.hp > 0 &&
    u !== target && manhattan(u, target) === 1);
  if (knightNear) { dmg = Math.max(1, dmg - 2); notes.push('shield wall -2'); }
  let hit = attacker.hit;
  if (terrainAt(target.x, target.y) === 'F') { hit -= 20; notes.push('forest cover -20%'); }
  hit = Math.max(30, Math.min(98, hit));
  return { dmg, hit, notes, kill: dmg >= target.hp };
}

function addLog(line) {
  state.log.unshift(line);
  state.log = state.log.slice(0, 6);
}
function floater(x, y, text, color) {
  floaters.push({ x: BX + x * TILE + TILE / 2, y: BY + y * TILE + 8, text, color, life: 1 });
}
function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x: BX + x * TILE + TILE / 2, y: BY + y * TILE + TILE / 2,
      vx: (rng() - 0.5) * 260, vy: -rng() * 220 - 40, life: 0.7 + rng() * 0.4, color,
    });
  }
}

function captureCheck(unit) {
  const banner = state.banners.find(b => b.x === unit.x && b.y === unit.y);
  if (!banner || banner.owner === unit.side) return;
  const flipped = banner.owner !== 'none';
  banner.owner = unit.side;
  if (unit.side === 'hero') state.captures++;
  if (flipped) state.flips++;
  floater(unit.x, unit.y, `BANNER ${banner.letter} ${unit.side === 'hero' ? 'YOURS' : 'LOST'} +${state.mods.banner} DMG`,
    unit.side === 'hero' ? '#7db8ff' : '#ff8a75');
  burst(unit.x, unit.y, unit.side === 'hero' ? '#2e7fe8' : '#e8452e', 22);
  addLog(`${unit.name} ${flipped ? 'flips' : 'captures'} Banner ${banner.letter}: ${unit.side} squad +${state.mods.banner} DMG (now +${bannerBuff(unit.side)}).`);
  beep(unit.side === 'hero' ? 880 : 220, 0.16, 'triangle', 0.08);
  checkEnd();
}

function checkEnd() {
  if (state.over) return;
  if (bannersHeld('hero') === 3) return endMap(true, 'ALL 3 BANNERS HELD');
  if (bannersHeld('raider') === 3) return endMap(false, 'RAIDERS HOLD ALL 3 BANNERS');
  if (alive('raider').length === 0) return endMap(true, 'RAIDER FORCE ROUTED');
  if (alive('hero').length === 0) return endMap(false, 'SQUAD WIPED OUT');
}

function rankFor() {
  const heroesLeft = alive('hero').length;
  if (state.turn <= 6 && heroesLeft >= 4) return 'S';
  if (state.turn <= 9 && heroesLeft >= 3) return 'A';
  if (heroesLeft >= 2) return 'B';
  return 'C';
}

function endMap(won, reason) {
  if (won && state.mapIndex < MAPS.length - 1) {
    const picks = [...DRAFTS].sort(() => rng() - 0.5).slice(0, 3);
    state.draft = { picks, reason, rank: rankFor() };
    state.phase = 'draft';
    addLog(`${reason} in ${state.turn} turns. Rank ${state.draft.rank}. Pick an upgrade.`);
  } else {
    state.over = { won, reason, rank: won ? rankFor() : '-' };
    state.phase = 'over';
    if (won) {
      try {
        const best = JSON.parse(localStorage.getItem('bannerline-best') || '{}');
        best.rank = state.over.rank; best.gold = state.gold;
        localStorage.setItem('bannerline-best', JSON.stringify(best));
      } catch (e) { /* storage optional */ }
    }
  }
  beep(won ? 1046 : 196, 0.3, 'triangle', 0.09);
}

function applyDraft(draft) {
  const m = state.mods;
  if (draft.id === 'blades') m.dmg += 1;
  if (draft.id === 'boots') m.move += 1;
  if (draft.id === 'plate') m.hp += 4;
  if (draft.id === 'banner') m.banner += 1;
  if (draft.id === 'aim') m.hit += 6;
  if (draft.id === 'purse') { state.gold += 120; m.goldMul = 2; }
  addLog(`Upgrade taken: ${draft.label}.`);
  const run = { ...state, draft: null };
  state = loadMap(run, state.mapIndex + 1);
  beep(784, 0.14, 'triangle', 0.08);
}

function strike(attacker, target) {
  const p = previewDamage(attacker, target);
  attacker.acted = true;
  state.previewId = null;
  if (rng() * 100 >= p.hit) {
    floater(target.x, target.y, terrainAt(target.x, target.y) === 'F' ? 'MISS — FOREST COVER' : 'MISS', '#ffffff');
    addLog(`${attacker.name} misses ${target.name} (${p.hit}% hit${p.notes.length ? ', ' + p.notes.join(', ') : ''}).`);
    beep(180, 0.08, 'sawtooth', 0.04);
    return;
  }
  hurt(attacker, target, p.dmg);
  if (attacker.kind === 'mage') {
    for (const other of alive('raider')) {
      if (other !== target && manhattan(other, target) === 1) hurt(attacker, other, 3, 'splash');
    }
  }
  checkEnd();
}

function hurt(attacker, target, dmg, tag = '') {
  target.hp -= dmg;
  target.flash = 1;
  shake = Math.max(shake, 4);
  floater(target.x, target.y, `-${dmg} HP${tag ? ' ' + tag.toUpperCase() : ''}`,
    target.side === 'raider' ? '#ffd94d' : '#ff8a75');
  burst(target.x, target.y, target.color, 10);
  beep(target.side === 'raider' ? 520 : 300, 0.09, 'square', 0.06);
  if (target.hp <= 0) {
    target.hp = 0;
    if (target.side === 'raider') {
      const pay = target.gold * state.mods.goldMul;
      state.gold += pay;
      state.kills++;
      floater(target.x, target.y, `+${pay} GOLD`, '#f2c230');
      addLog(`${attacker.name} drops ${target.name}. +${pay} gold.`);
    } else {
      addLog(`${target.name} is down! ${alive('hero').length} heroes standing.`);
    }
    burst(target.x, target.y, '#ffffff', 24);
  } else {
    addLog(`${attacker.name} hits ${target.name} for ${dmg}. ${target.name} at ${target.hp}/${target.maxHp} HP.`);
  }
}

function heal(cleric, ally) {
  const amount = Math.min(7, ally.maxHp - ally.hp);
  ally.hp += amount;
  cleric.acted = true;
  floater(ally.x, ally.y, `+${amount} HP MEND`, '#8dff9a');
  burst(ally.x, ally.y, '#f2c230', 16);
  addLog(`${cleric.name} mends ${ally.name} for ${amount} HP.`);
  beep(988, 0.14, 'sine', 0.07);
}

function moveUnit(unit, x, y, cost) {
  unit.x = x; unit.y = y;
  unit.moved = true;
  unit.movedTiles = cost;
  beep(440, 0.05, 'square', 0.03);
  captureCheck(unit);
}

// Raider AI: hunt the nearest hero, or steal a banner if it is closer.
function raiderTurn(unit) {
  if (unit.hp <= 0 || state.over) return;
  const heroes = alive('hero');
  if (!heroes.length) return;
  let goal = heroes.sort((a, b) => manhattan(unit, a) - manhattan(unit, b))[0];
  const stealable = state.banners.filter(b => b.owner !== 'raider')
    .sort((a, b) => manhattan(unit, a) - manhattan(unit, b))[0];
  if (stealable && manhattan(unit, stealable) < manhattan(unit, goal) - 1) goal = stealable;
  const reach = reachable(unit);
  let best = [unit.x, unit.y], bestScore = Infinity;
  for (const [key, cost] of [...reach, [`${unit.x},${unit.y}`, 0]]) {
    const [x, y] = key.split(',').map(Number);
    const d = Math.abs(x - goal.x) + Math.abs(y - goal.y);
    const onBanner = state.banners.some(b => b.x === x && b.y === y && b.owner !== 'raider') ? -3 : 0;
    const score = d + onBanner + cost * 0.01;
    if (score < bestScore) { bestScore = score; best = [x, y, cost]; }
  }
  if (best[0] !== unit.x || best[1] !== unit.y) moveUnit(unit, best[0], best[1], best[2] || 0);
  if (state.over) return;
  const targets = alive('hero').filter(h => inRange(unit, h))
    .sort((a, b) => a.hp - b.hp);
  if (targets.length) strike(unit, targets[0]);
  unit.acted = true;
}

function endHeroPhase() {
  if (state.phase !== 'hero' || state.over) return;
  state.phase = 'raider';
  state.previewId = null;
  addLog(`Turn ${state.turn}: raiders move. Banners you ${bannersHeld('hero')} — raiders ${bannersHeld('raider')}.`);
  const raiders = alive('raider');
  raiders.forEach((r, i) => {
    setTimeout(() => {
      raiderTurn(r);
      if (i === raiders.length - 1 && !state.over && state.phase === 'raider') {
        state.turn++;
        state.phase = 'hero';
        for (const u of state.units) { u.acted = false; u.moved = false; u.movedTiles = 0; }
        const next = alive('hero').find(h => !h.acted);
        if (next) state.selectedId = next.id;
        addLog(`Turn ${state.turn}: your move. Squad damage bonus +${bannerBuff('hero')} from banners.`);
        beep(660, 0.1, 'triangle', 0.06);
      }
    }, SHOT ? 0 : 260 * (i + 1));
  });
  if (!raiders.length) checkEnd();
}

// Greedy hero AI, used by the ?sim= fuzz harness only.
function heroAutoTurn(unit) {
  if (unit.hp <= 0 || state.over) return;
  const raiders = alive('raider');
  if (!raiders.length) return;
  if (unit.kind === 'cleric') {
    const hurtAlly = alive('hero').filter(h => h.hp < h.maxHp - 3 && manhattan(unit, h) <= 2)[0];
    if (hurtAlly) { heal(unit, hurtAlly); return; }
  }
  let goal = raiders.sort((a, b) => manhattan(unit, a) - manhattan(unit, b))[0];
  const free = state.banners.filter(b => b.owner !== 'hero')
    .sort((a, b) => manhattan(unit, a) - manhattan(unit, b))[0];
  if (free && manhattan(unit, free) <= unit.move) goal = free;
  const reach = reachable(unit);
  let best = [unit.x, unit.y, 0], bestScore = Infinity;
  for (const [key, cost] of [...reach, [`${unit.x},${unit.y}`, 0]]) {
    const [x, y] = key.split(',').map(Number);
    const d = Math.abs(x - goal.x) + Math.abs(y - goal.y);
    const onBanner = state.banners.some(b => b.x === x && b.y === y && b.owner !== 'hero') ? -4 : 0;
    const score = d + onBanner + cost * 0.01;
    if (score < bestScore) { bestScore = score; best = [x, y, cost]; }
  }
  if (best[0] !== unit.x || best[1] !== unit.y) moveUnit(unit, best[0], best[1], best[2]);
  if (state.over) return;
  const targets = alive('raider').filter(r => inRange(unit, r)).sort((a, b) => a.hp - b.hp);
  if (targets.length) strike(unit, targets[0]);
  unit.acted = true;
}

// ---------- rendering ----------
function text(str, x, y, size, color, align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function pill(x, y, label, value, accent) {
  const w = 104;
  ctx.fillStyle = '#1d2338';
  roundRect(ctx, x, y, w, 34, 8); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
  text(label, x + w / 2, y + 10, 10, '#9fb2d8', 'center', 700);
  text(value, x + w / 2, y + 25, 16, '#ffffff', 'center', 900);
  return w;
}

function drawTopBar() {
  ctx.fillStyle = '#141a2e';
  ctx.fillRect(0, 0, W, 112);
  text('BANNERLINE', 16, 24, 30, '#ffd94d', 'left', 900);
  text('capture 3 banners · 5 heroes · 12 raiders · 3 maps', 232, 26, 15, '#c8d4f2', 'left', 700);
  const items = [
    ['MAP', `${state.mapIndex + 1}/3`, '#5d7bb8'],
    ['TURN', String(state.turn), '#5d7bb8'],
    ['BANNERS', `${bannersHeld('hero')}/3`, '#2e7fe8'],
    ['SQUAD DMG', `+${bannerBuff('hero')}`, '#2e7fe8'],
    ['HEROES', `${alive('hero').length}/5`, '#43c94f'],
    ['RAIDERS', String(alive('raider').length), '#e8452e'],
    ['GOLD', String(state.gold), '#f2c230'],
  ];
  let x = 14;
  for (const [label, value, accent] of items) x += pill(x, 42, label, value, accent) + 6;
  // twist banner strip over the board
  ctx.fillStyle = '#f2c230';
  roundRect(ctx, BX, 82, COLS * TILE, 28, 7); ctx.fill();
  text('CAPTURE A BANNER = +2 DAMAGE FOR YOUR WHOLE SQUAD · HOLD ALL 3 TO WIN',
    BX + COLS * TILE / 2, 97, 16, '#3a2a05', 'center', 900);
  drawTurnOrder();
}

function drawTurnOrder() {
  const x = PX, y = 8;
  ctx.fillStyle = '#1d2338';
  roundRect(ctx, x, y, PW, 102, 10); ctx.fill();
  ctx.strokeStyle = '#3a4670'; ctx.lineWidth = 2; ctx.stroke();
  text('TURN ORDER', x + 14, y + 16, 13, '#9fb2d8', 'left', 800);
  text(state.phase === 'hero' ? 'YOUR MOVE' : state.phase === 'raider' ? 'RAIDERS MOVING' : state.phase.toUpperCase(),
    x + PW - 14, y + 16, 13, state.phase === 'hero' ? '#8dff9a' : '#ff8a75', 'right', 900);
  const order = [...alive('hero'), ...alive('raider')];
  order.slice(0, 12).forEach((u, i) => {
    const cx = x + 30 + i * 40, cy = y + 56;
    ctx.fillStyle = u.side === 'hero' ? '#23406e' : '#5e241c';
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill();
    if (u.id === state.selectedId) {
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.stroke();
    }
    drawUnit(ctx, u.kind, u.color, u.dark, cx, cy + 2, 30, u.side === 'hero' ? 1 : -1, 0);
    text(String(u.hp), cx, cy + 30, 11, u.acted ? '#6b7694' : '#ffffff', 'center', 900);
  });
}

function drawBoard() {
  const sel = selected();
  const reach = sel && sel.side === 'hero' && !sel.moved && !sel.acted && state.phase === 'hero'
    ? reachable(sel) : new Map();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = BX + x * TILE, py = BY + y * TILE;
      const code = terrainAt(x, y);
      drawTerrainTile(ctx, '123'.includes(code) ? '.' : code, px, py, TILE, (x + y) % 2 === 0);
      if (reach.has(`${x},${y}`)) {
        ctx.fillStyle = 'rgba(46,127,232,0.38)';
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 5, 0, Math.PI * 2); ctx.fill();
      }
      if (state.hover && state.hover.x === x && state.hover.y === y) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
      }
    }
  }
  for (const b of state.banners) {
    drawBanner(ctx, BX + b.x * TILE, BY + b.y * TILE, TILE, b.owner, b.letter, timeMs / 280 + b.x);
  }
  // enemy intent markers: red arrow + damage over raiders that can hit a hero next turn
  for (const r of alive('raider')) {
    const canHit = alive('hero').some(h => manhattan(r, h) <= r.move + r.range);
    if (!canHit) continue;
    const cx = BX + r.x * TILE + TILE - 13, cy = BY + r.y * TILE + 12;
    ctx.fillStyle = '#e8452e';
    ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
    text('!', cx, cy + 1, 15, '#ffffff', 'center', 900);
  }
  const sorted = [...state.units].filter(u => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const cx = BX + u.x * TILE + TILE / 2;
    const cy = BY + u.y * TILE + TILE / 2 + 4;
    if (u.id === state.selectedId) {
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 26, 30, 11, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const bob = SHOT ? 0 : Math.sin(timeMs / 420 + u.x * 1.7 + u.y) * 1.6;
    drawUnit(ctx, u.kind, u.color, u.dark, cx, cy, 62, u.side === 'hero' ? 1 : -1, bob);
    if (u.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${u.flash * 0.55})`;
      ctx.beginPath(); ctx.arc(cx, cy - 4, 30, 0, Math.PI * 2); ctx.fill();
      u.flash = Math.max(0, u.flash - 0.06);
    }
    // HP bar + number badge
    const bw = 52, bx = cx - bw / 2, by = BY + u.y * TILE + TILE - 13;
    ctx.fillStyle = 'rgba(10,12,20,0.75)';
    roundRect(ctx, bx - 2, by - 2, bw + 4, 12, 5); ctx.fill();
    ctx.fillStyle = u.side === 'hero' ? '#43c94f' : '#e8452e';
    roundRect(ctx, bx, by, bw * Math.max(0, u.hp / u.maxHp), 8, 4); ctx.fill();
    ctx.fillStyle = '#141a2e';
    ctx.beginPath(); ctx.arc(BX + u.x * TILE + 13, BY + u.y * TILE + 13, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? '#7db8ff' : '#ff8a75'; ctx.lineWidth = 2; ctx.stroke();
    text(String(u.hp), BX + u.x * TILE + 13, BY + u.y * TILE + 14, 13, '#ffffff', 'center', 900);
    if (u.side === 'hero' && u.acted) {
      text('DONE', cx, BY + u.y * TILE + 12, 11, 'rgba(255,255,255,0.75)', 'center', 900);
    }
    // red brackets on raiders the selected hero can strike now
    if (sel && u.side === 'raider' && state.phase === 'hero' && !sel.acted && inRange(sel, u)) {
      const px = BX + u.x * TILE, py = BY + u.y * TILE, L = 16;
      ctx.strokeStyle = state.previewId === u.id ? '#ffd94d' : '#ff3b30';
      ctx.lineWidth = 5;
      for (const [cx2, cy2, dx, dy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1],
        [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx2 + dx * L, cy2); ctx.lineTo(cx2, cy2); ctx.lineTo(cx2, cy2 + dy * L);
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = '#0c0f1a'; ctx.lineWidth = 4;
  ctx.strokeRect(BX - 2, BY - 2, COLS * TILE + 4, ROWS * TILE + 4);
}

function drawPanel() {
  const x = PX, y = BY;
  ctx.fillStyle = '#1a2036';
  roundRect(ctx, x, y, PW, ROWS * TILE, 12); ctx.fill();
  ctx.strokeStyle = '#3a4670'; ctx.lineWidth = 2; ctx.stroke();
  const sel = selected();
  const previewTarget = state.units.find(u => u.id === state.previewId && u.hp > 0);
  let cy = y + 16;
  if (previewTarget && sel) {
    const p = previewDamage(sel, previewTarget);
    ctx.fillStyle = '#4a2c14';
    roundRect(ctx, x + 12, cy, PW - 24, 118, 10); ctx.fill();
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 3; ctx.stroke();
    text(`${sel.name} ${sel.label}  →  ${previewTarget.name}`, x + 26, cy + 22, 20, '#ffffff', 'left', 900);
    text(`${p.dmg} DMG`, x + 26, cy + 56, 34, '#ffd94d', 'left', 900);
    text(`${p.hit}% HIT`, x + 190, cy + 56, 34, '#ffffff', 'left', 900);
    text(p.kill ? 'KILL!' : `${previewTarget.hp} → ${previewTarget.hp - p.dmg} HP`,
      x + PW - 26, cy + 56, 26, p.kill ? '#ff8a75' : '#c8d4f2', 'right', 900);
    text(p.notes.length ? p.notes.join(' · ') : 'clean shot, no modifiers', x + 26, cy + 88, 15, '#f2d8a7', 'left', 700);
    text('CLICK THE RAIDER AGAIN TO STRIKE', x + 26, cy + 108, 13, '#ffd94d', 'left', 900);
    cy += 130;
  } else if (sel) {
    ctx.fillStyle = '#232c4d';
    roundRect(ctx, x + 12, cy, PW - 24, 118, 10); ctx.fill();
    ctx.strokeStyle = sel.color; ctx.lineWidth = 3; ctx.stroke();
    drawUnit(ctx, sel.kind, sel.color, sel.dark, x + 52, cy + 58, 74, 1, 0);
    text(`${sel.name} · ${sel.label}`, x + 100, cy + 24, 22, '#ffffff', 'left', 900);
    text(`HP ${sel.hp}/${sel.maxHp}   MOVE ${sel.move}   RANGE ${rangeOf(sel)}   DMG ${sel.dmg + bannerBuff('hero')}`,
      x + 100, cy + 52, 17, '#c8d4f2', 'left', 800);
    text(HERO_CLASSES[sel.kind].ability, x + 100, cy + 78, 14, '#9fb2d8', 'left', 700);
    text(sel.acted ? 'DONE — pick another hero or END TURN'
      : sel.moved ? 'Now click a bracketed raider to preview a strike'
      : 'Click a blue tile to move · capture banners',
      x + 100, cy + 102, 14, '#ffd94d', 'left', 800);
    cy += 130;
  }
  // banner ledger: the living counted system
  text('BANNER LEDGER', x + 16, cy + 8, 14, '#9fb2d8', 'left', 900);
  state.banners.forEach((b, i) => {
    const bx = x + 16 + i * 162;
    ctx.fillStyle = b.owner === 'hero' ? '#23406e' : b.owner === 'raider' ? '#5e241c' : '#262c44';
    roundRect(ctx, bx, cy + 20, 150, 52, 9); ctx.fill();
    ctx.strokeStyle = b.owner === 'hero' ? '#2e7fe8' : b.owner === 'raider' ? '#e8452e' : '#5d6577';
    ctx.lineWidth = 2; ctx.stroke();
    text(`BANNER ${b.letter}`, bx + 75, cy + 36, 15, '#ffffff', 'center', 900);
    text(b.owner === 'hero' ? `YOURS +${state.mods.banner} DMG` : b.owner === 'raider' ? 'RAIDERS +2 DMG' : 'UNCLAIMED',
      bx + 75, cy + 58, 13, b.owner === 'hero' ? '#7db8ff' : b.owner === 'raider' ? '#ff8a75' : '#9aa3b5', 'center', 800);
  });
  cy += 86;
  text(`captures ${state.captures} · flips ${state.flips} · kills ${state.kills} · gold ${state.gold}`,
    x + 16, cy + 4, 14, '#c8d4f2', 'left', 700);
  cy += 22;
  // terrain legend
  text('TERRAIN', x + 16, cy + 8, 14, '#9fb2d8', 'left', 900);
  const legend = [['F', 'FOREST cover -20%'], ['H', 'HILL +1 DMG'], ['W', 'WALL blocks'], ['R', 'RIVER / BRIDGE']];
  legend.forEach(([code, label], i) => {
    const lx = x + 16 + (i % 2) * 244, ly = cy + 20 + Math.floor(i / 2) * 44;
    drawTerrainTile(ctx, code, lx, ly, 38, i % 2 === 0);
    text(label, lx + 48, ly + 20, 15, '#e6ecfa', 'left', 800);
  });
  cy += 118;
  // battle log
  text('BATTLE LOG', x + 16, cy + 8, 14, '#9fb2d8', 'left', 900);
  state.log.slice(0, 4).forEach((line, i) => {
    text(line.length > 62 ? line.slice(0, 62) + '…' : line, x + 16, cy + 30 + i * 21, 13.5, '#c8d4f2', 'left', 600);
  });
  // END TURN button
  const by = y + ROWS * TILE - 62;
  ctx.fillStyle = state.phase === 'hero' ? '#e8452e' : '#4a5068';
  roundRect(ctx, x + 12, by, PW - 24, 50, 10); ctx.fill();
  text(state.phase === 'hero' ? 'END TURN  (SPACE)' : state.phase === 'raider' ? 'RAIDERS MOVING…' : 'MAP CLEARED', x + PW / 2, by + 26, 22, '#ffffff', 'center', 900);
}

function drawBottomBar() {
  const y = BY + ROWS * TILE + 10;
  ctx.fillStyle = '#141a2e';
  roundRect(ctx, BX, y, COLS * TILE, 52, 10); ctx.fill();
  text('CLICK hero → blue tile moves → bracketed raider previews → click again strikes',
    BX + 16, y + 17, 15, '#e6ecfa', 'left', 800);
  text('TAB next hero · SPACE end turn · R restart · M mute · red ! = raider can reach you',
    BX + 16, y + 38, 13.5, '#9fb2d8', 'left', 700);
  const modes = [['CAMPAIGN', 'campaign'], ['DAILY', 'daily'], ['SKIRMISH', 'skirmish']];
  modes.forEach(([label, mode], i) => {
    const mx = PX + i * 168;
    ctx.fillStyle = state.mode === mode ? '#2e7fe8' : '#232c4d';
    roundRect(ctx, mx, y, 156, 52, 10); ctx.fill();
    text(label, mx + 78, y + 27, 17, '#ffffff', 'center', 900);
  });
}

function drawOverlay() {
  if (state.draft) {
    ctx.fillStyle = 'rgba(8,10,18,0.78)';
    ctx.fillRect(0, 0, W, H);
    text(state.draft.reason, W / 2, 150, 44, '#ffd94d', 'center', 900);
    text(`MAP ${state.mapIndex + 1} CLEARED · RANK ${state.draft.rank} · TURN ${state.turn} · GOLD ${state.gold}`,
      W / 2, 198, 22, '#ffffff', 'center', 800);
    text('PICK 1 UPGRADE FOR THE NEXT MAP', W / 2, 240, 19, '#9fb2d8', 'center', 800);
    state.draft.picks.forEach((d, i) => {
      const x = 190 + i * 310, y = 290;
      ctx.fillStyle = '#232c4d';
      roundRect(ctx, x, y, 280, 190, 14); ctx.fill();
      ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 3; ctx.stroke();
      text(d.label, x + 140, y + 52, 30, '#ffd94d', 'center', 900);
      text(d.desc, x + 140, y + 104, 16, '#e6ecfa', 'center', 700);
      text(`PRESS ${i + 1} OR CLICK`, x + 140, y + 152, 14, '#9fb2d8', 'center', 800);
    });
  } else if (state.over) {
    ctx.fillStyle = 'rgba(8,10,18,0.78)';
    ctx.fillRect(0, 0, W, H);
    text(state.over.won ? 'BANNERLINE HELD!' : 'THE BANNERS FALL', W / 2, 230, 56,
      state.over.won ? '#ffd94d' : '#ff8a75', 'center', 900);
    text(state.over.reason, W / 2, 292, 26, '#ffffff', 'center', 800);
    text(`rank ${state.over.rank} · turns ${state.turn} · kills ${state.kills} · captures ${state.captures} · flips ${state.flips} · gold ${state.gold}`,
      W / 2, 340, 21, '#c8d4f2', 'center', 700);
    ctx.fillStyle = '#2e7fe8';
    roundRect(ctx, W / 2 - 160, 400, 320, 62, 12); ctx.fill();
    text('PLAY AGAIN  (R)', W / 2, 432, 24, '#ffffff', 'center', 900);
  }
}

function drawFx() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
  for (const f of floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,12,20,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function render(now) {
  if (!state) return;
  timeMs = now || 0;
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  if (shake > 0.2) {
    ctx.translate((rng() - 0.5) * shake, (rng() - 0.5) * shake);
    shake *= 0.85;
  }
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#171e36');
  grad.addColorStop(1, '#0e1222');
  ctx.fillStyle = grad;
  ctx.fillRect(-10, -10, W + 20, H + 20);
  drawTopBar();
  drawBoard();
  drawPanel();
  drawBottomBar();
  drawFx();
  drawOverlay();
  document.getElementById('status').textContent =
    `Turn ${state.turn}. Banners held ${bannersHeld('hero')} of 3. Raiders left ${alive('raider').length}.`;
}

function tick(now) {
  const dt = 1 / 60;
  particles = particles.filter(p => (p.life -= dt) > 0);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; }
  floaters = floaters.filter(f => (f.life -= dt * 0.55) > 0);
  for (const f of floaters) f.y -= 34 * dt;
  render(now);
  if (!SHOT) requestAnimationFrame(tick);
}

function resize() {
  canvas.width = Math.min(window.innerWidth, 1600);
  canvas.height = Math.round(canvas.width * H / W);
  if (canvas.height > window.innerHeight) {
    canvas.height = window.innerHeight;
    canvas.width = Math.round(canvas.height * W / H);
  }
  render(performance.now());
}
window.addEventListener('resize', resize);

// ---------- input ----------
function toGame(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height };
}
function tileAtPoint(p) {
  const x = Math.floor((p.x - BX) / TILE), y = Math.floor((p.y - BY) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

canvas.addEventListener('pointermove', ev => {
  const t = tileAtPoint(toGame(ev));
  state.hover = t;
  if (t && state.phase === 'hero') {
    const sel = selected();
    const occ = unitAt(t.x, t.y);
    if (sel && occ && occ.side === 'raider' && !sel.acted && inRange(sel, occ)) state.previewId = occ.id;
  }
});

canvas.addEventListener('pointerdown', ev => {
  const p = toGame(ev);
  if (state.draft) {
    state.draft.picks.forEach((d, i) => {
      const x = 190 + i * 310;
      if (p.x >= x && p.x <= x + 280 && p.y >= 290 && p.y <= 480) applyDraft(d);
    });
    return;
  }
  if (state.over) {
    if (p.x >= W / 2 - 160 && p.x <= W / 2 + 160 && p.y >= 400 && p.y <= 462) startRun(state.mode);
    return;
  }
  const bottomY = BY + ROWS * TILE + 10;
  if (p.y >= bottomY && p.y <= bottomY + 52 && p.x >= PX) {
    const modes = ['campaign', 'daily', 'skirmish'];
    const i = Math.floor((p.x - PX) / 168);
    if (modes[i]) startRun(modes[i]);
    return;
  }
  const endY = BY + ROWS * TILE - 62;
  if (p.x >= PX + 12 && p.x <= PX + PW - 12 && p.y >= endY && p.y <= endY + 50) { endHeroPhase(); return; }
  if (state.phase !== 'hero') return;
  const t = tileAtPoint(p);
  if (!t) return;
  const occ = unitAt(t.x, t.y);
  const sel = selected();
  if (occ && occ.side === 'hero') {
    if (sel && sel.kind === 'cleric' && occ !== sel && !sel.acted &&
        manhattan(sel, occ) <= 2 && occ.hp < occ.maxHp) { heal(sel, occ); return; }
    state.selectedId = occ.id;
    state.previewId = null;
    beep(700, 0.05, 'square', 0.04);
    return;
  }
  if (!sel || sel.acted) return;
  if (occ && occ.side === 'raider') {
    if (!inRange(sel, occ)) { addLog(`${occ.name} is out of ${sel.name}'s range ${rangeOf(sel)}.`); return; }
    if (state.previewId === occ.id) strike(sel, occ);
    else { state.previewId = occ.id; beep(560, 0.05, 'square', 0.04); }
    return;
  }
  if (!sel.moved) {
    const reach = reachable(sel);
    const cost = reach.get(`${t.x},${t.y}`);
    if (cost !== undefined) {
      moveUnit(sel, t.x, t.y, cost);
      state.previewId = null;
    }
  }
});

window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { muted = !muted; return; }
  if (k === 'r') { startRun(state.mode); return; }
  if (state.draft && ['1', '2', '3'].includes(k)) { applyDraft(state.draft.picks[Number(k) - 1]); return; }
  if (k === ' ' || k === 'enter') { ev.preventDefault(); endHeroPhase(); return; }
  if (k === 'tab') {
    ev.preventDefault();
    const heroes = alive('hero');
    const i = heroes.findIndex(h => h.id === state.selectedId);
    const next = heroes[(i + 1) % heroes.length];
    if (next) { state.selectedId = next.id; state.previewId = null; }
  }
});

function startRun(mode) {
  seed = mode === 'daily' ? 20261214 : mode === 'skirmish' ? Math.floor(Math.random() * 1e9) : 7;
  state = loadMap(newRun(mode), mode === 'skirmish' ? Math.floor(rng() * MAPS.length) : 0);
  particles = []; floaters = [];
  render(performance.now());
}

// ---------- screenshot staging: real mid-fight states, not menus ----------
function stageShot(name) {
  seed = 42;
  state = loadMap(newRun('campaign'), 1);
  state.turn = 5;
  state.gold = 170;
  state.kills = 3;
  state.captures = 2;
  state.flips = 1;
  const byKind = k => state.units.find(u => u.side === 'hero' && u.kind === k);
  const place = (u, x, y, hp) => { u.x = x; u.y = y; if (hp) u.hp = hp; };
  place(byKind('knight'), 3, 2, 19);
  place(byKind('lancer'), 3, 4, 15);
  place(byKind('archer'), 2, 3, 14);
  place(byKind('mage'), 1, 5, 11);
  place(byKind('cleric'), 2, 5, 15);
  const raiders = alive('raider');
  const spots = [[6, 2, 13], [7, 3, 18], [6, 4, 9], [8, 2, 11], [7, 5, 12],
    [9, 1, 12], [8, 6, 13], [6, 6, 8], [9, 4, 16], [5, 3, 7]];
  raiders.forEach((r, i) => { if (spots[i]) place(r, spots[i][0], spots[i][1], spots[i][2]); });
  state.banners[0].owner = 'hero';
  state.banners[1].owner = 'hero';
  state.banners[2].owner = 'raider';
  state.log = [
    'PIA flips Banner B: hero squad +2 DMG (now +4).',
    'WREN hits BRUTE for 10. BRUTE at 8/18 HP.',
    'Turn 5: your move. Squad damage bonus +4 from banners.',
  ];
  if (name === 'hero') {
    state.selectedId = byKind('knight').id;
  } else if (name === 'preview') {
    const archer = byKind('archer');
    archer.moved = true;
    state.selectedId = archer.id;
    const target = raiders.find(r => r.x === 5 && r.y === 3) || raiders[0];
    state.previewId = target.id;
    state.hover = { x: target.x, y: target.y };
  } else if (name === 'banner') {
    const lancer = byKind('lancer');
    place(lancer, 4, 4, 15);
    state.banners[1].owner = 'hero';
    state.selectedId = lancer.id;
    floater(4, 4, 'BANNER B CAPTURED +2 DMG', '#7db8ff');
    burst(4, 4, '#2e7fe8', 26);
    burst(4, 2, '#f2c230', 16);
  } else if (name === 'draft') {
    state.draft = { picks: [DRAFTS[0], DRAFTS[3], DRAFTS[1]], reason: 'ALL 3 BANNERS HELD', rank: 'S' };
    state.phase = 'draft';
  }
  render(0);
}

// ---------- fuzz harness: ?sim=100 plays greedy heroes vs raider AI ----------
function runSim(n) {
  let wins = 0, losses = 0, stuck = 0, captures = 0, kills = 0, turns = 0;
  for (let i = 0; i < n; i++) {
    seed = 1000 + i * 37;
    state = loadMap(newRun('campaign'), i % MAPS.length);
    let guard = 0;
    while (!state.over && !state.draft && guard++ < 60) {
      for (const h of alive('hero')) heroAutoTurn(h);
      if (state.over || state.draft) break;
      for (const r of alive('raider')) raiderTurn(r);
      if (state.over || state.draft) break;
      state.turn++;
      for (const u of state.units) { u.acted = false; u.moved = false; u.movedTiles = 0; }
    }
    if (state.draft || (state.over && state.over.won)) wins++;
    else if (state.over) losses++;
    else stuck++;
    captures += state.captures;
    kills += state.kills;
    turns += state.turn;
  }
  const result = { n, wins, losses, stuck, captures, kills, avgTurns: +(turns / n).toFixed(1) };
  window.__sim = result;
  document.title = `SIM ${JSON.stringify(result)}`;
  document.getElementById('status').textContent = `SIM ${JSON.stringify(result)}`;
  render(0);
  text(`SIM ${JSON.stringify(result)}`, 16, 700, 16, '#ffffff');
}

// ---------- boot ----------
resize();
if (params.get('sim')) {
  runSim(Number(params.get('sim')) || 100);
} else if (SHOT) {
  stageShot(SHOT);
} else {
  startRun('campaign');
  requestAnimationFrame(tick);
}

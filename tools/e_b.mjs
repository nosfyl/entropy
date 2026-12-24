// The rules of %entropy, in JavaScript. The ship runs desk/lib/entropy.hoon; this copy exists to
// balance the game (sim.mjs) and to check the Hoon against (parity.mjs). Change both together.
export const SHIPS = ['comet', 'moon', 'planet', 'star', 'galaxy'];
export const CODE = ['hoon', 'nock', 'jet', 'desk', 'scry', 'pill', 'kelvin', 'loom'];
export const BASE = { comet: 1, moon: 1, planet: 3, star: 2, galaxy: 5, packet: 2, kelvin: 1, pill: 1, desk: 1, hoon: 2, scry: 2, nock: 1, void: 0, loom: 0, sigil: 3, jet: 2, senate: 0, breach: 0 };
export const POOLS = [['comet', 'moon', 'planet', 'packet', 'kelvin', 'pill'], ['desk', 'star', 'hoon', 'scry', 'nock', 'void', 'loom'], ['galaxy', 'sigil', 'jet', 'senate']];
export const VANES = ['ames', 'behn', 'clay', 'dill', 'eyre', 'ford', 'gall', 'iris', 'jael', 'khan', 'lick', 'arvo'];
export const EVENTS = ['sponsor', 'ota', 'partition', 'escape', 'corrupt', 'revolt', 'packet', 'zero'];
export const DUE = [100, 160, 240, 340, 470, 620, 800, 1000, 1250, 1550, 1900, 2400];
export const LAST = 12, SPINS = 5;

const M = (1n << 64n) - 1n;
export function rnd(s, n) { s.rng = (s.rng * 6364136223846793005n + 1442695040888963407n) & M; return Number((s.rng >> 33n) % BigInt(n)); }
const pick = (s, l) => l[rnd(s, l.length)];
export const rank = s => s.cycle >= 11 ? 4 : s.cycle >= 8 ? 3 : s.cycle >= 5 ? 2 : s.cycle >= 3 ? 1 : 0;
const has = (s, v) => s.vanes.includes(v);
const near = i => { const x = i % 5, y = (i - x) / 5, o = []; for (let b = 0; b < 3; b++) for (let a = 0; a < 5; a++) if ((a !== x || b !== y) && Math.abs(a - x) < 2 && Math.abs(b - y) < 2) o.push(b * 5 + a); return o; };
export const NEAR = Array.from({ length: 15 }, (_, i) => near(i));
const add = (s, sym) => { s.pool.push({ id: s.next++, sym, n: 0 }); };
const drop = (s, id) => { s.pool = s.pool.filter(x => x.id !== id); };
const up = x => SHIPS[Math.min(4, SHIPS.indexOf(x) + 1)];
const isShip = x => SHIPS.includes(x), isCode = x => CODE.includes(x);

export function start(seed) {
  const s = { seed, rng: BigInt(seed) & M, phase: 'run', cycle: 1, spins: SPINS, energy: 0, score: 0, heat: 0, next: 0, pool: [], vanes: [], offer: [], event: null, rolls: 0, packs: 0, clay: true, last: null, end: null };
  ['comet', 'comet', 'comet', 'planet', 'planet', 'moon', 'packet', 'kelvin'].forEach(x => add(s, x));
  add(s, pick(s, POOLS[0])); add(s, pick(s, POOLS[0]));
  return s;
}
function roll(s, wide) {
  const o = [], n = 3 + wide;
  for (let i = 0; i < n; i++) { const r = rnd(s, 100), rare = 1 + s.cycle, unc = 15 + 3 * s.cycle; o.push(pick(s, POOLS[r < rare ? 2 : r < rare + unc ? 1 : 0])); }
  s.offer = o;
}
export const rollCost = s => has(s, 'dill') && !s.rolls ? 0 : s.cycle * 2 ** s.rolls;
export const packCost = s => has(s, 'khan') && !s.packs ? 0 : 3 * s.cycle * (1 + s.packs);
function exec(s) {
  // draw: the pool and enough blanks to fill the grid, shuffled as far as the grid goes
  const bag = [...s.pool]; while (bag.length < 15) bag.push(null);
  for (let i = 0; i < 15; i++) { const j = i + rnd(s, bag.length - i); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  const g = bag.slice(0, 15), hit = Array(15).fill(false), notes = [];
  const sym = i => g[i] && g[i].sym, live = i => g[i] && !hit[i];
  const shown = g.map(x => x && x.sym);
  for (let i = 0; i < 15; i++) if (sym(i) === 'breach') {
    const t = NEAR[i].filter(j => live(j) && sym(j) !== 'breach'); if (!t.length) continue;
    const j = pick(s, t); drop(s, g[i].id);
    if (has(s, 'clay') && s.clay) { s.clay = false; notes.push(['save', i, j]); hit[i] = true; continue; }
    notes.push(['breach', i, j]); hit[i] = hit[j] = true;
    if (sym(j) === 'comet') drop(s, g[j].id); else if (isShip(sym(j))) g[j].sym = SHIPS[SHIPS.indexOf(sym(j)) - 1]; else g[j].n = 0;
  }
  for (let i = 0; i < 15; i++) if (sym(i) === 'hoon' && live(i)) {
    const t = NEAR[i].filter(j => live(j) && isShip(sym(j)) && sym(j) !== 'galaxy'); if (!t.length) continue;
    const j = pick(s, t); g[j].sym = up(g[j].sym); drop(s, g[i].id); notes.push(['hoon', i, j]);
  }
  const free = g.filter(x => !x).length, ships = g.filter((x, i) => live(i) && isShip(x.sym)).length;
  const by = (i, y) => NEAR[i].filter(j => live(j) && sym(j) === y).length;
  const val = Array(15).fill(0), mul = Array(15).fill(1);
  for (let i = 0; i < 15; i++) if (live(i)) {
    const y = sym(i); let v = BASE[y];
    if (y === 'comet') v += by(i, 'comet');
    if (y === 'moon' && by(i, 'planet')) v = 3;
    if (y === 'packet') { if (i % 5 === 0 || i % 5 === 4) v *= 2; if (has(s, 'eyre')) v *= 3; }
    if (y === 'desk') v += g[i].n;
    if (y === 'void') v = free;
    if (y === 'loom') v = Math.floor(s.heat / 5);
    if (y === 'senate') v = 2 * ships;
    if (isShip(y) && has(s, 'ames')) v += 1;
    if (y === 'planet') for (const j of NEAR[i]) if (live(j) && sym(j) === 'star') mul[i] *= 2 + by(j, 'galaxy');
    if (isCode(y) && has(s, 'gall')) mul[i] *= 2;
    val[i] = v;
  }
  for (let i = 0; i < 15; i++) if (live(i) && sym(i) === 'nock') {
    let best = 0; for (const j of NEAR[i]) if (live(j) && sym(j) !== 'nock') best = Math.max(best, val[j] * mul[j]);
    val[i] += best * (1 + 2 * by(i, 'jet'));
  }
  // constellations: three or more alike in a line. sigils stand in for anything
  const lines = [], runs = [];
  for (const row of [[0, 1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [0, 5, 10], [1, 6, 11], [2, 7, 12], [3, 8, 13], [4, 9, 14]])
    for (let a = 0; a + 3 <= row.length;) {
      let what = null, b = a;
      for (; b < row.length && live(row[b]) && sym(row[b]) !== 'breach'; b++) { const y = sym(row[b]); if (y === 'sigil') continue; if (what && y !== what) break; what = y; }
      if (b - a >= 3) { runs.push(row.slice(a, b)); lines.push(what || 'sigil'); a = b; } else a++;
    }
  runs.forEach(r => r.forEach(i => { mul[i] *= 2 ** (r.length - 2); }));
  let sum = 0; for (let i = 0; i < 15; i++) if (live(i)) sum += val[i] * mul[i];
  let total = Math.floor(sum * (100 + s.heat) / 100);
  if (has(s, 'jael')) total = Math.floor(total * (100 + 15 * rank(s)) / 100);
  if (has(s, 'arvo') && s.spins === 1) total *= 2;
  s.energy += total; s.score += total;
  let hot = 3 + runs.length, cool = 0;
  for (let i = 0; i < 15; i++) if (live(i)) { if (sym(i) === 'loom') hot += 2; if (sym(i) === 'kelvin') cool += has(s, 'lick') ? 4 : 2; }
  const was = s.heat; s.heat = Math.max(0, s.heat + hot - cool);
  const scrys = g.filter((x, i) => live(i) && x.sym === 'scry').length;
  const out = g.map((x, i) => x ? { sym: shown[i], now: x.sym, v: hit[i] ? 0 : val[i] * mul[i], m: mul[i], hit: hit[i] } : null);
  for (let i = 0; i < 15; i++) if (live(i)) {
    if (sym(i) === 'desk') g[i].n++;
    if (sym(i) === 'pill' && ++g[i].n >= 3) { g[i].sym = pick(s, POOLS[1]); g[i].n = 0; notes.push(['boot', i, i]); out[i].now = g[i].sym; }
  }
  if (has(s, 'ford')) runs.forEach((r, k) => { const i = r.find(i => isShip(sym(i))); if (isShip(lines[k]) && i !== undefined && sym(i) !== 'galaxy') { g[i].sym = up(sym(i)); out[i].now = g[i].sym; notes.push(['ford', i, i]); } });
  s.last = { cells: out, lines: runs, sum, total, was, heat: s.heat, notes, crack: false };
  s.spins--;
  if (s.heat >= 100) { s.phase = 'over'; s.end = 'heat'; return; }
  if (rnd(s, 200) < s.heat) { add(s, 'breach'); s.last.crack = true; }
  s.rolls = 0; s.phase = 'offer'; roll(s, Math.min(2, scrys));
}
function after(s) {
  s.offer = [];
  if (s.spins) { s.phase = 'run'; return; }
  const due = DUE[s.cycle - 1];
  if (s.energy < due) { s.phase = 'over'; s.end = 'short'; return; }
  s.energy -= due;
  if (s.cycle === LAST) { s.phase = 'over'; s.end = 'won'; return; }
  if (s.cycle % 2) { const l = VANES.filter(v => !has(s, v)); s.phase = 'vane'; for (let i = 0; i < 3; i++) { const v = pick(s, l); l.splice(l.indexOf(v), 1); s.offer.push(v); } }
  else { s.phase = 'event'; s.event = pick(s, EVENTS); }
}
function cycle(s, less = 0) { s.cycle++; s.spins = SPINS + (has(s, 'behn') ? 1 : 0) - less; s.packs = 0; s.clay = true; s.phase = 'run'; s.offer = []; s.event = null; }
const pay = (s, n) => { s.energy = Math.max(0, s.energy - n); }, gain = (s, n) => { s.energy += n; s.score += n; }, cool = (s, n) => { s.heat = Math.max(0, s.heat - n); };
function event(s, yes) {
  const c = s.cycle; let less = 0; const all = y => s.pool.filter(x => x.sym === y);
  switch (s.event) {
    case 'sponsor': if (yes) { add(s, 'star'); add(s, 'breach'); add(s, 'breach'); } else gain(s, 10 * c); break;
    case 'ota': if (yes) { cool(s, 25); drop(s, pick(s, s.pool).id); } else s.heat += 8; break;
    case 'partition': if (yes) { less = 1; gain(s, 15 * c); } else s.heat += 10; break;
    case 'escape': if (yes) { pay(s, 8 * c); all('moon').forEach(x => { x.sym = 'planet'; }); } else add(s, 'moon'); break;
    case 'corrupt': if (yes) { pay(s, 8 * c); s.pool = s.pool.filter(x => x.sym !== 'breach'); } else { add(s, 'breach'); add(s, 'breach'); add(s, pick(s, POOLS[2])); } break;
    case 'revolt': if (yes) { gain(s, 6 * c * all('moon').length); s.pool = s.pool.filter(x => x.sym !== 'moon'); } else s.heat += 6; break;
    case 'packet': if (yes) { if (rnd(s, 2)) add(s, pick(s, POOLS[2])); else { add(s, 'breach'); add(s, 'breach'); } } else cool(s, 5); break;
    case 'zero': if (yes) { s.heat = 0; s.energy = Math.floor(s.energy / 2); } break;
  }
  if (s.heat >= 100) { s.phase = 'over'; s.end = 'heat'; return; }
  cycle(s, less);
}
// one move. false: not allowed now, nothing changed
export function act(s, a, i) {
  const p = s.phase;
  if (a === 'exec' && p === 'run') { exec(s); return true; }
  if (a === 'pick' && p === 'offer' && i < s.offer.length) { add(s, s.offer[i]); after(s); return true; }
  if (a === 'skip' && p === 'offer') { if (has(s, 'iris')) gain(s, 3 * s.cycle); after(s); return true; }
  if (a === 'roll' && p === 'offer' && s.energy >= rollCost(s)) { s.energy -= rollCost(s); s.rolls++; roll(s, s.offer.length - 3); return true; }
  if (a === 'pack' && (p === 'run' || p === 'offer') && s.energy >= packCost(s) && s.pool.length > 1 && s.pool.some(x => x.id === i)) { s.energy -= packCost(s); s.packs++; cool(s, 15); drop(s, i); return true; }
  if (a === 'vane' && p === 'vane' && i < s.offer.length) { s.vanes.push(s.offer[i]); cycle(s); return true; }
  if (a === 'yes' && p === 'event') { event(s, true); return true; }
  if (a === 'no' && p === 'event') { event(s, false); return true; }
  return false;
}

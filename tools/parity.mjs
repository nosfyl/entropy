// node parity.mjs <url> <cookie> [runs]: the ship and engine.mjs must agree on random runs, to the last number
import { start, act, rank, rollCost, packCost, DUE, POOLS } from './engine.mjs';
const [url, cookie, N = 60] = process.argv.slice(2), R = n => Math.floor(Math.random() * n), seen = {};
const view = s => ({ phase: s.phase, cycle: s.cycle, spins: s.spins, energy: s.energy, score: s.score, heat: s.heat, due: DUE[s.cycle - 1], rank: rank(s), rollCost: rollCost(s), packCost: packCost(s), pool: s.pool, vanes: s.vanes, offer: s.offer, event: s.event, clay: s.clay, end: s.end, last: s.last });
const flat = x => Array.isArray(x) ? x.map(flat) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, flat(x[k])])) : x;
let bad = 0, moves = 0, slow = 0;
async function one() {
  const seed = R(2 ** 52), s = start(seed), ms = [], stop = 20 + R(200), cheat = Math.random() < .6;
  const go = (a, i) => { if (act(s, a, i)) { ms.push(i === undefined ? [a] : [a, i]); return true; } };
  while (s.phase !== 'over' && ms.length < stop) {
    if (s.phase !== 'vane' && s.phase !== 'event' && s.pool.length > 6 && R(cheat ? 4 : 9) === 0) go('pack', (s.pool.find(x => x.sym === 'breach') || s.pool[R(s.pool.length)]).id);
    if (s.phase === 'run') go('exec');
    else if (s.phase === 'offer') { if (R(6) === 0) go('roll'); const best = s.offer.map(x => POOLS.findIndex(p => p.includes(x))); R(12) ? go('pick', cheat ? best.indexOf(Math.max(...best)) : R(s.offer.length)) : go('skip'); }
    else if (s.phase === 'vane') { const i = R(3); seen[s.offer[i]] = 1; go('vane', i); }
    else { const y = R(2) ? 'yes' : 'no'; seen[s.event + ' ' + y] = 1; go(y); }
    s.pool.forEach(x => seen[x.sym] = 1); s.last?.notes.forEach(n => seen['note ' + n[0]] = 1);
  }
  const t = Date.now(), r = await fetch(url + '/apps/entropy/api/replay', { method: 'POST', headers: { cookie }, body: JSON.stringify({ seed, moves: ms }) }), j = await r.json();
  slow = Math.max(slow, (Date.now() - t) / ms.length); moves += ms.length; seen['end ' + s.end] = 1;
  const a = JSON.stringify(flat(view(s))), b = JSON.stringify(flat(j));
  if (a !== b && bad++ < 2) { const x = flat(view(s)); console.log('DIFFERS seed', seed, 'moves', ms.length, Object.keys(x).filter(k => JSON.stringify(x[k]) !== JSON.stringify(flat(j)[k])).map(k => k + '\n  js   ' + JSON.stringify(x[k]) + '\n  hoon ' + JSON.stringify(flat(j)[k])).join('\n').slice(0, 1500), j.error || ''); }
}
for (let i = 0; i < N; i++) await one();
console.log(`${N} runs, ${moves} moves, ${bad} differ, slowest ${slow.toFixed(1)} ms a move; covered ${Object.keys(seen).length}: ${Object.keys(seen).sort().join(', ')}`);
process.exit(bad ? 1 : 0);

// node sim.mjs [runs]: how bots of different skill fare
import { start, act, packCost, rollCost, DUE, POOLS } from './engine.mjs';
const N = +process.argv[2] || 2000;
const R = Math.random, any = l => l[Math.floor(R() * l.length)];
const clone = s => ({ ...s, pool: s.pool.map(x => ({ ...x })), vanes: [...s.vanes], offer: [...s.offer] });
// how good is a pool? play a few executions from it with other luck
function worth(s, k) {
  let t = 0; for (let j = 0; j < k; j++) { const c = clone(s); c.rng = BigInt(Math.floor(R() * 2 ** 52)); c.phase = 'run'; c.spins = 2; const e = c.score; act(c, 'exec'); t += c.score - e - Math.max(0, c.heat - s.heat) * s.cycle * .4; } return t / k;
}
const bots = {
  random: { offer: s => act(s, 'pick', Math.floor(R() * 3)), pack: () => { } },
  // takes the rarest thing, cools when hot
  casual: { offer: s => { const v = s.offer.map(x => POOLS.findIndex(p => p.includes(x))); act(s, 'pick', v.indexOf(Math.max(...v))); }, pack: s => { if (s.heat > 65) { const x = s.pool.find(x => x.sym === 'breach') || s.pool.find(x => x.sym === 'comet') || any(s.pool); act(s, 'pack', x.id); } } },
  // looks one execution ahead
  keen: {
    offer: s => { let b = -1, bv = worth(s, 14); s.offer.forEach((x, i) => { const c = clone(s); c.pool.push({ id: c.next++, sym: x, n: x === 'desk' ? 6 : 0 }); let v = worth(c, 14); if (x === 'kelvin' && s.heat > 25) v += s.cycle * 1.5; if (x === 'pill') v += 2; if (v > bv) { bv = v; b = i; } }); b < 0 ? act(s, 'skip') : act(s, 'pick', b); },
    pack: s => { if (s.heat > 55 && s.energy > packCost(s) * 1.5) { const x = s.pool.find(x => x.sym === 'breach') || s.pool.find(x => x.sym === 'comet') || s.pool.find(x => x.sym === 'packet') || any(s.pool); act(s, 'pack', x.id); } } },
};
for (const [name, b] of Object.entries(bots)) {
  const n = name === 'keen' ? Math.ceil(N / 8) : N, end = {}, died = Array(13).fill(0), left = Array(13).fill(0), seen = Array(13).fill(0), scores = [], took = {}, wonwith = {}; let heat = 0;
  for (let r = 0; r < n; r++) {
    const s = start(Math.floor(R() * 2 ** 52)); let c = 1, e = 0;
    while (s.phase !== 'over') {
      const cy = s.cycle, en = s.energy;
      if (s.phase === 'run') { b.pack(s); act(s, 'exec'); }
      else if (s.phase === 'offer') { b.offer(s); if (s.cycle !== cy || s.phase === 'vane' || s.phase === 'event') { seen[cy]++; left[cy] += en / DUE[cy - 1]; } }
      else if (s.phase === 'vane') act(s, 'vane', Math.floor(R() * 3));
      else act(s, R() < .5 ? 'yes' : 'no');
    }
    end[s.end] = (end[s.end] || 0) + 1; if (s.end !== 'won') died[s.cycle]++; scores.push(s.score); heat += s.heat;
    s.vanes.forEach(v => { took[v] = (took[v] || 0) + 1; if (s.end === 'won') wonwith[v] = (wonwith[v] || 0) + 1; });
  }
  scores.sort((a, b) => a - b); const pc = x => Math.round(100 * x / n);
  console.log(`\n${name}: ${n} runs, ${Object.entries(end).map(([k, v]) => k + ' ' + pc(v) + '%').join(', ')}, heat at end ${Math.round(heat / n)}, score median ${scores[n >> 1]} top ${scores[n - 1]}`);
  console.log(' died in cycle', died.slice(1).map(pc).join(' '), '| energy/due when cleared', left.slice(1).map((x, i) => seen[i + 1] ? (x / seen[i + 1]).toFixed(1) : '-').join(' '));
  if (name === 'keen') console.log(' won with vane', Object.entries(took).map(([k, v]) => k + ' ' + Math.round(100 * (wonwith[k] || 0) / v)).join(', '));
}

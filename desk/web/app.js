'use strict';
/* the ship decides everything; this page sends moves and plays back what happened */
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
function h(tag, at, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at || {})) if (k.startsWith('on')) e[k] = v; else if (k === 'html') e.innerHTML = v; else if (v === true) e.setAttribute(k, ''); else if (v != null && v !== false) e.setAttribute(k, v);
  e.append(...kids.flat(9).filter(x => x != null && x !== false)); return e;
}
const pic = (s, at) => h('span', { ...at, style: 'display:contents', html: glyph(s) }); // html: our own constants only
const num = n => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const wait = ms => new Promise(r => setTimeout(r, ms)), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mem = { get: k => { try { return localStorage.getItem('entropy-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('entropy-' + k, v); } catch { } } };
const st = { mode: mem.get('mode') === 'free' ? 'free' : 'daily', board: false, day: null, q: '', kind: mem.get('kind') || '', busy: false, fast: false, S: null, shown: null };

async function api(path, body) {
  const r = await fetch('/apps/entropy/api/' + path, body ? { method: 'POST', body: JSON.stringify(body) } : {});
  if (r.status === 403) { location.reload(); throw 0; }
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'failed'); return j;
}
const run = () => st.S && st.S[st.mode], game = () => run() && run().game;

/* ---------- sound: a few quiet blips ---------- */
let ac = null, muted = mem.get('mute') === '1';
function blip(f, d = .05, type = 'square', g = .025, at = 0) {
  if (muted) return; try {
    ac = ac || new AudioContext(); const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d);
  } catch { }
}
const chord = (...fs) => fs.forEach((f, i) => blip(f, .3, 'triangle', .05, i * .07));

/* ---------- the sky: a lattice that comes apart as entropy rises ---------- */
const sky = $('#sky'), cx = sky.getContext('2d'); let heat = 0, aim = 0, dots = [];
function lay() {
  const d = Math.min(2, devicePixelRatio || 1); sky.width = innerWidth * d; sky.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0);
  dots = []; const g = 34; for (let y = g / 2; y < innerHeight + g; y += g) for (let x = g / 2; x < innerWidth + g; x += g) dots.push([x, y, Math.random() * 6.28, Math.random() * 6.28, .4 + Math.random()]);
}
let drawn = 0;
function paint(t) {
  if (t - drawn < 40 && !calm) return requestAnimationFrame(paint);
  if (calm) { if (drawn < 2) requestAnimationFrame(paint); } else setTimeout(() => requestAnimationFrame(paint), 36); // sleep between two drawings
  drawn = t || 1;
  heat += (aim - heat) * (calm ? 1 : .06); const k = heat / 100, far = k * k * 130;
  cx.clearRect(0, 0, innerWidth, innerHeight); cx.fillStyle = tint(k);
  for (const [x, y, a, b, m] of dots) { const s = t / 1000 * (.15 + k * 1.6) * m; cx.globalAlpha = .2 + .3 * k * m; const r = .9 + k * m; cx.fillRect(x + Math.cos(a + s) * far * m, y + Math.sin(b + s * .8) * far * m, r, r); }
  cx.globalAlpha = 1;
}
/* sage, then amber, then red */
function tint(k) { const s = [[198, 229, 200], [226, 201, 126], [232, 112, 84]], p = Math.min(1.999, Math.max(0, k * 2 - .1)), i = Math.floor(p), f = p - i; return `rgb(${s[i].map((v, j) => Math.round(v + (s[i + 1][j] - v) * f)).join(',')})`; }
function setHeat(v) { aim = Math.min(100, v); document.documentElement.style.setProperty('--hot', tint(aim / 100)); if (calm) requestAnimationFrame(paint); }
addEventListener('resize', () => { lay(); if (calm) requestAnimationFrame(paint); });

/* ---------- moves ---------- */
async function move(a, i) {
  if (st.busy) { st.fast = true; return; }
  st.busy = true; st.fast = false; closePop();
  try {
    const was = game(), r = await api('act', { mode: st.mode, a, i });
    st.S[st.mode] = r;
    if (a === 'exec') await play(was, r.game); else if (a === 'pick' || a === 'vane') blip(520, .08, 'triangle', .05); else if (a === 'pack') chord(300, 200); else blip(260, .05);
    if (r.game.phase === 'over') { setTimeout(refresh, 2500); r.game.end === 'won' ? chord(262, 330, 392, 523, 659) : chord(196, 156, 117); st.S = await api('state'); st.at = Date.now(); if (a === 'exec') await wait(calm ? 0 : 900); }
    else if (was.cycle !== r.game.cycle) chord(330, 440);
  } catch (e) { if (e) { say(e.message === 'Failed to fetch' ? 'No answer from your ship' : 'That didn’t go through', 'reloading'); try { st.S = await api('state'); } catch { } await wait(700); } }
  st.busy = false; draw();
}
async function begin(mode) {
  if (st.busy) return; st.busy = true;
  try { st.S = await api('new', { mode }); st.mode = mode; mem.set('mode', mode); chord(220, 330); } catch { try { st.S = await api('state'); } catch { } }
  st.busy = false; draw();
}

/* ---------- playback ---------- */
const nap = ms => calm || st.fast ? Promise.resolve() : wait(ms);
function say(a, b) { const s = $('.say'); if (s) s.replaceChildren(h('b', null, a || ''), h('span', null, b || '')); }
const cellEl = c => c ? h('div', { class: 'c on sym-' + c.sym }, pic(c.sym), h('i', { class: 'm' }), h('i', { class: 'v' })) : h('div', { class: 'c' });
async function play(was, g) {
  const L = g.last, grid = $('.grid'), ex = $('.exec'); if (!grid) return;
  if (ex) ex.disabled = true; say('', '');
  const names = Object.keys(ART), any = () => names[Math.floor(Math.random() * 17)];
  if (!calm) { grid.replaceChildren(...Array.from({ length: 15 }, () => h('div', { class: 'c go' }, pic(any())))); }
  else grid.replaceChildren(...L.cells.map(cellEl));
  if (!calm) for (let x = 0; x < 5; x++) {
    await nap(x ? 85 : 190); blip(150 + x * 22, .035);
    for (let y = 0; y < 3; y++) grid.children[y * 5 + x].replaceWith(cellEl(L.cells[y * 5 + x]));
  }
  const at = i => grid.children[i], put = (i, s, k = 'turn') => { const e = cellEl({ sym: s }); e.classList.add(k); at(i).replaceWith(e); };
  await nap(130);
  for (const [k, a, b] of L.notes) if (k === 'breach' || k === 'save') {
    at(a).classList.add('turn'); await nap(180); blip(90, .16, 'sawtooth', .05);
    if (k === 'breach') { at(b).classList.add('hit'); grid.classList.remove('shake'); void grid.offsetWidth; grid.classList.add('shake'); say('Breach', SYMS[L.cells[b].sym][0] + ' wiped'); } else say('Breach', '%clay restores it');
    await nap(340);
  }
  for (const [k, a, b] of L.notes) if (k === 'hoon') { put(b, up(L.cells[b].sym)); at(a).classList.add('turn'); blip(620, .1, 'triangle', .05); say('Hoon', SYMS[L.cells[b].sym][0] + ' becomes ' + SYMS[up(L.cells[b].sym)][0].toLowerCase()); await nap(380); }
  // what each cell pays
  let k = 0; for (let i = 0; i < 15; i++) { const c = L.cells[i]; if (!c || !c.v) continue; const e = at(i); $('.v', e).textContent = num(c.v); $('.m', e).textContent = c.m > 1 ? '×' + c.m : ''; e.classList.add('paid'); blip(300 + 26 * k++, .03, 'square', .014); await nap(26); }
  if (L.lines.length) {
    const big = Math.max(...L.lines.map(l => l.length));
    for (const l of L.lines) { l.forEach(i => at(i).classList.add('line')); chord(392, 494, 587); await nap(150); }
    say(L.lines.length > 1 ? L.lines.length + ' constellations' : 'Constellation ×' + 2 ** (big - 2), '+' + num(L.total) + ' energy');
  } else say('+' + num(L.total), L.was ? num(L.sum) + ' × ' + (1 + L.was / 100).toFixed(2) : 'energy');
  count($('#en'), was.energy, g.energy); const b = $('#enb'); if (b) { b.style.width = Math.min(100, 100 * g.energy / g.due) + '%'; b.classList.toggle('ok', g.energy >= g.due); }
  setHeat(g.heat); const t = $('#ht'); if (t) { t.textContent = g.heat; $('#htb').style.width = Math.min(100, g.heat) + '%'; $('#htx').textContent = '×' + (1 + g.heat / 100).toFixed(2); }
  await nap(420);
  for (const [k, a] of L.notes) if (k === 'boot' || k === 'ford') { put(a, L.cells[a].now); blip(700, .1, 'triangle', .05); say(k === 'boot' ? 'Pill booted' : '%ford', k === 'boot' ? 'into ' + SYMS[L.cells[a].now][0].toLowerCase() : 'a ship gains a rank'); await nap(480); }
  if (L.crack) { blip(70, .3, 'sawtooth', .06); say('Something got in', 'a breach joins your pool'); await nap(650); }
}
const up = s => RANKS[Math.min(4, RANKS.indexOf(s) + 1)];
async function count(e, a, b) { if (!e) return; if (calm || st.fast || a === b) { e.textContent = num(b); return; } const t0 = performance.now(); const f = t => { const p = Math.min(1, (t - t0) / 380); e.textContent = num(a + (b - a) * p); if (p < 1 && e.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); }

/* ---------- drawing ---------- */
function draw() {
  if (!st.S) return;
  const g = game(), r = run();
  $('#modes').replaceChildren(...[['daily', ['Daily', h('span', { class: 'dn' }, ' ' + st.S.day)]], ['free', 'Free']].map(([m, t]) => h('button', { class: st.mode === m && !st.board ? 'on' : '', onclick: () => { if (st.busy) return; st.board = false; st.mode = m; mem.set('mode', m); draw(); } }, t)), h('button', { class: st.board === true ? 'on' : '', onclick: () => { if (st.busy) return; st.board = true; st.day = null; draw(); refresh(); } }, 'Board'), h('button', { class: st.board === 'pals' ? 'on' : '', onclick: () => { if (st.busy) return; st.board = 'pals'; st.day = null; draw(); refresh(); } }, 'Pals'));
  setHeat(g && !st.board ? g.heat : 0);
  const main = $('#main'), top = main.scrollTop, lists = $$('.offs, .tb', main).map(e => e.scrollTop), typing = document.activeElement && document.activeElement.id === 'palq' ? document.activeElement.selectionStart : null;
  const stale = r && st.mode === 'daily' && r.day !== st.S.day && g.phase === 'over';
  if (st.board) main.replaceChildren(boards());
  else if (!g || stale) main.replaceChildren(intro());
  else if (g.phase === 'over') main.replaceChildren(over(g, r));
  else main.replaceChildren(board(g));
  main.scrollTop = top; $$('.offs, .tb', main).forEach((e, i) => { e.scrollTop = lists[i] || 0; });
  if (typing !== null && $('#palq')) { $('#palq').focus(); $('#palq').setSelectionRange(typing, typing); }
}
const best = f => st.S.past.filter(f).reduce((a, p) => Math.max(a, p.score), 0);
const left = () => { const s = Math.max(0, st.S.left - (Date.now() - st.at) / 1000); return s >= 3600 ? Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm' : Math.ceil(s / 60) + 'm'; };
function intro() {
  const d = st.mode === 'daily', why = d && st.S.ready !== 'yes' ? st.S.ready : null;
  return h('div', { class: 'fin intro' }, h('div', { html: glyph('galaxy').replace('<svg', '<svg class="logo"') }), h('h1', null, d ? 'Daily ' + st.S.day : 'Free run'),
    h('p', null, why === 'update' ? 'Today’s machine needs a newer %entropy.' : why ? `Waiting for ${st.S.host} to send today’s machine.` : d ? 'The same machine for every ship today. One attempt.' : 'A new seed each time.'),
    h('button', { class: 'exec', disabled: !!why, onclick: () => d && st.S.show === 'ask' && st.S.ranked ? ask() : begin(st.mode) }, 'BOOT'),
    d && boardOf(st.S.day) ? h('button', { class: 'k', onclick: () => { st.board = true; st.day = null; draw(); } }, boardOf(st.S.day).total + ' played today') : null);
}
/* once: the board shows your name */
function ask() {
  const go = async on => { closePop(); try { st.S = await api('show', { on }); } catch { } begin('daily'); };
  openPop(h('div', { class: 'sheet mid', style: 'max-width:420px' }, h('h2', null, 'The board'), h('p', { style: 'margin:0 0 14px' }, `Daily scores go on a board that every ship can see, under your name, ${st.S.ship}.`),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => go(false) }, 'Leave me off'), h('button', { class: 'btn pri', onclick: () => go(true) }, 'Put me on it'))));
}
const boardOf = d => st.S.boards.find(b => b.day === d);
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function place(day) {
  const s = st.S; if (!s.ranked) return 'Moons and comets play unranked';
  if (s.show !== 'on') return 'Not on the board';
  const b = boardOf(day), i = b ? b.rows.findIndex(r => r.who === s.ship) : -1;
  if (i >= 0) return `${nth(i + 1)} of ${b.total} so far`;
  if (s.sent && s.sent.day === day) return s.sent.how === 'no' ? s.host + ' didn’t accept this run' : s.sent.how === 'in' ? 'On the board, outside the top 100' : 'On its way to ' + s.host;
  return '';
}
const KINDS = { mutual: ['Mutual', 'You’ve added each other'], requested: ['Requested', 'You’ve added them, they haven’t added you'], leech: ['Leeches', 'They’ve added you, you haven’t added them'] };
function boards() {
  const s = st.S, only = st.board === 'pals', days = s.boards.map(b => b.day), all = [...new Set([s.day, ...days])].sort((a, b) => b - a), d = st.day ?? s.day, i = all.indexOf(d), b = boardOf(d);
  const to = k => () => { st.day = all[k]; draw(); };
  const table = (rows, best, none = 'No scores yet') => rows.length ? h('table', { class: 'logt bt' }, rows.map((r, n) => h('tr', { class: r.who === s.ship ? 'me' : '' }, h('td', null, n + 1), h('td', null, r.who), h('td', null, best ? 'Daily ' + r.day : r.end === 'won' ? 'stable' : (r.end === 'heat' ? 'heat death' : 'out') + ', cycle ' + r.cycle), h('td', null, num(r.score))))) : h('p', { class: 'k' }, none);
  const dayBox = h('div', { class: 'tb' }), bestBox = h('div', { class: 'tb' });
  const head = h('div', { class: 'bh' }, h('button', { class: 'ib', title: 'Earlier', disabled: i >= all.length - 1, onclick: to(i + 1) }, '‹'), h('h2', null, 'Daily ' + d), h('button', { class: 'ib', title: 'Later', disabled: i <= 0, onclick: to(i - 1) }, '›'), h('span', { class: 'grow' }), h('span', { class: 'k' }, d === s.day ? left() + ' left' : b && !only ? b.total + ' played' : ''));
  const tables = [h('section', null, head, dayBox), h('section', null, h('div', { class: 'bh' }, h('h2', null, 'Best ever')), bestBox)];
  if (!only) {
    dayBox.append(table(b ? b.rows : [])); bestBox.append(table(s.best, true));
    return h('div', { class: 'boards' }, tables, s.ranked ? h('div', { class: 'opt' }, h('button', { class: 'k', onclick: async e => { e.currentTarget.disabled = true; try { st.S = await api('show', { on: s.show !== 'on' }); } catch { } draw(); setTimeout(refresh, 1500); } }, (s.show === 'on' ? '▣' : '□') + ' Show ' + s.ship + ' on the board')) : null);
  }
  // the Pals tab is the same board, with only them and us on it
  if (!s.pals) return h('div', { class: 'fin' }, h('h1', null, 'Pals'), h('p', null, 'Install %pals from ~paldev and add your friends there. Their scores show up here.'));
  const names = Object.keys(s.pals).filter(p => p !== s.ship), known = new Set([...s.boards.flatMap(x => x.rows), ...s.best].map(r => r.who)), sent = invited(), rank = Object.keys(KINDS), count = k => names.filter(p => !k || s.pals[p] === k).length;
  if (st.kind && !KINDS[st.kind]) st.kind = '';
  const find = h('input', { id: 'palq', placeholder: 'Find a ship', value: st.q, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Find a ship', oninput: () => { st.q = find.value; fill(); } });
  const kind = h('select', { 'aria-label': 'Which pals', onchange: () => { st.kind = kind.value; mem.set('kind', st.kind); fill(); } }, [['', 'All pals'], ...rank.map(k => [k, KINDS[k][0]])].map(([k, t]) => h('option', { value: k, selected: k === st.kind }, `${t} (${count(k)})`)));
  const list = h('div', { class: 'offs' }), many = h('span', { class: 'k' });
  function fill() {
    const q = st.q.trim().toLowerCase(), none = q || st.kind ? 'None here' : undefined, has = p => !q || p.includes(q), ok = p => (!st.kind || s.pals[p] === st.kind) && has(p), ours = r => r.who === s.ship ? !q || has(r.who) : s.pals[r.who] && ok(r.who);
    dayBox.replaceChildren(table((b ? b.rows : []).filter(ours), false, none)); bestBox.replaceChildren(table(s.best.filter(ours), true, none));
    // people we know best first, ones already asked last
    const off = names.filter(p => !known.has(p) && ok(p)).sort((a, z) => !!sent[a] - !!sent[z] || rank.indexOf(s.pals[a]) - rank.indexOf(s.pals[z]) || a.length - z.length || (a < z ? -1 : 1));
    const row = p => h('div', { class: 'off' }, h('span', { title: p }, p), h('span', { class: 'k', title: (KINDS[s.pals[p]] || [])[1] }, sent[p] ? 'Invited ' + new Date(sent[p]).toLocaleDateString([], { month: 'short', day: 'numeric' }) : s.pals[p] || 'not a pal'), h('button', { class: 'btn', onclick: () => askInvite(p) }, sent[p] ? 'Again' : 'Invite'));
    // a whole name that isn't a pal can be asked too
    const other = '~' + q.replace(/^~/, ''), extra = !off.length && /^~([a-z]{3}|[a-z]{6}(--?[a-z]{6})*)$/.test(other) && other !== s.ship && !s.pals[other] && !known.has(other) ? [other] : [];
    many.textContent = off.length || '';
    list.replaceChildren(...[...off, ...extra].map(row)); if (!off.length && !extra.length) list.append(h('p', { class: 'k' }, !names.length ? 'No pals yet. Add some in %pals' : q || st.kind ? 'None here' : 'All your pals are on the board'));
  }
  fill();
  return h('div', { class: 'boards pals' }, h('div', { class: 'palf' }, find, kind), tables, h('section', { class: 'wide' }, h('div', { class: 'bh' }, h('h2', null, 'Not on the board'), h('span', { class: 'grow' }), many), list));
}
/* an invitation is an ordinary Tlon message from us, read and sent by hand */
const invited = () => { try { return JSON.parse(mem.get('invited')) || {}; } catch { return {}; } };
function askInvite(p) {
  const t = h('textarea', { rows: 6, maxlength: 1000, 'aria-label': 'Message' }), note = h('p', { class: 'k', style: 'margin:8px 0 0' }), go = h('button', { class: 'btn pri' }, 'Send');
  t.value = 'Come play Entropy with me, a slot-machine roguelike on Urbit. Everyone gets the same machine each day, and there’s a leaderboard.\n\nTo install it, search for ~nosfyl in Landscape and pick Entropy.';
  go.onclick = async () => {
    const text = t.value.trim(); if (!text) return; go.disabled = true; note.textContent = '';
    try { await CHAT.dm(p, text); } catch (e) { note.textContent = e.message === 'refused' ? 'Tlon didn’t take that' : 'No answer from Tlon. Check there before sending again'; go.disabled = false; return; }
    mem.set('invited', JSON.stringify({ ...invited(), [p]: Date.now() })); closePop(); draw();
  };
  openPop(h('div', { class: 'sheet mid', style: 'max-width:440px' }, h('h2', { style: 'overflow-wrap:anywhere' }, 'Tlon message to ' + p), t, h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn', onclick: closePop }, 'Cancel'), go), note)); t.focus();
}
/* the board moves while you look at it */
async function refresh() { if (st.busy || document.hidden || !st.S || !$('#pop').hidden) return; const g = game(); if (!st.board && g && g.phase !== 'over') return; try { const s = await api('state'); if (st.busy) return; const was = JSON.stringify([st.S.boards, st.S.best, st.S.sent, st.S.ready, st.S.day, st.S.show, st.S.pals]); st.S = s; st.at = Date.now(); if (was !== JSON.stringify([s.boards, s.best, s.sent, s.ready, s.day, s.show, s.pals])) draw(); } catch { } }
setInterval(refresh, 15000);
function over(g, r) {
  const won = g.end === 'won', d = st.mode === 'daily', b = best(p => d ? p.day != null : p.day == null);
  return h('div', { class: 'fin' }, h('h1', null, won ? 'Stable' : g.end === 'heat' ? 'Heat death' : 'Out of energy'),
    h('p', null, won ? 'Twelve cycles. The machine will remember you.' : g.end === 'heat' ? 'Entropy reached 100 in cycle ' + g.cycle + '.' : `Cycle ${g.cycle} needed ${num(g.due)}. You had ${num(g.energy)}.`),
    h('div', null, h('div', { class: 'big' }, num(g.score)), h('div', { class: 'k' }, g.score >= b && b ? 'your best' + (d ? ' daily' : '') : 'energy made · best ' + num(b))),
    h('div', { class: 'pool' }, pool(g)),
    d ? h('button', { class: 'k', onclick: () => { st.board = true; st.day = r.day; draw(); } }, [place(r.day), 'next daily in ' + left()].filter(Boolean).join(' · ')) : null,
    d && st.S.ranked && st.S.show !== 'on' ? h('button', { class: 'btn pri', style: 'width:100%;margin-bottom:8px', onclick: e => joinBoard(e.currentTarget) }, 'Put it on the board as ' + st.S.ship) : null,
    h('div', { class: 'row' }, d ? h('button', { class: 'btn', onclick: () => { st.mode = 'free'; draw(); } }, 'Free run') : null, d ? null : h('button', { class: 'btn pri', onclick: () => begin('free') }, 'Boot again'), h('button', { class: 'btn', disabled: posted().includes(runKey(r)), onclick: e => postScore(g, r, e.currentTarget) }, posted().includes(runKey(r)) ? 'Posted' : 'Post score')));
}
const result = (g, r) => { const w = g.end === 'won'; return `%entropy ${r.day != null ? 'daily ' + r.day : 'free run'}\n${'▮'.repeat(w ? 12 : g.cycle - 1)}${'▯'.repeat(w ? 0 : 13 - g.cycle)} ${w ? 'stable' : g.end === 'heat' ? 'heat death' : 'out of energy'}\n${num(g.score)} energy, ${RANKS[g.rank]}`; };
/* into the game's chat, as an ordinary message from us. once a run */
const runKey = r => [r.day, r.seed, r.game.score].join('-'), posted = () => { try { return JSON.parse(mem.get('posted')) || []; } catch { return []; } };
async function postScore(g, r, b) {
  if (!CHAT.ready()) { CHAT.open(); return; } // joining comes first
  b.disabled = true; b.textContent = 'Posting…';
  try { await CHAT.say(result(g, r)); mem.set('posted', JSON.stringify([runKey(r), ...posted()].slice(0, 30))); b.textContent = 'Posted'; } catch { b.disabled = false; b.textContent = 'Not posted. Again?'; }
}
async function joinBoard(b) { b.disabled = true; try { st.S = await api('show', { on: true }); } catch { } draw(); setTimeout(refresh, 1200); setTimeout(refresh, 4000); }
const stack = p => { const m = new Map(); for (const x of p) { const k = x.sym === 'desk' ? 'desk' + x.n : x.sym; (m.get(k) || m.set(k, []).get(k)).push(x); } const o = Object.keys(SYMS); return [...m.values()].sort((a, b) => o.indexOf(a[0].sym) - o.indexOf(b[0].sym)); };
const pool = g => stack(g.pool).map(l => h('button', { class: 'sym-' + l[0].sym, title: SYMS[l[0].sym][0] + (l.length > 1 ? ' × ' + l.length : ''), onclick: e => symPop(l, g, e.currentTarget) }, pic(l[0].sym), l.length > 1 ? h('span', null, l.length) : null));
function board(g) {
  const L = g.last, ok = g.energy >= g.due, tot = Math.max(5 + (g.vanes.includes('behn') ? 1 : 0), g.spins);
  const grid = h('div', { class: 'grid' }, L ? L.cells.map((c, i) => { if (!c) return cellEl(null); const e = cellEl({ sym: c.now }); if (c.hit) e.classList.add('hit'); if (L.lines.some(l => l.includes(i))) e.classList.add('line'); if (c.v) { e.classList.add('paid'); $('.v', e).textContent = num(c.v); if (c.m > 1) $('.m', e).textContent = '×' + c.m; } return e; }) : Array.from({ length: 15 }, () => cellEl(null)));
  const said = g.phase === 'offer' ? ['+' + num(L.total), L.crack ? 'a breach got in' : 'choose what joins your pool'] : g.phase === 'vane' ? [`Cycle ${g.cycle} cleared`, 'install a vane'] : g.phase === 'event' ? EVENTS[g.event].slice(0, 2) : [g.spins === tot && g.cycle > 1 ? 'Cycle ' + g.cycle : '', ''];
  return h('div', { class: 'board' },
    h('div', { class: 'side l' },
      h('div', null, h('div', { class: 'k' }, 'Cycle'), h('div', { class: 'big' }, String(g.cycle).padStart(2, '0'), h('small', null, ' / 12'))),
      h('div', null, h('div', { class: 'k' }, 'Energy'), h('div', { class: 'big' }, h('span', { id: 'en' }, num(g.energy)), h('small', null, ' / ' + num(g.due))), h('div', { class: 'bar' }, h('i', { id: 'enb', class: ok ? 'ok' : '', style: `width:${Math.min(100, 100 * g.energy / g.due)}%` }))),
      h('div', { class: 'heat' }, h('div', { class: 'k' }, 'Entropy'), h('div', { class: 'big' }, h('span', { id: 'ht' }, g.heat), h('small', { id: 'htx', class: 'x', title: 'What everything pays is multiplied by this' }, '×' + (1 + g.heat / 100).toFixed(2))), h('div', { class: 'bar' }, h('i', { id: 'htb', style: `width:${g.heat}%` }))),
      h('div', { class: 'rk' }, pic(RANKS[g.rank]), h('div', null, h('div', { class: 'k' }, 'Rank'), RANKS[g.rank]))),
    h('div', { class: 'mach' }, grid, h('div', { class: 'say' }, h('b', null, said[0]), h('span', null, said[1])), h('div', { class: 'foot' }, foot(g, tot))),
    h('div', { class: 'side r' },
      g.vanes.length ? h('div', null, h('div', { class: 'k' }, 'Vanes'), h('div', { class: 'vanes' }, g.vanes.map(v => h('div', null, h('b', null, '%' + v), VANES[v])))) : null,
      h('div', null, h('div', { class: 'k', style: 'margin-bottom:7px' }, 'Pool ' + g.pool.length), h('div', { class: 'pool' }, pool(g)))));
}
function foot(g, tot) {
  if (g.phase === 'run') return [h('button', { class: 'exec', onclick: () => move('exec') }, '~ EXECUTE ~'), h('div', { class: 'pips', title: g.spins + ' left this cycle' }, Array.from({ length: tot }, (_, i) => h('i', { class: i < g.spins ? 'on' : '' })))];
  if (g.phase === 'offer') return [
    h('div', { class: 'offer' + (g.offer.length > 3 ? ' many' : '') }, g.offer.map((s, i) => h('button', { class: 'card', onclick: () => move('pick', i) }, pic(s), h('b', null, SYMS[s][0], ' ', h('i', { class: 'rar r' + SYMS[s][1], style: 'font-style:normal' }, ['', '', 'uncommon', 'rare'][SYMS[s][1]])), h('span', null, SYMS[s][2])))),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => move('skip') }, g.vanes.includes('iris') ? `Pass +${5 * g.cycle}` : 'Pass'), h('button', { class: 'btn', disabled: g.energy < g.rollCost, onclick: () => move('roll') }, 'Reroll ' + (g.rollCost ? '−' + g.rollCost : 'free')))];
  if (g.phase === 'vane') return h('div', { class: 'offer txt' }, g.offer.map((v, i) => h('button', { class: 'card', onclick: () => move('vane', i) }, h('b', null, '%' + v), h('span', null, VANES[v]))));
  const E = EVENTS[g.event]; return h('div', { class: 'offer txt' }, [['yes', E[2](g.cycle)], ['no', E[3](g.cycle)]].map(([a, [t, d]]) => h('button', { class: 'card', onclick: () => move(a) }, h('b', null, '%' + t.toLowerCase().replace(/ /g, '-')), h('span', null, d))));
}

/* ---------- popups ---------- */
function openPop(el, at) {
  const p = $('#pop'); p.hidden = false; p.replaceChildren(h('div', { class: 'shade', style: at ? 'background:none' : '', onclick: closePop }), el);
  if (at) { const r = at.getBoundingClientRect(), w = Math.min(270, innerWidth - 16); el.style.width = w + 'px'; el.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; const hh = el.offsetHeight; el.style.top = (r.top - hh - 8 > 8 ? r.top - hh - 8 : Math.min(innerHeight - hh - 8, r.bottom + 8)) + 'px'; }
}
function closePop() { $('#pop').hidden = true; $('#pop').replaceChildren(); }
const info = s => h('div', { class: 'info' }, pic(s), h('b', null, SYMS[s][0]), h('span', null, SYMS[s][2]));
function symPop(l, g, at) {
  const x = l[0], can = g.phase === 'run' || g.phase === 'offer';
  openPop(h('div', { class: 'sheet' }, info(x.sym), x.sym === 'desk' && x.n ? h('p', { class: 'k' }, 'Now pays ' + (1 + x.n)) : null, x.sym === 'pill' ? h('p', { class: 'k' }, 'Boots in ' + (3 - Math.max(...l.map(y => y.n)))) : null,
    can ? h('button', { class: 'btn', style: 'width:100%;margin-top:12px', disabled: g.energy < g.packCost || g.pool.length < 2, onclick: () => move('pack', x.id) }, `|pack ${g.packCost ? '−' + g.packCost + ' energy' : 'free'}, −15 entropy`) : null), at);
}
const RULES = ['Each execution draws up to 15 symbols from your pool and pays energy. Then one more symbol can join.', 'Every fifth execution the cycle ends and takes its due. Twelve cycles and you’re stable.', 'Entropy multiplies what you’re paid and lets breaches in. At 100 it’s over.', 'Click a symbol in your pool to |pack it: it goes, and the machine cools.', 'Three or more alike in a line make a constellation: ×2, ×4, ×8.'];
$('#codex').onclick = () => openPop(h('div', { class: 'sheet mid' }, h('h2', null, 'Symbols'), h('div', { class: 'codex' }, Object.keys(SYMS).map(info)), h('h2', { style: 'margin-top:18px' }, 'Rules'), RULES.map(t => h('p', { style: 'margin:0 0 7px' }, t))));
$('#log').onclick = () => { const p = st.S ? st.S.past : []; openPop(h('div', { class: 'sheet mid', style: 'max-width:460px' }, h('h2', null, 'Past runs'), p.length ? h('table', { class: 'logt' }, p.map(x => h('tr', null, h('td', null, x.day != null ? 'Daily ' + x.day : 'Free'), h('td', null, x.end === 'won' ? 'stable' : (x.end === 'heat' ? 'heat death' : 'out of energy') + ', cycle ' + x.cycle), h('td', null, num(x.score))))) : h('p', null, 'None yet.'))); };
function drawMute() { $('#mute').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9Z" fill="currentColor"/><path d="${muted ? 'm16 9 5 6m0-6-5 6' : 'M16 9q3 3 0 6M18.5 6.5q5.5 5.5 0 11'}" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`; }
$('#mute').onclick = () => { muted = !muted; mem.set('mute', muted ? '1' : ''); drawMute(); blip(440); };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') return $('#pop').hidden ? CHAT.esc() : closePop();
  if (e.target.closest && e.target.closest('#chat')) return; // typing, not playing
  if (!$('#pop').hidden || e.repeat) return; // a sheet is open: keys are its own
  const g = game(); if (st.busy) { if (e.key === ' ') { e.preventDefault(); st.fast = true; } return; }
  if (st.board || !g || g.phase === 'over') return;
  const n = +e.key - 1;
  if (g.phase === 'run' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); move('exec'); }
  else if (g.phase === 'offer') { if (n >= 0 && n < g.offer.length) move('pick', n); else if (e.key === 's') move('skip'); else if (e.key === 'r' && g.energy >= g.rollCost) move('roll'); else if (e.key === ' ') e.preventDefault(); }
  else if (g.phase === 'vane' && n >= 0 && n < 3) move('vane', n);
  else if (g.phase === 'event' && (n === 0 || n === 1)) move(n ? 'no' : 'yes');
});
addEventListener('click', () => { if (st.busy) st.fast = true; }, true);
async function load() {
  try { st.S = await api('state'); st.at = Date.now(); } catch { $('#main').replaceChildren(h('div', { class: 'fin' }, h('p', null, 'No answer from your ship.'), h('button', { class: 'btn', onclick: load }, 'Try again'))); return; }
  draw(); CHAT.start();
  if (!mem.get('seen')) { mem.set('seen', '1'); openPop(h('div', { class: 'sheet mid', style: 'max-width:440px' }, h('h2', null, 'An exercise in deterministic fortune'), RULES.map(t => h('p', { style: 'margin:0 0 9px' }, t)), h('button', { class: 'btn pri', style: 'width:100%;margin-top:6px', onclick: closePop }, 'Understood'))); }
}
document.addEventListener('visibilitychange', async () => { if (document.hidden || st.busy || !st.S) return; try { const s = await api('state'); if (!st.busy) { st.S = s; st.at = Date.now(); draw(); } } catch { } });
drawMute(); lay(); requestAnimationFrame(paint); addEventListener('DOMContentLoaded', load); // once chat.js is in

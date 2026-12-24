'use strict';
/* the game's chat: an ordinary Tlon channel, read and written through this ship's own
   Tlon agents. nothing passes through %entropy, and nobody posts but the person typing */
const CHAT = (() => {
  // for development, another channel:  localStorage['entropy-chat'] = '~nec/some-group chat/~nec/some-chat'
  const [GROUP, NEST] = (mem.get('chat') || '~nosfyl/v1qudv4m chat/~nosfyl/v24e83sp').split(' ');
  const PAGE = 40, box = $('#chat'), btn = $('#talk');
  let state = 'wait', posts = new Map(), older = null, sending = [], open = false, trouble = '', tick = 0;
  const me = () => st.S.ship, list = h('div', { class: 'msgs' }), note = h('div', { class: 'k cnote' });
  const text = h('textarea', { rows: 1, maxlength: 2000, 'aria-label': 'Message', placeholder: 'Message' });
  const visible = () => open && !document.hidden;

  /* ---------- the ship's event stream ---------- */
  let uid = null, es = null, id = 0, tries = 0, timer = null, acked = 0; const pokes = {};
  const put = (acts, more) => fetch('/~/channel/' + uid, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(acts), ...more }).then(r => { if (!r.ok) throw new Error('no'); });
  const ship = () => me().slice(1);
  let opening = null;
  const connect = () => opening = opening || (async () => {
    uid = Date.now() + '-' + Math.random().toString(36).slice(2, 8); acked = 0;
    try {
      await put([{ id: ++id, action: 'subscribe', ship: ship(), app: 'channels', path: '/v4' }]);
      es = new EventSource('/~/channel/' + uid);
      es.onopen = () => { if (tries) { tries = 0; fetchSoon(); } };
      es.onerror = drop; es.onmessage = heard;
    } catch (e) { drop(); throw e; }
  })();
  function drop() {
    if (es) es.close(); es = null; opening = null;
    for (const k in pokes) { pokes[k](false); delete pokes[k]; }
    clearTimeout(timer); timer = setTimeout(() => connect().catch(() => { }), Math.min(30000, 1000 * 2 ** tries++));
  }
  function heard(e) {
    const n = +e.lastEventId || 0; if (n - acked >= 20) { acked = n; put([{ id: ++id, action: 'ack', 'event-id': n }]).catch(() => { }); }
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.response === 'poke' && pokes[m.id]) { pokes[m.id](!m.err); delete pokes[m.id]; }
    else if (m.response === 'quit') put([{ id: ++id, action: 'subscribe', ship: ship(), app: 'channels', path: '/v4' }]).catch(drop);
    else if (m.response === 'diff' && JSON.stringify(m.json).includes(NEST)) fetchSoon();
  }
  addEventListener('pagehide', () => { if (uid) put([{ id: ++id, action: 'delete' }], { keepalive: true }).catch(() => { }); });
  addEventListener('pageshow', e => { if (e.persisted && uid) { drop(); } });
  // an agent that isn't running never answers, so give up in the end
  async function poke(app, mark, json) {
    await connect(); const n = ++id;
    const done = new Promise((yes, no) => { const t = setTimeout(() => { delete pokes[n]; no(new Error('no answer')); }, 15000); pokes[n] = good => { clearTimeout(t); good ? yes() : no(new Error('refused')); }; });
    done.catch(() => { }); await put([{ id: n, action: 'poke', ship: ship(), app, mark, json }]); return done;
  }

  /* ---------- posts ---------- */
  const flat = k => String(k).replace(/\./g, ''), order = (a, b) => a.key.length - b.key.length || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const all = () => [...posts.values()].sort(order);
  function take(k, raw) {
    if (!raw || !raw.essay) return null; const e = raw.essay;
    return { key: flat(k), who: typeof e.author === 'string' ? e.author : e.author.ship, sent: e.sent, content: e.content || [], replies: (raw.seal && raw.seal.meta && raw.seal.meta.replyCount) || 0 };
  }
  async function get(cursor) {
    const r = await fetch(`/~/scry/channels/v5/${NEST}/posts/${cursor ? `older/${cursor}/${PAGE}` : `newest/${PAGE}`}/post.json`);
    if (!r.ok) return false;
    const j = await r.json(), got = Object.entries(j.posts || {}), keys = got.map(([k]) => flat(k)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
    // what's gone from the newest page was deleted
    if (!cursor) for (const k of [...posts.keys()]) if (!keys.length || k.length > keys[0].length || (k.length === keys[0].length && k >= keys[0])) posts.delete(k);
    for (const [k, raw] of got) { const p = take(k, raw); p ? posts.set(p.key, p) : posts.delete(flat(k)); }
    if (cursor || older === null) older = j.older || '';
    sending = sending.filter(s => ![...posts.values()].some(p => p.who === me() && p.sent === s.sent));
    return true;
  }
  let soon = null; const fetchSoon = (ms = 120) => { clearTimeout(soon); soon = setTimeout(async () => { try { if (await get()) { state = 'in'; seen(); show(); } } catch { fetchSoon(4000); } }, ms); };
  function seen() {
    const last = all().filter(p => p.who !== me()).reduce((a, p) => Math.max(a, p.sent), 0), was = +mem.get('chat-seen') || 0;
    if (visible() || !mem.get('chat-seen')) {
      if (last > was || !mem.get('chat-seen')) { mem.set('chat-seen', last || 1); if (visible()) poke('activity', 'activity-action-2', { read: { source: { channel: { nest: NEST, group: GROUP } }, action: { all: { time: null, deep: false } } } }).catch(() => { }); }
      btn.classList.remove('new');
    } else btn.classList.toggle('new', last > was);
  }

  /* ---------- a message, both ways ---------- */
  const web = u => { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } };
  const link = (u, t) => web(u) ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, t || u) : t || u;
  const words = s => s.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]])/g).map((x, i) => i % 2 ? link(x) : x);
  const line = xs => (xs || []).map(x => typeof x === 'string' ? words(x) : x.bold ? h('b', null, line(x.bold)) : x.italics ? h('i', null, line(x.italics)) : x.strike ? h('s', null, line(x.strike)) : x.blockquote ? h('blockquote', null, line(x.blockquote))
    : x['inline-code'] != null ? h('code', null, x['inline-code']) : x.code != null ? h('code', null, x.code) : x.ship ? h('em', null, short(x.ship)) : x.link ? link(x.link.href, x.link.content) : 'break' in x ? h('br') : x.sect !== undefined ? '@' + (x.sect || 'all') : x.tag ? '#' + x.tag : '');
  const verse = v => v.inline ? line(v.inline) : !v.block ? '' : v.block.image ? link(v.block.image.src, '[image]') : v.block.link ? link(v.block.link.url, v.block.link.url) : v.block.code ? h('code', null, v.block.code.code) : v.block.header ? h('b', null, line(v.block.header.content)) : '[more in Tlon]';
  const short = s => s.length > 28 ? s.slice(0, 7) + '_' + s.slice(-6) : s;
  function write(s) {
    const out = [];
    s.split('\n').forEach((ln, i) => {
      if (i) out.push({ break: null });
      ln.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]]|(?<![\w~/-])~(?:[a-z]{6}(?:--?[a-z]{6})*|[a-z]{3})(?![a-z-]))/g).forEach((x, j) => { if (x) out.push(j % 2 ? x[0] === '~' ? { ship: x } : { link: { href: x, content: x } } : x); });
    });
    return [{ inline: out }];
  }

  /* ---------- the panel ---------- */
  const at = ms => { const d = new Date(ms), t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + t; };
  function show(keep) {
    if (!open) return;
    const end = list.scrollHeight - list.scrollTop - list.clientHeight < 60, was = list.scrollHeight - list.scrollTop;
    if (state !== 'in') { box.classList.add('out'); list.replaceChildren(h('div', { class: 'cjoin' }, state === 'wait' ? h('p', { class: 'k' }, 'Loading') : [
      h('p', null, 'The chat is a channel in ~nosfyl ops, a public Tlon group.'), h('button', { class: 'btn pri', disabled: state === 'joining', onclick: join }, state === 'joining' ? 'Joining…' : 'Join'), trouble ? h('p', { class: 'k' }, trouble) : null])); return; }
    box.classList.remove('out');
    let prev = null; const rows = [];
    for (const p of [...all(), ...sending]) {
      const same = prev && prev.who === p.who && p.sent - prev.sent < 300000; prev = p;
      rows.push(h('div', { class: 'msg' + (p.key ? '' : ' going') + (p.who === me() ? ' mine' : '') }, same ? null : h('div', { class: 'by' }, h('b', { title: p.who }, short(p.who)), h('time', null, at(p.sent))), h('div', { class: 'tx' }, p.content.map(verse)), p.replies ? h('span', { class: 'k' }, p.replies + (p.replies === 1 ? ' reply in Tlon' : ' replies in Tlon')) : null));
    }
    list.replaceChildren(...(older ? [h('button', { class: 'k more', onclick: async e => { e.currentTarget.disabled = true; try { await get(older); } catch { } show(true); } }, 'Earlier')] : []), ...(rows.length ? rows : [h('p', { class: 'k cjoin' }, 'Nothing yet')]));
    list.scrollTop = keep ? list.scrollHeight - was : end || !tick ? list.scrollHeight : list.scrollHeight - was; tick++;
  }
  async function join() {
    state = 'joining'; trouble = ''; show();
    let asked = true; try { await poke('groups', 'group-join', { flag: GROUP, 'join-all': true }); } catch (e) { asked = e.message === 'refused'; } // refused: already in the group
    for (let i = 0; asked && i < 40; i++) {
      if (i % 8 === 7) poke('channels', 'channel-action-2', { channel: { nest: NEST, action: { join: GROUP } } }).catch(() => { });
      try { if (await get()) { state = 'in'; tick = 0; seen(); show(); return; } } catch { }
      await wait(750);
    }
    state = 'out'; trouble = asked ? 'No answer from ~nosfyl yet. Try again in a bit' : 'Tlon isn’t answering. Is it installed?'; show();
  }
  async function say(s) {
    const m = { who: me(), sent: Date.now(), content: write(s), replies: 0 }; sending.push(m); tick = 0; show();
    try { await poke('channels', 'channel-action-2', { channel: { nest: NEST, action: { post: { add: { content: m.content, sent: m.sent, kind: '/chat', author: m.who, blob: null, meta: null } } } } }); fetchSoon(); }
    catch (e) { if (!sending.includes(m)) return; sending = sending.filter(x => x !== m); show(); throw e; } // gone from the list: it did arrive
  }
  async function send() {
    const s = text.value.trim(); if (!s || state !== 'in') return;
    text.value = ''; size(); note.textContent = '';
    try { await say(s); } catch { if (!text.value) { text.value = s; size(); } note.textContent = 'Not sent'; }
  }
  const size = () => { text.style.height = 'auto'; text.style.height = Math.min(120, text.scrollHeight + 2) + 'px'; };
  text.oninput = size;
  text.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } };
  box.append(h('div', { class: 'bh' }, h('h2', null, 'Chat'), h('span', { class: 'grow' }), h('button', { class: 'ib', title: 'Close', onclick: () => toggle(false) }, '×')), list, note, h('div', { class: 'cin' }, text, h('button', { class: 'btn', title: 'Send', onclick: send }, '↵')));
  function toggle(on) {
    open = on; box.hidden = !on; btn.classList.toggle('on', on); mem.set('chat-open', on ? '1' : '');
    if (on) { tick = 0; seen(); show(); if (innerWidth > 900 && state === 'in') text.focus({ preventScroll: true }); } else btn.focus({ preventScroll: true });
    dispatchEvent(new Event('resize'));
  }
  btn.onclick = () => toggle(!open);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && state === 'in') fetchSoon(); });
  return {
    say, ready: () => state === 'in', open: () => { if (!open) toggle(true); },
    dm(to, s) {
      const ms = Date.now(), ud = String(170141184475152167957503069145530368000n + BigInt(ms) * 18446744073709551616n / 1000n).replace(/\B(?=(\d{3})+$)/g, '.');
      const content = [...write(s), { block: { cite: { desk: { flag: '~nosfyl/entropy', where: '/' } } } }];
      return poke('chat', 'chat-dm-action-2', { ship: to, diff: { id: `${me()}/${ud}`, delta: { add: { time: null, essay: { content, author: me(), sent: ms, kind: '/chat', meta: null, blob: null } } } } });
    },
    async start() {
      if (mem.get('chat-open') && innerWidth > 1180) { open = true; box.hidden = false; btn.classList.add('on'); show(); }
      try { state = await get() ? 'in' : 'out'; } catch { state = 'out'; }
      if (state === 'in') { seen(); connect().catch(() => { }); } show();
    },
    esc() { if (open && (innerWidth <= 1180 || box.contains(document.activeElement))) toggle(false); },
  };
})();

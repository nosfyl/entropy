/* the symbols: solid geometry in one colour, on a 64 grid, cut the way sigils are */
'use strict';
const ART = (() => {
  const S = 'fill="none" stroke="currentColor" stroke-width="3"', F = 'fill="currentColor"', C = 'fill="none" stroke="var(--cut)" stroke-width="3"';
  const ring = (n, r, d, at = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + at; return `<circle cx="${(32 + r * Math.cos(a)).toFixed(1)}" cy="${(32 + r * Math.sin(a)).toFixed(1)}" r="${d}" ${F}/>`; }).join('');
  return {
    comet: `<circle cx="42" cy="22" r="10" ${F}/><path d="M33 27 10 50M38 33 20 55M29 20 8 36" ${S}/>`,
    moon: `<path d="M40 8a24 24 0 1 0 0 48 19 24 0 0 1 0-48Z" ${F}/><circle cx="48" cy="32" r="4" ${F}/>`,
    planet: `<circle cx="32" cy="32" r="19" ${F}/><path d="M13 32h38M32 13a27 27 0 0 1 0 38" ${C}/>`,
    star: `<path d="M32 4 38.5 25.5 60 32 38.5 38.5 32 60 25.5 38.5 4 32 25.5 25.5Z" ${F}/><circle cx="32" cy="32" r="5" fill="var(--cut)"/>`,
    galaxy: `<circle cx="32" cy="32" r="7" ${F}/><path d="M32 18a14 14 0 0 1 14 14c0 14-12 22-24 20M32 46a14 14 0 0 1-14-14c0-14 12-22 24-20" ${S}/><path d="M56 32c0 10-4 17-10 22M8 32c0-10 4-17 10-22" ${S}/>`,
    packet: `<path d="M8 16h48v32H8Z" ${F}/><path d="M8 16 32 36 56 16" ${C}/>`,
    kelvin: `<path d="M32 6v52M9.5 19l45 26M54.5 19l-45 26" ${S}/><circle cx="32" cy="32" r="11" ${F}/><circle cx="32" cy="32" r="4" fill="var(--cut)"/>`,
    pill: `<g transform="rotate(-45 32 32)"><rect x="8" y="21" width="48" height="22" rx="11" ${F}/><path d="M32 21v22" ${C}/><path d="M16 32h8" ${C}/></g>`,
    desk: `<path d="M10 44h44v10H10ZM10 29h44v10H10ZM10 14h44v10H10Z" ${F}/><path d="M16 19h10M16 34h18M16 49h26" ${C}/>`,
    hoon: `<path d="M14 8h8v48h-8ZM30 20h22v8H30ZM30 36h22v8H30Z" ${F}/>`,
    nock: `<path d="M32 4 60 32 32 60 4 32Z" ${F}/><path d="M32 16 48 32 32 48 16 32Z" ${C}/><path d="M32 26 38 32 32 38 26 32Z" fill="var(--cut)"/>`,
    jet: `<path d="M8 12h14l18 20-18 20H8l18-20ZM30 12h12l18 20-18 20H30l18-20Z" ${F}/>`,
    scry: `<path d="M4 32Q32 4 60 32 32 60 4 32Z" ${F}/><circle cx="32" cy="32" r="10" fill="var(--cut)"/><circle cx="32" cy="32" r="4.5" ${F}/>`,
    void: `<circle cx="32" cy="32" r="23" ${S} stroke-dasharray="6 6.04"/><circle cx="32" cy="32" r="2.5" ${F}/>`,
    loom: `<path d="M12 6v52M25.3 6v52M38.7 6v52M52 6v52" ${S}/><path d="M6 14h52v7H6ZM6 28.5h52v7H6ZM6 43h52v7H6Z" ${F}/><path d="M12 12v11M38.7 12v11M25.3 27v10M52 27v10M12 41v11M38.7 41v11" ${C}/>`,
    sigil: `<path d="M8 8h48a48 48 0 0 1-48 48Z" ${F}/><path d="M8 8 42 42" ${C}/><path d="M24 8a16 16 0 0 1-16 16M40 8A32 32 0 0 1 8 40" ${C}/><circle cx="47" cy="15" r="3" fill="var(--cut)"/>`,
    senate: `${ring(8, 24, 4.5)}<circle cx="32" cy="32" r="12" ${F}/><path d="M32 20v24M20 32h24" ${C}/>`,
    breach: `<path d="M10 4 32 26 54 4 60 10 38 32 60 54 54 60 32 38 10 60 4 54 26 32 4 10Z" ${F}/><path d="M22 4 42 28 24 34 44 60" ${C}/>`,
  };
})();
const SYMS = {
  comet: ['Comet', 1, '1 energy, +1 for each comet beside it'],
  moon: ['Moon', 1, '1 energy, or 3 beside a planet'],
  planet: ['Planet', 1, '3 energy'],
  packet: ['Packet', 1, '2 energy, 4 in an outer column'],
  kelvin: ['Kelvin', 1, '1 energy, cools 2'],
  pill: ['Pill', 1, '1 energy. Boots into something uncommon on its third run'],
  desk: ['Desk', 2, '1 energy, and 1 more every time it runs'],
  star: ['Star', 2, '2 energy. Doubles the planets beside it'],
  hoon: ['Hoon', 2, '2 energy. Raises a ship beside it one rank, then it’s spent'],
  scry: ['Scry', 2, '2 energy. One more symbol on offer'],
  nock: ['Nock', 2, '1 energy, plus whatever its best neighbour pays'],
  void: ['Void', 2, '1 energy for each empty cell'],
  loom: ['Loom', 2, 'A fifth of your entropy as energy, heats 2'],
  galaxy: ['Galaxy', 3, '5 energy. A star beside it triples planets, two galaxies quadruple'],
  sigil: ['Sigil', 3, '3 energy. Fits any constellation'],
  jet: ['Jet', 3, '2 energy. A nock beside it runs its neighbour twice more'],
  senate: ['Senate', 3, '2 energy for each ship on the grid'],
  breach: ['Breach', 0, 'Wipes a neighbour for this run, sets it back, then goes'],
};
const VANES = {
  ames: 'Every ship pays 1 more', behn: 'One more execution each cycle', clay: 'The first breach each cycle does no harm',
  dill: 'The first reroll of an offer is free', eyre: 'Packets pay triple', ford: 'A constellation of ships raises one of them a rank',
  gall: 'Code pays double: hoon, nock, jet, desk, scry, pill, kelvin, loom', iris: 'Passing on an offer pays 5 × the cycle', jael: '15% more for each rank',
  khan: 'The first |pack each cycle is free', lick: 'Kelvins cool twice as much', arvo: 'The last execution of a cycle pays double',
};
/* title, what's said, yes, no. c: the cycle */
const EVENTS = {
  sponsor: ['An unsolicited sponsorship', 'A distant star offers to sponsor you. It won’t say why.', c => ['Accept', 'a star, and two breaches'], c => ['Decline', `+${10 * c} energy`]],
  ota: ['An update is waiting', 'It has been waiting a long time.', c => ['Install', '−25 entropy, lose a symbol at random'], c => ['Later', '+8 entropy']],
  partition: ['Network partition', 'Half the sky has gone quiet.', c => ['Route around it', `+${15 * c} energy, one execution fewer next cycle`], c => ['Wait it out', '+10 entropy']],
  escape: ['Your moons ask to escape', 'They have found a sponsor who will make planets of them.', c => ['Pay their way', `−${8 * c} energy, every moon becomes a planet`], c => ['Refuse', 'another moon arrives']],
  corrupt: ['A corrupted desk', 'It still compiles. It should not.', c => ['Restore from backup', `−${8 * c} energy, clears every breach`], c => ['Run it anyway', 'something rare, and two breaches']],
  revolt: ['Moon revolt', 'They have stopped answering pings.', c => ['Let them go', `lose every moon, +${6 * c} energy for each`], c => ['Hold on', '+6 entropy']],
  packet: ['A packet with no sender', 'It is addressed to you by name.', c => ['Open it', 'something rare, or two breaches'], c => ['Drop it', '−5 entropy']],
  zero: ['Absolute zero', 'The machine offers to forget everything.', c => ['Let it', 'entropy to 0, half your energy'], c => ['Stay warm', 'nothing changes']],
};
const RANKS = ['comet', 'moon', 'planet', 'star', 'galaxy'];
const glyph = s => `<svg viewBox="0 0 64 64" aria-hidden="true">${ART[s] || ''}</svg>`;

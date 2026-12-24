# %entropy

*An exercise in deterministic fortune.*

**Install:** `|install ~nosfyl %entropy` in your dojo, or search ~nosfyl in Landscape.

![A run in its sixth cycle](docs/run.png)

A slot-machine roguelike for Urbit. Each execution draws up to fifteen symbols from your pool onto the machine and pays energy; then one more symbol can join. Every five executions the cycle takes its due. Clear twelve cycles and you're stable.

Entropy is the gamble. It climbs with every execution and multiplies everything you're paid, but it lets breaches in, and at 100 the run is over. `|pack` a symbol to cool down.

- **18 symbols** that work on their neighbours, **12 vanes** as run-long modifiers, **8 events** between cycles
- **Constellations**: three or more alike in a line pay double, four ×4, five ×8
- **Daily run**: the same seed for every ship, one attempt a day. **Free runs** any time
- **One board**: ~nosfyl picks each day's machine and keeps the scores. It's sent your moves, not your score, and plays them itself. Planets, stars and galaxies are ranked; moons and comets can play
- **Pals**: the board with only your %pals on it, and a Tlon invite for the ones who are missing
- **Chat** beside the game: a channel in a public Tlon group. Messages are ordinary Tlon posts from your own ship
- The ship runs the game. A run is only a seed and a list of moves, so it can be replayed exactly

## Working on it

- `desk/lib/entropy.hoon`: the rules, pure. `desk/app/entropy.hoon`: runs, http
- `tools/engine.mjs`: the same rules in JavaScript. `node tools/sim.mjs` plays thousands of runs with three bots, for balance
- `node tools/parity.mjs <url> <cookie>`: checks the two against each other, move for move. Change both together
- `./dev.sh`: push to the dev ship

## The board's host

- `:entropy [%host ~nec]` points a dev ship at another host, itself included. It forgets the ship's daily
- `:entropy [%forget ~sampel-palnet]`, on the host, takes a ship's scores off
- If a change to the rules would make an old seed and moves play out differently, raise `version` in `lib/entropy.hoon`. Scores for a day begun under the old version are then refused, so update the host just before midnight UTC

MIT. The fonts, Share Tech Mono and JetBrains Mono, are under the [OFL](desk/web/OFL.txt).

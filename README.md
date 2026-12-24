# %entropy

*An exercise in deterministic fortune.*

A slot-machine roguelike for Urbit. Each execution draws up to fifteen symbols from your pool onto the machine and pays energy; then one more symbol can join. Every five executions the cycle takes its due. Clear twelve cycles and you're stable.

Entropy is the gamble. It climbs with every execution and multiplies everything you're paid, but it lets breaches in, and at 100 the run is over. `|pack` a symbol to cool down.

- **18 symbols** that work on their neighbours, **12 vanes** as run-long modifiers, **8 events** between cycles
- **Constellations**: three or more alike in a line pay double, four ×4, five ×8
- **Daily run**: the same seed for every ship, one attempt a day. **Free runs** any time
- The ship runs the game. A run is only a seed and a list of moves, so it can be replayed exactly

## Working on it

- `desk/lib/entropy.hoon`: the rules, pure. `desk/app/entropy.hoon`: runs, http
- `tools/engine.mjs`: the same rules in JavaScript. `node tools/sim.mjs` plays thousands of runs with three bots, for balance
- `node tools/parity.mjs <url> <cookie>`: checks the two against each other, move for move. Change both together
- `./dev.sh`: push to the dev ship

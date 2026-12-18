# How the code works

Read this once, then open the files in the order of the table. No framework and no libraries, except PeerJS for online rooms.

## The big picture

```
index.html   the page: one <canvas> for the game, plus normal HTML for menus
   main.js   decides what is on screen, reads keys/mouse/touch, runs the clock
      |
      |-- AdjustGame (adjust.js)               bus: everyone shares one bench
      |-- PanelGame  (panels.js)               split screen shell
      |      |-- ChaiSim (chai.js)             one per player
      |      '-- PairSim (pair.js)             one per player
      |
      '-- Net (net.js)                         online rooms
core.js, people.js                             drawing, sound, characters: used by all
```

| File | What it does |
|---|---|
| `core.js` | Small tools: maths, repeatable random numbers, ink-style drawing, sound, comic effects |
| `people.js` | Every character, drawn from a table of settings (`WHO`) |
| `adjust.js` | Thoda Adjust Karo. `SeatSim` is the rules, `AdjustGame` is what you see and hear |
| `panels.js` | The 60-second clock, split screen, and online replays for the other two games |
| `chai.js` | Chai Taan Ke |
| `pair.js` | Pair Chhuo |
| `net.js` | Online rooms |
| `main.js` | Menus, input, turns, results and the main loop |

## Five ideas that explain most of it

1. **One page size.** Everything is drawn on a 1280 x 720 page. `fit()` stretches it to the real screen.
2. **Rules and drawing are separate.** `SeatSim` knows nothing about the screen. That lets a test play 800 bus rounds in seconds.
3. **Fixed steps.** The rules always move 1/120 of a second at a time. A slow laptop draws fewer pictures, but plays the same game.
4. **Seeds.** `rng(seed)` gives the same "random" numbers for the same seed, so players taking turns get the same course.
5. **Every game has the same methods.** `step`, `draw`, `key`, `done`, `results`. `main.js` never needs to know which game is running.

## What happens when you press a key

`keydown` in `main.js` -> `keyFor()` finds the player and button -> `game.key(player, button, true)` -> the rules change
-> the next `step()` moves things -> `draw()` shows it.

## How online play works

The PeerJS server only introduces the laptops. After that they talk directly, and P1 (the host) passes messages along.

- **Bus:** everyone pushes everyone, so there must be one truth. P1's laptop runs the rules and sends the bench 30 times a second.
  The others send only "button down" and "button up".
- **Chai and Pair Chhuo:** players never touch each other, so each laptop plays its own panel with no delay and sends a log of its
  buttons. The others replay that log with the same seed and get the same result, about 0.1 s later.

Both need the same code on every laptop. `build.py` gives each build a fingerprint, and the room refuses a different one.

## Common changes

| I want to... | Change |
|---|---|
| make rounds longer | `ROUND_SECS` in `panels.js` |
| make a bus character stronger | `STATS` in `adjust.js`, then run `tests/balance.mjs` |
| make the computer players easier | the `0.62` in `SeatSim.think()` |
| make chai easier | `CATCH` (glass width) in `chai.js` |
| add something to the sky | a line in `SKY` in `chai.js`, and an SVG in `assets/img` listed in `IMAGES` in `core.js` |
| be kinder about timing in Pair Chhuo | `OKAY` and `PERFECT` in `pair.js` |
| add a character | a line in `WHO` in `people.js` |

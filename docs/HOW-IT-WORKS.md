# How the code works

Read this once, then open the files in the order of the table. No framework. The only library in the page is three.js, for the 3D shooter; the server uses `ws`.

## The big picture

```
index.html   the page: one <canvas> for the game, plus normal HTML for menus
   main.js   decides what is on screen, reads keys/mouse/touch, runs the clock
      |
      |-- AdjustGame (adjust.js)               bus: everyone shares one bench
      |-- PanelGame  (panels.js)               split screen shell
      |      '-- PairSim (pair.js)             one per player
      |-- FpsGame    (fps.js)                  3D Holi shooter, its own input and bots
      |
      '-- Net (net.js)                         online rooms, through server/server.mjs
core.js, people.js                             drawing, sound, characters: used by all
```

| File | What it does |
|---|---|
| `core.js` | Small tools: maths, repeatable random numbers, ink-style drawing, sound, comic effects |
| `people.js` | Every character, drawn from a table of settings (`WHO`) |
| `adjust.js` | Thoda Adjust Karo. `SeatSim` is the rules, `AdjustGame` is what you see and hear |
| `panels.js` | The 60-second clock, split screen, and online replays for Pair Chhuo |
| `pair.js` | Pair Chhuo |
| `campus.js` | The real Takshashila campus map, made by `campus.py` from OpenStreetMap |
| `fps.js` | Hostel vs Day Scholar: the arena, bodies and rays, bots, 3D looks, rules, network and the overlay |
| `net.js` | Online rooms |
| `server/server.mjs` | The website and the room server on Azure |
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

Every phone and laptop talks only to our server, which passes messages between P1 (the host) and the friends. A room is
just a mailbox in the server's memory; the host's browser runs the match.

- **Bus:** everyone pushes everyone, so there must be one truth. P1's laptop runs the rules and sends the bench 30 times a second.
  The others send only "button down" and "button up".
- **Pair Chhuo:** players never touch each other, so each laptop plays its own panel with no delay and sends a log of its
  buttons. The others replay that log with the same seed and get the same result, about 0.1 s later.
- **Hostel vs Day Scholar:** everyone moves their own body and judges their own shots, and sends their position 20 times a
  second (straight to everyone, through the server). P1's browser runs the bots, josh, KOs, powers and the clock, and sends
  that 20 times a second. A friend who leaves is replaced by a bot.

All of them need the same code on every device. `build.py` gives each build a fingerprint, and the room refuses a different one.

## Common changes

| I want to... | Change |
|---|---|
| make rounds longer | `ROUND_SECS` in `panels.js` |
| make a bus character stronger | `STATS` in `adjust.js`, then run `tests/balance.mjs` |
| make the computer players easier | the `0.62` in `SeatSim.think()` |
| make the shooter slower or faster | `FP` in `fps.js` (`BODY`, `HEAD`, `GOAL`, `TIME`), then `npm run fps` |
| make the bots easier | `BOT` in `fps.js` (reaction time, turn speed, aim wobble) |
| change a power | `HERO` in `fps.js`, and `BUS` for the 8:10 bus |
| move cover around the arena | `campus()` in `fps.js`: every solid thing is one box |
| be kinder about timing in Pair Chhuo | `OKAY` and `PERFECT` in `pair.js` |
| add a character | a line in `WHO` in `people.js` |

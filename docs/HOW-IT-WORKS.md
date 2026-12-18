# How the code works

Read this once, then open the files in the order of the table. No framework. The only library in the page is three.js, for the 3D shooter; the server uses `ws`.

## The big picture

```
index.html   the page: one <canvas> for the overlay, one for the 3D, plus normal HTML for menus
   main.js   decides what is on screen, the back button, runs the clock
      |
      |-- FpsGame    (fps.js)                  3D Holi shooter: its own input (keys, mouse, thumbs, gyro) and bots
      |
      '-- Net (net.js)                         online rooms, through server/server.mjs
core.js, people.js                             drawing, sound, settings, the 2D characters
```

| File | What it does |
|---|---|
| `core.js` | Small tools: maths, repeatable random numbers, ink-style drawing, sound, settings kept on the device, name cleaning |
| `people.js` | The 2D characters on the menu and results pages, drawn from a table of settings (`WHO`) |
| `campus.js` | The real Takshashila campus map, made by `campus.py` from OpenStreetMap |
| `fps.js` | The game: the arena, bodies and rays, bots, 3D looks, rules, network, touch buttons and the overlay |
| `net.js` | Online rooms |
| `server/server.mjs` | The website and the room server on Azure |
| `main.js` | Menus, the back button, results and the main loop |

## Five ideas that explain most of it

1. **One page size.** Everything is drawn on a 1280 x 720 page. `fit()` stretches it to the real screen. Only the shooter's
   3D picture (`#gl`) goes past it, to fill wide phones; its overlay stays on the page.
2. **Rules and drawing are separate.** `step()` moves the match, `draw()` only shows it. That lets a test play a whole bot
   match in seconds.
3. **Fixed steps.** The rules always move 1/120 of a second at a time. A slow laptop draws fewer pictures, but plays the same game.
4. **The game reads its own input.** `FpsGame.listen()` turns keys, the mouse, thumbs and the gyro into `game.input` and
   `look()`; `stop()` removes every listener again.
5. **Back is one function.** The ← button, `Esc` and the phone's back button all call `goBack()` in `main.js`. Away from the
   menu the page keeps one extra history entry, so the phone's back lands on it instead of leaving the site.

## What happens when you press a key

`keydown` in `fps.js` -> `game.input` -> the next `step()` moves your fighter -> `draw()` shows it.

## How online play works

Every phone and laptop talks only to our server, which passes messages between P1 (the host) and the friends. A room is
just a mailbox in the server's memory; the host's browser runs the match.

Everyone moves their own body and judges their own shots, and sends their position 20 times a second (straight to
everyone, through the server). P1's browser runs the bots, josh, KOs, powers and the clock, and sends that 20 times a
second. A friend who leaves is replaced by a bot. Names: each friend sends theirs to the host, the host sends everyone the
list, and the start message carries it; every device cleans a name (`cleanName` in `core.js`) before showing it.

Everyone needs the same code on every device. `build.py` gives each build a fingerprint, and the room refuses a different one.

## Common changes

| I want to... | Change |
|---|---|
| make the shooter slower or faster | `FP` in `fps.js` (`BODY`, `HEAD`, `GOAL`, `TIME`), then `npm run fps` |
| make the bots easier | `BOT` in `fps.js` (reaction time, turn speed, aim wobble) |
| change a power | `HERO` in `fps.js`, and `BUS` for the 8:10 bus |
| move cover around the arena | `campus()` in `fps.js`: every solid thing is one box |
| move the touch buttons for everyone | `BTN0` in `fps.js` (each phone can still move its own) |
| make the gyro turn more or less | `GYRO` in `fps.js` |

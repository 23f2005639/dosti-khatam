# Dosti Khatam

Three 2D games in one menu, for friends on one laptop or on up to 4 laptops. The whole game is the single file `index.html`: nothing to install, and you can send just that file to someone.

**Play:** run `python3 build.py` once, then double-click `index.html`.

**Play on separate laptops:** pick a game, choose 2 or more players, then *Alag laptop*, then *Room banao*. Friends press *Room join karo* and type the 4-letter code (or open the room link, if the game is hosted). Everyone needs internet and the same version of the file. PeerJS's free public server introduces the laptops, then they talk directly; there is no relay, so strict networks (some college or office Wi-Fi) can block it. Use one Wi-Fi or a phone hotspot then.

**Change the game:** edit the files in `src/`, run `python3 build.py`, and open `index.html`. Never edit `index.html` itself, it is overwritten. [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) explains the code.

**Publish:** push to `main`. Vercel builds the game (see `vercel.json`) and updates the website, unless the code has a syntax error. GitHub runs the full tests at the same time but does not hold the website back, so run `npm test` before a big push.

| Game | Players | Keys |
|---|---|---|
| Thoda Adjust Karo | 1 to 4 on one seat, or turns | P1 `A`, P2 `L`, P3 `Space`, P4 `↑` |
| Chai Taan Ke | 2 split screen, or 1 to 4 in turns | P1 `A` `D`, P2 `←` `→` |
| Pair Chhuo | 2 split screen, or 1 to 4 in turns | P1 `A` `D`, P2 `←` `→` |

P1 can also pick the mouse. `Esc` pauses. On a phone, hold it sideways and tap your own part of the screen.

`sounds.py` makes the countdown and time-up sounds.

**Tests:**

```bash
cd tests && npm install && npm run setup   # once
npm test                                   # input, mouse, touch, fairness, 52 random games
npm run online                             # 3 browsers in a real online room, about 4 minutes
npm run shots                              # screenshots of every screen, into tests/shots
```

**Credits:** props from OpenMoji (CC BY-SA 4.0, cloud recoloured); fonts Modak and Baloo 2 (OFL); sound effects from Freesound (CC0); PeerJS (MIT). The meme voices and film songs are not ours: private, non-commercial showcase only, keep any link unlisted.

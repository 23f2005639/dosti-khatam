# Dosti Khatam

Two games in one menu, for friends on one laptop or on up to 4 phones and laptops. The whole game is the single file `index.html`: nothing to install, and you can send just that file to someone.

**Website:** https://dostikhatam.southeastasia.cloudapp.azure.com (Azure, also serves the online rooms). Keep the link among friends.

**Play:** run `python3 build.py` once, then double-click `index.html`.

**Play on separate phones or laptops:** pick a game, choose *Online* (or *Alag laptop*), then *Room banao*. Friends press *Room join karo* and type the 4-letter code, or open the room link. Everyone needs internet and the same version of the game. All messages go through our small server (`server/server.mjs`), so a strict Wi-Fi or mobile data works too.

**Change the game:** edit the files in `src/`, run `python3 build.py`, and open `index.html`. Never edit `index.html` itself, it is overwritten. [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) explains the code.

**Publish:** push to `main`. The Azure VM checks GitHub every minute, rebuilds the page and restarts the server if its code changed (set up once with `server/setup-vm.sh`). Vercel still builds its copy too (see `vercel.json`); its online rooms also use the Azure server. GitHub runs the full tests at the same time but does not hold the website back, so run `npm test` before a big push.

**Azure costs:** one Standard_B2ats_v2 VM (free 750 hours a month on Azure for Students), its 64 GB disk (free tier) and a public IP (about $3.6 a month from the student credit). A budget alert in the resource group `rg-dosti-khatam` emails the owner at $4 and $7.20. To stop all costs: `az group delete -n rg-dosti-khatam`.

| Game | Players | Keys |
|---|---|---|
| Hostel vs Day Scholar (3D) | 1v1 or 2v2 with bots, or online up to 4 (empty places get bots) | `WASD`, mouse, `Space`, `R`, `E`, `Q`; on a phone, thumbs |
| Pair Chhuo | 2 split screen, or 1 to 4 in turns | P1 `A` `D`, P2 `←` `→` |

P1 can also pick the mouse. `Esc` pauses. On a phone, hold it sideways and tap your own part of the screen: the first tap goes full screen (Android). iPhones have no full screen for websites: Share, then *Add to Home Screen*, and open it from there.

Hostel vs Day Scholar is a Holi pichkari fight on DAVV's Takshashila campus in Indore: Mridul from the RNT hostel against Shreyas, a day scholar at IIPS. The arena uses the real names and directions (hostels in the west, IIPS in the east, Indian Coffee House north, the auditorium south) but squeezes about 500 m into 70 m. The map boards in the game show the real campus.

`sounds.py` makes the countdown, time-up and pichkari sounds. `campus.py` downloads the campus map from OpenStreetMap into `src/js/campus.js`.

**Tests:**

```bash
cd tests && npm install && npm run setup   # once
npm test                                   # keys, mouse, touch, Pair Chhuo timing, random keys in every mode
npm run online                             # 3 browsers in a real Pair Chhuo room, about 3 minutes
npm run fps                                # the shooter: a whole bot match, a phone, a laptop + phone online
npm run shots                              # screenshots of every screen, into tests/shots
```

**Credits:** auto-rickshaw icon and balloon from OpenMoji (CC BY-SA 4.0); fonts Modak and Baloo 2 (OFL); sound effects from Freesound (CC0); three.js and ws (MIT); people made with MakeHuman/MPFB (CC0) wearing clothes by Mindfront (CC BY 4.0) and Elvaerwyn (CC BY); moves from Quaternius' Universal Animation Library (CC0); college bus by Poly by Google and scooter by Jasmine Roberts (CC BY 3.0, poly.pizza); campus map © OpenStreetMap contributors (ODbL). The meme voices and film songs are not ours: private, non-commercial showcase only, keep any link unlisted.

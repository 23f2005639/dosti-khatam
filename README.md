# Hostel vs Day Scholar

A 3D Holi pichkari fight on DAVV's Takshashila campus in Indore: Mridul from the RNT hostel against Shreyas, a day scholar from IIPS. The winning team gets the window table at Indian Coffee House.
Play 1v1 or 2v2 against bots, or online with friends on phones and laptops by sharing a 4-letter room code.
Hostellers heal with *2 Baje Wali Maggi* and freeze nearby rivals with *Warden Aa Gaya*. Day scholars dash with *Bus Pakadni Hai* and send the *8:10 Wali Bus* down the lane.
It runs in the browser from a single HTML file, with gyro aiming and movable touch buttons on phones.

**Play it:** https://dostikhatam.southeastasia.cloudapp.azure.com (laptop or phone; hold the phone sideways)

## How a match works

First team to 10 KOs in a 1v1, or 20 in a 2v2, wins; after 5 minutes the team ahead wins, or it is a draw. A hit drains *josh* (health, 100); at zero you are *rang gaye* and come back 3.5 s later. The pichkari holds 15 shots.

| | Mridul (hosteller) | Shreyas (day scholar) |
|---|---|---|
| **E** power | *2 Baje Wali Maggi*: 30 josh back over 2.5 s | *Bus Pakadni Hai!*: a quick dash, no water can hit you during it |
| **Q** ultimate, charges as you play | *Warden Aa Gaya!*: rivals within 14 m freeze for 2 s and show through walls for 4 s | *8:10 Wali Bus*: the college bus charges down a straight line, 90 damage |

**With bots:** pick 1v1 or 2v2, your team and how sharp the bots are (*Aasaan*, *Theek*, *Khatarnak*), then *Shuru karo*.

**Online, up to 4 players:** choose *Online*, then *Room banao*. Friends press *Room join karo* and type the code, or open the room link. Empty places get bots. Everyone can type their own name on the setup page or in the room.

| Laptop | Phone |
|---|---|
| `WASD` walk, mouse aims, click squirts | left thumb walks, right thumb aims, *SQUIRT* button (it also fires by itself when a rival is in your sights) |
| `Space` jump, `R` refill, `E` power, `Q` ultimate | *KOOD*, *BHARO*, *POWER*, *ULTI* buttons; drag them anywhere with *Buttons ki jagah badlo* |
| `Esc` pauses | turning the phone aims too (gyro, can be switched off); the back button pauses |

On Android the first tap goes full screen. iPhones have no full screen for websites: Share, then *Add to Home Screen*, and open it from there.

## The campus

The arena uses the real names and directions of Takshashila (hostels in the west, IIPS in the east, Indian Coffee House north, the auditorium south) but squeezes about 500 m into 70 m. The map boards in the game show the real campus, from OpenStreetMap.

## Run or change it

- **Play offline:** run `python3 build.py`, then double-click `index.html`. Online rooms still go through the server.
- **Change the game:** edit the files in `src/`, run `python3 build.py`, and reload. Never edit `index.html` itself, it is overwritten. [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) explains the code.
- **Hosting:** one small Azure for Students VM serves the page and the online rooms (`server/server.mjs`). It checks GitHub every minute and redeploys when `main` changes (set up once with `server/setup-vm.sh`). With the student free services only its public IP costs money, about $0.005 an hour. The repo, server and address still say *dosti-khatam*, the project's first name.
- `sounds.py` makes the countdown, time-up and pichkari sounds. `campus.py` downloads the campus map into `src/js/campus.js`.

**Tests** (Playwright, headless browsers):

```bash
cd tests && npm install && npm run setup   # once
npm test                                   # keys, names, back button, pause; on a phone: moving buttons, gyro
npm run online                             # 3 browsers in a real 2v2 room with names, people leaving
npm run fps                                # a whole bot match, a phone, a laptop + phone online
npm run shots                              # screenshots of every screen, into tests/shots
```

## Credits

Auto-rickshaw icon from OpenMoji (CC BY-SA 4.0); fonts Modak and Baloo 2 (OFL); sound effects from Freesound (CC0); three.js and ws (MIT); people made with MakeHuman/MPFB (CC0) wearing clothes by Mindfront (CC BY 4.0) and Elvaerwyn (CC BY); moves from Quaternius' Universal Animation Library (CC0); college bus by Poly by Google and scooter by Jasmine Roberts (CC BY 3.0, poly.pizza); campus map © OpenStreetMap contributors (ODbL).

The meme voices and film songs belong to their owners and are used here only in a non-commercial entry for a friends' game competition.

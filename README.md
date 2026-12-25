# Kids' Game Platform — Endless City

A browser driving game for a 4–5 year old, played with a USB steering wheel
(keyboard and mouse work too). No reading needed: every choice is made by
turning the wheel and pressing the pedal, and the names are spoken aloud.
It speaks **Portuguese (Portugal)** by default, or **English**.

**Stack:** TypeScript · three.js · Vite. **Art:** CC0 [Kenney](https://kenney.nl)
kits plus a procedural pastel model kit.

![The garage: pick a vehicle with the wheel](docs/screenshots/garage.jpg)

📜 **[See how the game has grown — history with screenshots](docs/HISTORY.md)**

## What it is

**Endless City** is an endless archipelago of island cities joined by
causeways. Each island is grown from a seed. It has its own shoreline, a
river, two railway lines with stations and gated level crossings, and a
street web at many angles. Its districts run from downtown towers out to
suburbs, parks, forests and rail yards. Every tenth island in each direction
is a small race island that is a whole kart circuit.

The world keeps running while you play:
- cars follow the streets and stop at red lights, at level crossings (never
  on them) and before zebra crossings when somebody wants to cross;
- people and pets walk the sidewalks and cross the streets only on zebra
  crossings;
- trains run on a timetable from island to island;
- boats sail under the causeways' raised spans.

Time passes too: a 24-hour clock runs through dawn, day, dusk and a short
night (a game day lasts 12 minutes). At night the city lights up — street
lamps, windows, headlights, a lighthouse, fireflies — under the moon and the
stars. Every vehicle sounds like itself, and a narrator gives each mission's
briefing and cheers every success.

Nobody can be run over, and a bump never ends the game: the vehicle flashes
and carries on from a spot just behind.

### The play modes

| Mode | What the kid does |
|---|---|
| 🚒 Fire truck | Drive to fires and cats in trees; spray the hose, raise the ladder |
| 🚓 Police car | Chase the getaway cars — bump one and it dashes off; stay right behind it to catch it, then take the thief to the prison |
| 🚑 Ambulance | Drive to people who need help, steer the stretcher run round the bumps and back to the ambulance, then take them to a hospital (the next patients wait) |
| 🛻 Tow truck | Find broken-down cars, winch them up onto the flatbed (keep the car in line as its flat tyre pulls), and take them to a repair shop |
| 🚛 Garbage truck | Drive to full bins, stop the side grabber at each one to tip it in; three stops fill the truck — then off to the recycling depot |
| 🚁 Rescue helicopter | Fly to the call, hover over it and winch the person up, then land on a hospital's roof helipad |
| 🚁 Police helicopter | Keep the getaway car in the searchlight |
| ✈️ Plane | Swoop through sky rings (it can't stall or crash); point it down an airport's runway (the 🛬 on the map marks the airport, a dotted line the way in) and it comes down to land while the kid steers it in — steer away or press the gas to call it off; on the ground it stops, turns round and takes off again |
| 🚤 Boat | Sail round the island through the buoys, among some thirty boats and ships |
| 🚨 Police boat | Chase the speedboats breaking the rules and the pirate ship; stay in their wake till they give up, then bring them to the police pier |
| 🏴‍☠️ Pirate ship | Catch the rival pirate ship and the merchants, win the sea battle with the cannon, then follow the treasure map to a little island and dig up the chest |
| 🚆 Train | Drive the train and stop at the platform. In the station scene, turn the wheel to open the doors and the passengers get off and on; when everyone is aboard, turn it back to close them and drive on. Roll past the platform and the people waiting are cross |
| 🏎️ Kart race | Pick a race car (an F1, a kart, a monster truck…), then three laps against seven rival cars on a race island, starting last on the grid |
| 🚗 Car | Just drive: no missions, no arrow, wherever you like round the islands |
| 🏎️ Red sports car | The same free drive in a low, fast red sports car (it races too: pick it in the race's line-up) |
| 🚕 Taxi | Stop for people waving on the corners and take each one where they want to go: home, a shop, the park, the station |
| 🦹 Getaway car | Be the thief: grab a sack of coins and shake off the police on the way to the hideout — keep moving and they never catch you |
| 🐰 Walk | Be a rabbit, a cat, a panda… or one of twelve people, and walk wherever you like; the cars stop at the crosswalks |

| | |
|---|---|
| ![Fire truck driving to a burning building](docs/screenshots/fire-truck.jpg) | ![Police chase](docs/screenshots/police.jpg) |
| ![Rescue helicopter over downtown](docs/screenshots/helicopter.jpg) | ![The city at night](docs/screenshots/night.jpg) |
| ![Kart race](docs/screenshots/race.jpg) | ![The train at a station](docs/screenshots/train.jpg) |
| ![Sunset from the plane](docs/screenshots/sunset.jpg) | ![The pirate ship and a treasure island](docs/screenshots/pirate.jpg) |
| ![The race at night](docs/screenshots/race-night.jpg) | ![Smoke from two fires over the town at dusk](docs/screenshots/smoke-dusk.jpg) |
| ![The tow truck with a car on its bed](docs/screenshots/tow-truck.jpg) | ![The rescue helicopter on a hospital's roof helipad](docs/screenshots/heli-helipad.jpg) |
| ![The red sports car in town](docs/screenshots/red-car.jpg) | ![A taxi passenger walking to their door](docs/screenshots/taxi.jpg) |
| ![The plane coming down onto an airport's runway](docs/screenshots/plane-landing.jpg) | ![Rolling out on the runway past the control tower](docs/screenshots/plane-runway.jpg) |
| ![An airport on its own island, with its causeway](docs/screenshots/airport.jpg) | ![The race grid: eight cars, the child last](docs/screenshots/race-grid.jpg) |
| ![The free-drive car in the city](docs/screenshots/car.jpg) | ![The garage's auto speed setting](docs/screenshots/auto-speed.jpg) |
| ![The rabbit crossing at a zebra while a car waits](docs/screenshots/walk.jpg) | ![Choosing a character in the garage](docs/screenshots/walk-garage.jpg) |

Reaching a call opens its **mission scene** — a street built from the same
kits as the city, with the very house, car or tree the call showed on fire,
animated crews and onlookers, cartoon flames, smoke and water. The wheel is the
only input there, and nothing can be lost: sweep the hose over flames that
flare up one after another, drive the ladder truck under the cat (or the
people at the windows) and watch the ladder rise, steer the stretcher round
cones, puddles and a dog while picking up hearts, hold the helicopter against
the wind over the person, chase the robber across a town square, swing the pirate ship's cannon in a sea battle, follow the treasure detector's beeps to the chest, keep a broken-down car in line as the winch pulls it onto the tow truck, stop the garbage truck's grabber at each bin, keep the police boat in a speedboat's wake, or open and close the train's doors at a station.

| | |
|---|---|
| ![Fire: the hose](docs/screenshots/scene-fire.jpg) | ![Cat: the ladder truck at night](docs/screenshots/scene-cat-night.jpg) |
| ![Burning building at dusk](docs/screenshots/scene-rescue-dusk.jpg) | ![The stretcher run](docs/screenshots/scene-run.jpg) |
| ![The winch at sea](docs/screenshots/scene-winch.jpg) | ![Caught: the foot chase](docs/screenshots/scene-chase.jpg) |
| ![The sea battle](docs/screenshots/scene-battle.jpg) | ![Digging up the treasure](docs/screenshots/scene-dig.jpg) |
| ![The tow: the winch and the ramps](docs/screenshots/scene-tow.jpg) | ![The pull-over](docs/screenshots/scene-pullover.jpg) |
| ![The bins: the grabber tips one in](docs/screenshots/scene-bins.jpg) | ![The prison: the thief is led in](docs/screenshots/prison.jpg) |
| ![The station: the train's doors open](docs/screenshots/scene-doors.jpg) | |

## How to play

1. Open the game. The **garage** shows each vehicle on a stage of its own (a street, rails, a canal, a helipad, a runway, a race track), turning slowly; a row of cards with their pictures runs along the bottom.
2. **Turn the wheel** to glide the cards along (keep it turned to keep stepping): the vehicle there drives off, the next one drives in with its own sound, and its card pops up in the middle.
3. **Press the pedal** (or any wheel button, Enter, or click **GO!**) to start.
4. Follow the **arrow over the vehicle**. The badge at the top shows what the
   call is and how far away it is. The arrow swings into a turn well before
   the junction.
5. At the call, stop (or hover, in a helicopter) and its scene opens.

Back to the garage: the 🏠 button, **Esc**, or hold the wheel's start/select
button for a second.

### Two players

With two steering wheels (or one wheel and the keyboard), two people can play
together in one window: in the garage's ⚙️ press **Jogar juntos** (or open
`coop.html`). The screen splits in two — each half is a whole game of its own:
its own vehicle (a police car and a plane, say), its own calls and missions, its
own garage — over **one world**: the same islands, the same time of day, the
same trains and boats. Both start on the same island and are free to leave; a
player who goes back to the garage (🏠), picks another vehicle and starts again
comes back onto the island the other is on. Each half draws the other player's
vehicle where it is, with its siren, and you hear its engine and siren too, and the minimap and a small arrow show the
way to them; two vehicles that meet part softly. The road traffic and the
people are shared too: one half runs an island's cars and people and the other
copies them, so both see the same car on the same street, and the cars and
people make way for both vehicles.

- **Wheels:** on the wheel page (⚙️ → *Testar / calibrar*) the **Dois jogadores**
  section gives each wheel to a player: press *Escolher volante*, then a pedal on
  that wheel. Until then player 1 has the wheel it always had and player 2 the
  next one, or the keyboard.
- **Keyboard:** player 1 `W A S D`, `E` siren, `C` camera, `R` back to the start,
  `Esc` garage; player 2 the arrows, `/` siren, `.` camera, `,` back to the
  start, `Backspace` garage.
- **Speed:** two games at once cost about twice one, so the pair starts at the
  *Low* graphics level (`coop.html?quality=medium` picks another; add `&stats=1`
  to see the frame rate in each half).

### Language

The game is in **Portuguese (Portugal)** by default. To switch to English
(or back), click **Português / English** under the stars at the top right of
the garage, or press **L**. The choice is remembered for every page. For one
visit only, add `?lang=en` or `?lang=pt` to the address.

The names are spoken in the chosen language by recorded voices, so every
computer sounds the same, whatever voices it has installed: ElevenLabs'
Benedita for Portuguese (Portugal) and Piper's cori for British English. The
clips are in `public/audio/voice/`.

To re-record them after changing a text, you need Python 3.10+, ffmpeg,
`pip install piper-tts`, Node, and an [ElevenLabs](https://elevenlabs.io)
key (a paid plan: Benedita is a library voice) as `ELEVENLABS_API_KEY=` in
`.env.local`. Then run `python tools/make-voice.py`. It records only the
lines that changed, and downloads the English
[Piper](https://github.com/OHF-Voice/piper1-gpl) voice (~63 MB) into
`.voices/` once.

ElevenLabs drifts into a Brazilian accent on some Portuguese lines, so each
line was recorded in several takes (`python tools/voice-takes.py <voice id>
pt-benedita [ids] [--more]`, into `.voices/takes/pt-benedita/`, with a page
there to listen and pick) and the best one picked by ear; the picks are in
`tools/voice-picks-pt-benedita.json`. `make-voice.py` installs the picked take
of each line; a new or changed line gets a default take and a note to listen
to its takes and pick. `npx tsx tools/check-i18n.ts` fails if a clip is
missing or out of date.

### Controls

| Action | USB wheel | Keyboard |
|---|---|---|
| Steer (not the train: it follows its track) | wheel | `A` / `D` or ← / → |
| Gas / brake (reverse) | right / left pedal (triggers) | `W` / `S` or ↑ / ↓ |
| Siren (emergency vehicles) | — | `E` (or the SIREN button) |
| Camera: chase / high / cab | — | `C` |
| Back to the start (not the train) | — | `R` |
| Back to the garage | start / select held a second | `Esc` (or 🏠) |
| Sound settings (in the garage: voice, music, background, engines) | — | `O` (or ⚙️ beside the language) |

What `W` / `S` do depends on the vehicle: the helicopters fly forward and
back, the plane only goes faster and slower, the train goes and brakes. The
garage shows the keys for the vehicle chosen, under the carousel. In mission
scenes only steering counts (the wheel, `A`/`D`, or the mouse's x
position).

### The steering wheel

Plug the wheel in, open the garage, press ⚙️ (or `O`) and choose **Volante →
Testar / calibrar** (or open `wheel.html` directly). The page shows every axis
and button your wheel sends live, says whether it is calibrated, and walks you
through a short calibration (let go, wheel left, wheel right, gas pedal, brake
pedal) that works out which control is which — pedals can be buttons or axes,
the steering can be inverted — and saves it for the game. Without it the game
assumes the usual layout (steering axis 0, gas button 7, brake button 6).

The same page gives the wheel's **buttons** jobs: *accelerate* and *brake*
(instead of the pedals, for a child who doesn't take to them), the siren, the
camera, sounds and music on / off, back to the start of the drive, go (Enter)
and back to the garage (Esc). Press *Atribuir* on an action, then press the
buttons you want — as many as you like for one action — and *Pronto*; a
button has one job, and it all stays when you recalibrate. Back to the
garage is a simple press, like Esc (the wheel's old Start / Select buttons,
if you leave them unassigned, still need a one-second hold).
Browsers only show a wheel to a page once the wheel has moved, so turn it or
press a pedal if the page says none is found. If a wheel still misbehaves,
check it in Windows first (`joy.cpl` → Properties).

### Useful URL options

The game page is `play/city.html`.

| Option | Effect |
|---|---|
| `?mode=truck\|police\|ambulance\|tow\|garbage\|heliMedical\|heliPolice\|plane\|boat\|policeBoat\|pirate\|train\|race\|car\|sports\|taxi\|thief` | pick the play mode directly |
| `?auto=1\|0` | auto speed on or off for this visit (the game works the gas; the kid only steers) |
| `?depth=standard` | the usual depth buffer instead of the reversed float one (to compare z-fighting) |
| `?seed=N` | replay a world exactly (every new game rolls a fresh seed and writes it into the URL) |
| `?lang=pt\|en` | Portuguese or English for this visit |
| `?cam=high` | start with the high camera |
| `?time=night\|dusk\|noon\|22` | start at a time of day (a name or an hour); a new game starts at a random one, written into the URL like the seed — a replay by `?seed=` alone starts at 8:00 |
| `?scene=fire\|cat\|rescue\|patient\|caught\|tow\|bins\|pullover\|doors\|battle\|dig` | open a mission scene straight away |
| `?noworker=1`, `?noprefetch=1` | build islands on the main thread / on demand (for comparison) |
| `?debugsea=1` | expose `window.__dbg` for debugging and automated checks |

To hear every sound in the game — the music (with a button to hear each loop's join), each
effect (loops on repeat) and every spoken line in both languages, section by section — open
`dev-sounds.html` (e.g. http://localhost:8321/dev-sounds.html).

### Music

Each moment has its own music: the garage, the island by day and by night,
the race, the police chase (once a getaway car is in sight — until then the
island's music) and the mission scenes — four tracks each, played
in turn (shuffled, a couple of minutes each, each mission scene the next
one). It crossfades from track to track and when the moment changes, carries
on where it left off when you come back, and goes quieter while the narrator
speaks. Its volume, the narrator's, the background sounds' and the engines'
are set in the garage's ⚙️ panel (or `O`), remembered for every page. The 🎵 button (beside 🔊 in the
game, beside the language in the garage) turns only the music off; it is
remembered.

The tracks are composed by [ElevenLabs](https://elevenlabs.io) music
(prompts in `src/engine/musicList.ts`): `python tools/make-music.py`
composes what's new or changed into `.voices/music/`, cuts each track into a
seamless loop of whole bars (`tools/music_loop.py`) and writes
`public/audio/music/`. To replace a track nobody likes, bump its `take` in
the list and run it again. `npx tsx tools/check-sfx.ts` checks every loop.

## Run it

You need [Node.js](https://nodejs.org) 20.19+ or 22.12+ (what Vite 7 requires).

```sh
git clone https://github.com/jsantos98/kids-platform.git
cd kids-platform
npm install
npm run dev            # → http://localhost:8321
```

## Build it

```sh
npm run build          # typecheck (src + tools) and a minified build in dist/
npm run preview        # serve dist/ on http://localhost:8321
```

`dist/` is a static site: copy it to any static web host. It uses relative
paths, so it also works from a sub-folder.

## Put it on another computer (the bundle, and releases)

```sh
npm run bundle         # build, then release/kids-platform-v<version>-windows.zip
```

The zip is everything a Windows computer needs, with nothing to install: it
unpacks to a folder with `game/` (the built game), `start.bat` and `serve.ps1`
(a launcher that uses only Windows' own PowerShell to serve the game on
`localhost` — the game needs `http://`, not a file — and opens the browser),
`README.txt` (how to run it, in English and Portuguese) and `VERSION.txt`.
Copy the zip over (a USB stick avoids Windows' "protected your PC" warning on
`start.bat`), unzip, double-click `start.bat`. `npm run bundle -- --no-build`
packs the `dist/` already built.

```sh
npm run release                        # patch: 0.1.0 → 0.1.1
npm run release -- minor               # 0.1.0 → 0.2.0   (also: major, or an exact 1.2.3)
npm run release -- minor --dry-run     # show what it would do (and the release notes); change nothing
npm run release -- minor --draft       # create the GitHub release as a draft to look at first
```

`release` checks that tracked files are committed, you're on `main`, up to
date with `origin`, and that the build passes; then it bumps `package.json`
(and the lockfile), commits `Release vX.Y.Z`, builds the bundle from that
commit, tags `vX.Y.Z`, pushes the commit and the tag (so any commits on `main`
not yet on GitHub go too) and creates the GitHub release with the zip attached.
The notes are the entries of `docs/HISTORY.md` added since the last release,
plus how to run it. It needs the [GitHub CLI](https://cli.github.com) signed in (`gh auth login`).
The tools live in `tools/pack.mjs`, `tools/release.mjs` and `tools/bundle/`.

## Checks

The world generator is a stack of hard rules (streets, railway, river,
coast, traffic…). They are listed in [AGENTS.md](AGENTS.md) with the code or
check that enforces each one. Before changing world or traffic code, run:

```sh
npm run typecheck
npx tsx tools/audit-world.ts 7        # every world rule, for one seed (try several)
npx tsx tools/check-walkers.ts        # nobody can be run over
npx tsx tools/check-traffic.ts        # the traffic never jams
npx tsx tools/check-i18n.ts           # every text is translated
npx tsx tools/check-scenes.ts         # every mission scene can be won and can't be lost
npx tsx tools/check-landmarks.ts      # every island has its hospitals, prison, repair shops, depot
npx tsx tools/check-trains.ts         # the platforms clear every train, the doors game always ends
npx tsx tools/check-traffic.ts --kid  # nobody on a crossing as the kid's train arrives
npx tsx tools/plan-hash.ts            # for refactors: the cities must not change
```

## Project layout

| Path | What |
|---|---|
| `index.html`, `src/main.ts` | the garage (launcher) |
| `play/city.html`, `src/games/city/` | the game: modes, player physics, missions, guide arrow, robbers, race, trains, sea, HUD, loading |
| `src/games/city/activity/` | the mission scenes (hose, cat ladder, rescue ladder, stretcher run, winch, foot chase) on a kit-built street set (`set.ts`), the aerial ladder truck, the crews' hats |
| `src/games/city/fx/` | cartoon fire, smoke and steam, the hose's water jet, star and heart bursts |
| `src/games/city/island/` | each island's traffic and walkers |
| `src/worlds/` | the world generators: coast, streets, rail, river, blocks and lots, occupancy grid, chunk baking, and the world and chunk workers |
| `src/engine/` | shared engine: palette, stage, vertex-colour batching, Kenney model loader, audio, wheel and keyboard input |
| `src/kit/` | the procedural model kit (vehicles, people, animals, buildings, nature, props) |
| `src/i18n/` | every visible text, in English (`en.ts`, which defines the keys) and Portuguese (`pt.ts`) |
| `src/games/diorama/`, `diorama/` | the three early concept dioramas |
| `public/assets/kenney/` | the CC0 Kenney kits, with their licence files |
| `tools/` | the audit and check scripts; `pack.mjs`, `release.mjs` and `bundle/` build and publish the Windows bundle |
| `AGENTS.md` | the world and gameplay rules — read it before touching world code |
| `docs/engine-notes.md` | the engine decision record and measured performance |

## Credits

3D models: [Kenney](https://kenney.nl) — Car Kit, City Kit (Commercial,
Industrial, Suburban, Roads), Nature Kit, Mini Forest, Survival Kit, Cube
Pets, Mini Characters, Train Kit, Watercraft Kit, Pirate Kit, Toy Car Kit and
Racing Kit, all CC0. The licence files are in `public/assets/kenney/` (the Racing Kit's in its own folder).

Voices: Portuguese by ElevenLabs' voice "Benedita"
([ElevenLabs](https://elevenlabs.io) text to speech, Creator plan); English recorded with
[Piper](https://github.com/OHF-Voice/piper1-gpl) using
[`en_GB-cori-medium`](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB/cori/medium)
(LibriVox recordings, public domain).

Sound effects: created with [ElevenLabs](https://elevenlabs.io) sound generation
(`tools/make-sfx.py`, prompts in `src/engine/sfxList.ts`), the first ones on
the free plan (non-commercial use, with attribution to ElevenLabs), the rest
on the Creator plan.

Music: composed with [ElevenLabs](https://elevenlabs.io) music
(`tools/make-music.py`, prompts in `src/engine/musicList.ts`), Creator plan.

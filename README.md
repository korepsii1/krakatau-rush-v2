# Krakatau Rush

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/korepsii1/krakatau-rush-v2/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/korepsii1/krakatau-rush-v2/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Krakatau Rush is an original top-down 2D racing game in plain HTML5 and
JavaScript — no libraries, no network requests. Three laps around a volcano
against three AI rivals, on three original tracks: Krakatau Ring, Komodo
Twist, and Garuda Sweep. A chase camera follows your car up close while a
live minimap keeps the whole circuit in view. Four cars with different
silhouettes and handling (Garuda GT with a rear wing, Komodo K1 open-wheeler,
Banteng Buggy with big exposed wheels, Merapi M2 wide hatchback), a 3-2-1-GO
countdown, drift smoke, skid marks, wall sparks, brake lights, speed lines,
a glowing volcano with lava flows and drifting ash, engine sound, and a full
HUD with position, lap counter, standings, times, and speed. The hairpins are
real braking zones (under 60 km/h), and the AI field uses rubber-banding, so
the race stays close to the finish line — the whole field usually finishes
within two seconds.

## Play it

Open `game/index.html` in desktop Chrome — it plays straight from its own
files, no server or network needed. Or serve the `game/` folder with any
static server.

Controls: Arrow keys or WASD to drive, Space for the handbrake, P to pause,
M to mute, Enter to confirm. The mouse clicks the menu cards to pick a track
and a car.

## Files

- `game/` — the playable game (static files: `index.html` plus `src/`)
- `screenshots/` — four real renders of the game
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` (via `vendor/makefun-game.ts`)
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged from
  the competition kit

## Screenshots

Four real renders of the game, staged from the same deterministic scenes the
game itself plays (`?shot=race|start|overtake|finish&seed=7`):

- **1-race** — the cover: lap 2 in the S-curves by the volcano, the whole
  field in frame behind the player's open-wheeler.
- **2-start** — the grid at "GO!", all four cars on the checkered line.
- **3-overtake** — Komodo Twist in the Garuda GT, chasing the pack through
  the S-curves with brake lights showing.
- **4-finish** — the flag moment: crossing the finish line at 134 km/h with
  the FINISH! banner up and a rival's drift smoke right behind.

![Race](screenshots/1-race.jpg)
![Start](screenshots/2-start.jpg)
![Overtake](screenshots/3-overtake.jpg)
![Finish](screenshots/4-finish.jpg)

---

<sub>Entered on [make.fun](https://make.fun/?ref=yqqyfpv2&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

# ÓRION // Protocolo de Interceptação

**A 2D spaceship shooter with a React interface, Canvas 2D combat and a synthesized Web Audio soundtrack. 15 enemy fleets, each with its own sprites.**

[Play ÓRION](https://orion-sigma-taupe.vercel.app/) · [Português](README.pt-BR.md)

![ÓRION gameplay — ship, drone and HUD in combat](docs/screens/gameplay.png)

A top-down arena shooter: you fly the interceptor, the Arca-07 carrier holds formation and fights beside you, and the horde keeps coming in cycles. Runs entirely in the browser, keyboard-and-mouse or touch.

## What is in the game

- **15 fleets** — each sector has 6 common models, 2 minibosses and 1 boss with its own look; 5 waves per sector, 75 waves to meet every fleet.
- **5 weapon families** — Pulso, Leque, Lança, Plasma and Arco stack as you unlock them (kills 1, 7, 16, 29 and 45), each with its own automatic super; `CALIBRAÇÃO DE ARMA` raises the ship MK from 1 to 4.
- **15 allied drones** — combat, shield, repair, laser, missiles, collector, cryo, flak, forge, breacher, miner, relay, gravity, coolant and holographic; six levels each, paid with collected XP.
- **Arca-07** — an escort carrier that fights on its own, launches fighters that dock back, takes hits and can be damaged. Scrap upgrades in the hangar, core research between runs.
- **Ship systems** — hull, regenerating shield, energy, thermal cannon that locks at 100% (with manual purge on `R`), homing missiles, i-frame boost, Overdrive, adaptive director, combo up to ×3.
- **Saves** — record, customization and Arca-07 research live in `localStorage`.

## Screenshots

| Gameplay | Horde — wave 06 |
| :--: | :--: |
| ![Gameplay](docs/screens/gameplay.png) | ![Horde](docs/screens/horde.png) |

## Controls

| Action | Input |
| :-- | :-- |
| Move | `W A S D` or arrows |
| Aim | automatic by default; `T` toggles manual |
| Fire | automatic with a locked target; `Space` or click also fires |
| Boost (i-frames) | `Shift` |
| Homing missiles | `E` or right click |
| Manual thermal purge | `R` |
| Overdrive | `Q` |
| Compact / full HUD | `H` |
| Pause | `Esc` or `P` |
| Audio | `M` |
| Restart / confirm | `Enter` |

On mobile, drag anywhere to move with the floating joystick; the other thumb handles Boost, Missile, Purge and Overdrive. Aim and fire are automatic, and the sound/HUD options live in the pause menu.

## Run locally

Node 20.19+ or 22.12+.

```bash
npm ci
npm run dev        # Vite dev server
npm run build      # production build into dist/
npm run preview    # serves the build
```

On Windows, `JOGAR.cmd` installs the dependencies on first run and opens the game in the browser.

## Project structure

```
index.html          application entry
src/                React components, screens, controls and engine glue
js/                 Canvas 2D engine: main loop, world, entities, drones, enemies, boss, upgrades, audio, HUD
css/                HUD and mobile layers
assets/             painted sprites, fleets, icons and fonts
tools/              reproducible asset generators
qa/                 validation screenshots and contact sheets
```

## Tech notes

- Fixed 1/60 loop with an accumulator (max 4 steps), render separated from update.
- Canvas render with DPR capped at 2; resize only flags, applied on the next frame.
- React 19 + Vite 8; sprites load through `js/assets.js` with a procedural fallback if a file is missing.
- All sound effects and the soundtrack are synthesized at runtime with the Web Audio API.

## License

MIT — see [LICENSE](LICENSE).

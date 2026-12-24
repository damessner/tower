# Tower Android game

Step 7 is a full visual overhaul. All four maps and the full roster of sixteen towers and twelve enemies are playable with shared illustrated sprites, textured maps, polished controls, and deterministic combat effects.

## Modules

- `core`: JVM-only Kotlin models, strict content validation, save-data coding, progression rules, deterministic match simulation, status effects, and fixed-timestep clock.
- `app`: Android launcher, Compose Canvas rendering, interactive game controls, asset loading, ViewModel state, and DataStore persistence.

The canonical runtime content is `content/game-content.json`. The app packages that file as an asset, and core tests load it from the JVM test classpath, so there is one content source and one copy of `game-content.json` in the APK. `content/sprites.json` is the shared visual source for all 28 tower and enemy scenes; the same vector data drives the Android Compose renderer and the React preview.

## Visual system

- `content/sprites.json` contains 28 layered vector scenes shared by Android and React, with color roles and optional spin, pulse, bob, and recoil motion.
- Compose renders animated rotors, crystals, flames, portals, health/shield bars, and status overlays from those scenes.
- Maps use gradient terrain, deterministic ground details, layered roads, moving lane markers, illuminated build plots, and animated portals.
- The engine emits timestamped visual events for projectiles, beams, chains, impacts, status effects, hits, deaths, spawns, blinks, and leaks. Compose animates them from simulation time, so pause and speed controls remain deterministic.
- The interface uses a custom dark theme, illustrated map cards, modular status panels, and detailed tower statistics.

## Requirements

- JDK 17 or newer; this project was built with JDK 21.
- Android SDK Platform 35 and Build Tools 35.0.0.
- Set `ANDROID_HOME` to the SDK location, or use a local uncommitted `local.properties` with `sdk.dir`.

## Verification

```bash
./gradlew :core:test :app:assembleDebug :app:lintDebug
```

The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk`.

## GitHub Actions APK

The **Android APK** workflow runs for pull requests targeting `main`, pushes to `main`, and manual dispatches from the Actions tab. It runs the JVM tests and Android lint before assembling the APK. Successful runs upload a `tower-debug-apk` artifact containing `app-debug.apk`; artifacts are retained for 14 days and can be downloaded from the workflow run summary.

## Playable content

### Greenfield

- Arrow, Cannon, Frost, and Tesla against Grunt, Runner, Tank, and Boss.
- Single-target damage, splash, slow, chains, armor, ten waves, and 20 lives / 400 starting gold.

### Desert Ruins

- Adds Mortar, Flame, Sniper, and Venom plus Scarab and Sandworm.
- Deterministic burn/poison ticks, strongest targeting, armor, and burrow immunity windows.
- Lighter ten-wave curve with 50 lives / 700 starting gold.

### Frostpeak

- Adds Glacier, Storm, Prism, and Drone, for twelve supported towers total.
- Glacier freezes groups; Storm chains to five targets; Prism pierces aligned targets; Drone uses closest-target autonomous attacks.
- Yeti reduces slow potency and duration, Wisp uses deterministic seeded evasion, and Snowstalker grants a positional speed aura to nearby allies.
- Original ten-wave curve with 50 lives / 700 starting gold.
- Yeti, Wisp, and Snowstalker sprites plus freeze, aura, slow, burn, and poison indicators.

### Void Citadel

- Adds Singularity, Railgun, Inferno, and Chrono, completing the sixteen-tower roster.
- Singularity pulls enemies in range backward, Railgun pierces aligned targets, Inferno deals meteor splash damage, and Chrono slows groups in range.
- Phantom shields absorb damage before health, Riftlings blink on a fixed schedule unless frozen, and Devourers spawn Riftlings that still count toward wave completion.
- Original ten-wave curve with 50 lives / 1000 starting gold.
- Phantom, Riftling, and Devourer sprites plus shield, blink, and spawner indicators.

All playable maps support placement during combat, upgrades, five targeting modes, selling, pause/resume, persistent speed, victory, defeat, restart, and progression saves.

The simulation exposes frame-driven advancement and deterministic `advanceSimulation`. Baseline-budget strategies win all ten waves on all four playable maps.

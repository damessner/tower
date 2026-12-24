# Tower Android game

Step 4 adds a reusable damage-over-time and burrow framework plus a playable Desert Ruins vertical slice. Greenfield remains playable; Frostpeak and Void Citadel remain previews until their behaviors are implemented.

## Modules

- `core`: JVM-only Kotlin models, strict content validation, save-data coding, progression rules, deterministic match simulation, status effects, and fixed-timestep clock.
- `app`: Android launcher, Compose Canvas rendering, interactive game controls, asset loading, ViewModel state, and DataStore persistence.

The canonical runtime content is `content/game-content.json`. The app packages that file as an asset, and core tests load it from the JVM test classpath, so there is only one content source and one copy in the APK.

## Requirements

- JDK 17 or newer; this project was built with JDK 21.
- Android SDK Platform 35 and Build Tools 35.0.0.
- Set `ANDROID_HOME` to the SDK location, or use a local uncommitted `local.properties` with `sdk.dir`.

## Verification

```bash
./gradlew :core:test :app:assembleDebug :app:lintDebug
```

The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk`.

## Playable content

### Greenfield

- Arrow, Cannon, Frost, and Tesla against Grunt, Runner, Tank, and Boss.
- Single-target damage, splash, slow, chains, armor, ten waves, and 20 lives / 400 starting gold.

### Desert Ruins

- Adds Mortar, Flame, Sniper, and Venom alongside the Greenfield towers.
- Adds Scarab armor and Sandworm burrowing; burrowed enemies move but cannot be targeted.
- Flame burn and Venom poison use deterministic half-second ticks and refresh instead of stacking while preserving tick progress.
- Sniper defaults to strongest-target selection; Mortar uses configured splash behavior.
- Ten lighter waves with 50 lives / 700 starting gold through per-map overrides.
- Scarab and Sandworm sprites, burrow transparency, and burn/poison indicators.

Both maps support placement during combat, upgrades, five targeting modes, selling, pause/resume, persistent speed, victory, defeat, restart, and progression saves. The app filters palettes to supported behaviors so later-map content cannot crash a match.

The simulation exposes frame-driven advancement and deterministic `advanceSimulation`. Baseline-budget strategies win all ten waves on both playable maps. Other tower behaviors, enemy specials, and full-map gameplay remain for later content steps.

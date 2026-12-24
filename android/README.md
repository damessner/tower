# Tower Android game

Step 3 adds a playable Greenfield vertical slice on top of the Kotlin Android foundation. Other unlocked maps remain interactive previews until the full-content step.

## Modules

- `core`: JVM-only Kotlin models, strict content validation, save-data coding, progression rules, deterministic match simulation, and fixed-timestep clock.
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

## Greenfield vertical slice

- Place, select, upgrade, retarget, and sell Arrow, Cannon, Frost, and Tesla towers.
- Follow paths with Grunt, Runner, Tank, and Boss enemies, including health bars and armor.
- Single-target damage, cannon splash, frost slow, and Tesla chain attacks.
- Ten manually started waves with spawn groups, kill bounties, and wave-clear bonuses.
- Pause/resume and persistent 1×/2×/3× speed controls with deterministic headless simulation.
- Victory, defeat, and match restart.
- Winning Greenfield saves completion and unlocks Desert Ruins through the existing progression repository.
- Live range overlays, placement feedback, tower statistics, kills, and damage dealt.

The simulation exposes both frame-driven advancement for the app and `advanceSimulation` for deterministic tests and balancing. A baseline-budget build strategy wins all ten Greenfield waves with 400 starting gold; the earlier 300-gold baseline was increased after the same strategy failed by wave 4. Other tower behaviors, enemy specials, and full-map gameplay remain for the full-content step.

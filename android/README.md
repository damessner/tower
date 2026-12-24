# Tower Android foundation

Step 2 establishes the Kotlin Android application and its pure-Kotlin core. It does not implement combat or wave simulation yet.

## Modules

- `core`: JVM-only Kotlin models, strict content validation, save-data coding, progression rules, and the fixed-timestep `SimulationClock`.
- `app`: Android launcher, Compose Canvas map and tower rendering, asset loading, ViewModel state, and DataStore persistence.

The canonical runtime content is `content/game-content.json`. The app packages that file as an asset, and core tests load it from the JVM test classpath, so there is only one content source and one copy in the APK.

## Requirements

- JDK 17 or newer; this foundation was built with JDK 21.
- Android SDK Platform 35 and Build Tools 35.0.0.
- Set `ANDROID_HOME` to the SDK location, or use a local uncommitted `local.properties` with `sdk.dir`.

## Verification

```bash
./gradlew :core:test :app:assembleDebug :app:lintDebug
```

The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk`.

## Current foundation behavior

- Loads and validates four maps, sixteen towers, twelve enemies, and forty waves.
- Rejects duplicate IDs, broken references, diagonal paths, invalid plots, and incomplete wave sets.
- Displays unlocked maps and derives the available tower palette from save data.
- Persists map selection with DataStore.
- Draws maps and all sixteen tower icons with Compose Canvas.
- Provides progression and fixed-timestep primitives for the Step 3 gameplay vertical slice.

Enemy rendering, placement, targeting, combat, waves, and match completion are intentionally left for Step 3.

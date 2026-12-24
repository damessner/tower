# 🏰 Tower

A tower defense game in the browser. Enemies march from the portal along the
dirt path to your castle gate — build towers beside the path, earn gold for
every kill, and don't let your lives reach zero. Survive **20 waves** to win,
then keep going in endless mode if you dare. Bosses arrive every 5 waves.

Built with React + TypeScript + Vite, rendered on a single `<canvas>`.
No game engine, no extra dependencies. The moonlit meadow, cobbled road,
portal, castle, towers and enemies are all drawn in code (`src/render.ts`)
— static terrain is pre-rendered once, effects are derived from game state,
and `prefers-reduced-motion` calms the decorative animation.

## Play

```sh
npm install
npm run dev      # dev server with hot reload
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build locally
```

Works with mouse and touch; the board scales to your screen (phone-friendly).

## Controls

| Action | How |
| --- | --- |
| Build a tower | Pick a tower card (or keys `1`–`6`), then tap/click a cell. The circle previews its range; green = valid, red = blocked. Build mode stays active while you can afford more. |
| Cancel building | `Esc`, right-click, or the Cancel link |
| Inspect a tower | Tap/click a placed tower — shows stats and range |
| Upgrade / sell | Buttons in the tower panel (sell refunds 70% of everything invested) |
| Specialize | At Lv 3, pick one of two specializations in the tower panel (permanent, Lv 4) |
| Specials | ☄️ Meteor (`Q`, then tap a target), ❄️ Freeze Wave (`W`), 💰 Gold Rush (`E`) — each on a cooldown |
| Start wave | **Start wave** button or `Space` |
| Pause / resume | ⏸ button or `Space` during a wave |
| Game speed | Speed button or `F` — cycles 1× → 2× → 3× |
| Restart | ↺ button |

## Towers

| Tower | Cost | Role |
| --- | --- | --- |
| 🏹 Arrow | 50 | Fast, cheap, reliable single-target shots (10 dmg, 2.4/s, range 2.7) |
| 💣 Cannon | 110 | Slow shells with splash damage (38 dmg, 0.55/s, range 2.5); mostly ignores armor |
| ❄️ Frost | 70 | Light damage but slows enemies to 52% speed for 1.8 s (range 2.6) |
| ⚡ Tesla | 130 | Lightning chains to 3 extra enemies (17 dmg, 0.95/s, range 2.6) |
| 🎯 Sniper | 150 | Huge range 4.7, 66 dmg, 25% chance to crit for 2.6×. Slow to fire |
| 🧪 Alchemist | 90 | Poison flasks: stacking damage over time (11/s for 3 s, up to 6 stacks) |

Upgrading to Lv 2/3 multiplies damage by 1.75× per level and adds range
(and splash/chain where relevant). Upgrade costs are 80% then 125% of the
base price. At Lv 3 each tower chooses **one of two specializations**
(260% of base price, permanent):

| Tower | Specialization A | Specialization B |
| --- | --- | --- |
| 🏹 Arrow | 🌪️ Rapid Fire — +90% fire rate | 🗡️ Piercing — +70% damage, ignores armor |
| 💣 Cannon | 🎆 Cluster Bombs — +55% splash, +25% rate | 🏯 Siege Cannon — +120% damage, ignores armor |
| ❄️ Frost | 🧊 Deep Freeze — slows to 28% for 3 s | 🌨️ Blizzard Aura — damages + slows all in range |
| ⚡ Tesla | ⛈️ Storm Lord — chains +3, almost no falloff | 🔋 Overcharge — +110% damage, stuns primary |
| 🎯 Sniper | 👁️ Deadeye — 50% crit, 3.5× crit damage | 🚀 Railgun — +80% damage, blast, ignores armor |
| 🧪 Alchemist | ☣️ Plague — poison spreads on death | 🧫 Acid Bath — triple flask dmg, melts armor |

## Special abilities

| Special | Cooldown | Effect |
| --- | --- | --- |
| ☄️ Meteor Strike | 45 s | Tap a spot: massive area damage (scales with wave) |
| ❄️ Freeze Wave | 60 s | Freezes every enemy for 3 s (bosses 1.4 s) |
| 💰 Gold Rush | 75 s | Instant gold (scales with wave) |

## Enemies

| Enemy | Behaviour |
| --- | --- |
| 🔴 Normal | The baseline grunt |
| 🟠 Fast | Quick runner — frost towers earn their keep here |
| 🟣 Tank | Slow, huge health pool, costs 2 lives if it leaks |
| ⚪ Armored | Flat armor shrugs off small hits; answer with cannons/snipers |
| 👻 Wraith | Energy shield absorbs hits; poison bypasses it (from wave 6) |
| 👑 Boss | Every 5th wave. Very tanky, costs 6 lives if it gets through |

Enemy health scales ~26% per wave; kill rewards and the wave-clear bonus keep
your economy growing. Towers target the enemy furthest along the path.

## Code layout

- `src/game.ts` — pure game logic (path, waves, economy, simulation step).
  No DOM access, so it can be simulated headlessly.
- `src/render.ts` — all canvas drawing (terrain, sprites, effects).
- `src/App.tsx` — input (mouse/touch/keyboard) and HUD.
- `src/style.css` — dark theme, responsive layout (side panel on desktop,
  stacked with compact tower cards on phones).

## Auto-update & releases

The Android app (`at.damessner.tower`) is a thin shell around the web game:

- **Game auto-update:** every push to `main` runs
  [`.github/workflows/pages.yml`](.github/workflows/pages.yml), which builds
  the game and deploys it to GitHub Pages at
  <https://damessner.github.io/tower/>. The app loads that URL first
  (cache-busting query, so `index.html` is always fresh), so balance tweaks
  and new towers reach installed phones with no new APK. Offline, it falls
  back to the copy bundled in the APK and says so.
  One-time setup if Pages isn't on yet: repo **Settings → Pages → Build and
  deployment → Source: GitHub Actions** (the workflow also tries to enable
  it via `configure-pages`).
- **App releases:** pushing a tag (`git tag v1.4 && git push origin v1.4`)
  runs [`.github/workflows/release.yml`](.github/workflows/release.yml): it
  builds the game, inlines it into a single HTML file
  (`scripts/inline_dist.py` — Android WebView blocks external ES modules
  from `file://`), builds `tower.apk` from the `android/` shell
  (`android/build-apk.sh`, no Gradle), and publishes a GitHub Release with
  the APK attached. Version name comes from the tag; version code is
  `major*10000 + minor*100 + patch`.
- **In-app update check:** once a day the app queries this repo's
  `releases/latest` API; if the tag is newer than the installed version it
  offers a **Download** button that opens the release APK in the browser.

### Signing secret (so releases install as updates)

Android only updates an app when the signature matches. The installed
v1.2/v1.3 APKs were signed with a local debug keystore, so CI must use
that same key. Add two repo secrets (**Settings → Secrets and variables →
Actions**):

| Secret | Value |
| --- | --- |
| `TOWER_KEYSTORE_BASE64` | `base64 -w0 debug.keystore` of the keystore that signed the installed app |
| `TOWER_KEYSTORE_PASSWORD` | that keystore's password (`android` for the debug key) |

The key alias is assumed to be `androiddebugkey`. Never commit the
keystore itself (`.gitignore` covers `*.keystore`). Without the secret,
the release workflow generates an ephemeral key and warns in the release
notes that users must uninstall first.

### Building the APK locally

```sh
npm ci
npx tsc --noEmit && npx vite build --base=./
python3 scripts/inline_dist.py
KEYSTORE_PATH=/path/to/debug.keystore bash android/build-apk.sh
```

# 🏰 Tower

A tower defense game in the browser. Enemies march from the portal along the
road to your castle — build towers beside the road, earn gold for every kill,
and don't let your lives reach zero. Survive **20 waves** to win, then keep
going in freeplay (endless) if you dare. Bosses arrive every 5 waves, with
blimp-class enemies from wave 10.

Built with React + TypeScript + Vite, rendered on a single `<canvas>`.
No game engine, no extra dependencies, no external assets — every map, tower,
enemy and sound is generated in code. Phone-first: the board scales to your
screen and the whole menu is usable one-handed.

**Version: v2.6-overnight** — four maps, three difficulties, five challenge
modes, paragons, two heroes (Ember Fox + Professor Hoot) with menu hero
select, cosmetic tower/hero skins, rotating daily quests, a Collection screen
(stats, medals, best scores, skins, achievements), menu screen, meta
progression (Star Shards + Knowledge), medals, achievements, daily
challenges, accessibility settings, adaptive render quality, save/resume,
a **map editor** with shareable custom maps, a **bot demo** attract mode,
**shareable run results**, and an installable **PWA** (manifest + icons,
deliberately no service worker).

## Play

```sh
npm install
npm run dev      # dev server with hot reload
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build locally
```

Works with mouse and touch. Progress (meta, medals, achievements, settings,
and an autosave of your current run) persists in `localStorage`.

## Maps

| Map | Stars | Path | Theme | Balance modifiers |
| --- | --- | --- | --- | --- |
| 🌙 **Moonlit Meadow** | ★☆☆☆☆ | Classic serpentine across the board, portal left → castle right | Green meadow, fireflies, torch-lined cobbled road | — |
| 🌵 **Ember Canyon** | ★★☆☆☆ | Zigzag switchbacks descending top-left → bottom-right | Warm orange/red rock, cacti, mesas, rising embers | — |
| ❄️ **Frostbite Spiral** | ★★★☆☆ | Rectangular spiral winding inward to a keep at center-right | Icy blue palette, snowy pines, falling snow, frozen road | enemy hp ×0.95 (the long spiral already gives towers time) |
| 🏝️ **Coral Atoll** | ★★★★☆ | Road loops around a central turquoise lagoon to a keep on the island | Turquoise water, sand, palms, water shimmer | enemy hp ×0.85, enemy speed ×0.92, +60 starting gold |

Stars are the menu difficulty rating (hardest map last). Per-map modifiers
are pure data on `MapDef` (`enemyHpMult` / `enemySpeedMult` / `startGoldBonus`)
and apply on top of difficulty, daily and challenge-mode multipliers. Coral
Atoll is tuned to be the hardest map but beatable (Wave 6 bot-sim pass: it
previously killed even smart mixed bots on Easy around wave 20).

Each map is pure data in `game.ts` (`MapDef`: `pathGrid` + theme palette);
waypoints and path cells are derived per map and stored on `GameState`, so the
simulation and renderer both read the path from state. Sky Bats fly a straight
line from each map's portal to its castle. Terrain is pre-rendered once per map
and cached; decorations, road colors, portal swirl, ambient particles
(fireflies / embers / snow / water shimmer) and the castle (edge wall vs.
center keep) are all driven by the map's theme.

## Difficulties

| Difficulty | Starting gold | Lives | Enemies | Rewards | Shards |
| --- | --- | --- | --- | --- | --- |
| Easy | ×1.25 | +10 | −15% hp, −5% speed | +10% | ×1 |
| Normal | ×1 | +0 | baseline | baseline | ×2 |
| Hard | ×0.8 | −5 | +20% hp, +8% speed, many more camo/lead/bats | −10% | ×3 |

Difficulty also affects medal/shard rewards (Hard victories pay 3× shards).

## Menu screen

The start overlay (`src/Menu.tsx`) has two tabs:

**⚔️ Play**

- **Continue** — resume an autosaved run (see Save/resume below).
- **Daily challenge** — one attempt per day (see below).
- **Map select** — four cards with live SVG mini path previews, difficulty
  stars (hover for the map's balance modifiers), the medals you've earned on
  each map per difficulty, and best freeplay scores (standard + per challenge
  mode).
- **Difficulty select** — Easy / Normal / Hard with blurbs and shard multipliers.
- **Challenge mode** — optional per-run modifiers with bonus shards (below).
- **Hero select** — pick the hero that joins every run (below); the choice
  persists in meta.
- **Play** — starts the run with the selected map, difficulty, mode and hero.
- **Knowledge** — permanent upgrades bought with ⭐ Star Shards (below).
- **🗺️ Map editor / 🤖 Watch bot demo** — utility buttons above the map grid
  (see below).

**🏛️ Collection**

- **Lifetime stats** — kills, victories, runs, playtime, dailies, best combo,
  per-hero max levels.
- **Daily quests** — the three rotating quests with live progress (below).
- **Medals grid** — every map × difficulty at a glance.
- **Best scores** — freeplay/endless personal bests, best first.
- **Skins** — unlock cards (Star Shards or achievements) plus per-tower and
  per-hero skin selectors (below).
- **Achievements** — list with unlock state and lifetime stats.

Both tabs share the collapsible **How to play** reference at the bottom.

## Map editor & custom maps

The **🗺️ Map editor** (`src/Editor.tsx`) lets you draw your own path on a
16×10 grid: tap an edge cell to place the portal 🌀, then tap orthogonally
adjacent cells to extend the road; the last cell becomes the castle 🏰.
Tapping the last cell again undoes it. Live validation enforces a simple
orthogonal path (no diagonals, no self-crossing, portal on the edge, castle
on the board, minimum 8 cells). Pick a name and one of the four built-in
theme palettes, then:

- **💾 Save map** — persists to `localStorage` (`tower-custom-maps-v1`, max 5)
  and registers the map with the game registry, so it is playable immediately
  (the menu auto-selects it after saving).
- **🔗 Share link** — encodes the map as a `#map=<base64url>` URL hash
  (Web Share API with clipboard/prompt fallback). Opening a share link on load
  imports the map (fresh id, so re-importing creates an independent copy),
  shows a toast and auto-selects it in the menu.

Custom maps appear in their own menu section with path previews, a share
button and a delete button, and behave like built-in maps everywhere:
difficulty/mode select, medals, best scores, save/resume. Custom map saves
resume correctly on cold load (custom maps register before the save is
validated). Maps are validated field-by-field on load and import, so
hand-edited localStorage or malformed share links cannot crash the game.

## Bot demo (attract mode)

**🤖 Watch bot demo** starts an AI-played run on Moonlit Meadow: the bot
builds and upgrades towers near the path, places the hero, starts waves and
casts Freeze/Meteor when crowds appear. A pulsing banner over the board says
"tap anywhere to exit" — any tap or key returns to the menu. Demo runs earn
no rewards, write no save and never touch achievements; when a demo run ends
the bot restarts a fresh one after a short pause.

## Share run results

The victory/defeat overlay has a **📤 Share result** button: it composes a
text summary (outcome, map, difficulty, kills, leaks, best combo, score) and
uses the Web Share API when available, falling back to clipboard copy (with a
toast) and finally a copy-prompt. Custom maps share the same way from the
menu and the editor.

## Challenge modes

Optional modifiers chosen in the menu (`CHALLENGE_MODES` in `game.ts`). The
HUD shows a badge for the active mode (and for daily runs).

| Mode | Effect | Bonus shards on victory |
| --- | --- | --- |
| ⚔️ Standard | The classic run — full rewards | — |
| 💀 No Mercy | 1 life (Knowledge +lives do not apply), +30% enemy hp, +8% speed | +8 |
| 🚫 Purist | No economy or support towers — Sunbloom Farms and Bard Sprites are banned | +5 |
| ⏱️ Blitz | Waves auto-call early every 10 s; double gold rewards | +4 |
| 🧪 Sandbox | Infinite gold and lives, spawn test enemies from the panel. **No rewards of any kind** — no shards, medals, scores or achievements | — |

## Meta progression — ⭐ Star Shards & Knowledge

Stored in `localStorage` under `tower-meta-v1`. You earn **Star Shards** from:

- Victories: 3 × difficulty multiplier (3 / 6 / 9), plus the challenge-mode bonus.
- New or improved medals: 🥉 2 / 🥈 4 / 🥇 6.
- First time reaching wave 10 / 15 / 20 on a map+difficulty: 1 / 2 / 3.
- First daily challenge completion: +6.
- Freeplay milestones (every 10 waves past 20): +2 each.

Shards buy permanent **Knowledge** upgrades (applied to every future run via
`createGame` options — `game.ts` stays pure):

| Upgrade | Ranks | Effect per rank | Cost (⭐) |
| --- | --- | --- | --- |
| 🪙 War Chest | 3 | +40 starting gold | 3 / 6 / 10 |
| ❤️ Stout Walls | 3 | +3 starting lives | 3 / 6 / 10 |
| 🏷️ Haggling | 3 | −5% tower/upgrade/spec costs | 4 / 8 / 14 |
| 🦊 Fox Treats | 2 | +25% hero XP | 5 / 10 |
| 🌻 Green Thumb | 3 | +15% farm yield | 4 / 8 / 14 |
| ⏱️ Quick Hands | 2 | −15% special cooldowns | 5 / 12 |
| 👁️ Keen Eyes | 1 | Arrow towers see camo at Lv 3+ | 8 |
| 🏦 Royal Interest | 2 | +2% farm interest rate | 6 / 12 |

## Medals & achievements

- **Medals** per map × difficulty, persisted in meta: win a run to earn
  🥉 bronze; 🥈 silver if you finish with ≥ 50% of your starting lives;
  🥇 gold if you leak **zero** enemies. Only improvements are kept.
- **Achievements** (persisted under `tower-achievements`, toast on unlock):

| Achievement | Unlock |
| --- | --- |
| 🏆 First Victory | Win any map on any difficulty |
| ⚔️ Exterminator | 1,000 lifetime kills |
| 🔥 Unstoppable | ×50 kill combo in one run |
| 🦊 Nine Tails | Ember Fox reaches Lv 10 |
| 🦉 Wise Beyond Years | Professor Hoot reaches Lv 10 |
| 🌻 Farm Empire | 5 Sunbloom Farms at once |
| 💎 Flawless Hard | No-leak win on Hard |
| 📅 Daily Devotion | Complete a daily challenge |

## Daily challenge

Seeded by the local date (`YYYYMMDD`) with a deterministic RNG (FNV hash +
mulberry32) — everyone gets the same challenge all day. It fixes the map,
difficulty and a wave-composition modifier:

| Modifier | Effect |
| --- | --- |
| 🦇 Bat Night | Double Sky Bats every wave |
| 🌻 Golden Harvest | Farms +50% yield, enemies +10% hp |
| 👑 Boss Rush | A boss every 3rd wave, +60 starting gold |
| 👻 Camo Swarm | Many more Camo Shades from wave 4, +40 gold |
| 🛡️ Lead Wall | Many more Lead Golems from wave 6, +40 gold |
| 💨 Thin Air | Enemies +15% speed, +120 starting gold |

One attempt per day is tracked in meta; first completion pays +6 ⭐ and the
📅 achievement. Daily runs cannot be retried for rewards — a daily save left
over from a previous day resumes as a standard run (modifier and rewards
dropped).

## Paragons (ultimate towers)

A **Lv 4 specialized tower** plus **two other towers of the same type** can
ascend (button in the tower panel, with a requirements checklist): the two
weakest others are consumed, the gold cost is paid, and the tower becomes a
one-of-a-kind **Paragon** — massive stat multipliers on top of its
specialization, a golden aura, camo detection and the ability to hit flying.
At most one Paragon per type; Paragons cannot be sold. Ascension triggers a
ceremony: fanfare, banner, screen flash (suppressed by the reduce-flashes
setting) and fireworks.

| Tower | Paragon | Cost | Identity |
| --- | --- | --- | --- |
| 🏹 Arrow | 🌩️ Stormcaller | 420 | Armor-piercing storm arrows at double rate |
| 💣 Cannon | 💥 Earthshaker | 750 | Colossal armor-crushing shells, huge splash |
| ❄️ Frost | 🥶 Winterheart | 480 | Bolts that slow to 20% for 3.5 s |
| ⚡ Tesla | ⛈️ Thunderhead | 850 | Chains to +4 extra foes, almost no falloff |
| 🎯 Sniper | 🌠 Horizon Piercer | 950 | Extreme range, 60% crits at 4×, pierces armor |
| 🧪 Alchemist | ☠️ Plaguebringer | 600 | Triple poison that melts armor |
| 🌻 Sunbloom Farm | 🌳 Midas Grove | 650 | Triple payout, double interest on triple the bank |
| 🎵 Bard Sprite | 🎶 Siren Eternal | 700 | Overwhelming aura buffs + camo detection for all |

## Save / resume

The run autosaves to `localStorage` (`tower-save-v1`, versioned) at every wave
start and every wave clear: map, difficulty, challenge mode, wave, gold, lives,
towers (type, position, level, spec, paragon flag, targeting, invested, kills),
hero, special cooldowns, run stats, the meta-modifier snapshot and a
`rewarded` flag. The menu shows a **Continue** button while a save exists;
resuming restarts the saved wave from the beginning with your board intact.
Saves are cleared on victory/defeat, and corrupt or outdated saves are ignored
(every field is validated — enum fields, finite numbers, tower specs, paragon
consistency — so hand-edited or truncated localStorage cannot crash the game).
The `rewarded` flag marks freeplay saves created after a victory, so resuming
one never pays end-of-run rewards twice.

## Freeplay (endless)

After victory you can continue into **freeplay**: waves continue past 20 with
scaling enemy hp (`hpScale` adds +12% per endless wave on top of the normal
curve) and a **⭐ score** — kills, bosses (×5), combo milestones and wave
clears all add score. Every 10th freeplay wave is a milestone (banner + bonus
gold + 2 ⭐ shards). The end screen shows your final score, which is saved as
your personal best per map/difficulty/mode and shown on the menu map cards.

## Controls

| Action | How |
| --- | --- |
| Build a tower | Pick a tower card (or keys `1`–`8`), then tap/click a cell. The circle previews its range; green = valid, red = blocked. |
| Cancel building | `Esc`, right-click, or the Cancel link |
| Undo a placement | ↩ button for 3 s after placing — full refund |
| Inspect a tower | Tap/click a placed tower — shows stats and range |
| Targeting mode | 🎯 button in the tower panel or `T` — cycles First / Strong / Close / Last |
| Upgrade / sell | Buttons in the tower panel (sell refunds 70% of invested; specialized towers ask for confirmation; Paragons cannot be sold) |
| Specialize | At Lv 3, pick one of two specializations (permanent, Lv 4) |
| Ascend to Paragon | ✨ button in the tower panel once the checklist is met |
| Hero | Place/reposition button (or `H`) — free, one only. `R` / `V` = the hero's two abilities, reposition between waves for 🪙 15 |
| Specials | ☄️ Meteor (`Q`, then tap a target), ❄️ Freeze Wave (`W`), 💰 Gold Rush (`E`) — each on a cooldown |
| Start wave | **Start wave** button or `Space` |
| Call wave early | **⚡ Call wave early** button (during a wave) or `C` — bonus gold |
| Pause / speed | ⏸ button / `Space` during a wave; speed button or `F` (1× → 2× → 3× → 4×) |
| Auto-start waves | ⏩ button — starts the next wave after a short breather |
| Menu | ☰ button (top right) — progress autosaves |
| Mute / damage numbers | 🔊 and 🔢 buttons (top right) or `M` — persisted |
| Shortcuts help | `?` key or the ? button (top right) |

The pause menu also shows a live **FPS + render-quality readout** (quality
auto-adjusts between high/medium/low to keep phones smooth).

## Accessibility & display settings

Persisted under `tower-settings-v1`, toggled in the pause menu:

- 🔷 **Enemy shapes** — colorblind-safe shape icons drawn above every enemy.
- ⚡ **Reduce flashes** — suppresses full-screen flashes (e.g. the Paragon
  ascension flash) for photosensitivity.
- 🔠 **Large HUD text** — bigger HUD and panel text.
- ✋ **Left-handed layout** — build panel on the left (above the board on phones).

`prefers-reduced-motion` is also respected: screen shake, hit-stop and banner
animations are reduced or disabled automatically.

## Towers

| Tower | Cost | Role |
| --- | --- | --- |
| 🏹 Arrow | 50 | Fast, cheap, reliable single-target shots (10 dmg, 2.4/s, range 2.7) |
| 💣 Cannon | 110 | Slow shells with splash damage (38 dmg, 0.55/s, range 2.5); mostly ignores armor. Cannot hit flying |
| ❄️ Frost | 70 | Light damage but slows enemies to 52% speed for 1.8 s (range 2.6) |
| ⚡ Tesla | 130 | Lightning chains to 3 extra enemies (17 dmg, 0.95/s, range 2.6) |
| 🎯 Sniper | 150 | Huge range 4.7, 66 dmg, 25% chance to crit for 2.6×. Slow to fire. Always sees camo |
| 🧪 Alchemist | 90 | Poison flasks: stacking damage over time (11/s for 3 s, up to 6 stacks). Cannot hit flying |
| 🌻 Sunbloom Farm | 100 | Economy tower — never attacks. Pays 22 gold + 5% interest (on up to 160 banked) at the end of every wave; upgrades increase the yield |
| 🎵 Bard Sprite | 120 | Support sprite — never attacks. Its song grants towers in the aura +fire rate (and +range at higher levels) |

Upgrading to Lv 2/3 multiplies damage by 1.75× per level and adds range
(and splash/chain where relevant). Upgrade costs are 80% then 125% of the
base price. At Lv 3 each tower chooses **one of two specializations**
(260% of base price, permanent, becomes Lv 4):

| Tower | Specialization A | Specialization B |
| --- | --- | --- |
| 🏹 Arrow | 🌪️ Rapid Fire — +90% fire rate | 🗡️ Piercing — +70% damage, ignores armor |
| 💣 Cannon | 🎆 Cluster Bombs — +55% splash, +25% rate | 🏯 Siege Cannon — +120% damage, ignores armor |
| ❄️ Frost | 🧊 Deep Freeze — slows to 28% for 3 s | 🌨️ Blizzard Aura — damages + slows all in range |
| ⚡ Tesla | ⛈️ Storm Lord — chains +3, almost no falloff | 🔋 Overcharge — +110% damage, stuns primary |
| 🎯 Sniper | 👁️ Deadeye — 50% crit, 3.5× crit damage | 🚀 Railgun — +80% damage, blast, ignores armor |
| 🧪 Alchemist | ☣️ Plague — poison spreads on death | 🧫 Acid Bath — triple flask dmg, melts armor |
| 🌻 Sunbloom Farm | 🌾 Harvest — +70% payout, 30% chance of a golden bloom (double base) | 🏦 Bank — 2.5× interest on 3× the cap, +25% Gold Rush per Bank farm |
| 🎵 Bard Sprite | ⚔️ War Song — +20% damage, +10% crit in the aura | 🌙 Lullaby — slows enemies in the aura, grants camo detection |

## Heroes — 🦊 Ember Fox & 🦉 Professor Hoot

One hero joins every run, chosen in the menu (persisted in meta). A hero is a
one-of-a-kind unit you place for **free** (one only, cannot be sold). It gains
**XP from every kill within its range**, leveling up automatically from Lv 1
to Lv 10. It never dies; between waves you can **reposition it for 15 gold**.
Hero definitions are pure data (`HERO_DEFS` in `game.ts`); XP/leveling logic
is shared, stats/camo/abilities are per-hero.

| | 🦊 Ember Fox | 🦉 Professor Hoot |
| --- | --- | --- |
| Attack | Close-range ember bolts (range ~3.2 tiles) | Long-range magic bolts (range ~4.4 tiles) |
| Camo sight | Lv 5+ (also grants detection to towers within 3.5 tiles) | **From Lv 1** (no aura grant) |
| Lv 3 ability | 🔥 Flame Dash (`R`, 18 s) — AoE burn around the fox | ⏳ Time Dilation (`R`, 35 s) — global 50% slow for 4 s |
| Lv 7 ability | 🦊 Nine-Tail Nova (`V`, 40 s) — big AoE damage + slow | ☄️ Meteor Swarm (`V`, 50 s) — 5 meteors on the leading enemies |

Only the chosen hero is placeable in a run; the save file records which hero
was placed so a resumed run keeps it.

## Skins (cosmetic)

Unlockable palette swaps for towers and heroes — **no gameplay effect**.
Skins tint the canvas sprite (drawn to a scratch canvas and recolored
source-atop) and tint the build-card accent. Persisted under
`tower-skins-v1`; unlocked and selected in the **Collection** tab (tap a
tower/hero to cycle its unlocked skins).

| Skin | Applies to | Unlock |
| --- | --- | --- |
| 🎨 Classic | Towers + heroes | Default |
| ✨ Golden | All towers | ⭐ 25 shards |
| 🟢 Neon | All towers | 🔥 Unstoppable achievement |
| ❄️ Frost | All towers | 💎 Flawless Hard achievement |
| 🔥 Ember | All towers | ⭐ 15 shards |
| 👻 Spirit Fox | Ember Fox | ⭐ 12 shards |
| 🌙 Midnight Scholar | Professor Hoot | 🦉 Wise Beyond Years achievement |

## Daily quests

Three quests rotate in every local date (same seeded RNG as the daily
challenge: FNV hash + mulberry32, seed `tower-quests-<date>`). Progress
accumulates across the day's runs and is tracked in meta; each quest pays
Star Shards once when completed. Shown with live progress in the Collection
tab; completion toasts in-game.

| Quest | Goal | Reward |
| --- | --- | --- |
| 👻 Camo Hunt | Defeat 25 Camo Shades (day total) | ⭐ 4 |
| 🌻 Golden Harvest | Earn 400 farm gold (day total) | ⭐ 4 |
| ⚔️ Slayer | Defeat 150 enemies (day total) | ⭐ 3 |
| 👑 Giant Slayer | Defeat 5 bosses/blimps (day total) | ⭐ 5 |
| 🔥 On Fire | ×25 combo in a single run | ⭐ 3 |
| 🏰 Minimalist | Win a run with ≤ 8 towers built | ⭐ 6 |

Quest tracking uses pure stat counters on `GameState` (`camoKills`,
`farmGold`, `bossKills`) — no balance changes.

## Special abilities

| Special | Cooldown | Effect |
| --- | --- | --- |
| ☄️ Meteor Strike | 45 s | Tap a spot: massive area damage (scales with wave) |
| ❄️ Freeze Wave | 60 s | Freezes every enemy for 3 s (bosses 1.4 s) |
| 💰 Gold Rush | 75 s | Instant gold (scales with wave, +25% per Bank farm) |

(Quick Hands knowledge reduces these cooldowns.)

## Enemies & counters

| Enemy | Behaviour | Counter |
| --- | --- | --- |
| 🔴 Normal | The baseline grunt | Anything |
| 🟠 Fast | Quick runner | Frost towers |
| 🟣 Tank | Slow, huge health pool, costs 2 lives if it leaks | Sustained dps, snipers |
| ⚪ Armored | Flat armor shrugs off small hits | Cannons (÷4 armor), siege/railgun/piercing (ignore), acid |
| 💠 Wraith | Energy shield absorbs hits (from wave 6) | Poison bypasses the shield |
| 👻 Camo Shade | Invisible without camo detection (from wave 6) | Snipers always; tesla/frost Lv 3+; hero Lv 5+ aura; arrow Lv 3+ with Keen Eyes; Lullaby Bard aura; Paragons |
| 🛡️ Lead Golem | Immune to arrow/normal sniper physical damage (from wave 8) | Cannon splash, tesla, frost, poison, meteor, hero fire, piercing/railgun/siege specs |
| 🦇 Sky Bat | Flies straight from portal to castle (from wave 7) | Arrow, sniper, tesla, frost, hero (cannon/alchemist can't hit flying) |
| 👑 Boss | Every 5th wave. Very tanky, costs 6 lives | Everything, focused |
| 🚂 Iron Dreadnought | Blimp-class ground unit (from wave 10); splits into lead + armored escorts on death | Sustained dps, armor-breaking |
| 🛩️ Skyfort | Blimp-class flyer (from wave 15); splits into bats + camo on death | Anti-air focused fire |

Enemy health scales ~26% per wave; kill rewards and the wave-clear bonus keep
your economy growing. Kills within 2 s build a 🔥 combo — milestones at ×10,
×25 and ×50 pay bonus gold (25/60/150).

## Run stats & end screens

`GameState` tracks `goldEarned`, `bestCombo`, `towersBuilt`, `score`, `kills`,
`leaked` and `time` per run. Victory/defeat screens show kills, leaks, gold
earned, best combo, time played and score, plus the medal awarded and ⭐ shards
earned, with **Retry**, **Menu**, **📤 Share result** and (on victory)
**Continue freeplay** buttons.

## Code layout

- `src/game.ts` — pure game logic: maps (`MapDef` + themes + per-map balance
  modifiers), difficulties, challenge modes, daily modifiers, meta modifiers,
  paragons, waves, economy, simulation step. No DOM access, so it can be
  simulated headlessly. `createGame(mapId, difficulty, { modifiers, daily,
  mode })` takes all external effects as options.
- `src/render.ts` — all canvas drawing: per-map cached terrain (theme-driven),
  path geometry per map, portal/castle/keep, sprites, effects, adaptive
  quality.
- `src/meta.ts` — Star Shards, Knowledge upgrades, medals, best scores,
  achievements, daily challenge + daily quest RNG, run rewards, playtime; all
  `localStorage` persistence for meta (corrupt data is sanitized field-by-field).
- `src/skins.ts` — cosmetic skin definitions, unlock logic (shards /
  achievements) and persistence (`tower-skins-v1`). Pure data; the renderer
  applies the tints.
- `src/save.ts` — versioned run save/resume (`tower-save-v1`) with full
  validation of every restored field.
- `src/settings.ts` — accessibility & display settings (`tower-settings-v1`).
- `src/Menu.tsx` — menu screen with Play/Collection tabs (map cards with SVG
  path previews, stars, medals + best scores, difficulty, challenge modes,
  hero select, daily, knowledge shop, quests, skins, achievements, continue,
  custom maps, editor/bot entries).
- `src/Editor.tsx` — map editor screen: tap-to-draw path grid, theme picker,
  live validation, save/share.
- `src/customMaps.ts` — custom map persistence (`tower-custom-maps-v1`, max 5),
  `#map=` URL-hash encode/decode/import with full validation, registration
  with the game registry.
- `src/App.tsx` — screen routing, input (mouse/touch/keyboard), HUD (with
  challenge-mode and daily badges), autosave, end-of-run rewards, toasts,
  event→sound/shake wiring, paragon ceremony, bot demo AI, share results,
  hash-import on load.
- `src/sound.ts` — WebAudio synth sound engine (oscillators/noise only) plus
  generative per-map background music.
- `src/style.css` — dark theme, responsive phone-first layout.

### Persistence keys

| Key | Contents |
| --- | --- |
| `tower-meta-v1` | Star Shards, Knowledge ranks, chosen hero, medals, best waves, best scores, daily records, daily quest progress, playtime |
| `tower-achievements` | Unlocked achievements + lifetime stats (incl. per-hero max levels) |
| `tower-skins-v1` | Purchased skin unlocks + selected skin per tower type and hero |
| `tower-save-v1` | Autosaved run (versioned; corrupt saves ignored) |
| `tower-settings-v1` | Accessibility & display settings |
| `tower-muted` / `tower-music-muted` / `tower-music-volume` | Sound & music settings |
| `tower-floaters` / `tower-shake` / `tower-autostart` | Damage numbers, screen shake, auto-start toggles |
| `tower-tutorial` / `tower-tips` | Tutorial progress and seen contextual tips |
| `tower-custom-maps-v1` | Custom maps from the map editor (max 5; validated on load) |

## Wave history

- **v2.0-overnight** — game feel: synth sound engine, screen shake & hit-stop,
  boss health bar, wave preview & early call, kill combo, damage-number toggle,
  perf caps.
- **v2.1-overnight** — Wave 2 counters: Sunbloom Farm economy tower (with
  Harvest/Bank specs), Ember Fox hero (XP, Flame Dash, Nine-Tail Nova, camo
  aura), Camo Shades, Lead Golems, Sky Bats, targeting modes.
- **v2.2-overnight** — three maps with distinct paths and themes,
  Easy/Normal/Hard difficulties, menu screen, meta progression (Star Shards +
  8 Knowledge upgrades), medals per map×difficulty, 7 achievements with toasts,
  seeded daily challenges, versioned save/resume, run stats and score, freeplay
  endless.
- **v2.3-overnight** — blimp-class enemies (Iron Dreadnought, Skyfort, both
  split into escorts), Bard Sprite support tower (War Song / Lullaby specs),
  undo placement, auto-start waves, music engine with per-map moods, tutorial
  coach marks, contextual tips, keyboard shortcuts overlay.
- **v2.4-overnight** (this wave) — Coral Atoll map (water shimmer, lagoon
  keep), Paragons with ascension ceremony, five challenge modes (No Mercy,
  Purist, Blitz, Sandbox), accessibility settings (colorblind icons, reduce
  flashes, large HUD, left-handed), adaptive render quality with FPS readout,
  best scores on menu map cards, save validation hardening.
- **v2.4 wave 6 polish** — Atoll/Frost balance pass from bot sims (per-map
  enemy hp/speed modifiers + Atoll starting gold), bug hunt (corrupt-save
  crashes, sandbox achievement leak, double rewards on resumed freeplay saves,
  stale daily saves, blitz timer reset, hero reposition fee on same cell,
  Purist bans Bards too, freeplay final score now saved), challenge-mode and
  daily badges in the HUD.
- **v2.5-overnight** — second hero 🦉 Professor Hoot (long-range
  magic bolts, camo sight from Lv 1, Time Dilation at Lv 3, Meteor Swarm at
  Lv 7) with data-driven hero definitions, menu hero select (persisted) and a
  distinct owl sprite; cosmetic skins (golden/neon/frost/ember for all towers
  + one hero skin each) with canvas palette-swap rendering, card tints and a
  Collection-tab selector, persisted under `tower-skins-v1`; three rotating
  daily quests with meta-tracked progress and shard rewards; Collection screen
  (lifetime stats incl. playtime, medals grid, best scores, skins,
  achievements); new 🦉 Wise Beyond Years achievement; back-compatible save
  fields for hero kind/cooldowns. No core balance changes; `game.ts` stays
  pure (quest tracking is read-only stat counters).
- **v2.6-overnight** (this wave) — finish + QA: map editor (`src/Editor.tsx`)
  with tap-to-draw path grid, theme picker, live validation and save/share;
  custom maps persisted under `tower-custom-maps-v1` (max 5) with `#map=`
  URL-hash share/import (toast + auto-select on load) and full menu
  integration (previews, share/delete, medals, scores, save/resume); bot demo
  attract mode (AI plays, any tap exits, no rewards/saves); 📤 Share result
  on victory/defeat (Web Share + clipboard fallback); complete editor/bot/
  custom-map styling in `style.css` incl. phone layouts; installable PWA
  (manifest + original castle SVG icons + apple meta) with **no service
  worker** for auto-update safety (rationale above); bug fix: custom-map
  saves were rejected on cold load because the save was validated before
  custom maps registered — registration now runs first; editor save and hash
  import auto-select the new map so it is playable immediately. No new game
  systems; `game.ts` untouched.

## PWA (installable, deliberately no service worker)

The game ships a web app manifest (`public/manifest.webmanifest`: name
"Tower", `display: standalone`, theme/background `#080b12`, SVG castle icons
`public/icon.svg` + `public/icon-maskable.svg`) and the supporting meta in
`index.html` (`manifest` link, `theme-color`, apple mobile-web-app tags), so
supported browsers offer **Install / Add to Home Screen** and launch it
standalone.

**There is intentionally no service worker.** This project's update channel
is "every deploy must reach every player immediately" (see Auto-update &
releases below): the Android shell loads the Pages URL with a cache-busting
query so `index.html` is always fresh. A service worker would insert a cache
layer in front of that — serving a stale bundle after a deploy until the new
SW activates (which requires all clients to close), and risking mismatched
HTML/asset versions mid-update. Manifest-only installability gives the
standalone launch and icon without any of that lifecycle risk; plain HTTP
cache revalidation keeps every load current. If offline support is ever
needed, prefer the bundled-copy fallback the Android shell already has over
a web SW.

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

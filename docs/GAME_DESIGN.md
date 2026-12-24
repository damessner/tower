# Tower Defense Game Design Baseline

Status: **Baseline v0.5 — all four maps balance checked**. **Visual baseline v0.6 — shared illustrated roster, maps, and combat effects**. The approved scope is four maps, sixteen towers, and twelve enemies. Numeric values below are implementation and balancing targets, not final shipped balance.

## 1. Product target

- Android phone game written in Kotlin.
- Landscape-first presentation with a usable portrait layout.
- Offline, single-player tower defense with persistent local progression.
- The React showcase remains the visual reference; it is not the runtime engine.
- No accounts, online play, monetization, or procedural maps in the first release.

## 2. Core loop

1. Select an unlocked map.
2. Spend starting gold to place towers on buildable plots.
3. Start waves manually or with the enabled auto-start option.
4. Earn gold from kills and wave completion.
5. Upgrade, retarget, or sell towers between and during waves.
6. Survive all waves with at least one life to complete the map.
7. Completing a map unlocks the next map and its content.

## 3. Rules baseline

| Setting | Baseline |
| --- | --- |
| Starting lives | 20 |
| Starting gold | 400 |
| Wave clear bonus | 20 + 5 × completed wave number |
| Tower levels | 3: base level plus two upgrades |
| Upgrade cost | Level 2: 75% of base cost; level 3: 125% of base cost, rounded to nearest 5 |
| Upgrade effect | +40% damage and special potency per level; +5% range per level; cooldown unchanged |
| Sell refund | 70% of total tower investment |
| Default targeting | First enemy along the path |
| Optional targeting | First, last, strongest, weakest, closest |
| Game speeds | Pause, 1×, 2×, 3× |
| Map completion | Finish every wave with at least one life remaining |
| Map unlock | Complete the immediately previous map once |
| Tower unlock | Derived from unlocked maps; no separate tower purchase or unlock currency |
| Replay reward | No duplicate map or tower unlocks |

Upgrade costs are stored per tower so exceptions can be balanced without changing the engine.

## 4. Maps and progression

All maps use a 16 × 10 grid. Paths may begin and end just outside the grid. Towers can only be placed on explicit plots, never on path cells or occupied plots.

| Order | Map | Lives / gold | Buildable plots | Tower access | Enemy introductions | Unlock requirement |
| --- | --- | ---: | ---: | --- | --- | --- |
| 1 | Greenfield | 20 / 400 | 11 | Arrow, Cannon, Frost, Tesla | Grunt, Runner, Tank, Boss | Available at install |
| 2 | Desert Ruins | 50 / 700 | 11 | Mortar, Flame, Sniper, Venom | Scarab, Sandworm | Complete Greenfield |
| 3 | Frostpeak | 50 / 700 | 12 | Glacier, Storm, Prism, Drone | Yeti, Wisp, Snowstalker | Complete Desert Ruins |
| 4 | Void Citadel | 50 / 1000 | 13 | Singularity, Railgun, Inferno, Chrono | Phantom, Riftling, Devourer | Complete Frostpeak |

Each map has ten waves. Waves 1–2 teach the map, waves 3–5 introduce its enemies, waves 6–9 mix previous and new threats, and wave 10 is the map finale:

- Greenfield: Boss-led finale.
- Desert Ruins: Sandworm pack finale.
- Frostpeak: Yeti-led finale.
- Void Citadel: Devourer finale with Riftling support.

Exact wave counts, delays, and spawn intervals are runtime content and must validate against the content schema.

## 5. Combat rules

- Enemies follow waypoints at their configured speed; slows and movement effects never move them off the path.
- A leak removes the enemy and subtracts its configured leak damage from player lives.
- Damage order is shield, then armor, then health. Armor reduction cannot reduce a hit below 1 damage.
- Slow effects use the strongest active slow; durations refresh instead of stacking.
- Freeze stops movement for its configured duration. Slow resistance reduces both slow potency and slow/freeze duration.
- Evasion uses a deterministic seed per enemy, tower, and simulation tick; damage-over-time ticks bypass evasion.
- Speed auras use current path positions, affect other enemies in radius, and never affect their source.
- Burn and poison apply in fixed 0.5-second ticks. Reapplication replaces the same effect type instead of stacking indefinitely while preserving progress toward the next tick.
- Chain attacks cannot hit the same enemy twice during one attack.
- Beam and piercing attacks damage each enemy at most once per attack.
- Gravity damages the primary target and pulls targetable enemies in tower range backward along the path by at most 0.5 cell per effect, clamped at the path start.
- Burrowed enemies continue moving but cannot be targeted.
- Blinks move enemies forward along the path by at most 1 cell and cannot move them past the base. Freeze prevents scheduled blinks.
- Shields absorb damage before armor and health and do not regenerate unless explicitly configured.
- Speed auras affect other enemies, not the source itself.
- Meteor attacks use their configured splash radius. Time bubbles slow every targetable enemy in tower range using the configured remaining-speed factor.
- Boss and spawner behaviors can coexist on the same enemy. Spawned enemies use their normal health, bounties, leaks, and wave-clear requirements.

## 6. Tower content baseline

Range is measured in grid cells. Damage and cooldown values match the visual prototype. Costs are new baseline values for the runtime schema.

| ID | Map | Cost | Range | Damage | Cooldown | Behavior |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| arrow | Greenfield | 100 | 2.6 | 12 | 0.5s | Fast single-target |
| cannon | Greenfield | 175 | 2.2 | 40 | 1.6s | Splash, 0.8-cell radius |
| frost | Greenfield | 150 | 2.4 | 6 | 1.0s | 50% slow for 2s |
| tesla | Greenfield | 200 | 2.0 | 20 | 1.2s | Chain to 3 targets |
| mortar | Desert Ruins | 250 | 3.4 | 70 | 2.4s | Splash, 1.2-cell radius |
| flame | Desert Ruins | 175 | 1.6 | 8 | 0.2s | Burn for 12 damage over 3s |
| sniper | Desert Ruins | 300 | 4.5 | 90 | 2.0s | Prefers strongest target |
| venom | Desert Ruins | 200 | 2.3 | 10 | 0.8s | Poison for 30 damage over 5s |
| glacier | Frostpeak | 275 | 2.8 | 18 | 1.4s | Freeze for 1s within 1 cell |
| storm | Frostpeak | 325 | 3.0 | 32 | 1.8s | Strike up to 5 targets |
| prism | Frostpeak | 350 | 3.8 | 24 | 0.9s | Piercing beam |
| drone | Frostpeak | 300 | 2.5 | 14 | 0.4s | Autonomous attack from any angle |
| singularity | Void Citadel | 400 | 2.7 | 16 | 2.2s | Pull enemies in range backward by 0.5 cell |
| railgun | Void Citadel | 500 | 5.0 | 120 | 2.8s | Pierce every target in a line |
| inferno | Void Citadel | 450 | 3.2 | 100 | 3.0s | Meteor splash, 1.5-cell radius |
| chrono | Void Citadel | 375 | 2.4 | 4 | 1.5s | Time bubble with 0.65 remaining-speed factor |

## 7. Enemy content baseline

Health and speed values match the visual prototype. Bounty and leak damage are new baseline values.

| ID | Map | Health | Speed | Bounty | Leak damage | Behavior |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| grunt | Greenfield | 100 | 1.0× | 12 | 1 | Normal |
| runner | Greenfield | 60 | 1.8× | 8 | 1 | Normal, fast |
| tank | Greenfield | 300 | 0.6× | 35 | 2 | Armor reduces each hit by 3 |
| boss | Greenfield | 1200 | 0.4× | 150 | 5 | Boss |
| scarab | Desert Ruins | 180 | 1.2× | 22 | 1 | Armor reduces each hit by 4 |
| sandworm | Desert Ruins | 420 | 0.7× | 50 | 3 | Periodically burrowed and untargetable |
| yeti | Frostpeak | 650 | 0.5× | 75 | 3 | 60% slow resistance |
| wisp | Frostpeak | 90 | 2.0× | 12 | 1 | 25% evasion |
| snowstalker | Frostpeak | 240 | 1.4× | 30 | 1 | Nearby allies gain 15% speed |
| phantom | Void Citadel | 380 | 0.9× | 50 | 2 | 200-point shield |
| riftling | Void Citadel | 160 | 1.7× | 22 | 1 | Blink 1 cell forward every 4s |
| devourer | Void Citadel | 2400 | 0.35× | 300 | 10 | Final boss; spawns 2 Riftlings every 6s |

## 8. Runtime decisions

- Use stable string IDs in runtime content; numeric map order is for presentation only.
- Keep simulation in pure Kotlin with a fixed-timestep update and deterministic targeting.
- Render with Android UI tools separately from simulation state.
- Store sprite colors and behavior parameters with runtime content so rendering does not duplicate game data.
- Derive tower availability from unlocked map IDs rather than saving a second unlock list.
- Version both content and save data so future migrations are explicit.
- Validate IDs, map references, wave references, path cells, and plots in addition to JSON Schema validation.

## 9. First vertical-slice acceptance criteria

Greenfield must support the complete loop with Arrow, Cannon, Frost, and Tesla against Grunt, Runner, Tank, and Boss:

- Place, select, upgrade, retarget, and sell towers.
- Follow the path and apply damage, splash, slow, and chain behavior.
- Spawn ten waves and award kill and wave-clear gold.
- Pause and change game speed without changing simulation outcomes.
- Win with lives remaining or lose at zero lives.
- Complete Greenfield and unlock Desert Ruins after restarting the app.

## 10. Review notes

The scope and unlock structure are approved for implementation. Starting gold increased from 300 to 400 after the first headless Greenfield strategy could not fund adequate coverage by wave 4; 400 passes the same ten-wave strategy. Desert uses a lighter wave curve and per-map overrides of 50 lives and 700 gold after 20-life runs and 500/600-gold runs failed late; the canonical 50/700 strategy wins all ten waves. Frostpeak retains its original wave curve and uses 50 lives / 700 gold after 500 and 600 gold failed by wave 5; 700 passes all ten waves. Void Citadel retains its original wave curve and uses 50 lives / 1000 gold after 700 gold failed on wave 5; 1000 passes all ten waves. Other costs, bounties, leak damage, upgrade scaling, and wave bonuses remain baseline values for further balancing, not immutable final values.

## 11. Visual presentation baseline

- `android/content/sprites.json` is the canonical vector-scene catalog for all sixteen towers and twelve enemies. Android Compose and the React preview consume the same scenes rather than maintaining separate artwork.
- Sprite scenes use layered fills, outlines, rim lights, and color roles derived from runtime definitions. Optional motion annotations drive spinning, pulsing, bobbing, and recoil without changing gameplay state.
- Maps use gradient terrain, deterministic decoration, layered roads, animated direction markers, illuminated build plots, range gradients, and spawn/base portals.
- Combat presentation is driven by timestamped visual events emitted by the deterministic engine. Projectiles, beams, chains, impacts, status effects, hits, deaths, spawns, blinks, and leaks expire on simulation time and remain synchronized with pause and game speed.
- Visual events are presentation only: they do not alter damage, targeting, movement, economy, wave completion, saves, or progression. Determinism tests cover effect playback and expiration.
- The interface baseline is a dark arcane-tech theme with custom map cards, modular status panels, detailed tower statistics, and reduced-motion support in the React preview.

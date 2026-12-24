# 🏰 Tower

A tower defense game in the browser. Enemies march from the portal along the
dirt path to your castle gate — build towers beside the path, earn gold for
every kill, and don't let your lives reach zero. Survive **15 waves** to win,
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
| Build a tower | Pick a tower card (or keys `1`–`3`), then tap/click a cell. The circle previews its range; green = valid, red = blocked. Build mode stays active while you can afford more. |
| Cancel building | `Esc`, right-click, or the Cancel link |
| Inspect a tower | Tap/click a placed tower — shows stats and range |
| Upgrade / sell | Buttons in the tower panel (max level 3; sell refunds 70% of everything invested) |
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

Upgrading a tower multiplies its damage by 1.75× per level and adds range
(and splash for cannons). Upgrade costs are 80% then 125% of the base price.

## Enemies

| Enemy | Behaviour |
| --- | --- |
| 🔴 Normal | The baseline grunt |
| 🟠 Fast | Quick triangle runner — frost towers earn their keep here |
| 🟣 Tank | Slow, huge health pool, costs 2 lives if it leaks |
| ⚪ Armored | Flat armor shrugs off small hits; answer with cannons |
| 👑 Boss | Every 5th wave. Very tanky, costs 6 lives if it gets through |

Enemy health scales ~22% per wave; kill rewards and the wave-clear bonus keep
your economy growing. Towers target the enemy furthest along the path.

## Code layout

- `src/game.ts` — pure game logic (path, waves, economy, simulation step).
  No DOM access, so it can be simulated headlessly.
- `src/App.tsx` — canvas rendering, input (mouse/touch/keyboard), HUD.
- `src/style.css` — dark theme, responsive layout (side panel on desktop,
  stacked with compact tower cards on phones).

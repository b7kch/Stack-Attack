# PlateStack (Stack Attack)

**Live Demo:** https://stack-attacknew.vercel.app/

An interactive 3D **LIFO (Last-In, First-Out) Stack Visualizer** built with React, Tailwind CSS, Three.js, `@react-three/fiber`, and `@react-three/drei`.

## Features
- **Exact Parametric Stacking (`topY(r) - bottomY(r)`):** 5 distinct `LatheGeometry` plate and bowl profiles (`Dinner Plate`, `Soup Bowl`, `Dessert Dish`, `Salad Plate`, `Pasta Bowl`) plus a `Random Type` option, seated on a cork trivet with zero overlap and zero floating.
- **Pure-Physics Push, Pop & Peek Choreography:**
  - **PUSH (+):** Drops a randomly glazed stoneware plate onto the top of the stack with a micro damped weight-ripple on the plates beneath it.
  - **POP (−):** Anticipation lift, forward-right throw arc, and counter-impact shatter into 14 two-tone ceramic shards and porcelain crumbs bouncing off the real countertop surface.
  - **Peek TOP:** Smoothly lifts and highlights the top plate without removing it.
- **Modern Country 3D Kitchen:** Loads `/models/kitchenfbx.fbx` with a cohesive procedural PBR material-coloring pass, raycasted left countertop placement, dynamic ACES Filmic lighting, and a built-in **Align Kitchen** popover.
- **Interactive LIFO Learning Panel:** Live action narration, clickable Mini Stack Ladder synced 1:1 with the 3D plates, variable **Stack Limit** (`3–15`), empty-state / overflow indicators, and timestamped operation log.
- **Web Audio API Sound Effects:** Synthesized ceramic clink on Push and shatter burst on Pop with a Mute/Unmute toggle.
- **Camera Controls:** Orbit, pan, zoom, `Front` / `Side` / `Top` / `Reset` presets, and smart `Auto-Frame` that yields immediately to manual input.

## Run Locally

```bash
npm install
npm run dev
```

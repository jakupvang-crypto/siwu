# AI Command & Progress Dashboard

A dark-mode "mission control" dashboard. It's a React app whose dashboard code lives in one file, `src/App.jsx`, styled with Tailwind and lucide-react icons. The flow graph is drawn on an HTML5 canvas at 60fps.

## Run

```bash
npm install
npm run dev      # dev server
npm run build    # outputs dist/index.html: one self-contained file with JS, CSS and fonts inlined
```

A prebuilt copy is in `standalone/dashboard.html`. Open it in a browser; it needs no network or server.

## Features
- **Top bar**: tabs (Overview / Pipeline / Neural Map / Logs / Settings), a `LIVE • ACTIVE` pill, search (`/` to focus), `HEATMAP | 3D GRAPH` toggle, a live clock, and `SIMULATE PROGRESS`.
- **Flow graph**: glowing bezier streams run from every queued task into the `MASTERMIND` core, then branch to a rotating 3D constellation of category nodes. Light pulses travel along the streams.
  - Hover or click a task to highlight its route.
  - Click the hub or a category node to open the inspector.
  - Hover a category node to stop the rotation.
- **Execution log**: a timestamped feed that auto-scrolls and can be filtered by tag.
- **Quick-add**: type a task and press Enter. It appears in the queue, wires into the graph and fires pulses. Add a tag such as `#design`, `#test` or `#deploy` to pick its category.

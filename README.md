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
- **Top bar** (two rows): BACK, tabs, a `LIVE • ACTIVE` pill and the clock; then `<GO>`, the `HEAT MAP | 3D GRAPH` toggle, the task count, search (`/` to focus), `REPLAY` and `SIMULATE PROGRESS`.
- **Flow graph**: a dense queue of task tickers and status codes. Glowing streams fan from every row into a single MASTERMIND core orb, then split into fiber bundles that run into 3D dot clusters, one per category. Drag to turn the clusters, scroll to zoom, and click a cluster or badge to inspect it.
  - Hover or click a task to highlight its route.
  - Click the hub or a category node to open the inspector.
  - Hover a category node to stop the rotation.
- **Execution log**: a timestamped feed that auto-scrolls and can be filtered by tag.
- **Quick-add**: type a task and press Enter. It appears in the queue, wires into the graph and fires pulses. Add a tag such as `#design`, `#test` or `#deploy` to pick its category.

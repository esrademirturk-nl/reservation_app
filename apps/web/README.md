# Waypad — web app

React web app for Waypad: trips, day plans, bookings, wallet, suggestions, place audio guides and the travel book.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # output in dist/
npm run lint
```

## Demo mode and live mode

| | Demo (default) | Live |
|---|---|---|
| Turned on by | no `VITE_API_URL` | `VITE_API_URL=https://…/api/v1` at build time |
| Data | the Rome/Prague story in `src/data/demo.ts` | the signed-in user's trips and bookings from the API |
| "Today" | fixed at 30 Oct 2026 (demo switcher) | the real date |
| Sign-in | none | `/signin`, `/signup` (with opt-in consents) |

Run live mode locally against the API (see [`apps/api`](../api/README.md)):

```bash
VITE_API_URL=http://localhost:3000/api/v1 npm run dev
```

In live mode the API data is loaded into the same arrays the demo uses (`src/lib/live.ts`), so every
screen and every computed value works unchanged; after a change the data is simply loaded again.
API client and tokens: `src/lib/api.ts`. For GitHub Pages, set the repository variable `WAYPAD_API_URL`.

Not connected yet in live mode (still demo content): day plan, suggestions, place guides, wallet passes, travel book.

- Demo data: `src/data/` (today is fixed at 30 Oct 2026 in `demo.ts`)
- Computed values (readiness, gaps, deadlines): `src/lib/trips.ts`
- Design tokens and dark mode: `src/index.css`

Project documentation lives in [`/docs`](../../docs): [product](../../docs/PRODUCT.md), [screens and routes](../../docs/SCREENS.md), [data model](../../docs/DATA-MODEL.md), [architecture](../../docs/ARCHITECTURE.md) and the [demo script](../../docs/DEMO-SCRIPT.md).

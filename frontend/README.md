# frontend/ — PulseFlow web (Next.js App Router)

Owned by **Claude Code** per `AGENTS.md`. Talks **only** to the BFF (`/bff/v1/*`) defined in `docs/API_CONTRACT.md`.

```sh
npm install
npm run dev     # http://localhost:3000
npm run build
```

`NEXT_PUBLIC_BFF_URL` (default `http://localhost:3001`) points at the BFF — see `.env.example`.

| Route | Surface | BFF calls |
|---|---|---|
| `/` | Animated landing: bio-pulse hero, Live Activity showcase, 3-pillar bento, architecture, demo-labelled pricing/reviews, FAQ | `GET /landing` (falls back to a static, clearly labelled "Offline sample" if the BFF is down) |
| `/app` | Energy Rhythm Score, pillar cards, quick-log, timeline + undo, 7-day streak, settings drawer, iPhone 18 Live Activity Studio | `GET /dashboard`, `GET /live-activity`, `POST /intakes`, `DELETE /intakes/:id`, `POST /eye-breaks/complete`, `PATCH /settings`, `POST /day/reset` |

Layout: `src/lib/types.ts` (contract types), `src/lib/bff.ts` (envelope-unwrapping client), `src/components/phone.tsx` (Dynamic Island / Lock Screen / Widget / iPhone frame), `landing.tsx`, `studio.tsx`.

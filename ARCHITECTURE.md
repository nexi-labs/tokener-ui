# tokener-ui architecture

How the web application is put together, for people changing it. For running and building it, see [README.md](README.md).

## One app, four surfaces

A single Next.js 15 App Router application serves everything. Route groups keep the surfaces apart without changing any URL.

| Group | Layout | What it does |
| --- | --- | --- |
| `(site)` | `SiteWaves` background, announcement bar, `SiteHeader`, footer | Public marketing pages. Server rendered, no authentication. |
| `docs` | `DocsShell` (header, search, navigation, background) | Documentation. Content is data in `src/lib/docs/`. |
| `(auth)` | Centered card on the login carousel | Sign in, sign up, verification, recovery. |
| `(console)` | `ConsoleAuthGate`, `Sidebar`, `TopBar`, a stack of gates | The Control Plane console. Client rendered after the gate. |

Because groups do not change URLs, two groups can claim the same path by accident. `scripts/check-routes.cjs` runs before `dev` and `build` and fails on that.

## Signed in and the sample workspace

`AuthProvider` (`src/lib/auth/AuthProvider.tsx`) holds one of four states: `loading`, `anonymous`, `session` and `demo`. `ConsoleAuthGate` sends anonymous visitors to `/login` and decides which data source each product area connects to.

- **session**: a person signed in with email and password or single sign on. The access token is kept in memory. The refresh token is an HttpOnly cookie on this origin, which is why the API is reached through the same-origin `/api` rewrite in `next.config.mjs`.
- **demo**: the sample workspace. The browser holds seeded data for a fictional organization in `localStorage`, under keys beginning `tok.` or `tokener.`. It never calls the API.

`src/lib/api/client.ts` is the only HTTP client. It adds the bearer token, turns problem documents into `ApiError` with a stable `code`, and on a 401 asks the auth provider to refresh once before calling `onUnauthorized`. Nothing in the sample workspace imports it at runtime.

## State per product area

Each product area (`mlops`, `refinery`, `crucible`, `agents`, `gateway`, `billing`, `org`, `tenants` and others) has the same shape under `src/lib/<area>/`:

- Types and the domain rules, with no React in them, so they can be checked by plain scripts.
- Sample data (`fixtures.ts` or `seed*.ts`).
- A store the screens subscribe to.
- For areas with a real backend, `live/driver.ts` and `live/mappers.ts`. The driver reads the API into the store and carries out each write by calling one route and refreshing what it changed, so a screen shows what the server says and not what the browser guessed. Mappers turn API shapes into the store's shapes.

`ConsoleAuthGate` calls `connect<Area>Demo()` or `connect<Area>Live()` for each area depending on the auth state. A screen does not know which one it has.

The same areas are what the command line client in `tokener-platform/tokener-cli` reaches through the API, so a route added for a live driver is usually a command to add there too.

## The console shell

`src/app/(console)/layout.tsx` wraps every screen in gates, outside in: authentication, shell state, operator-only areas (`OperatorGate`), payment state (`PaymentGateProvider`), suspended organizations (`SuspendedGate`) and module visibility (`ModuleGate`). The sidebar items come from `src/lib/nav.ts`; `scripts/check-permissions.cjs` checks the permission tables.

Platform Administration screens (`src/app/(console)/platform/`) show only to platform operators and are deliberately absent from the public documentation.

## Documentation site

`src/lib/docs/` holds the content as data:

- `types.ts` defines `Block` (paragraph, heading, steps, table, code, callout, cards, screenshot, flow, hub, sequence and more).
- `content/<section>.ts` holds the pages of a section. `overviews.ts` holds each section's landing page and its hub diagram.
- `registry.ts` builds the section list, the flat page list, previous and next links and the search index from that data.
- `src/components/docs/Blocks.tsx` renders blocks. `Diagrams.tsx` and `HubCanvas.tsx` draw flow, hub and sequence diagrams. Hub diagrams use a canvas with links, moving dots and a hover highlight.

To add a page, add an object to a section's `pages` and, if it needs a picture, a shot to `scripts/docs-shots/<section>.json`. See `src/lib/docs/AUTHORING.md`.

## Marketing site visuals

- `SiteWaves` draws the soft green line field on a fixed canvas behind the site and moves a few glass tiles with brand and infrastructure icons by transform. Phases swing back and forth, so motion is slow and never drifts one way.
- `ControlPlaneDiagram` on the home page is a client component with a timed story (steps with a moving packet along the links between the gateway, policies, budgets, agents, MLOps and the audit log).
- Headings use `font-canela`: Canela, then Canela Text, then the bundled Fraunces, then Georgia.

### Motion

These visuals ignore `prefers-reduced-motion` on purpose: they are decorative, slow, and part of how the product is presented, and a static page was reported as broken. The cost is that someone who asked their system for less motion still gets some. To honor the setting, read `window.matchMedia("(prefers-reduced-motion: reduce)")` in `SiteWaves.tsx`, `ControlPlaneDiagram.tsx` and `HubCanvas.tsx` and draw one still frame when it matches, which is how they behaved earlier. Everything else follows the setting: a rule in `globals.css` shortens every CSS animation and transition under `prefers-reduced-motion: reduce`, except inside an element with the `tok-keep` class (the home diagram uses it).

## Testing

There is no browser test suite yet. Confidence comes from:

- `npx tsc --noEmit -p .` and the production build.
- `scripts/check-*.ts` and `.cjs`: rule engines, API clients against recorded contracts, seed data and permission tables. Run one with `node_modules/.bin/sucrase-node scripts/check-<name>.ts`.
- The documentation screenshot runner, which doubles as a smoke test: it fails when a screen it opens does not render the element it waits for.

## Decisions worth knowing

| Decision | Reason |
| --- | --- |
| One app for site, docs and console | One deployment, one design system, links between them stay relative. |
| API through a same-origin rewrite | The refresh cookie stays first party; no CORS. The cost is one image per control plane address. |
| Content as data for the docs | Search, navigation and overviews come for free and every page has the same shape. |
| Sample workspace in the browser | Anyone can try the product without an account and without a server. It is clearly marked and never reports real success. |
| Fonts bundled, no network font fetch | The product is meant to run on a network with no outside access. |

## Marketing site hardware art

`src/components/site/hw` holds the site's illustrations. They are original SVG, drawn in code. The isometric scenes (`RackScene`, `StackScene`) write their shapes flat and let one affine `transform="matrix(...)"` per face do the projection, so text and icons skew with the surface they sit on. `InfraSkyline` is a flat strip: columns of rack-unit blocks from a fixed generator (so server and client markup match), four gantries that stand for the gateway, policy, budget and audit checkpoints, and a dashed rail with one packet. It has a light and a dark tone, uses greys plus one thin green line per gantry so it can sit behind text, and is placed absolutely at the bottom of a section that reserves room for it with bottom padding. Motion is CSS (`tok-blink`, `tok-fan`, `tok-rail` in `globals.css`), and every animated element carries `tok-keep` so it keeps moving when the system asks for reduced motion, like the rest of the site. `GpuFleet` and `TelemetryStrip` start from fixed values so server and client markup match, then drift on a timer; their figures are kept in the ranges real 80 GB accelerators and a mid-sized estate show. `RackScene` is a client component. Its units come from `rackData.ts` (names, notes and links match the product pages), each unit has a progress value that is tweened in `requestAnimationFrame`, and the slid-out unit is drawn from that value (side face, top face with a clipped tray, faceplate). The hover zones are drawn at the rack's resting place under the receding rack, so a unit keeps the pointer while the rack moves; a timer closes the rack 3 seconds after the pointer leaves (longer for touch). `ProductArt` holds one flat animated panel per product page, chosen with the `art` prop of `PageHero`. The marketing site opts into a softer off-white by the `tok-site` class on the `(site)` layout. Each isometric scene uses fixed SVG ids, so draw each at most once per page. `HwArt` is the one entry point for pages that only want a picture (`gpu`, a non-interactive `rack`, or a `ProductArt` kind) and holds `SECTION_ART`, the docs section to art map. `tok-site` is also applied to the docs shell, the console layout and the auth screens, so all three share the site palette. The rack starts open on the Models and data unit (`REST`) and returns to it after the hold time; pulled units are drawn in order of their slide with the active one last, and the rack's push-back uses the capped sum of slides, which is what keeps switching smooth. The auth brand panel is `AuthAside` inside `BrandFrame`: keep it to one headline, one line and the rack (`RackScene interactive={false} auto tone="dark"`).

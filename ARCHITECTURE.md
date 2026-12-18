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
- `AgentZoomScene` on the home page (it replaced the older `ControlPlaneDiagram` story loop) is a full-width dark band (`tok-keep bg-ink-800`, no card or heading) holding a small live demo of the Constellation zoom-in view on sample data: one node in a slow rotating splash (`Splash` with `slow`), the agents it works with on the left, its RAG indexes and connections on the right with packets travelling the dashed links, and the governance circles orbiting it. Clicking any pill brings that agent, index or connection to the middle with its own surroundings (a Back button keeps a trail); hovering enlarges what is pointed at. It is a client component only for that click state; all movement is SMIL. On phones it is the node and its orbit, then two lists of buttons.
- Headings use `font-canela`: Canela, then Canela Text, then the bundled Fraunces, then Georgia.

### Motion

These visuals ignore `prefers-reduced-motion` on purpose: they are decorative, slow, and part of how the product is presented, and a static page was reported as broken. The cost is that someone who asked their system for less motion still gets some. To honor the setting, read `window.matchMedia("(prefers-reduced-motion: reduce)")` in `SiteWaves.tsx`, `HubCanvas.tsx` and draw one still frame when it matches, which is how they behaved earlier. Everything else follows the setting: a rule in `globals.css` shortens every CSS animation and transition under `prefers-reduced-motion: reduce`, except inside an element with the `tok-keep` class (the home diagram uses it).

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

`HeroField` draws the dotted squares on a canvas over a section. Fixed `spots` (fractions of the host, per page) wander slowly and light squares around them; the pointer lights a trail. Under reduced motion it never draws nothing: the spots are stamped once into a still layer (`base`) and the pointer trail still follows the pointer, so the pattern is visible on every system. `ConnectorHubScene` (home page) is a client scene that steps through choose, connect with a secret reference, test and use for one connector after another from `CONNECTOR_GROUPS`; the industry diagram's centre block is static, like the connectors diagram.

The Agent OS Constellation is alive through three pieces. `useLifecycle` diffs the agents between renders and reports `register`, `shutdown`, `resume`, `vanish` and `fail` effects with a duration (`FX_MS`); it also plays the arrival of an agent created in the last 20 seconds when the page opens. `Splash` draws the paint splat behind every agent and resource node from a seeded blob path and droplets, with no glow or blur. `Constellation` and `ConstellationResources` pick the class (`tok-pop`, `tok-down`, `tok-vanish`, `tok-up`, `tok-shake`, `tok-vibrate`) and the status chip, and intensify the line that carries work. The splash moves while a node works (SMIL rotate and path morph, independent of `prefers-reduced-motion`) and is still and greyed (`dull` in `lib/agents/brand.ts`) when it does not; its colour is the framework logo's (`agentSplash`) or `DEFAULT_SPLASH`. Connectors and channels show one only while a request is on them. It can be hidden (`tok.constellation.splash` in `localStorage`). Zooming in over a node, or double-clicking it, sets `front` in `Constellation`, which draws `ConstellationFocus`: a see-through layer with the node's characteristics and a connection map whose pills bring the next node forward. The node in the middle of the map is the canvas's own `AgentNode` or `ResourceNode` (passed in as `centre`, with `still` so it is not a control), scaled up, so it keeps its splash (drawn larger here, `splashScale`), ring and policy arcs. The small circles an agent wears on the canvas are not drawn on it in this layer: `badgesOf` in `Constellation.tsx` turns them into data (`FocusBadge`), and the layer draws them as bubbles that orbit outside the splash, turning at the splash's pace (`spinSeconds`, very slowly while the agent is idle), bouncing on dashed lines in their own colour, with a hover card, and a click that opens the agent's side panel without closing the layer. Hovering pauses the animation (`pauseAnimations`). `agentTabs` in `lib/nav.ts` decides which Agent OS pages are tabs; the rest are reached from the sidebar.

Durable runs, identity and releases are three pure modules with one small store. `runs.ts` models a run as steps with checkpoints: `resume` starts at the failed step and reads earlier ones from their checkpoints, `fork` rewinds to a step and replays it with a changed input as a new run that points to its source, `release` carries on a run that waited for a person, and `simulate` makes a replay deterministic so two runs can be diffed. `identity.ts` gives every governed agent a subject, a 24 hour credential (`rotate`, `revoke`), scopes from its granted tools and a `check` for each call (a tool that changes something needs a person named), and `actionsFrom` turns the tool-call spans of the traces into who made each call and for whom. `releases.ts` runs a version through a gate (`gateFor`, from the eval runs), a canary of 5, 25, 50 and 100 percent, and a watch (`breaches`) that rolls it back by itself when quality, cost or p95 leave their limits; a step is judged after 40 runs and a quiet agent at a small share is held with an explanation. `durable-store.ts` keeps their sample state in memory and is reset with the Agent OS sample. The pages are `/agents/runs`, `/agents/identity` and `/agents/releases`; like every Agent OS page outside `LIVE_HREFS` they show as not connected in a signed-in workspace until the service provides them. `scripts/check-agent-durable.ts` covers all three.

`LayeredScene` in `components/site/hw/StackScene.tsx` draws any ordered list of exploded slabs, hoverable from the slabs and from the list. The home page and the Refinery and MLOps pages (`DataToModelScene`) use it.

`SectionSplash` (`components/site/SectionSplash.tsx`) is the big flat background splash for a section: a server rendered SVG, absolutely placed and `-z-10`, so the section must be `relative isolate overflow-hidden`. Shapes come from `lib/agents/splash-shape.ts` (the same blob maths as the Constellation `Splash`, kept in a plain module so server components can import it). Movement is SMIL only (path morph about every 15 to 25 s, rotation every 55 to 160 s), so there is no client code; like the other decorative site motion it ignores reduced-motion. Use `tall` for a very tall section so the paint stays near its top. `PageHero` takes `splash={{side,set,seed}}` or `false`; without it the splash comes from `splashFor(title)`, and the product pages choose theirs in `SPLASH` in `product/[slug]/page.tsx`. `DocsShell` draws a `tall`, `strength={0.8}` one behind every docs page from `splashFor(pathname)`. The light `InfraSkyline` palette is deliberately darker than the page so it shows over the splash.

Telecom Hub (phase 1) is `src/lib/telecom/hub.ts`, pure logic and sample data, plus `store.ts`, an in-memory store like the durable one. The product name is the constant `TELECOM_HUB`. `rankSites` returns every site with its blockers (offline, wrong kind of site, does not reach the domain, too few free cards, data would leave the country) and notes, and the best fit with a one-sentence reason. `probe` is the connection test: it accepts only a secret reference (`vault://`, `secret://` or `env://`), never a pasted secret, and returns a fixed sample record. `validatePlacement` allows only phase 1, read-only jobs with every system connected. `decide` is the gateway: untrusted or uncatalogued server, a system the agent was not given, then a change tool for a read-only agent. Placing an agent also calls `agents.register` so it shows in Agent OS. The pages are `/telecom`, `/telecom/deploy`, `/telecom/sites` and `/telecom/gateway`, wrapped in `SampleGate`, so a signed-in workspace shows them as not connected until the service provides them. `scripts/check-telecom.ts` covers the logic.

Industry examples and the product tour live in `src/components/stories/`, mounted once in the console layout. `StoryHost` watches the path: when it is the first page of a section (`OVERVIEW` in `src/lib/stories/stories.ts`) and the person has not turned examples off, it picks a story at random (not the one shown last) and shows it in a dialog over the page. `StoryScene` draws one of five settings (tower, bank, factory, logistics, fintech) at the left, the agent in `Splash` in the middle and its systems at the right; colours come from the theme tokens. `Tour` blurs the page with four panels around a sharp window over the element carrying `data-tour="..."` (set in `Sidebar.tsx` and `TopBar.tsx`), skips steps whose element is not on screen, and sets `data-tour` on the body so `StoryHost` waits. Choices are kept in localStorage (`tok.stories.off`, `tok.tour.done:<email>`, and `tok.tour.off` for scripted runs) and every read and write is guarded.

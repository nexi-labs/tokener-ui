# tokener-ui

The tok∑ner web application: the public marketing site, the documentation site and the Control Plane console, in one Next.js app.

| Part | Address | Needs sign in | Source |
| --- | --- | --- | --- |
| Marketing site | `/`, `/product/*`, `/pricing`, `/solutions/*`, `/developers/*` and others | No | `src/app/(site)/` |
| Documentation | `/docs` | No | `src/app/docs/`, content in `src/lib/docs/` |
| Sign in and sign up | `/login`, `/signup` and the account recovery pages | No | `src/app/(auth)/` |
| Control Plane console | `/dashboard` and every screen in the sidebar | Yes, or the sample workspace | `src/app/(console)/` |

The console can run in two ways. **Signed in**, it calls the control plane API as the person who signed in. In the **sample workspace** (the "Try the sample workspace" link on the home page) it runs on local sample data for a fictional organization and never contacts a server. Nothing done in the sample workspace is saved to a real organization.

## Requirements

- Node.js 20 or newer (22 recommended, the container image uses 22)
- npm 10 or newer
- A running tok∑ner control plane for the signed-in console. The marketing site, the documentation and the sample workspace need no backend.

## Run it

```bash
cd tokener-platform/tokener-ui
npm ci
npm run dev          # http://localhost:3000
```

From the repository root, `make ui-install`, `make ui-dev`, `make ui-build` and `make ui-verify` do the same.

To work against a backend, point the app at it (see [Configuration](#configuration)). For a console with no real backend, use the sample workspace. For local backends of single products, the repository root has `make agentos-dev`, `make crucible-dev` and `make refinery-dev`, each printing the `TOKENER_API_ORIGIN` to use.

## Configuration

The browser calls `/api/...` on the same origin, and the Next.js server forwards it to the control plane. That keeps the refresh cookie first party, so there is no CORS and no third-party cookie rule to satisfy. Copy `.env.example` to `.env.local` to set these values.

| Variable | When | Default | Meaning |
| --- | --- | --- | --- |
| `TOKENER_API_ORIGIN` | Build time and server | `http://localhost:8080` | Where `/api/*` is forwarded. Set it for every address other than a local backend. |
| `NEXT_PUBLIC_API_BASE_URL` | Build time | empty (same origin) | Call the API directly instead of through the proxy. The server must then allow this origin with credentials. |
| `PORT`, `HOSTNAME` | Runtime | `3000`, `0.0.0.0` | Used by the production server (`node server.js`). |

`TOKENER_API_ORIGIN` is read in `next.config.mjs` when the server starts or builds, so a change needs a restart.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server. Runs the route check first. |
| `npm run build` | Production build (standalone output). Runs the route check first. |
| `npm run start` | Serves a production build. |
| `npm run lint` | Next.js lint. |
| `npm run check:routes` | Fails when two pages resolve to the same URL. Route groups such as `(site)` and `(auth)` do not change a URL, which is how copies of old and new files clash. |
| `npx tsc --noEmit -p .` | Type check. |

The files in `scripts/check-*.ts` and `scripts/check-*.cjs` are plain checks of the rule engines and API clients (pricing, budgets, quotas, policies, the agent runtime and others). Each prints pass and fail counts and exits non-zero on a failure. Run one with `node_modules/.bin/sucrase-node scripts/check-engine.ts`. `make ui-verify` at the repository root runs the type check and the production build.

## Container image

```bash
docker build -f deploy/docker/ui.Dockerfile -t tokener-ui \
  --build-arg TOKENER_API_ORIGIN=https://api.example.com .        # run from the repository root
docker run --rm -p 3000:3000 -e PORT=3000 tokener-ui
```

The image is a multi-stage build of the standalone output, runs as a non-root user (uid 10001) and has a health check on `/login`. `TOKENER_API_ORIGIN` is a build argument (default `http://localhost:8080`) because the forwarding rule is computed when the app is built. Build one image per control plane address.

## Project layout

```
src/app/
  (site)/              marketing site: home, product, solutions, pricing, developers, legal, blog
  (auth)/              sign in, sign up, verification, password recovery
  (console)/           the console, one folder per sidebar item
  docs/                the documentation site
src/components/
  site/                header, footer, hero diagram, animated background, marketing building blocks
  docs/                documentation shell, navigation, block renderers, canvas diagrams
  shell/ ui/ studio/   console chrome, design system primitives, drag and drop builders
  agents/ mlops/ crucible/ refinery/ gateway/ billing/ org/ ...   one folder per product area
src/lib/
  api/ auth/           API client with token refresh, auth provider, sample workspace user
  docs/                documentation content (data), registry, search
  <area>/              domain model, API client and sample data for each product area
scripts/               checks, documentation screenshot runner, route check
public/                brand files, documentation screenshots, product images
```

More detail is in [ARCHITECTURE.md](ARCHITECTURE.md).

## Documentation site

The user documentation at `/docs` is data, not hand built pages. Pages are objects made of blocks (paragraphs, steps, tables, code, screenshots, flow and hub diagrams) in `src/lib/docs/content/<section>.ts`, rendered by `src/components/docs/`. Search, previous and next, and the section overviews are generated from the same data.

- How to write a page and the voice to use: [src/lib/docs/AUTHORING.md](src/lib/docs/AUTHORING.md)
- Screenshots in `public/docs/shots` are produced by `python3 scripts/docs-shots.py <section>` from `scripts/docs-shots/<section>.json` against a running dev server (Playwright for Python, `BASE=http://localhost:3000`). The runner uses the sample workspace.

## Design system

| Token | Value |
| --- | --- |
| Ink | `#07191E` and `#0D1120` |
| Accent | `#02F5A1`, with a darker `accent-700` for text on white |
| Surfaces | White, light gray borders, dark console rail |
| Headings (site and docs) | Canela, falling back to the bundled Fraunces |
| Body and console | System sans stack |
| Code | JetBrains Mono |

Tokens live in `tailwind.config.ts` and `src/app/globals.css`. Brand files and the rules for using them are in [public/brand/README.md](public/brand/README.md).

Canela is a commercial font and is not in this repository. The site uses the bundled Fraunces until a licensed Canela is added, which needs only a font file and an `@font-face` rule. See [docs/development/brand-fonts.md](../../docs/development/brand-fonts.md).

## Conventions

- TypeScript strict mode. No `any` without a comment saying why.
- Tailwind utility classes and the tokens above. No inline hex colors in components.
- Lucide icons for interface icons and `simple-icons` for real brand marks. Where a brand has no entry in `simple-icons`, use a neutral Lucide icon, never a redrawn logo.
- Status is shown with the `Badge` component, not emoji.
- Text follows the product voice: plain, second person, no em dashes, no emoji, no marketing words. See `src/lib/docs/AUTHORING.md`.
- Every claim on a page must be true of the product as it is. Where something is sample data or design only, say so.

## Accessibility and motion

Keyboard focus is visible everywhere and the console is usable without a pointer. The decorative site background and the home page diagram are intentionally always animated and do not follow the operating system's reduced motion setting, because they carry no information. CSS animations elsewhere (status pings, spinners) do follow it. If you need the marketing motion to follow the setting too, see the notes in [ARCHITECTURE.md](ARCHITECTURE.md#motion).

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `You cannot have two parallel pages that resolve to the same path` | Old and new copies of the source were merged. Run `npm run check:routes` to see which files clash and delete the old one. |
| Every console call fails with a network error | `TOKENER_API_ORIGIN` points at nothing. Check it, restart the dev server, and open `/api/v1/auth/providers` in the browser. |
| Signed out again after a refresh | The refresh cookie did not reach the browser. Use the same-origin proxy (leave `NEXT_PUBLIC_API_BASE_URL` empty) or allow credentials on the API origin. |
| Headings are not in Canela | Expected until a licensed font is added. See the fonts note above. |
| Dev server stops after a long idle time | Restart `npm run dev`. Nothing is stored in the server process. |

## Contributing

Read the repository [CONTRIBUTING.md](../../CONTRIBUTING.md). For UI changes run `npx tsc --noEmit -p .`, `npm run check:routes` and the checks that cover the area you touched, and add screenshots to the pull request for visible changes.

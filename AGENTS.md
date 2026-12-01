# AGENTS.md

Guidance for agents working in this repo. See `docs/architecture.md` for
architecture and `docs/sources.md` for the source catalogue; this file covers
commands and conventions.

## Layout

- `apps/web/` — Svelte 5 + Vite + Tailwind + shadcn-svelte app. A thin client of the
  server (streams `POST /v1/check` NDJSON events:
  `manifest` → `result`* → `done`). The UI depends on the `CheckClient` seam in
  `src/lib/api.ts`; `httpCheckClient` is the development adapter.
- `packages/core/` — the engine: the `Provider`/`Transport` contracts, the
  status/custom/DNS adapters, the engine, cache, HTTP transport, shared stream
  events (`events.rs`), the live registry (`registry.rs`), and fixture replay.
- `apps/cli/` — the `namecada` crate: the `serve`, `capture` and `probe`
  binaries. It and `packages/core` form the root Cargo workspace.
- `apps/desktop/src-tauri/` — the desktop shell. It builds the same registry via
  `live_providers` and streams `events.rs` shapes over an IPC channel from the
  `check` command; it has its own Cargo workspace (Tauri's `src-tauri` layout)
  and is driven by `apps/desktop/package.json`.
- `apps/site/` — the static download page served at `namecada.com`: plain
  HTML/CSS bundled by Vite, its nginx image and the compose file for the host
  stack. Its own package with its own lockfile (`npm --prefix apps/site
  install`), deliberately outside the root workspace so the image build stays
  small. No backend: the product is the app, and checks run on the device.
- `fixtures/` — captured source inventory plus raw HTTP snapshots. These are a
  frozen parity oracle; `npm run capture` records new ones. See
  `fixtures/README.md`.
- `docs/sources.md` — every checked source with its request and verdict rule.
- `docs/architecture.md` — engine, adapters, caching, fixtures, adding a source.
- `docs/platforms.md` — the full source catalogue and per-source notes.

## Commands

Install once (also wires git hooks): `npm install`.

Root scripts (run from the repo root):

| Command | Does |
| --- | --- |
| `npm run dev` | Vite dev server **and** the Rust development server, concurrently |
| `npm run dev:web` | Vite only |
| `npm run dev:host` | Proxied mode: fixed web port `5220` for the local dev proxy and phone |
| `npm run build` / `npm run preview` | Production build / preview |
| `npm test` | Vitest (web) |
| `npm run check` | svelte-check + tsc |
| `npm run lint` | prettier --check + eslint |
| `npm run format` | prettier --write + cargo fmt |
| `npm run verify` | web check/test/lint + Rust fmt/clippy/test |
| `npm run rust:test` | `cargo test` for the Rust workspace |
| `npm run rust:fmt:check` | Rust formatting check |
| `npm run rust:clippy` | Rust lints |
| `npm run rust:build` | release build of the Rust binary |
| `npm run rust:serve` | run the Rust NDJSON server on `127.0.0.1:8080` |
| `npm run probe` | live-probe the sources that have no provider, sorted into differs / challenge / blocked / keyed / shell / dead (on demand; `--save`/`--diff` keep a local history; promotes nothing) |
| `npm run capture` | run providers live and write their fixtures (`npm run capture -- <label> --source <id>`) |
| `npm run tauri:dev` | Vite dev server plus the Tauri window (real IPC, no `serve`) |
| `npm run tauri:build` | bundle the desktop app |
| `npm run site:dev` | site dev server with hot reload on port `5222` |
| `npm run site:dev:host` | proxied site mode: loopback `5222` for the dev proxy |
| `npm run site:build` | build `apps/site/dist` (the image's only input) |

Rust scripts require `cargo` on `PATH` (rustup, then a new shell or
`source "$HOME/.cargo/env"`); `rust-toolchain.toml` pins the stable toolchain.

Node scripts need Node 26 (`.nvmrc`); `devEngines.runtime` in `package.json`
makes `npm install` fail on any other version, and `engines` stays a `>=24`
floor. Bump both when the LTS line moves, and let `@types/node` follow.

Run `npm run verify` (the canonical check) before finishing. The app calls
`/v1` on its own origin; Vite proxies that to the development server on `:8080`. `serve` is
a development/CLI harness; the packaged app is Tauri and calls `core` directly
through the `CheckClient` seam.

CI splits that into three jobs in `.github/workflows/ci.yml`: `verify`
(`verify:ci`, which skips the desktop crate), `desktop` (fmt and clippy for
`apps/desktop/src-tauri`, with the GTK/WebKitGTK headers installed) and `audit`
(`cargo audit` over both lockfiles, `npm audit --omit=dev` for the root and the
site). Dependabot owns the version bumps — `.github/dependabot.yml` covers both
npm trees, both Cargo workspaces and the workflow actions — so do not hand-bump
a dependency that a grouped PR already carries.

## Conventions

- **Commits** — Conventional Commits: `type(scope): summary`. Scopes are `web`,
  `rust`, or `root`. Hooks are not pushed; only commit when asked.
- **Formatting** — Rust uses `cargo fmt`, run via `npm run format` or
  `npm run rust:fmt`. The repo uses **prettier** (`useTabs: true`, single quotes,
  no trailing comma, printWidth 100, set once in the root `prettier.config.js`).
  `apps/web/prettier.config.js` imports that base and adds the Svelte and
  Tailwind plugins (the latter sorts classes). The Markdown in `README.md`,
  `AGENTS.md` and `docs/` is hand-wrapped at 80 columns and listed in
  `.prettierignore`; never run prettier's markdown pass over it. Husky's
  `pre-commit` hook runs lint-staged, which prettifies + eslint-fixes staged web
  files and cargo-fmts Rust files.
- **Provider HTTP** — adapters live under `packages/core/src/adapters/`, one module
  per shape: `status.rs` (request template plus a `CodeMap`), `api.rs`
  (JSON/XML/GraphQL), `page.rs` (server-rendered HTML), `domains.rs` (RDAP),
  `dns.rs` (wildcard subdomains). Request helpers live in `adapters/shared.rs`
  and the id → check table in `adapters/spec.rs`. Use the shared `Transport`
  seam; never call the HTTP client from a provider directly.
- **Status** — a `Check` maps a response to `available` / `taken` / `unknown`;
the engine adds `invalid` when the name cannot exist on a source.
  `unknown` is never cached, so transient failures self-heal. Match the
  documented semantics in the README (domain rows report registry state, handle
  rows mean "the name exists").
- **Keyed sources** — intentionally omitted for now. Do not add a row, request,
  or cache entry for a credential-gated source. If they return, keep secrets in
  request headers only and out of results, logs, and tests.

## Adding a source

Run `npm run probe` first: it live-checks every source that has no provider and
flags the ones that now return a real signal. Promoting one is still manual.

1. Add the metadata to `fixtures/sources.json`: `id`, `platform`,
   `platformName`, `nameTemplate`, `urlTemplate`, `paid`, `minLength`,
   `maxLength`, `keyed`. Add `note` when the row has no provider: it is the
   short reason the app shows beside "not checked". Record where
   `minLength`/`maxLength` come from in
   `docs/platforms.md` (a documented rule with a link, or "determined
   empirically") — never guess a limit. Mark `caseSensitive: true` only when
   the source's namespace is case-sensitive (CPAN); everything else folds to
   lowercase. A deferred/manual source stops here: with no provider
   it is listed as "not checked" automatically (`checked` is derived, never
   stored).
2. Implement the check in `packages/core`:
   - status-only → `adapters/status.rs` spec table;
   - JSON/XML/GraphQL → `adapters/api.rs`;
   - server-rendered HTML → `adapters/page.rs`;
   - RDAP → `adapters/domains.rs`; DNS → `adapters/dns.rs` host table.
3. Map the response to `available` / `taken` / `unknown`. Return `unknown` on an
   ambiguous or unparseable body, never a transport error.
4. Add a unit test or fixture. Status/custom providers are compared in
   `packages/core/tests/parity.rs`; DNS uses a fake resolver.
5. Add the source row to `docs/sources.md` and `docs/platforms.md`, then run
   `npm run verify` — the tree must stay green.

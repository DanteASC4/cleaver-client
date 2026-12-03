# Cleaver

Tauri 2 + SvelteKit 5 desktop app (SSR disabled, static SPA fallback) for recording and clipping gameplay. Recording, playback, and export logic lives in a separate Rust sidecar, `cleaver-core`.

## Commands

Run everything through Deno (Deno 2.x is the task runner; CI also sets up Node LTS and Rust stable):

- `deno install --frozen-lockfile --package-json` — install dependencies
- `deno task tauri dev` — full app: builds the core sidecar, then starts Vite + Tauri
- `deno task dev` — Vite only, no sidecar; its `/v1` proxy expects a core daemon on `localhost:3333`
- `deno task tauri build` — release build (add `--bundles nsis` for the installer)
- `deno task check` — svelte-check typecheck (`check:watch` for watch mode)
- `deno task lint` / `lint:fix` / `format` / `format:check`
- `cargo test` — Rust tests, run in `src-tauri/`. There is no JS test runner.

## cleaver-core sidecar

- Separate repo (`danteasc4/cleaver-core`) expected as a sibling checkout at `../cleaver-core`.
- `scripts/build-core-sidecar.ts` compiles it and stages `src-tauri/binaries/cleaver-core-<target-triple>.exe` (gitignored). `tauri dev`/`tauri build` invoke it automatically; override the target with `CLEAVER_TARGET_TRIPLE` or `TAURI_ENV_TARGET_TRIPLE`.
- App-facing IPC: Windows named pipe `\\.\pipe\cleaver-core` (Unix: `$TMPDIR/cleaver-core.sock`), u32-LE length-prefixed JSON frames. Operations are enumerated in `src-tauri/src/core_client/mod.rs`.
- Media streaming is HTTP from core at `http://localhost:3333`. Vite proxies `/v1` there, and the Tauri HTTP capability only allows `localhost` / `127.0.0.0:3333` (as configured).

## Architecture

- Frontend entry: `src/routes` (`+layout.ts` sets `ssr = false`); UI in `src/lib/components` (`ui/`, `views/`, `features/`); app state in `src/lib/appstate.svelte.ts`.
- `src/lib/api-client` has two paths to core: Tauri commands (`client.ts`, `reqs.ts` — typed `Result`-based wrappers) and HTTP/DASH (`paths.ts`, `player-loader.ts` — custom dash.js loader backed by `invoke`).
- Rust: `src-tauri/src/lib.rs` registers plugins/commands and spawns + monitors the sidecar; `commands.rs` proxies most commands to core.
- Import aliases: `#lib`, `#lib/*`, `#c/*`, `#u/*`, `#a/*`, `#r/*`, `#s/*` (see `package.json` `imports`). Include explicit `.ts` / `.svelte` extensions in import specifiers.
- Svelte 5 runes with `experimental.async` enabled (`vite.config.js`); Tailwind CSS v4 via `@tailwindcss/vite`, theme declared in `src/app.css` (no `tailwind.config.js`).
- Generated/ignored artifacts: `.svelte-kit/`, `build/`, `src-tauri/target/`, `src-tauri/gen/schemas/`, `src-tauri/binaries/`, `temp/`.

## Conventions

- LF line endings (`.editorconfig`, `.gitattributes`); avoid bulk line-ending conversion.
- Prettier: single quotes + `prettier-plugin-svelte`.
- Public env vars must be declared in `src/env.ts` (`defineEnvVars`) and read from `$app/env/public`; `.env` itself is local and gitignored, with no `.env.example`.
- `tauri dev` doesn't apply the production CSP in `tauri.conf.json`. Test image and asset loading in a production build before a release.

## Release

- Keep versions in sync across `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json`.
- Push a tag `v<version>` to trigger `.github/workflows/release.yml`; it verifies the tag matches the app version, runs `deno task check`, builds the NSIS installer + updater artifacts, and opens a draft release. Required secrets/vars are documented in `RELEASING.md`.

## Version control

- Plain git. Commit titles use `<type>: <summary>`, where type is `feat`, `fix`, `chore`, `docs`, or `refactor`. Keep the summary lowercase, imperative, and under ~72 characters. `wip:` is for local branches only; squash or reword those commits before they reach `main`.

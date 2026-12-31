# Development and verification

- Use Bun despite the checked-in `package-lock.json`. From the repo root, CI runs `bun install --frozen-lockfile`, `bun test`, then `bun run vue-tsc --noEmit` before packaging. The Vite build does not type-check.
- Run a single suite by path, e.g. `bun test ./src/views/wordGroupPersistence.test.js`. Some suites mount Vue composables with a custom renderer and stub browser globals; they run under Bun without a dev server.
- For browser UI checks, use `bun run vite:dev` at `http://localhost:1420` (fixed port). For native dialogs, permissions or title-bar behavior, use `bun run dev`; Tauri starts Vite itself. `bun run vite:build` builds only the frontend (`src/index.html` → `dist/`); `bun run build` packages the desktop app.

## Game changes

- Register a game in **both** `src/router/index.js` (hash route) and the `games` array in `src/views/Home.vue`. Home filters by the literal tags `Mobile`, `Tablet`, `Desktop`; they control visibility as well as card labels.
- The router imports every game eagerly. Namespace unscoped game CSS under the game's root class or it can restyle other games before the first navigation. For effects created with `document.createElement`, use wrapper selectors: Vue's scoped attributes are absent on those nodes. Use the theme tokens in `src/assets/catppuccin.css`.
- Use `src/components/DragBar.vue` for the macOS overlay drag region and mobile safe-area spacer. Keep game state and lifecycle handling in the view's `script.ts`; check `src/composables/` for shared word groups, audio and speech before copying another game's logic.
- Keep each game's existing localStorage key and load old saves. For Bomb, Lucky One and Flashcard, `currentGroupId: null` means the top-level `words` are a draft: restore it on reload without changing any saved group. See `src/views/wordGroupPersistence.test.js` for fixtures.

## Native changes and releases

- Desktop and mobile construct separate Tauri builders in `src-tauri/src/main.rs` and `src-tauri/src/lib.rs`. Register cross-platform plugins in both and check frontend permissions in `src-tauri/capabilities/default.json`.
- Mobile projects under `src-tauri/gen/{android,apple}` are generated and ignored. Change the source Tauri config; Android CI runs `bun tauri android init` before `bun tauri android build`.
- Desktop release CI requires matching versions in `package.json` and `src-tauri/tauri.conf.json`; a release tag must match both exactly as `vX.Y.Z`.

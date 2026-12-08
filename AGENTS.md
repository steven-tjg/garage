# AI Agent Guidelines — Garage

## App Versioning Policy (Mandatory)

This project uses **Semantic Versioning (`MAJOR.MINOR.PATCH`)** with `package.json` (`"version"`) as the single source of truth.

1. **Always increment the patch version on every vibe-coding session:**
   - Before wrapping up any session that changes code, UI, configuration, or assets, increment the `PATCH` version by 1 (for example: `1.0.0` -> `1.0.1`, `1.0.1` -> `1.0.2`).
2. **Exception for huge feature changes or breaking changes:**
   - Increment `MINOR` (`1.0.x` -> `1.1.0`) when implementing huge/major new features.
   - Increment `MAJOR` (`1.x.y` -> `2.0.0`) only for breaking changes or major app overhauls.
3. **Keep version files in sync:**
   - Preferred: run `npm version patch --no-git-tag-version` (or `minor` / `major` for huge changes) so both `package.json` and `package-lock.json` update together.
   - If editing manually, update `"version"` in both `package.json` and `package-lock.json` (root `"version"` and `packages[""].version`).
4. **Never hardcode version strings in app code:**
   - `vite.config.ts` reads `package.json` and injects `__APP_VERSION__` at build and test time.
   - Import `APP_VERSION` from `src/config/version.ts` wherever the version is displayed or exported.
5. **Verify after bumping:**
   - Run `npm test` and `npm run build` after updating the version.

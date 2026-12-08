# herdr-config

My [Herdr](https://herdr.dev) app home, versioned: layouts, mods, keys, themes.

- `layouts/` — `office-hq` (office strip above the terminals, pixel-hq sidebar), plus the layouts it grew from (`pixel-hq`, and Herdr's `main`/`terminals`/`win98` as they were when this was first pushed).
- `mods/` — personal mods (`company-*`, `office`, `better-sidebar`, …).
- `keys.json`, `settings.json`, `themes/`.

Generated files (`AGENTS.md`, `*.d.ts`, `frame/`, `icons/`, `update-notes*`) and session state (`shared.json`, `view.json`, `layouts/.state/`, …) are ignored; Herdr rewrites them.

Restore: copy the tracked files into `~/.config/herdr-app/`, then restart Herdr.

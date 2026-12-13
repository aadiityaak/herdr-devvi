# herdr-devvi

A warm pixel-art office layout for Herdr: wooden brand chrome, metro-line spaces, a living office where every agent is a coworker, a framed terminal, and a compact status bar.

![Herdr Devvi](preview.png)

## Install

Read `~/.config/herdr-app/AGENTS.md`, then add this layout:

https://github.com/aadiityaak/herdr-devvi

The layout is called **herdr-devvi**. If `office`, `file-icons`, or a `company-*` mod already exists, follow the rename rule in `AGENTS.md` and update the layout's `mod` references.

**Optional: [omp-chat](https://github.com/aadiityaak/omp-chat).** The sidebar's chat bubble, the per-machine `>_` (omp TUI) button, the `omp-new-chat` floating block and `ctrl-alt-shift-p` come from that separate repo. Install it for those; without it Herdr reports the missing `omp-new-chat` mod, so drop the floating block or install the mod.

## What is in here

```
layouts/herdr-devvi.json     the layout
layouts/herdr-devvi.png      its settings preview
mods/company-brand/          sidebar header and footer
mods/company-spaces/         spaces as metro lines, cards and rail
mods/company-tabs/           tab bar and panel/office/window controls
mods/company-pane/           terminal pane header
mods/devvi-status/           custom 28 px status bar with music mini-player
mods/company-hotkeys/        shortcut dialog opened from the header
mods/company-music/          MusicBox player and bottom-bar controls
mods/file-icons/             file tree with Material icons
mods/office/                 the boutique scene
mods/office-expedition/      the depot scene
mods/office-studio/          the photo studio scene
mods/office-focus/           the clean scene (draggable full-bleed photo + graphite overlay, flat chrome)
themes/pixel-hq.json         Catppuccin Mocha palette named pixel-hq
themes/LICENSE-catppuccin-MIT.txt
backgrounds/wall-dim50.jpg   the dimmed wall behind the work area
keys.json                    layout:herdr-devvi keys (ctrl-shift-i)
preview.png                  gallery preview
RECIPE.md                    the build brief
```

## Update

Replace `layouts/herdr-devvi.json`, `layouts/herdr-devvi.png`, `themes/pixel-hq.json`, `backgrounds/wall-dim50.jpg`, and the files under the same `mods/` folders. Merge `keys.json` under `layout:herdr-devvi`; do not replace the person's other keys. If a mod was renamed on first install, keep that name and update the layout references instead of creating a duplicate.

## Credits

- **Herdr** — the app, layout format and `hc` runtime this is built for: [herdr.dev](https://herdr.dev).
- **pixel-hq theme** — the palette is [Catppuccin Mocha](https://github.com/catppuccin/catppuccin) (MIT). The `pixel-hq` name and the pixel chrome around it are local to this layout.
- **office mod** — based on [DustyPolk/herdr-office](https://github.com/DustyPolk/herdr-office) (MIT); the license is kept in `mods/office/LICENSE`. Its pixel-art sprites were made with [PixelLab](https://pixellab.ai).
- **file-icons** — [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) by Material Extensions (MIT); see `mods/file-icons/LICENSE-material-icon-theme.txt`.
- **JetBrains Mono** — used for the mono chrome by the mods; [JetBrains Mono](https://www.jetbrains.com/lp/mono/) is licensed under the SIL Open Font License. It is not bundled, so install it if you want the intended look.
- **MusicBox** — `company-music`/`player.py` uses [yt-dlp](https://github.com/yt-dlp/yt-dlp), [FFmpeg](https://ffmpeg.org) (`ffplay`) or [mpv](https://mpv.io) when you play a stream; keep their notices if you redistribute a bundle.
- **Project art** — the `company-*` mods, `devvi-status`, `company-music`, the layout, the Herdr Coding logo, the pixel-room wallpaper (`backgrounds/wall*.jpg`), the Employee of the Month portraits and the devvi picture are part of this project. The old `simon-lee-*` Unsplash files are not used by `herdr-devvi`.

If you reuse an asset, keep its upstream license and notice.

---

## Full config restore

This repo also carries the full Herdr home snapshot, including the older `office-hq` layout, other layouts, shipped-mod copies, `keys.json` and `settings.json`. The gallery layout is `herdr-devvi`; use `RECIPE.md` for the minimal install. For an exact full-home restore, follow the rest of this file.

## Restore (for a person or an AI agent)

The target is Herdr's home folder — `~/.config/herdr-app/` on macOS/Linux,
`%USERPROFILE%\.config\herdr-app\` on Windows (`HERDR_APP_HOME` overrides it).
Reproducing this setup exactly means copying every tracked file below and
switching to the `office-hq` layout; nothing else is needed.

Prerequisites:

- Herdr installed, `herdr-app` on `PATH`; terminals need `hc` (herdr-core).
- The app may stay open while you copy — it reloads files within a second —
  but restart it once at the end so generated files are rebuilt cleanly.

Steps:

1. Clone the repo somewhere temporary:
   `git clone https://github.com/aadiityaak/herdr-devvi.git`
2. Copy the tracked payload into the Herdr home (create folders as needed):
   - `layouts/` (all files, including the `.svg` previews)
   - `mods/` (all folders and files)
   - `backgrounds/` (the wallpaper picture)
   - `themes/`
   - `keys.json`, `settings.json`
   Overwrite existing files. If the target already has its own config, read
   "Merging into an existing setup" below first.
3. Do **not** copy generated or session files (`AGENTS.md`, `**/gpui-kit.d.ts`,
   `**/jsconfig.json`, `frame/`, `icons/`, `update-notes*`, `shared.json`,
   `seen.json`, `view.json`, `window*.json`, `installed.json`, `data/`,
   `telemetry/`, `layouts/.state/`, `*.error`). They are listed in
   `.gitignore`; Herdr recreates them on start.
4. Check every copied mod. Expect `check passed` for each:
   `for d in mods/*/; do herdr-app check "$d"; done`
   (On PowerShell: `Get-ChildItem mods -Directory | ForEach-Object { herdr-app check $_.FullName }`.)
   At minimum this must pass for the layout `office-hq` and the keys actually
   use: `mods/office`, `mods/company-brand`, `mods/company-spaces`,
   `mods/company-tabs`, `mods/company-pane`, `mods/file-icons`, `mods/changes`,
   `mods/devvi-status` (layout), plus `mods/company-switcher`,
   `mods/company-music`, `mods/agent-flow`, `mods/wallpaper` (key-bound)
   and `mods/better-sidebar`,
   `mods/win98` (installed, used by the other layouts/themes).
5. Select the layout:
   `herdr-app do layout.switch '{"name":"office-hq"}'`
6. Verify and look at it:
   - `herdr-app status` → `"layout": "office-hq"`, `"errors": []`.
   - `herdr-app shot shot.png` → a window with the dark sidebar, tab bar,
     office strip, terminals and status bar.
7. Restart Herdr once.

### What the restored window shows

- Left sidebar, 364 px: `company-brand` header/footer, `company-spaces`
  ("Floors") spaces list. There is no agents list; the office strip shows the
  agents instead.
- Right column, top to bottom: 42 px tab bar (`company-tabs`), 250 px office strip
  (`mods/office`, resizable 170–520) inset 8 px on each side so its edges
  line up with the pane/panel cards below, the active tab's terminals with
  a 40 px `company-pane` header (the pixel-hq card: species avatar, name,
  role chip, address, cwd, status), and a 28 px status bar
  (`devvi-status`). The office sits in a padded one-child `column`
  around a `stack` whose `corners` (`radii: [10,10,10,10]`,
  `outside: "canvas"`) cut the mod's content; a block's own `radius` only
  paints its background, so it cannot round a full-bleed mod like this one.
- Files/Changes panel (`files`, `changes`) exists but is hidden by default.
- Tab bar: `office-hq` uses `company-tabs` (the pixel-hq one), so the tab
  strip, the `+` button, the Agents toggle, and the window buttons all draw in
  pixel style: notched bevel boxes, the program icon at 14 px, a pixel spinner
  while an agent works, and pixel `×`/`−`/`□`. The program icons still come
  from Herdr's table (`icons/*.svg`); `company-tabs` only pixel-draws the
  chrome around them.
- Theme: `office-hq.json` pins `"theme": "pixel-hq"`
  (`themes/pixel-hq.json`, Catppuccin-Mocha-like) with `appearance: "dark"`.
  The theme picker overrides a layout's theme: if colours differ, clear the
  manual pick in Settings → Theme, or run
  `herdr-app do app.theme '{"name":"pixel-hq"}'`.
- Key bindings live in `keys.json`; the ones that matter for this setup:
  `ctrl-shift-i` toggles the office strip (`layout:office` → node id
  `office`), `alt-1..9` spaces, `ctrl-1..9` tabs, `ctrl-shift-l` layout
  switcher, `ctrl-p` company switcher, `ctrl-shift-m` company music.
- `mods/tabs` is left exactly as Herdr shipped it (its installed.json hash
  still matches), because editing a shipped file makes the app quarantine it
  as `tabs-edited` on the next start. The office toggle lives in the
  `company-tabs` clone instead.

### Office mod: what is custom here

`mods/office` is the [herdr-office](https://github.com/DustyPolk/herdr-office)
mod with local edits checked in. Copying the folder as-is reproduces them:

- `assets/eotm-1.png` … `eotm-4.png` (all 240×320) are the
  Employee of the Month pictures, shown in `portraitSlides` order
  (`decor.js`), one every `PORTRAIT_SLIDE_MS` (5 s, `main.js`). The gold
  frame is 4 px with rounded 3 px corners; the art fills a 52×56 window, so
  the 240×320 source is scaled to fit (not a clean integer ratio). Add or
  reorder pictures in `portraitSlides` only.
- `decor.js` → `portrait()` adds a light CRT/pixel glitch: three shifted,
  clipped image bands drift by a pixel, plus a faint scanline grid. Tune it
  with `GLITCH_ALPHA` / `SCAN_ALPHA`; set either to `0` to turn that part off.
  When the slide changes, the previous picture fades out over 480 ms
  (`prevSlide` / `slideFade` in `main.js`), so the new one dissolves in.
- `decor.js` → `picture()` applies the same scanline/band treatment to the
  `pic-boat` ship-it picture on the wall (the one with the `devvi` plate).
- `assets/pic-boat.png` (112×92) replaces the shipped "SHIP IT" art; the
  first wall picture is `["pic-boat", "devvi", "frame"]` in `main.js`, and
  `decor.js` → `picture()` gives it the soft pastel-blue mat (`#cfe6f7`)
  and border (`#aecbe4`).
- `assets/cabinet.png` (864×1152) replaces the seasonal Christmas tree: in
  December (`season()` returns `winter`) the scene adds `cabinet` in the first
  special wall slot, 3·S right of its centre and with its bottom 12·S above the
  floor, drawn between `room()` and the desk rows so desks, chairs and agents
  occlude it. The "DAYS SINCE
  LAST INCIDENT" sign that used to occupy that slot was removed; `room()` now
  yields `null` for it but still records `this.incidentX`, so the Employee of
  the Month portrait keeps its place and the cabinet follows the slot when the
  strip is resized. `sprites.js` lists the cabinet at `[45, 60]`; the plant
  slot at `plantL` always draws `fig`.
- A second pet: `wanderPet()` / `petView()` in `main.js` walk the capybara
  (`PET_ART = "i-capybara"`, flipped with `i-capybara-l`) along the floor
  between the desks and the couch, picking a new spot every 7 s and hopping
  with a `loop("top")` while it walks (the art has no walk frames). It never
  naps on desks; the cat keeps that behavior.
- `WEATHER = false` (top of `main.js`): no network. The mod runs no programs
  (`exec`/`hc`); it only calls `pane.focus` and `terminal.peek`. Its assets
  live in its own folder.

### Merging into an existing setup

- `keys.json` is plain JSON with top-level sections (`global`, `layout:office`,
  `terminal`). If the target already has bindings worth keeping, merge by
  section instead of replacing the whole file; within a section a key maps to
  one action.
- `settings.json` holds look only (zoom, fonts, appearance). Merging its keys
  is safe; replacing it is what "exact" means.
- Same-named layouts and mods are overwritten. `office-hq` is a clone of the
  shipped `office` layout (`cloned_from: {name: "office", version: "0.1.20"}`),
  so keeping both is expected.
- Copying Herdr's shipped mods from this repo pins them to the versions this
  setup was built against. That is intentional for an exact reproduction; a
  newer Herdr may otherwise ship newer versions. If a check fails because the
  app is much newer, copy only the personal mods and let Herdr keep its own
  built-ins.

### Verification checklist for an agent

- [ ] Every tracked file copied; no generated/session file copied.
- [ ] `herdr-app check` passes for every mod (no errors, only harmless
      reload warnings).
- [ ] `herdr-app status` reports `"layout": "office-hq"` and `"errors": []`.
- [ ] `herdr-app shot` shows the sidebar, tab bar, office strip, terminals,
      status bar, and the "devvi" picture with its pastel frame.

### What a clone does not reproduce

These are session state Herdr owns, ignored here on purpose; a fresh machine
gets defaults that look almost identical:

- Pane/sidebar widths the person dragged (`layouts/.state/<layout>.json`):
  sidebar 313 (layout default 364), Files panel 456 (default 368). The panel
  is hidden, so only the sidebar differs. `layout.resize` sets them.
- Window bounds and maximized state (`window.json`), the selected space, tab
  and pane (`view.json`), and the panel each space last showed
  (`data/company-tabs/store.json`).
- Space colours (`shared.json` → `space.colors`) and which extra panels the
  tab bar offers (`shared.json` → `workspace.panels`, here
  `["files","changes","search"]`). Both fall back to defaults: one colour per
  space, Files and Changes only.
- Machines and their spaces/tabs live in herdr-core (`hc`), not in this repo:
  a new machine starts with local spaces only. A space's name and colour are
  not tied to its id, so those ids in `space.colors` won't match anyway.

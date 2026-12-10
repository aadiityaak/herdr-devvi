# Herdr Devvi

A pixel-art office for Herdr. A wooden **HERDR CODING / ENGINEERING FLOOR** sidebar turns every space into a metro stop, the strip above the terminal is a living office where each agent types, waits, celebrates, or wanders off, and the terminal, side panel and status bar share the same warm pixel chrome. The layout is meant for a wide window and has a usable 44 px rail when the sidebar is folded.

Install: Read `~/.config/herdr-app/AGENTS.md`, then add this layout:

https://github.com/aadiityaak/herdr-devvi

![Herdr Devvi](preview.png)

## What you see

- **Sidebar**, 364 px (`min` 44, `max` 480), background `#181825`, border `#313244`, no radius.
  - **Brand**, 46 px: logo, `DEVVI INC` over `Kantor Marketing`, keyboard/search, and the sidebar button. Devvi Inc is the house: the shop floor radios pick one of its three scenes (boutique, depot, studio).
  - **Spaces**, weight 1: one section per machine line, 30 px headers and 68 px space cards (tabs belong to the tab bar, not under a card). A card has a 72×64 mini room in the space colour that mirrors the office scene: in the boutique the mannequin and cabinet hug its left edge, in the depot a parcel rack with a red `EKSPEDISI` bar and a pallet of cartons stand there, in the studio a paper sweep with a camera on its tripod — up to three staff sprites stand 9 px apart in front — plus the name, branch/ahead/behind, and status chips (`2 sewing`, `1 needs you`, `1 sold`, `2 break`). A machine line ends in a dashed **new station** stop.
  - **Footer**, 62 px: Settings and Add machine.
  - Folded, the sidebar is a 44 px rail: a centered sidebar button, a new-space plus, one 26 px letter tile per machine group, and 26 px program tiles per space. The rail uses the most urgent agent's program icon, falls back to the pane's terminal icon, and shows a 5 px status dot. Tooltips carry the space name, agent count, machine and fold hint.
- **Tabs**, 42 px: pixel-framed tabs with program icon, title, spinner/alert/tick and close; `STAFF`, a radio group `TOKO` / `DEPOT` / `STUDIO`, `+`, `CATALOG`, `FITTINGS` and the window buttons on the right.
- **Office**, 250 px (`min` 170, `max` 520), 8 px side padding: wall, floor, desks, chairs, PCs, plants, seasonal decor, a cat, water cooler, couch, door, whiteboard and the framed **Employee of the Month** portrait. The strip is a three-scene stack, picked by the tab bar's radio group: `office-devvi` (the boutique), `office-expedition` (the depot — concrete floor with a safety stripe, a parcel rack under a red `EKSPEDISI` board in the bay where the boutique keeps its mannequins, taped cartons, the D&V Express plaque in the leftmost window, and three courier portraits) and `office-studio` (the photo studio — light walls, a seamless paper sweep on a dark frame with a `FOTO STUDIO` sign, a key and a fill softbox, a boom light (warm yellow halos and a wash on the paper), an umbrella on a stand, the camera on its tripod with a ring light, a second tripod, a pulsing `REC` light and a finish flash, and the second window replaced by a rolling backdrop). The boutique and studio portraits cycle `eotm-*.png` every 5 s, crossfade the old picture out over 480 ms, and have a light CRT/pixel glitch (three shifted clipped bands + scanlines; `GLITCH_ALPHA` / `SCAN_ALPHA` in `decor.js`). The `pic-boat` ship-it picture on the wall gets the same scanline/band treatment. Agent workers type, raise a hand, cheer or doze; idle workers walk to the cooler, shelves, window, door or a colleague.
- **Terminal**, weight 1: the active tab's panes in a 10 px rounded frame, 8 px gap, 40 px header. The header shows a duck/avatar, editable name, role chip, terminal address, folder, status chip, and split/zoom/close buttons on hover.
- **Panel**, 368 px (`min` 280, `max` 900), **Files** (Material icons) or **Changes**, toggled and remembered per space. The current saved state has it hidden; a fresh copy shows the Files panel until you toggle it.
- **Status**, 28 px: machine, active space, branch, agent count, status breakdown (`2 typing`, `6 break`, `1 done`), a red `N need you` pill when agents are blocked, the actual `app.palette` shortcut, and a **MusicBox mini-player**. The player shows `♪ MUSIC` when idle; during playback it shows prev/play-pause/stop/next, the title and elapsed/total time. Clicking the title opens `company-music`; right-click hides it. Click the needs-you pill to focus the first blocked agent.
- **Theme**: `pixel-hq` (Catppuccin Mocha values), background `backgrounds/wall-dim50.jpg`, `titlebar: none`, terminal padding `[14, 12]`, terminal opacity `0`.

## How it behaves

- **Office** follows every agent. `working` types at the desk with a live screen and mug steam; `blocked` jumps and blinks `NEEDS YOU`; `done` gets a ✓ and confetti until you look; `idle` may wander, chat, or nap. Three finishes in five minutes brings pizza. The cat roams independently. Night dims the room and lights the desk lamps; the windows follow the local clock and, only if `WEATHER` is turned on, the current weather.
- Clicking a worker, desk or the office monitor focuses that agent (`pane.focus`). The EOTM frame is a tooltip with `Employee of the Month · <name>`.
- **Spaces**: click to select; right-click for the space menu; drag a row to reorder; drag the rail edge to narrow (only where the layout permits it); click a machine header to fold its line. The **new station** stop opens `space.new`.
- **Rail**: click a program tile to select its space; click a machine letter to fold/unfold; hover for the name/count; the active tile gets the selected background and the group line colour.
- **Tabs**: click to select; double-click to rename; drag to reorder; `+` opens the new-tab menu; `CATALOG`/`FITTINGS` toggle the side panel; `STAFF` toggles the office strip. The `TOKO` / `DEPOT` / `STUDIO` radios (or `alt-shift-e`, which cycles them) pick the office scene; the choice is kept as the stack's active child.
- **Pane header**: click the name or role to rename; double-click the terminal address to copy it; hover for split right/down, zoom and close.
- **Keys**: `ctrl-shift-i` toggles the office in this layout and `alt-shift-e` cycles boutique → depot → studio. `ctrl-shift-b` hides/shows the whole sidebar; the sidebar button folds it to the 44 px rail. `ctrl-p` opens the palette; `ctrl-shift-/` opens help. `company-hotkeys` reads the live `keys.json` and shows the current bindings.
- **Status** is live: space name, machine, branch, agent count by state, blocked count, and the actual palette binding. The red `N need you` pill focuses the first blocked agent. The music mini-player reads `shared("pixel-hq.music")`, polls `company-music/player.py status` every 3 s, and sends `prev`/`pause`/`resume`/`stop`/`next` to the same player. Clicking the title opens `company-music`; right-click hides the mini-player.

## Built from

- `layouts/herdr-devvi.json`: root row of `sidebar` (364 px) and `work`. `work` is a column of `tabs` (42 px), `office` (250 px, padding `[0, 8]`, one `office-strip` stack holding `office-devvi`, `office-expedition` and `office-studio`; its `active` child is the scene shown), `work-body` (row: `main` with `tab: active` and a 40 px `company-pane` header, `panel` 368 px with `files`/`changes` in a stack) and `status` (28 px). `main` uses radius 10, gap 8, `lone: true`, background `#1e1e2e40`, focus accent, border colour `border`. The root uses `theme.light/dark: pixel-hq`, `backgrounds/wall-dim50.jpg`, `titlebar: none` and `terminal_padding: [14, 12]`.
- `mods/company-brand/main.js`: 46 px brand and 62 px footer; logo, keyboard/search, sidebar toggle; collapsed centering; footer Settings/Add machine.
- `mods/company-spaces/main.js`: machine lines (`hc`), spaces, git branch/ahead/behind (`git`), space colours in `shared("space.colors")`, card art (which follows the office stack's `active` scene: boutique, depot or studio), drag reorder, fold state in local storage, and the 44 px rail. The rail picks the most urgent agent's `program.icon`/`tile`/`color`, falls back to the pane program, and uses `soften(line)` for the group stripe.
- `mods/company-tabs/main.js`: 32 px tabs, drag/reorder, `tab.new` menu, per-space panel memory (`layout.hide/show/select`), `layout.toggle:office`, and window controls. Uses `box()` / `notch()` pixel chrome.
- `mods/company-pane/main.js`: 40 px header, duck avatar (`duck.js`) per agent species, name/role rename stored in `pixel-hq-names.json` via `readTextFile`/`writeTextFile`, terminal id copy, status chips, split/zoom/close.
- `mods/devvi-status/main.js`: the 28 px status bar: machine, active space name, branch, agent count by state, blocked count, the actual palette shortcut, and the MusicBox mini-player. It polls `mods/company-music/player.py status`; the controls call the same script. It is a custom copy of the shipped `workspace-status`, so the shipped mod stays untouched.
- `mods/company-music/main.js`, `player.py`: the MusicBox UI and its Python/ffplay/mpv/yt-dlp player. The bottom bar only needs `player.py` plus a Python binary; the mod itself adds the search/install/history UI.
- `mods/company-hotkeys/main.js`: overlay dialog reading the current `keys.json`.
- `mods/office/main.js`, `art.js`, `decor.js`, `sprites.js`: the office scene, agent walkers, status screens, EOTM frame with CRT/pixel glitch, door, cat, pizza, weather hook, seasonal decor, night lighting. `WEATHER` is `false`; `PORTRAIT_SLIDE_MS` is 5000.
- `mods/office-expedition/`: the depot scene, a `mod.clone` of the office with its own `assets/`. Its `main.js` adds `dock(x, base, g)` (a 56-unit parcel rack under the red `EKSPEDISI` board, six taped cartons plus a pallet, standing in the wall bay the boutique gives its mannequins) and `logo(x, y, w, h)` (a white, pixel-stepped plaque with `assets/dnv-express.png` in the leftmost window), and repaints the room in concrete tones. Its `decor.js` lists three `eotm-*.png` courier portraits.
- `mods/office-studio/`: the photo studio, another `mod.clone` of the office. Its `main.js` adds `studio(x, base, g, working, done)` (a seamless paper sweep on a dark frame with a `FOTO STUDIO` sign, a key softbox, a fill softbox and a boom light whose heads carry warm yellow halos and a wash on the paper, an umbrella on a stand, the camera on its tripod with a ring light, a second folded tripod, a stool, a spare roll and sandbags; a `REC` light pulses while an agent works, and a flash fires over the sweep when one finishes) and `backdrop(x, y, w, h, bottom)` (the second window becomes a rolling backdrop: paper on a tube with end caps, hanging from two stands to the wall base), and paints the room in light studio tones; it keeps the boutique's `eotm-*.png` portraits.
- `mods/company-tabs-devvi/main.js`: the `STAFF` toggle, and the `TOKO` / `DEPOT` / `STUDIO` radio group (`setScene`) that runs `layout.select {stack: "office-strip", child}`. The same routine answers the `scene` command, bound to `alt-shift-e`, which walks the three scenes in order.
- `mods/file-icons/main.js`, `icons.js`: custom file tree, Material icons, 500-entry cap, Windows PowerShell / POSIX `sh` listing. Includes its license file.
- Shipped dependencies not copied: `changes`, `workspace-chrome`, `menu`, `machine-add`, `new-menu`, and the standard Herdr services. The shipped `workspace-status` is left untouched; `devvi-status` is the custom bar used here.
- Art: `office/assets/*` (desks, chairs, plants, pets, decorations), `company-brand/logo.png`, `company-*/**.svg`, `backgrounds/wall-dim50.jpg`.

## Watch out

- **Programs and files** (say this before installing):
  - `company-spaces` calls `hc` (`machine ls`, `machine login`) and `exec("git", …)` for branch/ahead/behind; it watches local git folders. No network by the mod itself.
  - `company-pane` reads and writes `~/.config/herdr-app/pixel-hq-names.json` for custom pane names/roles.
  - `company-hotkeys` reads `~/.config/herdr-app/keys.json`.
  - `devvi-status` runs `mods/company-music/player.py status` every 3 s while the mini-player is shown; its prev/play/pause/stop/next buttons run the same script. It uses `exec` and a Python binary.
  - `company-music` runs Python plus `ffplay`/`mpv`/`yt-dlp`; YouTube/SoundCloud/search need network and may install packages from its setup UI. Audio plays outside Herdr. The mini-player is hidden if `pixel-hq.musicbox.hidden` is set or the music mod is disabled in settings.
  - `file-icons` runs `powershell` on Windows or `sh` elsewhere to list folders and reads file text; no network.
  - `office` has a weather hook. `WEATHER` is `false`; if turned on it sends the machine's IP to `ipapi.co` and then asks `api.open-meteo.com` for the current code. No other network use.
- **Layout conflicts**: if `office`, `file-icons`, `company-music` or a `company-*` folder already exists, do not overwrite blindly. Rename the new folder, update the layout's `mod` values, and update the `mods/<name>/` asset paths inside the code (the office, file-icons, company-music and brand mods use their own folder name in asset paths). If `company-music` is renamed, update `devvi-status`'s `mods/company-music/player.py` path too.
- **The sidebar is not drag-resizable** in this layout (`resizable: false`). It folds by the header button to 44 px and hides with `ctrl-shift-b`; the rail's `narrow()` check still supports a dragged width if you change the layout.
- **The rail shows one program icon per space** (the most urgent agent). Multiple agents in one space share that tile; the tooltip says how many. The expanded card shows the full status chips.
- **Office check warning**: `herdr-app check office` can print a scheduler warning about pending `cx.timer` work; the check still passes. If a version panics on transitions, verify by switching to the layout and reading `herdr-app status`.
- **file-icons** is a fork of the shipped `files` mod; it will not inherit future `files` improvements automatically. The icon set is large; the tree caps at 500 entries.
- **Theme/background** are not optional: `themes/pixel-hq.json` and `backgrounds/wall-dim50.jpg` must be copied or the layout falls back to a missing-preview/theme look.
- **Updates**: replace the layout, theme, background and the same mod files; merge `keys.json` under `layout:herdr-devvi`; keep any renamed folders. Do not replace the person's whole `keys.json`.
- **Licences**: office is based on DustyPolk/herdr-office (MIT); file-icons carries its Material Icon Theme licence; the `pixel-hq` palette follows Catppuccin Mocha (MIT, `themes/LICENSE-catppuccin-MIT.txt`); JetBrains Mono is SIL OFL and is not bundled. Keep the notices when redistributing.

## Done when

- `herdr-app check` passes for `company-brand`, `company-spaces`, `company-tabs`, `company-pane`, `company-hotkeys`, `company-music`, `devvi-status`, `file-icons`, `office`, `office-expedition` and `office-studio`.
- `layout.switch {"name":"herdr-devvi"}` shows the wooden sidebar, tabs, office strip, terminal and status bar; `herdr-app status` reports no errors.
- The `TOKO` / `DEPOT` / `STUDIO` radios (or `alt-shift-e`) switch the office and move the filled dot: the depot shows concrete, the rack under `EKSPEDISI` in the mannequin bay and the D&V Express plaque; the studio shows the paper sweep, softboxes and the camera; the sidebar cards mirror whichever is shown.
- The sidebar button folds to a clean 44 px rail with program icons and tooltips; `ctrl-shift-b` hides/shows the sidebar.
- Starting an agent puts a worker in the office; blocked/working/done/idle states are visible; clicking a worker focuses its terminal.
- The EOTM frame changes image within 5 s, crossfades, and shows the scanline/glitch bands; the `pic-boat` ship-it frame shows the same treatment; the whiteboard counts match `herdr-app ls`.
- The palette shortcut shown in the status bar opens the palette; `ctrl-shift-i` toggles the office. With a blocked agent, the red needs-you pill focuses that agent.
- The status bar shows `♪ MUSIC`; clicking opens `company-music`. If Python + ffplay/mpv + yt-dlp are available, play a track and the mini-player shows title, time, and working prev/pause/stop/next controls.

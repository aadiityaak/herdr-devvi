// Workspace spaces as metro stations: each machine is a line, each space a stop on it,
// worktrees under their checkout. After a space's name, the repo
// its first terminal is in now, only where unusual: branch, ahead/behind. Agent state lives in the agents list, not here. Click to
// switch, right-click for its menu, drag to reorder.

import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { spaces, machines, panes, agents, run, openOverlay, exec, hc, theme, shared, setShared, watchFolder, window, layout, focused } from "herdr";

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too.
const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

// Where a space is now: its first terminal's live folder, else where it was made.
// `ps`: panes(), read once by the caller (each read copies every pane).
function place(s, ps) {
  const activeTabId = (s.tabs ?? []).find((c) => c.active)?.id;
  if (activeTabId) {
    const activeCwd = ps.find((p) => p.tab === activeTabId && p.cwd)?.cwd;
    if (activeCwd) return activeCwd;
  }
  const tabs = new Set((s.tabs ?? []).map((c) => c.id));
  return ps.find((p) => tabs.has(p.tab) && p.cwd)?.cwd || s.folder;
}
// A space is one floor: a small pixel room, the name, the branch and who is aboard, and a status dot.
const CARD = 52;
const CARD_FLAT = 38;
const rowHeight = ({ tree }) => (flat ? (tree ? 26 : CARD_FLAT) : (tree ? 28 : CARD));
const RAIL_CELL = 32;
const railCell = (el) => h_flex().flex_none().justify_center().child(el);
const where = (s, ps) => JSON.stringify([s.machine ?? null, place(s, ps)]);
const base = (path) => path.replace(/\/+$/, "").split("/").pop();

// Open omp in a tab on machine `m` (null: this computer): its active space there, else a new space.
function ompAt(m) {
  const all = spaces().filter((s) => (s.machine ?? null) === (m ?? null));
  const space = all.find((s) => s.active) ?? all[0];
  if (space) run("tab.new", { space: space.id, name: "omp", argv: ["omp"] });
  else run("space.new", { machine: m ?? "", name: "omp", argv: ["omp"] });
}

// Open the omp chat GUI for machine `m` (null: this computer). The chat's host stays here;
// omp runs there over the machine's SSH target (the vendored host's OMP_CHAT_REMOTE_* mode).
async function chatAt(m) {
  const all = spaces().filter((s) => (s.machine ?? null) === (m ?? null));
  const space = all.find((s) => s.active) ?? all[0];
  const tab = (space?.tabs ?? []).find((x) => x.active) ?? space?.tabs?.[0];
  const remoteCwd = panes().find((p) => p.tab === tab?.id && p.cwd)?.cwd || space?.folder || (m ? "/root" : null);
  const localFolder = spaces().find((s) => (s.machine ?? null) === null && s.folder)?.folder || "C:/Users/ASUS";
  const localSpace = spaces().find((s) => (s.machine ?? null) === null && s.active) ?? spaces().find((s) => (s.machine ?? null) === null);
  const cwd = m ? localFolder : focused()?.cwd || localFolder;
  const id = `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const props = { chat: id, provider: "pi", cwd };
  if (m) {
    try {
      const r = await hc(["machine", "ls", "--json"]);
      if (r.code !== 0) throw new Error(r.stderr || r.stdout || `machine ls failed`);
      const target = JSON.parse(r.stdout).machines?.find((x) => x.name === m)?.target;
      if (!target) throw new Error(`no machine ${m}`);
      const [ssh, ...args] = target.split(/\s+/);
      props.hostEnv = { OMP_CHAT_REMOTE_ARGS: args.join("|"), OMP_CHAT_REMOTE_CWD: remoteCwd || "/root" };
      if (/[\\/]/.test(ssh)) props.hostEnv.OMP_CHAT_SSH = ssh;
    } catch (e) {
      console.log(`omp-chat: ${e?.message ?? e}`);
      return;
    }
  }
  run("tab.new", { space: localSpace?.id, name: m ? `omp ${m}` : "omp", mod: "omp-chat", props });
}
// Changes made outside Herdr (an editor's save, a commit in another app): looked
// for this often, in repos the list shows, while the window is in front.
const FALLBACK = 60000;

// What a stored color name looks like on an avatar (the same in every mod
// that draws space avatars): one strong color per hue, light and dark alike.
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };

const MONO = "JetBrains Mono";
// Boutique names are set in a pixel face (Silkscreen ships with the machine).
const PIXEL = "Silkscreen";

// Status colors for the boutique cards: the office's pastel palette on solid squares.
const PASTEL = {
  blocked: { bg: "#f7c9d7", edge: "#e2a3b7", drop: "#cf8ba1", ink: "#7a3b51", dot: "#e78ba6" },
  working: { bg: "#cfe0f7", edge: "#a7c2e7", drop: "#8faddb", ink: "#3a5578", dot: "#86a9e6" },
  done: { bg: "#d4edd1", edge: "#abd5a7", drop: "#93c38f", ink: "#3c6a40", dot: "#8fce8b" },
  idle: { bg: "#ded7ec", edge: "#c0b3da", drop: "#a89ac8", ink: "#574a72", dot: "#a99cc4" },
};

// The sidebar is the office's wall: panel seams, dark ink (light mode) or light ink (dark mode),
// so the boutique art and pastel chips sit in the same room as the shop floor.
const DARK = true; // flip to false for the cream wall
const WALL_DARK = DARK
  ? { base: "#1e1b27", seam: "#2c2639", band: "#262133", raised: "#2a2439", hover: "#322b45", selected: "#3b3357", surface: "#0f0d15" }
  : { base: "#f8ecdb", seam: "#e6cfb0", band: "#f0dcc2", raised: "#f0dcc2", hover: "#f2e1c9", selected: "#ead7ba", surface: "#d9bd9d" };
// FOCUS scene: the sidebar is plain graphite, flat chrome, no street, nothing pulses.
const WALL_FLAT = { base: "#1A1A1D", seam: "#1A1A1D", band: "#1A1A1D", raised: "#232326", hover: "#2B2B30", selected: "#34343A", surface: "#101012" };
// STUDIO scene: a darkroom wall, no seams; the street and cards stay.
const WALL_STUDIO = { base: "#0E0D0F", seam: "#0E0D0F", band: "#141114", raised: "#191619", hover: "#221D21", selected: "#2A2327", surface: "#080708" };
// TOKO scene: a warm shop wall behind the room cards and the street.
const WALL_TOKO = { base: "#0C0D10", seam: "#171A20", band: "#111318", raised: "#161920", hover: "#1D212A", selected: "#262B35", surface: "#07080A" };
let WALL = WALL_DARK;
let flat = false;
let solid = false;
const scene = () => find(layout(), "office-strip")?.active ?? "";
const isFocus = () => scene() === "office-pane-focus";
const isStudio = () => scene() === "office-pane-studio";
const isToko = () => scene() === "office-pane";
const INK_DARK = DARK
  ? { fg: "#ece6f7", muted: "#b0a4c9", dim: "#8b7fa6", ok: "#8fce8b", bad: "#e78ba6", accent: "#f0a8c0" }
  : { fg: "#5b4a5e", muted: "#7a6569", dim: "#8d7672", ok: "#3f7a44", bad: "#a94a4a", accent: "#c2566f" };
// FOCUS ink: warm cream ink on the graphite wall; the amber accent is the only saturated colour.
const INK_FLAT = { fg: "#E7E4DE", muted: "#A9A49B", dim: "#88827A", ok: "#A9C98F", bad: "#E09A94", accent: "#E2B268" };
// STUDIO ink: warm paper ink and one safelight accent on the darkroom wall.
const INK_STUDIO = { fg: "#EDE6DF", muted: "#A99E96", dim: "#878076", ok: "#9BC98F", bad: "#E58A7E", accent: "#D65A4A" };
const INK_TOKO = { fg: "#E9ECF1", muted: "#A8AFBA", dim: "#7C8390", ok: "#9BC98F", bad: "#E58A7E", accent: "#E7B05C" };
let INK = INK_DARK;
const ROAD = DARK ? { top: "#2a2938", curb: "#48405f" } : { top: "#23242b", curb: "#3b3c46" };
// Cut a row's corners in 2px pixels (8px radius) in the wall color, so a rectangular
// hover/selected reads as one square panel: no radius anywhere in the chrome.
const cornerCuts = (c = WALL.base) => [
  div().absolute().left(0).top(0).w(8).h(2).bg(c),
  div().absolute().left(0).top(2).w(6).h(2).bg(c),
  div().absolute().left(0).top(4).w(4).h(2).bg(c),
  div().absolute().left(0).top(6).w(2).h(2).bg(c),
  div().absolute().right(0).top(0).w(8).h(2).bg(c),
  div().absolute().right(0).top(2).w(6).h(2).bg(c),
  div().absolute().right(0).top(4).w(4).h(2).bg(c),
  div().absolute().right(0).top(6).w(2).h(2).bg(c),
  div().absolute().left(0).bottom(0).w(8).h(2).bg(c),
  div().absolute().left(0).bottom(2).w(6).h(2).bg(c),
  div().absolute().left(0).bottom(4).w(4).h(2).bg(c),
  div().absolute().left(0).bottom(6).w(2).h(2).bg(c),
  div().absolute().right(0).bottom(0).w(8).h(2).bg(c),
  div().absolute().right(0).bottom(2).w(6).h(2).bg(c),
  div().absolute().right(0).bottom(4).w(4).h(2).bg(c),
  div().absolute().right(0).bottom(6).w(2).h(2).bg(c),
];
// Panel seams every 28px, like the office's wall.
const seams = () => div().absolute().left(0).top(0).right(0).bottom(0).overflow_hidden()
  .children(Array.from({ length: 24 }, (_, i) => div().absolute().left(14 + i * 28).top(0).bottom(0).w(1).bg(WALL.seam)));

// A strong space color toned toward the layout's pale lavender, so frames and bars sit in the same soft palette.
const soften = (c, k = 0.3) => {
  if (!/^#[0-9a-f]{6}$/i.test(c)) return c;
  const [a, b] = [c, "#cdd6f4"].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join("");
};
const GUTTER = 22;
const LINES = ["#8fa3f0", "#7aa7e8", "#6fc7bd", "#b394f0", "#8fcf94", "#e49ac8"];

const plus = (c) => div().relative().flex_none().size(10)
  .children([div().absolute().left(3).top(0).w(4).h(10).bg(c), div().absolute().left(0).top(3).w(10).h(4).bg(c)]);

function grip(color) {
  return div().absolute().left(1).top(9).w(5).h(10).children([0, 4, 8].flatMap((y) => [0, 3].map((x) => div().absolute().left(x).top(y).size(2).bg(color))));
}

// A solid block (the pixel frame is square now).
const pix = (c, w, h) => [div().absolute().left(0).top(0).w(w).h(h).bg(c)];
// A plain rectangle; insets are
// [left, right, top, bottom] from the container, so a shape can sit inside another.
const notch = (c, [l, r, t, b]) => [div().absolute().left(l).right(r).top(t).bottom(b).bg(c)];
// A square box: a 2px frame and a hard 2px shadow. The container leaves the
// shadow's 2px on its right and bottom; the content sits 2px inside the frame.
const box = (frame, fill, shadow) => [
  ...notch(shadow, [2, 0, 2, 0]),
  ...notch(frame, [0, 2, 0, 2]),
  ...notch(fill, [2, 4, 2, 4]),
];

// The street between the shops: black asphalt, white dashes down the middle, a square station
// with a square station (pulsing where you are or where an agent needs you), and a little car
// that drives past. FOCUS and STUDIO drop the street entirely: the gutter is just a gap.
function rail(t, line, h, { stop = null, here = false, last = false, crew = [], stopAt = null, seed = 0 } = {}) {
  const studio = isStudio();
  if (flat || studio) return div().relative().w(studio ? 0 : GUTTER).h(h).flex_none();
  const c = Math.round(stopAt ?? h / 2);
  const blocked = crew.some((a) => a.status === "blocked");
  const end = last ? c : h;
  const road = isToko() ? { top: "#0A0B0D", curb: "#2A2F37", dash: "#5A616E" } : { ...ROAD, dash: "#efe7d2" };
  const dashes = [];
  if (!isToko()) for (let y = 2; y < end - 3; y += 18) dashes.push(div().absolute().left(10).top(y).w(2).h(3).bg(road.dash).opacity(0.42));
  const node = div().absolute().left(4).top(c - 6).w(12).h(12).bg(line)
    .child(div().absolute().left(2).top(2).w(8).h(8).bg(blocked ? "#f38ba8" : "#f9e2af"));
  const car = div().absolute().left(5).w(12).h(16)
    .children([
      div().absolute().left(0).top(0).w(12).h(16).bg("#efe7d2"),
      div().absolute().left(1).top(1).w(10).h(14).bg("#e78ba6"),
      div().absolute().left(2).top(2).w(8).h(3).bg("#cfe0f7"),
      div().absolute().left(3).top(6).w(6).h(4).bg("#f7c9d7"),
      div().absolute().left(2).top(11).w(8).h(2).bg("#cfe0f7"),
    ])
    .loop("top", { from: -16, to: end, period: 7000 + (seed % 3) * 800, easing: "linear" });
  return div().relative().w(GUTTER).h(h).flex_none().overflow_hidden()
    .child(div().absolute().left(7).top(0).w(8).h(end).bg(road.top))
    .child(div().absolute().left(7).top(0).w(1).h(end).bg(road.curb))
    .child(div().absolute().left(14).top(0).w(1).h(end).bg(road.curb))
    .children(dashes)
    // one car, and only where it matters: the space you are in, or one that needs you
    .when(stop === "station" && (here || blocked), (el) => el.child(car.opacity(0.9)))
    .when(stop === "station" && blocked, (el) => el.child(div().absolute().left(2).top(c - 8).w(16).h(16).bg(blocked ? "#f38ba8" : "#f9e2af").opacity(0.24)
      .loop("opacity", { from: 0.08, to: 0.4, period: 800, easing: "ease-in-out" })))
    .when(stop === "station" && (here || blocked), (el) => el.child(node))
    .when(stop === "station" && !here && !blocked, (el) => el.child(div().absolute().left(10).top(c - 1).w(2).h(2).bg(line)))
    .when(stop === "end", (el) => el.child(div().absolute().left(4).top(c - 6).w(12).h(12).border_2().border_color(line).when(!isToko(), (d) => d.border_dashed()).bg(road.top)));
}


// A space speaks up only when something in it needs you.
export function glyph(status) {
  return status === "blocked" || status === "done" ? "●" : "·";
}

export function tone(t, status) {
  return t[status] ?? t.unknown;
}

export default class Spaces extends View {
  init(_props, cx) {
    this.git = {}; // where() -> { name, branch, ahead, behind, repo, linked }, null: not a repo
    this.checked = {}; // where() -> when it was last looked at
    this.unsure = new Set(); // where()s git couldn't answer for (a machine away)
    this.pending = new Set(); // where()s to look at next
    this.busy = {}; // pane -> an agent working or a program in front of its shell
    this.ready = {}; // machine -> its layout was readable at the last look
    this.at = {}; // space -> its where() at the last look
    this.watching = new Set(); // local repos' git folders
    // Spaces made while this runs wait (at most a moment) for their git, so a
    // worktree appears under its repo instead of jumping there.
    this.shown = new Set(spaces().map((s) => s.id));
    this.born = {};
    this.pressed = null;
    this.over = null;
    this.machines = [];
    this.reconnecting = JSON.parse(localStorage.getItem("machines.reconnecting") ?? "{}");
    for (const state of Object.values(this.reconnecting)) state.busy = false;
    this.folded = new Set(JSON.parse(localStorage.getItem("machines.folded") ?? "[]"));
    this.order = JSON.parse(localStorage.getItem("machines.order") ?? "[]");
    this.dragLine = null;
    this.overLine = null;
    this.hoverLine = null;
    this.renaming = null;
    this.renameError = null;
    this.lineNames = [];
    this.refreshMachines(cx);
    cx.timer.every(15000, cx => this.refreshMachines(cx));
    // Refresh only when the refs could have changed (see `due`).
    cx.timer.every(250, (cx) => this.checkNew(cx));
  }

  checkNew(cx) {
    const now = Date.now();
    const sp = spaces();
    for (const s of sp) if (!this.shown.has(s.id)) this.born[s.id] ??= now;
    const due = this.due(now, sp, panes());
    if (due.size) this.refreshGit(due, cx);
    if (sp.some((s) => !this.shown.has(s.id)) || this.orderingDue(now)) cx.notify();
  }

  // Places whose git could have changed: new ones (a new space, a cd), where a
  // command or an agent's turn just ended (a checkout, a commit, edits), those on
  // a machine that is back, and repos in view whose fallback is due.
  due(now, sp, ps) {
    // Moved there: what it knew of that place may be old.
    const at = {};
    for (const s of sp) at[s.id] = where(s, ps);
    const keys = new Set(Object.values(at).filter((k) => JSON.parse(k)[1]));
    const due = new Set([...keys].filter((k) => !(k in this.git)));
    for (const [id, k] of Object.entries(at)) if (this.at[id] && this.at[id] !== k && keys.has(k)) due.add(k);
    this.at = at;
    const spaceOf = {};
    for (const s of sp) for (const t of s.tabs ?? []) spaceOf[t.id] = s;
    const busy = {};
    for (const p of ps) {
      if (!p.terminal || !spaceOf[p.tab]) continue;
      busy[p.pane] = p.status === "working" || !(p.program?.shell || p.program?.agent);
      if (this.busy[p.pane] && !busy[p.pane]) this.sameRepo(at[spaceOf[p.tab].id], keys).forEach((k) => due.add(k));
    }
    this.busy = busy;
    for (const m of machines()) {
      const ready = m.layout === "ready";
      if (ready && this.ready[m.name] === false) for (const k of keys) if (JSON.parse(k)[0] === m.name) due.add(k);
      this.ready[m.name] = ready;
    }
    if (window().active) {
      for (const k of keys) {
        const asks = this.git[k] || this.unsure.has(k);
        if (asks && !this.folded.has(JSON.parse(k)[0]) && now - (this.checked[k] ?? 0) > FALLBACK) due.add(k);
      }
    }
    return due;
  }

  // `key` and the other places in its repo (a commit there moves their ahead/behind).
  sameRepo(key, keys) {
    const repo = this.git[key]?.repo;
    return [key, ...(repo ? [...keys].filter((k) => this.git[k]?.repo === repo) : [])];
  }

  refreshMachines(cx) {
    cx.spawn(async cx => {
      try { const r = await hc(["machine", "ls", "--json"]); if (r.code === 0) this.machines = (JSON.parse(r.stdout).machines ?? []).filter((m) => !m.temporary); } catch {}
      cx.notify();
    });
  }

  rebuilt(machine) {
    return machine?.state === "unreachable" && /^a different core answers there \("[^"]+"\)$/.test(machine.why ?? "");
  }

  reconnect(machine, cx) {
    const name = machine.name;
    if (this.reconnecting[name]?.busy) return;
    const state = this.reconnecting[name] ??= { machine, removed: false };
    state.busy = true;
    state.error = null;
    localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
    cx.notify();
    cx.spawn(async cx => {
      try {
        const ask = async args => {
          const r = await hc([...args, "--json"]);
          if (r.code !== 0) {
            let error;
            try { error = JSON.parse(r.stdout || r.stderr).error?.message; } catch {}
            throw new Error(error || r.stderr || r.stdout || "Couldn't connect.");
          }
        };
        if (!state.removed) {
          await ask(["machine", "rm", name]);
          state.removed = true;
          localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
        }
        const args = ["machine", "add"];
        if (machine.via) args.push("--via", machine.target);
        else args.push(machine.target);
        args.push("--name", name);
        if (machine.session) args.push("--session", machine.session);
        if (machine.temporary) args.push("--temp");
        await ask(args);
        this.folded.delete(name);
        localStorage.setItem("machines.folded", JSON.stringify([...this.folded]));
        delete this.reconnecting[name];
      } catch (e) {
        state.error = String(e.message ?? e);
        state.busy = false;
      }
      localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
      this.refreshMachines(cx);
      cx.notify();
    });
  }

  // One look at a time, each place once however often it was asked for meanwhile.
  refreshGit(keys, cx) {
    for (const k of keys) this.pending.add(k);
    if (this.refreshing) return;
    this.refreshing = true;
    cx.spawn(async (cx) => {
      while (this.pending.size) {
        const keys = [...this.pending];
        this.pending.clear();
        await Promise.all(keys.map((key) => this.check(key, cx)));
      }
      const used = new Set(Object.values(this.git).filter(Boolean).map((g) => JSON.parse(g.repo)).filter(([on]) => !on).map(([, repo]) => repo));
      for (const repo of this.watching) if (!used.has(repo)) this.watching.delete(repo);
      this.refreshing = false;
      cx.notify();
    });
  }

  // One place's git: branch, ahead/behind, its repo.
  async check(key, cx) {
    const [on, cwd] = JSON.parse(key);
    this.checked[key] = Date.now();
    this.unsure.delete(key);
    try {
      // Ref-only reads avoid scanning the worktree or waking its index watch.
      // Two reads: a folder name may itself contain a newline.
      const [r, common] = await Promise.all([
        exec("git", ["rev-parse", "--path-format=absolute", "--show-toplevel"], { cwd, on }),
        exec("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd, on }),
      ]);
      if (r.code !== 0 || common.code !== 0) {
        // Only git's own "no" is remembered as no repo; anything else is asked again.
        if (!/not a git repository/i.test(r.code !== 0 ? r.stderr : common.stderr)) this.unsure.add(key);
        this.git[key] = null;
        return;
      }
      // The repo's own .git folder names it; a worktree's top differs from it.
      const top = r.stdout.replace(/\n$/, ""), repo = common.stdout.replace(/\n$/, "");
      const [branch, counts] = await Promise.all([
        exec("git", ["symbolic-ref", "-q", "HEAD"], { cwd, on }),
        exec("git", ["rev-list", "--left-right", "--count", "HEAD...@{upstream}"], { cwd, on }),
      ]);
      const name = repo.endsWith("/.git") ? base(repo.slice(0, -5)) : base(repo).replace(/\.git$/, "");
      const [ahead, behind] = counts.code === 0 ? counts.stdout.trim().split(/\s+/).map(Number) : [0, 0];
      const info = { name, branch: branch.code === 0 ? branch.stdout.trim().replace(/^refs\/heads\//, "") : "(detached)", ahead, behind, repo: JSON.stringify([on, repo]), linked: repo !== `${top}/.git` };
      this.git[key] = info;
      if (!on) this.watch(repo, cx);
    } catch {
      // Couldn't ask (the machine is away): keep what it showed, look again later.
      this.git[key] ??= null;
      this.unsure.add(key);
    }
  }

  watch(repo, cx) {
    if (this.watching.has(repo)) return;
    this.watching.add(repo);
    cx.spawn(async (cx) => {
      try {
        while (this.watching.has(repo)) {
          await watchFolder(repo);
          const mine = JSON.stringify([null, repo]);
          if (this.watching.has(repo)) this.refreshGit(Object.keys(this.git).filter((k) => this.git[k]?.repo === mine), cx);
        }
      } catch { this.watching.delete(repo); }
    });
  }

  menu(w) {
    // A popup is as tall as its items; height is only the most.
    openOverlay({ mod: "menu", kind: "popup", width: 200, height: 260, props: { tab: "space", target: { id: w.id } } });
  }

  orderingDue(now) {
    return this.ordering && now - this.ordering.at >= 1000
      && this.ordering.machines.every(name => machines().some(m => m.name === name && m.layout === "ready"));
  }

  // Spaces in order, each worktree space moved under its main checkout's.
  ordered() {
    const sp = spaces(), ps = panes();
    const ready = (w) => this.shown.has(w.id) || where(w, ps) in this.git || Date.now() - (this.born[w.id] ??= Date.now()) > 1500;
    for (const w of sp) if (!this.shown.has(w.id) && ready(w)) this.shown.add(w.id);
    const list = sp.map((w, i) => ({ w, i, g: this.git[where(w, ps)] ?? null }));
    const mains = new Set(list.filter((r) => r.g && !r.g.linked).map((r) => r.g.repo));
    const nested = (r) => r.g?.linked && mains.has(r.g.repo);
    const out = [];
    const placed = new Set(); // repos whose worktrees are listed (under the first of its spaces)
    for (const r of list) {
      if (nested(r)) continue;
      out.push({ ...r, tree: null });
      if (!r.g || r.g.linked || placed.has(r.g.repo)) continue;
      placed.add(r.g.repo);
      const kids = list.filter((k) => nested(k) && k.g.repo === r.g.repo);
      kids.forEach((k, n) => out.push({ ...k, tree: n === kids.length - 1 ? "└─" : "├─" }));
    }
    // Simulate the batch so later indexes include earlier moves. An attempted
    // write can lose a sync conflict: allow the echo to settle before retrying.
    const order = sp.map(w => w.id);
    const target = out.map(r => r.w.id);
    const key = JSON.stringify([order, target, machines()]);
    if (order.every((id, i) => id === target[i])) {
      this.ordering = null;
    } else if (this.ordering?.key !== key || this.orderingDue(Date.now())) {
      const moved = new Set();
      this.ordering = { key, at: Date.now(), machines: [] };
      for (let i = 0; i < out.length; i++) {
        const from = order.indexOf(out[i].w.id);
        if (from === i) continue;
        run("space.move", { id: out[i].w.id, index: i + 1 });
        moved.add(out[i].w.machine ?? null);
        order.splice(i, 0, order.splice(from, 1)[0]);
      }
      this.ordering.machines = [...moved];
    }
    return out.filter(r => this.shown.has(r.w.id));
  }

  // The rows, one metro line per machine, each ending in a stop that opens a new space.
  grouped(t, collapsed) {
    const studio = isStudio();
    const toko = isToko();
    const rows = this.ordered();
    const remote = [...new Set([...rows.map(r => r.w.machine).filter(Boolean), ...this.machines.map(m => m.name), ...Object.keys(this.reconnecting)])].sort();
    const loading = m => {
      const layout = machines().find(k => k.name === m)?.layout;
      return layout === "loading" || (!layout && this.machines.some(k => k.name === m && k.state === "connected"))
        || spaces().some(s => (s.machine ?? null) === m && !this.shown.has(s.id));
    };
    const loadingRow = m => h_flex().id(`machine-loading-${m ?? "local"}`).h(28).flex_none().px(collapsed ? 0 : 8).items_center().when(collapsed, el => el.justify_center()).text_size(12).text_color(INK.dim).child(collapsed ? "…" : "Loading…");
    if (!remote.length && collapsed) return loading(null) && !rows.length ? [loadingRow(null)] : rows.map((r, i) => this.compact(r, t, LINES[0], i, null));
    const rank = (m) => (this.order.includes(m) ? this.order.indexOf(m) : Infinity);
    const byDefault = [null, ...remote];
    const machineNames = [...byDefault].sort((a, b) => rank(a) - rank(b) || byDefault.indexOf(a) - byDefault.indexOf(b));
    this.lineNames = machineNames;
    return machineNames.flatMap((m) => {
      const n = byDefault.indexOf(m);
      const at = machineNames.indexOf(m);
      const from = this.dragLine ? machineNames.indexOf(this.dragLine.m) : -1;
      const target = !collapsed && from !== -1 && from !== at && this.overLine?.m === m;
      const hovered = !collapsed && !this.dragLine && this.hoverLine?.m === m;
      const lineKey = m ?? "local";
      const dropBar = (el, end) => el.child(div().absolute().left(0).right(0).h(2).bg(INK.accent).when(end, bar => bar.bottom(0)).when(!end, bar => bar.top(0)));
      const renaming = !collapsed && Boolean(m) && this.renaming?.m === m;
      const mine = rows.filter((r) => (r.w.machine ?? null) === m);
      const repair = this.reconnecting[m];
      const machine = this.machines.find(k => k.name === m) ?? repair?.machine;
      const connected = !m || machine?.state === "connected";
      const rebuilt = this.rebuilt(machine) || !!repair;
      const login = machine?.state === "needs_login" ? `hc machine login ${m}` : null;
      const folded = this.folded.has(m);
      const line = connected ? LINES[n % LINES.length] : INK.dim;
      const draw = (r, n) => (collapsed ? this.compact(r, t, line, n, m) : this.row(r, t, line));
      const bullet = div().relative().flex_none()
        .when(flat, (el) => el.size(8).bg(line))
        .when(studio, (el) => el.size(6).ml(3).bg(line))
        .when(toko, (el) => el.w(16).h(16).bg(line))
        .when(toko, (el) => el.child(h_flex().absolute().left(0).top(0).size(16).items_center().justify_center().font_family(MONO).font_bold().text_size(9).text_color("#11111b")
          .child([...(m ?? "this computer")][0].toUpperCase())))
        .when(!flat && !studio && !toko, (el) => el.w(20).h(20).bg(line))
        .when(!flat && !studio && !toko, (el) => el.child(h_flex().absolute().left(0).top(0).size(20).items_center().justify_center().font_family(MONO).font_bold().text_size(10).text_color("#11111b")
          .child([...(m ?? "this computer")][0].toUpperCase())))
        .when(!flat && !studio && !toko && !folded && !rebuilt && !login && (mine.length > 0 || !loading(m)), (el) => el.child(div().absolute().left(8).top(18).w(4).h(10).bg(line)))
        .when(toko && !folded && !rebuilt && !login && (mine.length > 0 || !loading(m)), (el) => el.child(div().absolute().left(6).top(14).w(3).h(9).bg(line)));
      const badge = div().absolute().right(0).bottom(2).size(6).border_1().border_color(WALL.base).bg(connected ? INK.ok : INK.dim);
      const head = h_flex().relative().id(`machine-${m ?? "local"}`).h(28).flex_none().px(collapsed ? 0 : flat ? 10 : 8).gap(7).items_center().text_size(11).text_color(INK.dim)
        .when(collapsed, el => el.mt(at === 0 ? 4 : 12).w(RAIL_CELL).justify_center().tooltip(`${login ? `${m} needs a login: run ${login}. Click for Copy.` : m ? `${m} · ${connected ? "connected" : (machine?.state ?? "asleep").replace(/_/g, " ")}` : "This computer"} · ${mine.length} boutique${mine.length === 1 ? "" : "s"} · click to fold`))
        .when(collapsed, el => el.cursor_pointer())
        .when(collapsed && folded, el => el.opacity(0.55))
        .when(!collapsed && studio, el => el.mb(2).h(28).child(div().absolute().left(0).right(0).bottom(0).h(1).bg("#2A2426")))
      .when(!collapsed && !flat && !studio, el => el.bg(WALL.band).mb(2).h(30).child(div().absolute().left(0).right(0).bottom(0).h(2).bg(line)))
      .when(!collapsed && flat, el => el.mb(4).h(26).child(div().absolute().left(0).right(0).bottom(0).h(1).bg("#2E2E33")))
        .hover(s => s.bg(WALL.hover))
        .on_click((_e, cx) => {
          if (renaming) return;
          if (collapsed && login) { run("app.settings", { section: "machines" }); return; }
          folded ? this.folded.delete(m) : this.folded.add(m);
          localStorage.setItem("machines.folded", JSON.stringify([...this.folded]));
          cx.notify();
        })
        .when(!collapsed, el => el
          .when(Boolean(this.dragLine), el => el.cursor_grabbing())
          .when(!this.dragLine, el => el.cursor_grab())
          .tooltip(m ? "Click to fold · drag to reorder lines · right-click to rename" : "Click to fold · drag to reorder lines")
          .when(Boolean(m), el => el.on_mouse_down("right", (_e, cx) => this.startRename(m, cx)))
          .on_key_down((e, cx) => { if (renaming && e.key === "escape") { this.renaming = null; cx.stop_propagation(); cx.notify(); } })
          .on_hover((on, cx) => {
            if (on) this.hoverLine = { m };
            else if (this.hoverLine?.m === m) this.hoverLine = null;
            cx.notify();
          })
          .on_mouse_down("left", () => { if (!renaming) this.dragLine = { m }; })
          .on_mouse_move((_e, cx) => this.overLineAt(m, cx))
          .on_mouse_up("left", (_e, cx) => { this.dropLine(m); cx.notify(); })
          .when(this.dragLine?.m === m && this.overLine && this.overLine.m !== m, el => el.opacity(0.5))
          .when(target, el => el.bg(WALL.hover))
          .when(target && from > at, el => dropBar(el, false))
          .when(hovered, el => el.child(grip(INK.dim))))
        .when(!collapsed, el => el.child(bullet))
        .when(collapsed, el => el.child(div().relative().size(26).flex().items_center().justify_center()
          .child(bullet).when(Boolean(m), el => el.child(badge))))
        .when(!collapsed, el => el.child(div().flex_1().truncate().when(!flat, (e) => e.font_family(MONO)).font_bold().when(studio, (e) => e.text_size(9.5)).when(!studio, (e) => e.text_size(10)).text_color(connected ? INK.fg : INK.dim).when(!renaming, el => el.child(`${(m ?? "this computer").toUpperCase()}${flat ? "" : " STORE"}`))
          .when(renaming, el => el.child(Input.new(this.renaming.input).h(22).text_size(11).font_family(MONO).text_color(INK.fg))))
          .when(!connected && !rebuilt && !login, el => el.child(div().flex_none().child((machine?.state ?? "asleep").replace(/_/g, " "))))
          .when(rebuilt, el => el.child(h_flex().flex_none().gap(3).items_center()
            .child(div().max_w(140).truncate().child(repair?.error || "rebuilt ·"))
            .child(div().id(`machine-connect-${m}`).text_color(repair?.error ? INK.bad : INK.muted)
              .hover(s => s.text_color(INK.fg))
              .tooltip(repair?.error || "This machine was rebuilt or replaced. Click to connect to the new one.")
              .on_click((_e, cx) => { cx.stop_propagation(); this.reconnect(machine, cx); })
              .child(repair?.busy ? "Connecting…" : "Connect"))))
          .when(hovered && connected, el => el.child(div().id(`machine-chat-${m ?? "local"}`).size(20).flex_none().flex().items_center().justify_center().cursor_pointer()
            .hover(s => s.bg(WALL.hover)).tooltip(`Chat on ${m ?? "this computer"}`)
            .on_click((_e, cx) => { cx.stop_propagation(); cx.spawn(async () => chatAt(m)); })
            .child(svg("mods/company-spaces-devvi/chat.svg").size(12).text_color(INK.dim))))
          .when(hovered && connected, el => el.child(div().id(`machine-omp-${m ?? "local"}`).size(20).flex_none().flex().items_center().justify_center().cursor_pointer()
            .hover(s => s.bg(WALL.hover)).tooltip(`omp on ${m ?? "this computer"}`)
            .on_click((_e, cx) => { cx.stop_propagation(); ompAt(m); })
            .child(svg("mods/company-spaces-devvi/terminal.svg").size(12).text_color(INK.dim))))
          .when(hovered && connected, el => el.child(div().id(`machine-add-${lineKey}`).flex_none().px(4).hover(s => s.bg(WALL.hover).text_color(INK.fg))
            .tooltip(`New boutique at ${m ?? "this computer"}`)
            .on_click((_e, cx) => { cx.stop_propagation(); run("space.new", { machine: m ?? "" }); }).child(svg("mods/company-spaces-devvi/plus.svg").size(10))))
          .child(div().flex_none().when(studio, (e) => e.font_family(MONO).text_size(11)).child(flat ? String(mine.length) : `${mine.length} ${mine.length === 1 ? "boutique" : "boutiques"}`))
          .child(svg(`mods/company-spaces-devvi/chevron-${folded ? "right" : "down"}.svg`).size(11).flex_none()))
        .when(!flat && !studio && !toko, (el) => el.children(cornerCuts()));
      const empty = h_flex().id(`machine-new-${m ?? "local"}`).h(28).flex_none().px(collapsed ? 0 : 8).gap(7).items_center()
        .text_size(12).text_color(INK.dim)
        .when(collapsed || connected, el => el.hover(s => s.bg(WALL.hover).text_color(INK.fg)).on_click(() => run("space.new", { machine: m ?? "" })))
        .when(collapsed, el => el.w(RAIL_CELL).justify_center().tooltip(`New boutique at ${m ?? "this computer"}`)
          .child(h_flex().size(18).border_1().border_color(INK.dim).items_center().justify_center()
            .child(svg("mods/company-spaces-devvi/plus.svg").size(10))))
        .when(!collapsed && !flat && !studio, el => el.h(26).gap(6).text_size(11.5).child(rail(t, line, 26, { stop: "end", last: true })).child("new boutique"))
        .when(!collapsed && (flat || studio), el => el.h(24).pl(10).text_size(11).child("+ new boutique"));
      if (!collapsed && rebuilt) return [head];
      const cell = collapsed ? railCell : (el) => el;
      const failed = !collapsed && this.renameError?.m === m ? [div().px(8).pl(36).pb(4).flex_none().text_size(11).text_color(INK.bad).child(this.renameError.message)] : [];
      const guidance = !collapsed && login ? [v_flex().px(8).pb(6).gap(3).flex_none()
        .child(div().text_size(11).text_color(INK.bad).child("needs a login: run"))
        .child(h_flex().gap(5).items_center()
          .child(div().flex_1().min_w(0).truncate().tooltip(login).text_size(11).text_color(INK.muted).child(login))
          .child(div().id(`machine-login-copy-${m}`).flex_none().px(5).py(2)
            .text_size(11).text_color(INK.fg).bg(WALL.raised).cursor_pointer().hover(s => s.bg(WALL.hover))
            .on_click((_e, cx) => { cx.stop_propagation(); cx.write_to_clipboard(login); this.copiedLogin = login; cx.notify(); })
            .child(this.copiedLogin === login ? "Copied" : "Copy")))] : [];
      const tail = collapsed && mine.length ? [] : [!mine.length && loading(m) ? loadingRow(m) : cell(empty)];
      if (collapsed) return [cell(head), ...guidance, ...(folded ? [] : [...mine.map((r, n) => draw(r, n)), ...tail])];
      const zone = (el) => el.relative().on_mouse_move((_e, cx) => this.overLineAt(m, cx)).on_mouse_up("left", (_e, cx) => { if (this.dragLine) { this.dropLine(m); cx.notify(); } });
      const items = [head, ...failed, ...guidance.map(zone), ...(folded ? [] : [...mine.map((r, n) => draw(r, n)), ...tail.map(zone)])];
      if (target && from < at) dropBar(items[items.length - 1], true);
      return items;
    });
  }

  startRename(m, cx) {
    const input = InputState.new({ value: m });
    input.set_selected_range({ start: 0, end: m.length });
    input.on("submit", (_e, cx) => this.rename(m, input.value().trim(), cx));
    input.on("blur", (_e, cx) => { if (this.renaming?.input === input) { this.renaming = null; cx.notify(); } });
    this.renaming = { m, input };
    this.renameError = null;
    input.focus();
    cx.timer.after(50, () => input.focus());
    cx.notify();
  }

  rename(from, to, cx) {
    this.renaming = null;
    cx.notify();
    if (!to || to === from) return;
    cx.spawn(async (cx) => {
      const r = await hc(["machine", "rename", from, to, "--json"]);
      if (r.code !== 0) {
        let message;
        try { message = JSON.parse(r.stdout || r.stderr).error?.message; } catch {}
        this.renameError = { m: from, message: message || r.stderr || r.stdout || "Couldn't rename this machine." };
      } else {
        const swap = (x) => (x === from ? to : x);
        this.order = this.order.map(swap);
        localStorage.setItem("machines.order", JSON.stringify(this.order));
        this.folded = new Set([...this.folded].map(swap));
        localStorage.setItem("machines.folded", JSON.stringify([...this.folded]));
      }
      this.refreshMachines(cx);
      cx.notify();
    });
  }

  overLineAt(m, cx) {
    if (this.dragLine && this.overLine?.m !== m) { this.overLine = { m }; cx.notify(); }
  }

  dropLine(m) {
    const dragged = this.dragLine;
    this.dragLine = null;
    this.overLine = null;
    if (dragged && dragged.m !== m) this.moveLine(dragged.m, m, this.lineNames);
  }

  moveLine(from, to, names) {
    const list = names.filter((x) => x !== from);
    list.splice(list.indexOf(to) + (names.indexOf(from) < names.indexOf(to) ? 1 : 0), 0, from);
    this.order = list;
    localStorage.setItem("machines.order", JSON.stringify(list));
  }

  // Only what's unusual, after the name: "herdr \u00b7 spike \u21912 \u21931". The repo or
  // branch goes when the name already says it (a worktree is named after its branch),
  // and master/main go: nearly every space is on one.
  gitTail(g, tree, name, t) {
    const raw = g.branch ?? "detached";
    const same = (a) => a.toLowerCase() === name.toLowerCase();
    const branch = same(raw) || raw === "master" || raw === "main" ? "" : raw;
    const repo = tree || same(g.name) ? "" : g.name;
    const where = [repo, branch].filter(Boolean).join(" \u00b7 ");
    return h_flex()
      .flex_1()
      .min_w(0)
      .gap(5)
      .justify_end()
      .items_center()
      .text_size(11.5)
      .text_color(INK.dim)
      .when(Boolean(where), (el) => el.child(div().min_w(0).truncate().child(where)))
      .when(g.ahead > 0, (el) => el.child(div().flex_none().text_color(INK.ok).child(`\u2191${g.ahead}`)))
      .when(g.behind > 0, (el) => el.child(div().flex_none().text_color(INK.bad).child(`\u2193${g.behind}`)));
  }

  // The floor card for a top-level space: a small pixel room (one floor), the name, one dim line, one status dot.
  card(w, i, g, fill, t) {
    const crew = this.crew?.get(w.id) ?? [];
    const count = (k) => crew.filter((a) => a.status === k).length;
    const blocked = count("blocked"), working = count("working");
    // The boutique card is composed from the office's pixel assets so it matches the shop.
    const K = 1.4; // drawn at 1.4x: a small pixel room in the sidebar
    const R = (x, y, w, h, c) => div().absolute().left(x * K).top(y * K).w(w * K).h(h * K).bg(c);
    const W = 34; // room columns: 34 * K + 4 = 52 px wide
    // The card mirrors the shop floor's scene: boutique, depot or photo studio.
    const scene = find(layout(), "office-strip")?.active ?? "";
    const depot = scene === "office-pane-cargo";
    const toko = scene === "office-pane";
    const studio = scene === "office-pane-studio";
    const focus = scene === "office-pane-focus";
    const staff = [0, 1, 2].flatMap((k) => {
      const a = crew[k]; if (!a) return [];
      const name = ["p-berry", "p-mochi", "p-jazz"][k];
      return [image(`mods/office-devvi/assets/${name}.png`).absolute().left((18 + k * 4.5) * K).top(15 * K).w(7 * K).h(14 * K)];
    });
    const art = depot ? [
      // a parcel rack under a red EKSPEDISI sign, and a pallet of cartons
      R(0, 2, 2, 24, "#a49c8e"), R(13, 2, 2, 24, "#a49c8e"),
      R(2, 9, 11, 1, "#a49c8e"), R(2, 17, 11, 1, "#a49c8e"),
      R(2, 10, 5, 6, "#c99a6a"), R(8, 10, 5, 6, "#b98b5e"),
      R(2, 18, 6, 6, "#d3a878"), R(9, 18, 4, 6, "#c99a6a"),
      R(1, 4, 12, 3, "#c14343"),
      R(16, 0, 16, 1.5, "#8a6a45"),
      R(17, 1.5, 7, 8, "#c99a6a"), R(25, 1.5, 6, 6, "#b98b5e"), R(18, 9.5, 6, 6, "#d3a878"),
      ...staff,
    ] : studio ? [
      // a paper sweep, two softboxes, a camera on a tripod and the studio sign
      R(1, 2, 26, 26, "#dbe7e0"),
      R(2, 3, 24, 23, "#eef4f0"),
      R(20, 4, 6, 4, "#241f2a"),
      R(0, 6, 1, 20, "#8d8a80"), R(-1, 26, 4, 4, "#fff6cf"),
      R(33, 6, 1, 20, "#8d8a80"), R(31, 26, 5, 4, "#fff6cf"),
      R(28, 6, 1, 6, "#3a3542"), R(27, 12, 6, 4, "#2e2b36"), R(30, 13, 2, 3, "#7d97d8"),
      ...staff,
    ] : [
      image("mods/office-devvi/assets/cabinet.png").absolute().left(6 * K).top(2 * K).w(20 * K).h(27 * K),
      image("mods/office-devvi/assets/manekin-2.png").absolute().left(-6 * K).top(2 * K).w(20 * K).h(27 * K),
      ...staff,
      R(20, 25, 14, 1, "#c99a86"), R(20, 26, 14, 3, "#8a5a3f"), R(20, 26, 14, 1, "#a8764f"),
    ];
    // The depot card is a lit room: cream wall, warm concrete floor, the others stay dark.
    const wallTone = depot ? (crew.length ? "#e8e1d3" : "#efe9dc") : studio ? (crew.length ? "#2A2427" : "#241F21") : crew.length ? "#2a2f52" : "#20243d";
    const floorTone = depot ? "#d3ccbd" : studio ? "#cfccc5" : "#242843";
    const skirting = depot ? "#bdb6a7" : studio ? "#b9b6af" : "#171a2c";
    const room = div().relative().w(W * K).h(30 * K).flex_none().overflow_hidden()
      .child(R(0, 0, W, 16, wallTone)).child(R(0, 0, W, 3, soften(fill))).child(R(0, 3, W, 1, depot ? "#ffffff55" : "#ffffff22"))
      .child(R(0, 16, W, 14, floorTone)).child(R(0, 16, W, 2, skirting)).child(R(0, 28, W, 1, "#1c1f36"))
      .children(art);
    // The room sits in a thin square frame in the space's own color.
    const TW = W * K + 4, TH = 30 * K + 4;
    const tile = focus || studio ? null : div().relative().w(TW).h(TH).flex_none().children(pix(toko ? "#3A2F25" : soften(fill), TW, TH)).child(div().absolute().left(2).top(2).child(room));
    const activeTab = (w.tabs ?? []).find((t) => t.active) ?? w.tabs?.[0];
    const ps = panes();
    const leadPane = ps.find((p) => p.tab === activeTab?.id && p.terminal) ?? ps.find((p) => (w.tabs ?? []).some((t) => t.id === p.tab) && p.terminal);
    const raw = (g?.branch && g.branch !== "(detached)") ? g.branch : (w.branch || leadPane?.branch || (g?.branch === "(detached)" ? "detached" : null));
    const repoName = g?.name || (leadPane?.cwd ? base(leadPane.cwd) : null);
    const branchLabel = raw ? (repoName && repoName.toLowerCase() !== w.name.toLowerCase() && repoName.toLowerCase() !== raw.toLowerCase() ? `${repoName} · ${raw}` : raw) : null;
    const done = count("done");
    const idle = crew.length - blocked - working - done;
    const dot = blocked > 0 ? PASTEL.blocked.dot : working > 0 ? PASTEL.working.dot : null;
    const chip = (text, key, pulse) => {
      const c = PASTEL[key];
      // FOCUS: a flat tag instead of a notched pixel box, and nothing pulses.
      const el = (flat || studio
        ? h_flex().relative().flex_none().h(18).px(7).items_center().bg(c.bg)
        : toko
        ? h_flex().relative().flex_none().h(18).px(7).items_center().bg(c.dot).border_1().border_color(c.edge)
        : h_flex().relative().flex_none().h(20).pl(5).pr(8).pt(3).pb(5).items_center().children(box(c.edge, c.bg, c.drop)))
        .font_family(MONO).font_bold().text_size(9).text_color(toko ? "#241B15" : c.ink).child(text);
      return pulse && !flat && !studio ? el.loop("opacity", { from: 0.55, to: 1, period: 900, easing: "ease-in-out" }) : el;
    };
    // FOCUS: one line of type per space — name, then branch and counts as plain muted text.
    if (flat) {
      const counts = [
        blocked ? `${blocked} needs you` : "",
        working ? `${working} working` : "",
        done ? `${done} done` : "",
        idle ? `${idle} break` : "",
      ].filter(Boolean).join("  ·  ");
      const detail = [branchLabel, counts].filter(Boolean).join("  ·  ");
      // A leading emoji stays where the person put it, in a fixed slot, so every name starts at one x.
      const lead = /^([\p{Extended_Pictographic}\uFE0F\u200D]+)\s*/u.exec(w.name);
      const icon = lead?.[1] ?? "";
      const label = lead ? w.name.slice(lead[0].length) : w.name;
      // One line per space: nothing to reserve, so no row shows an empty band under its name.
      return h_flex().size_full().items_center().gap(8).pl(6).pr(8)
        .child(div().flex_none().size(6).bg(dot ?? INK.dim))
        // No leading emoji: no slot either, so the name starts right after the dot instead of a gap.
        .when(Boolean(icon), (el) => el.child(div().w(16).flex_none().flex().items_center().justify_center().text_size(12).child(icon)))
        .child(div().flex_1().min_w(0).truncate().font_semibold().text_size(12.5).text_color(INK.fg).child(label))
        .when(Boolean(detail), (el) => el.child(div().flex_none().max_w(150).truncate().text_size(10).text_color(INK.dim).child(detail)));
    }
    // Most urgent first, so a narrow card loses the least important chip.
    const chips = [
      ...(blocked > 0 ? [chip(`${blocked} needs you`, "blocked", true)] : []),
      ...(working > 0 ? [chip(`${working} sewing`, "working")] : []),
      ...(done > 0 ? [chip(`${done} sold`, "done")] : []),
      ...(idle > 0 ? [chip(`${idle} break`, "idle")] : []),
    ];
    const glyph = flat
      ? div().relative().size(4).flex_none().bg("#E2B268")
      : studio
      ? div().relative().size(4).flex_none().bg(INK.muted)
      : div().relative().w(8).h(10).flex_none().children([[0, 0, 2, 2], [0, 8, 2, 2], [5, 2, 2, 2], [0, 2, 1, 6], [1, 4, 5, 1]].map(([x, y, w2, h2]) => div().absolute().left(x).top(y).w(w2).h(h2).bg("#89b4fa")));
    return h_flex().size_full().gap(11).items_center().px(4)
      .when(Boolean(tile), (el) => el.child(tile))
      .child(v_flex().flex_1().min_w(0).gap(3)
        .child(h_flex().gap(6).items_center()
          .child(div().min_w(0).truncate().when(!flat && !studio, (el) => el.font_family(PIXEL)).font_semibold().text_size(studio ? 12.5 : 12).text_color(INK.fg).child(w.name))
          .when(Boolean(dot), (el) => {
            const d = div().flex_none().size(7).when(flat, (e) => e).bg(dot);
            return el.child(blocked > 0 && !flat ? d.loop("opacity", { from: 0.3, to: 1, period: 800, easing: "ease-in-out" }) : d);
          }))
        .when(Boolean(branchLabel) || g?.ahead > 0 || g?.behind > 0, (el) => el.child(
          h_flex().gap(5).items_center().text_size(10.5).font_family(MONO).text_color(INK.dim)
            .when(Boolean(branchLabel), (e) => e
              .child(glyph)
              .child(div().min_w(0).truncate().text_color(studio ? INK.muted : "#89b4fa").child(branchLabel)))
            .when(g?.ahead > 0, (e) => e.child(div().flex_none().text_color(INK.ok).child(`↑${g.ahead}`)))
            .when(g?.behind > 0, (e) => e.child(div().flex_none().text_color(INK.bad).child(`↓${g.behind}`)))))
        .child(h_flex().gap(3).flex_wrap().items_center().min_w(0).tooltip(`${working} sewing · ${blocked} need you · ${done} sold · ${idle} on break`).children(chips.length ? chips : [div().text_size(10).font_family(MONO).text_color(INK.dim).child("closed")])));
  }

  row({ w, i, g, tree }, t, line) {
    const on = w.active;
    const studio = isStudio();
    const toko = isToko();
    const fromIndex = this.pressed === null ? -1 : spaces().findIndex(s => s.id === this.pressed);
    const colors = shared("space.colors") ?? {};
    const color = colors[w.id] ?? "ansi6";
    const fill = color.startsWith("#") ? color : (MARK[color] ?? t[color]);
    const cardH = rowHeight({ tree });
    const card = h_flex()
      .relative()
      .id(`space-${w.id}`)
      .h(cardH)
      .flex_none()
      .items_center()
      .when(toko, (el) => el.mb(1).bg(on ? WALL.selected : WALL.raised).border_1().border_color(WALL.seam))
      .when(!on && !studio && !toko, (el) => el.hover((s) => s.bg(WALL.hover)))
      .when(this.pressed === w.id && this.over !== w.id, (el) => el.opacity(0.5))
      .when(this.pressed !== null && this.over === w.id && this.pressed !== w.id, (el) => el.child(
        div().absolute().left(0).right(0).h(2).bg(INK.accent)
          .when(fromIndex < i, bar => bar.bottom(0))
          .when(fromIndex > i, bar => bar.top(0)),
      ))
      .on_mouse_down("left", () => {
        this.pressed = w.id;
        this.over = w.id;
      })
      .on_mouse_move((_e, cx) => {
        if (this.dragLine) { this.overLineAt(w.machine ?? null, cx); return; }
        const source = spaces().find(s => s.id === this.pressed);
        const over = source && (source.machine ?? null) === (w.machine ?? null) ? w.id : null;
        if (this.pressed !== null && this.over !== over) {
          this.over = over;
          cx.notify();
        }
      })
      .on_mouse_up("left", (_e, cx) => {
        if (this.dragLine) { this.dropLine(w.machine ?? null); cx.notify(); return; }
        const from = this.pressed;
        const over = this.over;
        this.pressed = null;
        this.over = null;
        if (from !== null && over === w.id && from !== w.id) {
          const index = spaces().findIndex(s => s.id === w.id);
          if (index !== -1) run("space.move", { id: from, index: index + 1 });
        } else if (from === w.id) run("space.select", { id: w.id });
        cx.notify();
      })
      .on_mouse_down("right", () => this.menu(w))
      .child(div().flex_1().min_w(0).h_full().flex().items_center().child(!tree ? this.card(w, i, g, fill, t) :
        h_flex()
          .gap(9)
          .items_center()
          .when(Boolean(tree), el => el.pl(4).child(div().relative().w(8).h(10).flex_none().children([[0, 0, 2, 2], [0, 8, 2, 2], [5, 2, 2, 2], [0, 2, 1, 6], [1, 4, 5, 1]].map(([x, y, w2, h2]) => div().absolute().left(x).top(y).w(w2).h(h2).bg(INK.dim)))))
          .when(!tree && !studio, el => el.child(h_flex().size(18).flex_none().relative().children(pix(fill, 18, 18)).items_center().justify_center().child(div().relative().text_size(10.5).font_bold().text_color("#ffffff").child([...w.name][0]?.toUpperCase() ?? "?"))))
          .when(!tree && studio, el => el.child(h_flex().size(18).flex_none().bg(fill).items_center().justify_center().child(div().text_size(10).font_bold().text_color("#ffffff").child([...w.name][0]?.toUpperCase() ?? "?"))))
          .child(div().flex_shrink(0).max_w(150).truncate().text_color(INK.fg).child(w.name))
          .child(g ? this.gitTail(g, tree, w.name, t) : div().flex_1())));
    return h_flex()
      .relative()
      .id(`space-row-${w.id}`)
      .px(8)
      .flex_none()
      .items_start()
      
      .when(flat, (el) => el.px(4))
      .when(studio || toko, (el) => el.border_l(2).border_color("#00000000").pl(6)
        .when(on, (e) => e.bg(WALL.selected).border_color(INK.accent))
        .when(!on, (e) => e.hover((s) => s.bg(WALL.selected).border_color(INK.accent))))
      .when(on, (el) => el.when(!flat, (e) => e.bg(WALL.selected)
        .when(!studio && !toko, (e2) => e2.child(div().absolute().left(0).top(6).h(cardH - 12).w(3).bg(line))))
        .when(flat, (e) => e.bg(WALL.selected)))
      .when(!flat, (el) => el.child(rail(t, line, cardH, {
        stop: tree ? null : "station",
        stopAt: tree ? null : cardH / 2,
        here: on,
        seed: i,
        crew: tree ? [] : this.crew?.get(w.id) ?? [],
      })))
      .child(v_flex().flex_1().min_w(0)
        .child(card))
      .when(!flat && !studio && !toko, (el) => el.children(cornerCuts()));
  }

  compact({ w }, t, line, n, machine) {
    const studio = isStudio();
    const crew = this.crew?.get(w.id) ?? [];
    const lead = crew.find(a => a.status === "blocked") ?? crew.find(a => a.status === "working")
      ?? crew.find(a => a.status === "done") ?? crew[0];
    const activeTab = (w.tabs ?? []).find(t => t.active)?.id;
    const leadPane = this.ps?.find(p => p.tab === activeTab && p.terminal)
      ?? this.ps?.find(p => (w.tabs ?? []).some(t => t.id === p.tab) && p.terminal);
    const program = lead?.program ?? leadPane?.program;
    const status = lead?.status ?? w.status;
    const dot = status === "blocked" ? PASTEL.blocked.dot : status === "working" ? PASTEL.working.dot : status === "done" ? PASTEL.done.dot : null;
    const glyph = program?.icon
      ? div().relative().size(26).flex_none().border_1().border_color(w.active ? line : "#ffffff18")
        .bg(program.tile ?? WALL.raised).flex().items_center().justify_center()
        .child(program.tint ? svg(program.icon).size(17).text_color(program.color ?? INK.fg) : image(program.icon).size(17))
      : div().relative().text_color(w.active ? INK.fg : INK.muted).child(String(n + 1));
    return railCell(h_flex()
      .id(`space-${w.id}`)
      .relative()
      .w(RAIL_CELL)
      .h(26)
      .mb(1)
      .justify_center()
      .items_center()
      .when(!flat && !studio, (el) => el.children(pix(w.active ? WALL.selected : "#00000000", RAIL_CELL, 26)))
      .when((flat || studio) && w.active, (el) => el.bg(WALL.selected))
      .when(!w.active, (el) => el.hover((s) => s.bg(studio ? WALL.selected : WALL.hover)))
      .tooltip(`${w.name}${machine ? ` · ${machine}` : ""} · ${crew.length ? `${crew.length} agent${crew.length === 1 ? "" : "s"}` : "terminal"}`)
      .on_click(() => run("space.select", { id: w.id }))
      .child(glyph)
      .child(div().absolute().left(1).top(4).bottom(4).w(2).bg(w.active ? line : soften(line, 0.2)))
      .when(Boolean(dot), (el) => el.child(div().absolute().right(4).bottom(1).size(5).bg(dot)
        .when(status === "blocked" && !flat && !studio, (d) => d.loop("opacity", { from: 0.3, to: 1, period: 800, easing: "ease-in-out" })))));
  }

  render() {
    const t = theme();
    const collapsed = narrow();
    const palette = ["ansi6", "ansi3", "ansi4", "ansi5", "ansi2", "ansi1"];
    const sp = spaces();
    this.ps = panes();
    this.crew = new Map();
    for (const a of agents()) { if (!this.crew.has(a.space)) this.crew.set(a.space, []); this.crew.get(a.space).push(a); }
    // A layout that gives this block a fixed height (px) gets it sized to its floors;
    // a layout that makes it fill (weight) owns the height, so the list runs to the bottom.
    const sized = find(layout(), "spaces")?.size;
    if (!collapsed && sized?.weight == null) {
      const lines = new Set([null, ...sp.map((x) => x.machine ?? null), ...this.machines.map((m) => m.name), ...Object.keys(this.reconnecting)]);
      const open = sp.filter((x) => !this.folded.has(x.machine ?? null));
      const heads = [...lines].reduce((sum, m) => sum + (this.folded.has(m) ? 32 : 60), 0);
      const want = Math.max(100, Math.min(380, 31 + open.length * ((flat ? CARD_FLAT : CARD) + 2) + 20 + heads));
      if (this.appliedPx !== want) { this.appliedPx = want; run("layout.resize", { id: "spaces", px: want }); }
    }
    const ids = new Set(sp.map(p => p.id));
    const kept = Object.fromEntries(Object.entries(shared("space.colors") ?? {}).filter(([id]) => ids.has(id)));
    let changed = Object.keys(kept).length !== Object.keys(shared("space.colors") ?? {}).length;
    for (const p of sp) {
      if (kept[p.id] || p.name === "~") continue;
      const uses = c => Object.values(kept).filter(v => v === c).length;
      kept[p.id] = palette.reduce((best, c) => uses(c) < uses(best) ? c : best);
      changed = true;
    }
    if (changed) setShared("space.colors", kept);
    flat = isFocus();
    const studio = isStudio();
    solid = flat || studio;
    const toko = isToko();
    WALL = flat ? WALL_FLAT : solid ? WALL_STUDIO : toko ? WALL_TOKO : WALL_DARK;
    INK = flat ? INK_FLAT : solid ? INK_STUDIO : toko ? INK_TOKO : INK_DARK;
    return v_flex().size_full().min_h(0).bg(WALL.base).relative().when(!solid, (el) => el.child(seams())).text_size(13)
      .child(h_flex().h(31).pl(16).pr(10).items_center().justify_between().text_size(11.5).text_color(INK.dim)
        .when(collapsed, el => el.pl(0).pr(0).justify_center())
        .when(studio && !collapsed, el => el.border_b(1).border_color("#2A2426"))
        .when(!collapsed, el => el.child(div().font_family(MONO).font_bold().when(studio, (e) => e.text_size(9.5)).when(!studio, (e) => e.text_size(10)).text_color(INK.dim).child("BOUTIQUES")))
        .child(h_flex().gap(2).items_center()
          .when(!collapsed, el => el.child(div().id("chat-new").size(24).flex_none().flex().items_center().justify_center().cursor_pointer().hover(s => s.bg(WALL.hover)).tooltip("New chat").on_click(() => run("mod.open", { name: "omp-new-chat" })).child(svg("mods/company-spaces-devvi/chat.svg").size(13).text_color(INK.muted))))
          .child(div().id("space-new").size(24).flex_none().flex().items_center().justify_center().cursor_pointer().hover(s => s.bg(WALL.hover)).tooltip("New boutique").on_click(() => run("space.new")).child(plus(INK.muted)))))
      .child(v_flex().flex_1().min_h(0).px(collapsed ? 0 : 8).pb(14).overflow_y_scrollbar().mode("always")
        .on_mouse_up("left", (_e, cx) => { this.pressed = null; this.dragLine = null; this.overLine = null; cx.notify(); })
        .children(this.grouped(t, collapsed)));
  }
}

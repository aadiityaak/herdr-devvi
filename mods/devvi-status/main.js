import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, agents, theme, run, window, keys, shared, setShared, exec, appHome, settings, checking, layout } from "herdr";

const MONO = "JetBrains Mono, Menlo, monospace";
// FOCUS: the status bar joins the graphite chrome.
const FLAT = { background: "#1A1A1D", chrome: "#1A1A1D", border: "#2E2E33", foreground: "#E7E4DE", muted: "#A9A49B", dim: "#88827A", hover: "#2B2B30", blocked: "#E09A94" };
const findId = (n, id) => n?.id === id ? n : (n?.children ?? []).reduce((hit, c) => hit ?? findId(c, id), null);
const isFocus = () => findId(layout(), "office-strip")?.active === "office-pane-focus";
const isStudio = () => findId(layout(), "office-strip")?.active === "office-pane-studio";

function formatShortcut(keys, mac) {
  const labels = mac
    ? { control: "⌃", alt: "⌥", shift: "⇧", platform: "⌘", function: "Fn" }
    : { control: "Ctrl", alt: "Alt", shift: "⇧", platform: "Super", function: "Fn" };
  const modifier = new Map([
    ["ctrl", "control"], ["alt", "alt"], ["shift", "shift"], ["fn", "function"],
    ["cmd", "platform"], ["super", "platform"], ["win", "platform"],
    ["secondary", mac ? "platform" : "control"],
  ]);
  const keyLabels = new Map([...Object.entries(labels), ["escape", "Esc"], ["pageup", "Page Up"], ["pagedown", "Page Down"]]);
  const lowerAscii = text => text.replace(/[A-Z]/g, letter => letter.toLowerCase());

  return (keys ?? "").split(/\p{White_Space}+/u).filter(Boolean).map(stroke => {
    const parts = stroke.split("-");
    const held = new Set();
    let key;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const lower = lowerAscii(part);
      const mod = modifier.get(lower);
      if (mod) {
        held.add(mod);
      } else if (i === parts.length - 1) {
        if (/^[A-Z]$/.test(part)) held.add("shift");
        key = lower;
      } else if (parts[i + 1] === "" && stroke.endsWith("-")) {
        key = "-";
        break;
      } else if (parts[i + 1].length > 1 && parts[i + 1].startsWith(">")) {
        key = part;
        i++;
      } else {
        return stroke;
      }
    }
    // A modifier-only stroke presses the first held key in GPUI's priority order.
    if (key === undefined) {
      key = ["shift", "control", "alt", "platform", "function"].find(mod => held.has(mod));
      if (key === undefined) return stroke;
      held.delete(key);
    }
    const first = [...key][0] ?? "";
    const label = keyLabels.get(key) ?? first.toUpperCase() + key.slice(first.length);
    return [...Object.keys(labels).filter(mod => held.has(mod)).map(mod => labels[mod]), label].join(mac ? "" : " ");
  }).join(", ");
}

function formatTime(seconds) {
  if (!seconds || isNaN(seconds) || seconds < 0) return "00:00";
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const remM = m % 60;
    return `${h}:${remM.toString().padStart(2, "0")}:${rem.toString().padStart(2, "0")}`;
  }
  return `${m.toString().padStart(2, "0")}:${rem.toString().padStart(2, "0")}`;
}

function musicHidden() {
  const sh = shared("pixel-hq.musicbox.hidden");
  if (sh !== undefined && sh !== null) return Boolean(sh);
  try {
    if (localStorage.getItem("pixel-hq.musicbox.hidden") === "true") return true;
  } catch {}
  try {
    const cfg = settings();
    if (cfg?.musicbox === false || cfg?.music?.enabled === false || cfg?.["company-music"]?.enabled === false) return true;
  } catch {}
  return false;
}

let musicPython = null;
let musicChecked = false;
async function getPythonBin() {
  if (musicChecked) return musicPython;
  musicChecked = true;
  const script = `${appHome()}/mods/company-music/player.py`;
  const isWin = window()?.platform === "windows" || appHome().includes(":") || appHome().includes("\\");
  const isMac = window()?.platform === "macos";
  const candidates = isWin ? ["python", "py", "python3"] : ["python3", "python"];
  if (isMac) candidates.unshift("/opt/homebrew/bin/python3", "/usr/local/bin/python3");
  for (const bin of candidates) {
    const r = await exec(bin, [script, "check"], { timeout: 4000 }).catch(() => null);
    if (r?.stdout && r.stdout.includes('"status"')) {
      musicPython = bin;
      return bin;
    }
  }
  return null;
}

async function runPlayer(args, timeout = 15000) {
  const bin = await getPythonBin();
  if (!bin) return null;
  const script = `${appHome()}/mods/company-music/player.py`;
  const r = await exec(bin, [script, ...args], { timeout }).catch(() => null);
  if (!r?.stdout) return null;
  try {
    return JSON.parse(r.stdout.trim().split("\n").pop());
  } catch {
    return null;
  }
}

export default class WorkspaceStatus extends View {
  init(_props, cx) {
    if (checking()) return;
    this.polling = false;
    this.actionBusy = false;
    cx.timer.every(1000, (cx) => {
      if (shared("pixel-hq.music")?.playing) cx.notify();
    });
    cx.timer.every(3000, async (cx) => {
      if (this.polling || musicHidden()) return;
      this.polling = true;
      try {
        const before = shared("pixel-hq.music");
        const res = await runPlayer(["status"], 15000);
        if (res && (
          res.playing !== before?.playing ||
          res.status !== before?.status ||
          res.title !== before?.title ||
          res.startTime !== before?.startTime ||
          res.pid !== before?.pid
        )) {
          setShared("pixel-hq.music", res);
          cx.notify();
        }
      } finally {
        this.polling = false;
      }
    });
  }

  async musicAction(action, cx) {
    if (this.actionBusy) return;
    this.actionBusy = true;
    if (action === "next" || action === "prev") {
      const cur = shared("pixel-hq.music");
      setShared("pixel-hq.music", { ...(cur || {}), playing: false, status: "buffering", title: "Switching station..." });
      cx.notify();
    }
    try {
      const res = await runPlayer([action], 35000);
      if (res) {
        setShared("pixel-hq.music", res);
        cx.notify();
      }
    } finally {
      this.actionBusy = false;
    }
  }

  musicBar(t, flat) {
    if (checking() || musicHidden()) return null;
    const m = shared("pixel-hq.music");
    const setup = shared("pixel-hq.music-setup");
    const open = () => run("mod.open", { name: "company-music" });
    const hide = (_e, cx) => { cx.stop_propagation(); setShared("pixel-hq.musicbox.hidden", true); cx.notify(); };
    if (setup?.installing) {
      return h_flex().id("music-installing").gap(5).items_center().flex_none().max_w(180).cursor_pointer()
        .text_color(flat ? "#E8C87A" : "#f9e2af").tooltip(setup.msg || "Installing audio engine... · Click to view")
        .on_click(open).on_mouse_down("right", hide)
        .child(div().text_size(10).child("⏳"))
        .child(div().truncate().text_size(10.5).child("Installing..."));
    }
    const playing = Boolean(m?.playing);
    const paused = m?.status === "paused";
    const buffering = m?.status === "buffering";
    const title = m?.title || "MusicBox";
    if (m?.status === "error") {
      return h_flex().id("music-error").gap(5).items_center().flex_none().max_w(220).cursor_pointer()
        .text_color(t.blocked).tooltip(m.error || "Music error · Open MusicBox").on_click(open).on_mouse_down("right", hide)
        .child(div().text_size(11).child("⚠"))
        .child(div().truncate().text_size(10.5).child(title || "Music error"));
    }
    if (playing || paused || buffering) {
      const now = Math.floor(Date.now() / 1000);
      const pauseElapsed = Number(m?.elapsed || 0);
      const liveElapsed = playing && m?.startTime
        ? pauseElapsed + Math.max(0, now - m.startTime)
        : Number(m?.currentElapsed || pauseElapsed);
      const dur = Number(m?.duration || 0);
      const timeText = dur > 0 ? `${formatTime(liveElapsed)}/${formatTime(dur)}` : formatTime(liveElapsed);
      const R = (x, y, w, h, c) => div().absolute().left(x).top(y).w(w).h(h).bg(c);
      const glyph = (kind, color) => {
        const c = color ?? t.dim;
        const base = div().relative().w(10).h(10).flex_none();
        if (kind === "play") return base.children([R(1, 0, 2, 2, c), R(1, 2, 4, 2, c), R(1, 4, 7, 2, c), R(1, 6, 4, 2, c), R(1, 8, 2, 2, c)]);
        if (kind === "pause") return base.children([R(1, 1, 3, 8, c), R(6, 1, 3, 8, c)]);
        if (kind === "stop") return base.children([R(1, 1, 8, 8, c)]);
        if (kind === "prev") return base.children([R(0, 1, 2, 8, c), R(7, 0, 2, 2, c), R(5, 2, 4, 2, c), R(3, 4, 6, 2, c), R(5, 6, 4, 2, c), R(7, 8, 2, 2, c)]);
        if (kind === "next") return base.children([R(1, 0, 2, 2, c), R(1, 2, 4, 2, c), R(1, 4, 6, 2, c), R(1, 6, 4, 2, c), R(1, 8, 2, 2, c), R(8, 1, 2, 8, c)]);
        return base.flex().items_center().justify_center().text_size(9).text_color(c).child("…");
      };
      const btn = (kind, tip, action, color) => div().w(18).h(20).flex().items_center().justify_center().cursor_pointer()
        .hover(s => s.bg(t.hover)).tooltip(tip).on_click((_e, cx) => action(cx)).child(glyph(kind, color));
      return h_flex().id("music-bar").gap(2).items_center().flex_none().on_mouse_down("right", hide)
        .child(btn("prev", "Previous", (cx) => this.musicAction("prev", cx)))
        .child(btn(buffering ? "buffering" : playing ? "pause" : "play", playing ? "Pause" : "Resume",
          (cx) => this.musicAction(playing ? "pause" : "resume", cx), flat ? ((playing ? "#A9C98F" : "#7FB2E0")) : (playing ? "#a6e3a1" : "#89b4fa")))
        .child(btn("stop", "Stop", (cx) => this.musicAction("stop", cx), flat ? "#E09A94" : "#f38ba8"))
        .child(btn("next", "Next", (cx) => this.musicAction("next", cx)))
        .child(div().max_w(180).truncate().cursor_pointer().text_color(t.foreground)
          .tooltip(`${title} (${timeText}) · Open MusicBox`).on_click(open).child(title))
        .child(div().text_size(10).font_family(MONO).text_color(playing ? (flat ? "#E2B268" : "#89b4fa") : t.dim).child(timeText));
    }
    return h_flex().id("music-open").gap(4).items_center().flex_none().cursor_pointer()
      .on_click(open).on_mouse_down("right", hide).tooltip("Open MusicBox")
      .child(div().text_size(12).text_color(t.dim).child("♪"))
      .child(div().text_size(9.5).font_family(MONO).text_color(t.dim).child("MUSIC"));
  }

  // The palette key as actually bound, not a hardcoded one; without a
  // binding the hint stays useful ("commands") instead of lying.
  hint(t) {
    const b = keys().find((k) => k.section === "global" && k.action === "app.palette");
    const key = formatShortcut(b?.keys, window()?.platform === "macos");
    return key ? `${key}  commands` : "commands";
  }

  render() {
    const flat = isFocus();
    const studio = isStudio();
    const t = flat ? FLAT : studio ? { ...theme(), background: "#0E0D0F", chrome: "#0E0D0F", border: "#2A2426", foreground: "#EDE6DF", muted: "#A99E96", dim: "#878076", hover: "#221D21", accent: "#D65A4A" } : theme();
    const space = spaces().find(s => s.active);
    const list = agents();
    const count = (status) => list.filter(a => a.status === status).length;
    const working = count("working"), blocked = count("blocked"), done = count("done");
    const idle = list.length - working - blocked - done;
    const firstBlocked = list.find(a => a.status === "blocked");
    const label = (icon, text) => h_flex().gap(6).items_center().child(svg(`mods/workspace-chrome/${icon}.svg`).size(13)).child(text);
    const music = this.musicBar(t, flat);
    const stat = (text, color, extra) => {
      const row = h_flex().gap(5).items_center().flex_none()
        .child(div().size(6).rounded(3).bg(color)).child(div().child(text));
      return extra ? row.id(extra.id).cursor_pointer().hover(s => s.bg(t.hover)).tooltip(extra.tip).on_click(extra.action) : row;
    };
    return h_flex().size_full().px(14).gap(16).items_center().bg(t.chrome).border_t(1).border_color(t.border).text_size(11.8).text_color(t.muted)
      .child(label(space?.machine ? "server" : "monitor", space?.machine ?? "This computer"))
      .when(Boolean(space?.name), el => el.child(h_flex().gap(6).items_center()
        .child(div().text_color(t.dim).child("·"))
        .child(div().max_w(260).truncate().text_color(t.foreground).tooltip(space.name).child(space.name))))
      .when(Boolean(space?.branch), el => el.child(label("branch", space.branch)))
      .child(h_flex().gap(10).items_center().flex_none()
        .child(stat(`${list.length} ${list.length === 1 ? "agent" : "agents"}`, t.dim))
        .when(working > 0, el => el.child(stat(`${working} typing`, flat ? "#7FB2E0" : "#89b4fa")))
        .when(blocked > 0, el => el.child(stat(`${blocked} ${blocked === 1 ? "needs" : "need"} you`, t.blocked, { id: "needs-you", tip: "Focus the first blocked agent", action: () => run("pane.focus", { pane: firstBlocked?.pane }) })))
        .when(done > 0, el => el.child(stat(`${done} done`, flat ? "#A9C98F" : "#a6e3a1")))
        .when(idle > 0, el => el.child(stat(`${idle} break`, flat ? FLAT.dim : "#9aa0aa"))))
      .child(div().flex_1())
      .when(Boolean(music), el => el.child(music))
      .child(div().id("palette").text_color(t.dim).on_click(() => run("app.palette")).child(this.hint(t)));
  }
}

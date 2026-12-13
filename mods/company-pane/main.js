import { View, div, svg, image } from "gpui-kit";
import { h_flex, InputState, Input } from "gpui-base";
import { panes, props, run, theme, home, layout, shared, setShared, appHome, readTextFile, writeTextFile } from "herdr";
import { agentOf, duckMood, duckWidth, mood } from "./duck.js";

const MONO = "JetBrains Mono";
// FOCUS: the header goes flat — graphite tiles, rounded chips, default type.
const FLAT = {
  tile: "#232326", on: "#34343A", line: "#2E2E33",
  accent: "#E2B268", ink: "#E7E4DE", muted: "#A9A49B", dim: "#88827A",
};
let flat = false;
const findId = (n, id) => n?.id === id ? n : (n?.children ?? []).reduce((hit, c) => hit ?? findId(c, id), null);
const isFocus = () => findId(layout(), "office-strip")?.active === "office-pane-focus";
const isStudio = () => findId(layout(), "office-strip")?.active === "office-pane-studio";

const dot = (c) => div().flex_none().size(6).rounded_full().bg(c);
const notch = (c, [l, r, t, b]) => [
  div().absolute().left(l + 2).right(r + 2).top(t).bottom(b).bg(c),
  div().absolute().left(l).right(r).top(t + 2).bottom(b + 2).bg(c),
];

const box = (frame, fill, shadow) => [
  ...notch(shadow, [2, 0, 2, 0]),
  ...notch(frame, [0, 2, 0, 2]),
  ...notch(fill, [2, 4, 2, 4]),
];

const RING = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
const spinner = (c, f) => div().relative().flex_none().size(12)
  .children(RING.map(([x, y], i) => div().absolute().left(x * 4).top(y * 4).size(3).bg(c).opacity([1, 0.8, 0.55, 0.35, 0.2, 0.12, 0.12, 0.12][(f - i + 8) % 8])));
const bang = (c) => div().relative().flex_none().w(4).h(10)
  .children([div().absolute().left(1).top(0).w(2).h(6).bg(c), div().absolute().left(1).top(8).w(2).h(2).bg(c)]);
const tick = (c) => div().relative().flex_none().w(10).h(10)
  .children([[0, 6], [2, 8], [4, 6], [6, 4], [8, 2]].map(([x, y]) => div().absolute().left(x).top(y - 2).w(2).h(4).bg(c)));

const ROLE = (p) => agentOf(p.program?.key)?.role ?? (p.program?.shell ? "Terminal" : (p.program?.name ?? "Contractor"));

function paneFrame(node) {
  if (!node || node.hidden) return null;
  if (node.content?.tab && node.content.pane) return node.content.pane;
  let children = node.children ?? [];
  if (node.type === "stack") {
    const visible = children.filter(child => !child.hidden);
    children = [visible.find(child => child.id === node.active) ?? visible[0]];
  }
  for (const child of children) { const f = paneFrame(child); if (f) return f; }
  return null;
}

function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

export default class CompanyPane extends View {
  init(_props, cx) {
    this.hovered = false;
    this.editing = null;
    this.frame = 0;
    this.file = `${appHome()}/pixel-hq-names.json`;
    cx.timer.every(110, (cx) => {
      const p = this.me();
      if (p?.status === "working") {
        this.frame = (this.frame + 1) % 8;
        cx.notify();
      }
    });
    cx.spawn(async (cx) => {
      if (shared("pixel-hq.names")) return;
      const raw = await readTextFile(this.file).catch(() => null);
      try { const v = JSON.parse(raw ?? "{}"); if (v && typeof v === "object" && !shared("pixel-hq.names")) { setShared("pixel-hq.names", v); cx.notify(); } } catch {}
    });
    this.input = InputState.new({ placeholder: "" });
    this.input.on("submit", (_e, cx) => this.commit(cx));
    this.input.on("blur", (_e, cx) => { if (this.editing) { this.editing = null; cx.notify(); } });
  }

  start(field, pane, current, cx) {
    this.editing = { field, pane };
    this.input.set_value(current);
    cx.notify();
    cx.timer.after(40, () => this.input.focus());
  }

  commit(cx) {
    const e = this.editing;
    if (!e) return;
    const v = this.input.value().trim().slice(0, 40);
    const names = { ...(shared("pixel-hq.names") ?? {}) };
    const mine = { ...(names[e.pane] ?? {}) };
    if (v) mine[e.field] = v; else delete mine[e.field];
    if (Object.keys(mine).length) names[e.pane] = mine; else delete names[e.pane];
    setShared("pixel-hq.names", names);
    const text = JSON.stringify(names, null, 2);
    cx.spawn(async () => { const raw = await readTextFile(this.file).catch(() => null); await writeTextFile(this.file, text, raw).catch(() => {}); });
    this.editing = null;
    cx.notify();
  }

  me() { return panes().find((p) => p.pane === props()?.pane); }

  button(t, id, icon, command, args) {
    return div().id(id).relative().p(4).cursor_pointer()
      .hover((s) => s.bg(flat ? FLAT.on : t.hover))
      .on_click((_e, cx) => { cx.stop_propagation(); run(command, args); })
      .child(svg(`mods/company-pane/${icon}.svg`).size(14).text_color(flat ? FLAT.dim : t.dim));
  }

  render(cx) {
    flat = isFocus();
    const studio = isStudio();
    const flatLook = flat || studio;
    const t = studio ? { ...theme(), background: "#141114", chrome: "#141114", border: "#2A2426", foreground: "#EDE6DF", muted: "#A99E96", dim: "#878076", hover: "#221D21", accent: "#D65A4A" } : theme();
    const p = this.me();
    if (!p) return div();
    const st = p.status;
    const pane = p.pane;
    const species = agentOf(p.program?.key)?.species ?? null;
    const bottom = paneFrame(layout())?.header?.position === "bottom";
    const H = 30;
    const avatar = studio
      ? div().flex_none().size(24).flex().items_center().justify_center().rounded(6).bg("#191619")
          .child(dot(st === "blocked" ? "#D65A4A" : st === "working" ? "#7FB4D8" : st === "done" ? "#9BC98F" : "#878076"))
      : species
      ? div().flex_none().w(duckWidth(H)).h(H).child(duckMood(mood(st ?? "idle"), H, { species }))
      : div().flex_none().size(24).relative().flex().items_center().justify_center()
          .when(!flat, el => el.children(box(t.raised, t.chrome, t.surface)))
          .when(flat, el => el.rounded(6).bg(FLAT.tile))
          .when(!flat, el => el.font_family(MONO)).font_bold().text_size(11).text_color(flat ? FLAT.muted : t.muted).child(">_");
    const custom = (shared("pixel-hq.names") ?? {})[pane] ?? {};
    const title = custom.name ?? ((((p.program?.agent || p.program?.shell) && p.program.name) || p.title || p.program?.name) || "shell");
    const chip = (text, color, iconEl, raw) => h_flex().flex_none().gap(5).px(7).h(20).items_center().relative()
      .when(!flatLook, el => el.children(notch(color + "22", [0, 0, 0, 0])))
      .when(!flatLook, el => el.child(div().absolute().left(1).right(1).top(0).h(1).bg(color + "66")))
      .when(!flatLook, el => el.child(div().absolute().left(1).right(1).bottom(0).h(1).bg(color + "66")))
      .when(!flatLook, el => el.child(div().absolute().left(0).top(1).bottom(1).w(1).bg(color + "66")))
      .when(!flatLook, el => el.child(div().absolute().right(0).top(1).bottom(1).w(1).bg(color + "66")))
      .when(flatLook, el => el.rounded(5).bg(color + "22"))
      .when(!flatLook, el => el.font_family(MONO)).font_bold().text_size(9.5).text_color(color)
      .when(Boolean(iconEl), el => el.child(iconEl))
      .child(raw ? text : text.toUpperCase());
    const S = flat
      ? { working: "#7FB2E0", blocked: "#E09A94", done: "#A9C98F", idle: "#88827A" }
      : studio
      ? { working: "#7FB4D8", blocked: "#D65A4A", done: "#9BC98F", idle: "#878076" }
      : { working: "#89b4fa", blocked: t.blocked ?? "#e8744f", done: t.done ?? "#8ec07c", idle: t.dim ?? "#9a8f86" };
    // hc terminal address (same as $HC_TERMINAL_ID in that pane), shown left of the status chip
    // Double-click copies the address to the clipboard; the chip says "copied" for a moment.
    const termId = p.terminal
      ? chip(this.copied === pane ? "copied" : p.terminal, this.copied === pane ? S.done : S.idle, null, true)
          .id(`pt-${pane}`).h(18).cursor_pointer().tooltip(`hc terminal ${p.terminal} (double-click to copy)`)
          .on_click((e, cx) => {
            if (e.click_count < 2) return;
            cx.stop_propagation();
            cx.write_to_clipboard(p.terminal);
            this.copied = pane;
            cx.notify();
            cx.timer.after(1200, (cx) => { if (this.copied === pane) { this.copied = null; cx.notify(); } });
          })
      : null;
    const status = st === "working" ? chip("typing", S.working, studio ? dot(S.working) : spinner(S.working, this.frame))
      : st === "blocked" ? chip("needs you", S.blocked, studio ? dot(S.blocked) : bang(S.blocked))
      : st === "done" ? chip("shipped", S.done, studio ? dot(S.done) : tick(S.done))
      : species ? chip("on break", S.idle) : null;
    const edit = (field, el, width) => this.editing?.pane === pane && this.editing.field === field
      ? div().id(`pe-${pane}-${field}`).flex_none().w(width).h(22).px(6).flex().items_center().relative()
          .when(!flat, el => el.children(notch(t.chrome, [0, 0, 0, 0])))
          .when(flat, el => el.rounded(6).bg(FLAT.tile))
          .child(div().absolute().left(0).right(0).top(0).bottom(0).border_1().border_color(flat ? FLAT.accent : t.accent))
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).child(Input.new(this.input).h_full().when(!flat, el => el.font_family(MONO)).text_size(11.5).text_color(flat ? FLAT.ink : t.foreground))
      : el.cursor_text().hover((s) => s.bg(flat ? FLAT.on : t.hover)).tooltip("Click to rename")
          .on_click((_e, cx) => { cx.stop_propagation(); this.start(field, pane, field === "role" ? (custom.role ?? ROLE(p)) : title, cx); });
    return h_flex()
      .id(`pane-head-${pane}`)
      .size_full()
      .px(10)
      .gap(9)
      .items_center()
      .bg(flat ? FLAT.tile : t.background)
      .when(bottom, el => el.border_t(1))
      .when(!bottom, el => el.border_b(1))
      .border_color(flat ? FLAT.line : t.border)
      .text_size(12)
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_click(() => run("pane.focus", { pane }))
      .child(avatar)
      .child(h_flex().flex_none().gap(7).items_center()
        .child(edit("name", div().id(`pn-${pane}`).truncate().max_w(220).px(3).when(!flatLook, el => el.font_family(MONO)).font_bold().text_size(12).text_color(flat ? FLAT.ink : t.foreground).child(title), 170))
        .child(edit("role", div().id(`pr-${pane}`).flex_none().px(6).h(18).flex().items_center().relative()
          .when(!flatLook, el => el.children(notch(studio ? "#D65A4A22" : "#89b4fa22", [0, 0, 0, 0])))
          .when(!flatLook, el => el.child(div().absolute().left(1).right(1).top(0).h(1).bg(studio ? "#D65A4A66" : "#89b4fa66")))
          .when(!flatLook, el => el.child(div().absolute().left(1).right(1).bottom(0).h(1).bg(studio ? "#D65A4A66" : "#89b4fa66")))
          .when(!flatLook, el => el.child(div().absolute().left(0).top(1).bottom(1).w(1).bg(studio ? "#D65A4A66" : "#89b4fa66")))
          .when(!flatLook, el => el.child(div().absolute().right(0).top(1).bottom(1).w(1).bg(studio ? "#D65A4A66" : "#89b4fa66")))
          .when(flatLook, el => el.rounded(5).bg(studio ? "#D65A4A22" : FLAT.accent + "22"))
          .when(!flatLook, el => el.font_family(MONO)).font_bold().text_size(9.5).text_color(flat ? FLAT.ink : studio ? t.accent : "#b4befe")
          .child((custom.role ?? ROLE(p)).toUpperCase()), 120)))
      .when(Boolean(termId), el => el.child(termId))
      .child(div().flex_1().truncate().when(!flatLook, el => el.font_family(MONO)).text_size(11).text_color(flat ? FLAT.dim : t.dim).child(folder(p.cwd)))
      .when(Boolean(status), el => el.child(status))
      .when(this.hovered, el => el
        .child(this.button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
        .child(this.button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
        .child(this.button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
        .child(this.button(t, `ph-x-${pane}`, "close", "pane.close", { pane })));
  }
}

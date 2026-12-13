import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, run, props, window, shared, setShared, updates, layout, notify } from "herdr";

const MONO = "JetBrains Mono";

// The sidebar is the office's wall: panel seams with dark ink (light) or light ink (dark).
const DARK = true; // flip to false for the cream wall
const WALL_DARK = DARK
  ? { base: "#1e1b27", seam: "#2c2639", band: "#262133", raised: "#2a2439", hover: "#322b45", selected: "#3b3357", surface: "#0f0d15" }
  : { base: "#f8ecdb", seam: "#e6cfb0", band: "#f0dcc2", raised: "#f0dcc2", hover: "#f2e1c9", selected: "#ead7ba", surface: "#d9bd9d" };
// FOCUS scene: the header and footer go plain graphite, no seams, no pixel boxes; every frame is a square.
const WALL_FLAT = { base: "#1A1A1D", seam: "#1A1A1D", band: "#1A1A1D", raised: "#232326", hover: "#2B2B30", selected: "#34343A", surface: "#101012" };
// STUDIO scene: header and footer sit on the same darkroom wall as the sidebar.
const WALL_STUDIO = { base: "#0E0D0F", seam: "#0E0D0F", band: "#141114", raised: "#191619", hover: "#221D21", selected: "#2A2327", surface: "#080708" };
// TOKO scene: the shop wall behind the header and footer.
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
const INK_FLAT = { fg: "#E7E4DE", muted: "#A9A49B", dim: "#88827A", ok: "#A9C98F", bad: "#E09A94", accent: "#E2B268" };
const INK_STUDIO = { fg: "#EDE6DF", muted: "#A99E96", dim: "#878076", ok: "#9BC98F", bad: "#E58A7E", accent: "#D65A4A" };
const INK_TOKO = { fg: "#E9ECF1", muted: "#A8AFBA", dim: "#7C8390", ok: "#9BC98F", bad: "#E58A7E", accent: "#E7B05C" };
let INK = INK_DARK;
const seams = (top = 0, bottom = 0) => div().absolute().left(0).right(0).top(top).bottom(bottom).overflow_hidden()
  .children(Array.from({ length: 24 }, (_, i) => div().absolute().left(14 + i * 28).top(0).bottom(0).w(1).bg(WALL.seam)));
// The wall panel's corners step in 2px pixels (10px radius); the window shows through the cuts.
const roundTop = (c) => [
  div().absolute().left(10).right(10).top(0).h(2).bg(c),
  div().absolute().left(8).right(8).top(2).h(2).bg(c),
  div().absolute().left(6).right(6).top(4).h(2).bg(c),
  div().absolute().left(4).right(4).top(6).h(2).bg(c),
  div().absolute().left(2).right(2).top(8).h(2).bg(c),
  div().absolute().left(0).right(0).top(10).bottom(0).bg(c),
];
const roundBottom = (c) => [
  div().absolute().left(0).right(0).top(0).bottom(10).bg(c),
  div().absolute().left(2).right(2).bottom(8).h(2).bg(c),
  div().absolute().left(4).right(4).bottom(6).h(2).bg(c),
  div().absolute().left(6).right(6).bottom(4).h(2).bg(c),
  div().absolute().left(8).right(8).bottom(2).h(2).bg(c),
  div().absolute().left(10).right(10).bottom(0).h(2).bg(c),
];

const notch = (c, [l, r, t, b]) => [div().absolute().left(l).right(r).top(t).bottom(b).bg(c)];

const box = (frame, fill, shadow) => [
  ...notch(shadow, [2, 0, 2, 0]),
  ...notch(frame, [0, 2, 0, 2]),
  ...notch(fill, [2, 4, 2, 4]),
];

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

function toggleSidebar() {
  const width = find(layout(), "sidebar")?.size?.px;
  if (!narrow()) setShared("sidebar.width", width);
  setShared("sidebar.collapsed", !narrow());
  run("layout.resize", { id: "sidebar", px: narrow() ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44 });
}

export default class WorkspaceChrome extends View {
  button(id, label, action) {
    const t = theme();
    return div().id(id).relative().size(26).flex_none().flex().items_center().justify_center().cursor_pointer()
      .hover(s => s.bg(WALL.hover))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(action).child(label);
  }
  render() {
    const t = theme();
    const collapsed = narrow();
    flat = isFocus();
    solid = flat || isStudio();
    const toko = isToko();
    WALL = flat ? WALL_FLAT : solid ? WALL_STUDIO : toko ? WALL_TOKO : WALL_DARK;
    INK = flat ? INK_FLAT : solid ? INK_STUDIO : toko ? INK_TOKO : INK_DARK;
    if (props()?.footer) {
      const row = (id, iconPath, label, action) => h_flex().id(id).relative().h(26).pl(8).pr(10).gap(7).items_center().cursor_pointer()
        .when(!(solid || toko), (el) => el.children(box(WALL.raised, WALL.base, WALL.surface)))
        .when(solid || toko, (el) => el.bg(WALL.raised))
        .font_family(MONO).font_bold().text_size(10).text_color(INK.muted)
        .hover(s => s.text_color(INK.fg))
        .when(collapsed, el => el.w(30).px(0).justify_center().tooltip(label))
        .on_click(action)
        .child(svg(iconPath).size(15).flex_none())
        .when(!collapsed, el => el.child(label.toUpperCase()));
      const ready = div().size(6).bg(INK.accent);
      return v_flex().size_full().relative().children(solid || toko ? [] : roundBottom(WALL.base)).when(solid || toko, el => el.bg(WALL.base)).when(!(solid || toko), (el) => el.child(seams(0, 10))).px(collapsed ? 6 : 8).pt(4).pb(4).gap(3)
        .when(collapsed, el => el.items_center())
        .child(row("settings", "mods/company-brand-devvi/settings.svg", "Settings", () => run("app.settings"))
          .when(Boolean(updates().app.ready), el => el.child(collapsed ? ready.absolute().top(3).right(4) : ready)))
        .child(row("machine", "mods/company-brand-devvi/plus.svg", "Add store", () => run("mod.open", { name: "machine-add" })));
    }
    const logo = image("mods/company-brand-devvi/logo.png").size(34).flex_none();
    return h_flex().size_full().relative().children(solid || toko ? [] : roundTop(WALL.base)).when(solid || toko, el => el.bg(WALL.base)).when(!(solid || toko), (el) => el.child(seams(10, 0))).pl(collapsed ? 0 : 14).pr(collapsed ? 0 : 10).gap(4).items_center().text_size(13.5)
      .when(collapsed, el => el.justify_center())
      .when(window()?.platform === "macos" && !window()?.fullscreen && !collapsed, el => el.pl(76))
      .when(!collapsed, el => el.child(h_flex().flex_1().gap(9).items_center().cursor_pointer()
        .tooltip("Devvi Inc - Click to test pixel notification")
        .on_click(() => notify({ title: "DEVVI INC", body: "Pixel art toast notification online!", level: "success" }))
        .child(logo)
        .child(v_flex().gap(0).child(div().font_family(MONO).font_bold().text_size(13).text_color(INK.fg).child("DEVVI INC"))
          .child(div().font_family(MONO).font_bold().text_size(9.5).text_color(INK.dim).child("Kantor Marketing")))))
      .when(!collapsed, el => el.child(this.button("hotkeys", svg("mods/company-brand-devvi/keyboard.svg").size(15).text_color(INK.muted), () => run("mod.open", { name: "company-hotkeys" }))))
      .when(!collapsed, el => el.child(this.button("search", svg("mods/company-brand-devvi/search.svg").size(15).text_color(INK.muted), () => run("mod.open", { name: "picker" }))))
      .when(!(collapsed && window()?.platform === "macos"), el => el.child(this.button("sidebar-toggle", svg("mods/company-brand-devvi/sidebar.svg").size(15).text_color(INK.muted), toggleSidebar)
        .tooltip(collapsed ? "Open sidebar" : "Collapse sidebar")));
  }
}

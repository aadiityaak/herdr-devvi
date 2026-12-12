// Focus: the quiet scene. The top half is just a picture, and the picture can be
// swapped for your own (click it); the bottom half is a clean staff deck, not the
// pixel office. No sprites, no pixel chrome, no mini room in the sidebar.
import { View, div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, appHome, notify, pickFiles, readTextFile, run, setShared, shared, theme } from "herdr";
import * as fs from "fs/promises";
import { DEFAULT_ASPECT, aspectOf, cover } from "./image.js";

const DATA = "data/office-focus";
const DEFAULT_IMAGE = "mods/office-focus/assets/focus.jpg";
const SHARED = "office-focus.image";
const STATUS_ORDER = { blocked: 0, working: 1, done: 2, idle: 3 };
const STATUS_TEXT = { blocked: "needs you", working: "working", done: "done", idle: "idle" };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const base = (path) => path.split(/[\\/]/).pop() || path;
const two = (n) => String(n).padStart(2, "0");

export default class Focus extends View {
  init(_props, cx) {
    this.size = { width: 1400, height: 250 };
    this.saved = null;
    // The picture choice lives in the app home so it survives a restart; `shared`
    // carries a change to every window at once.
    cx.spawn(async (cx) => {
      const text = await readTextFile(`${appHome()}/${DATA}/settings.json`).catch(() => null);
      if (!text) return;
      try {
        const cfg = JSON.parse(text);
        if (!cfg?.image) return;
        this.saved = { image: String(cfg.image), aspect: Number(cfg.aspect) || DEFAULT_ASPECT };
        cx.notify();
      } catch { /* a half-written settings file: keep the default */ }
    });
    // The clock is the only thing that changes while nobody is working.
    cx.timer.every(15000, (cx) => cx.notify());
  }

  // Asks for a picture, copies it into the app home, and keeps its proportions.
  choose(cx) {
    cx.spawn(async (cx) => {
      // Let the click finish before the native picker opens.
      await cx.sleep(0);
      let got;
      try { got = await pickFiles({ prompt: "Choose a focus background", multiple: false }); }
      catch (e) { return notify({ title: "Couldn't open the picker", body: String(e?.message ?? e), level: "error" }); }
      if (!got?.length) return;
      const source = got[0];
      const ext = /\.(png|jpe?g|webp|gif)$/i.exec(source)?.[0]?.toLowerCase();
      if (!ext) return notify({ title: "Couldn't use that picture", body: "Use a PNG, JPEG, GIF or WebP file.", level: "error" });
      const aspect = await aspectOf(source);
      if (!aspect) return notify({ title: "Couldn't read that picture", body: "Its size could not be read; try a PNG, JPEG, GIF or WebP.", level: "error" });
      // A fresh name per pick: the image loader caches by path, so overwriting would show stale pixels.
      const name = `background-${Date.now()}${ext}`;
      const dir = `${appHome()}/${DATA}`;
      try {
        await fs.mkdir(dir, { recursive: true });
        await fs.copyFile(source, `${dir}/${name}`);
        await fs.writeFile(`${dir}/settings.json`, JSON.stringify({ image: name, aspect }, null, 2) + "\n");
      } catch (e) {
        return notify({ title: "Couldn't use that picture", body: String(e?.message ?? e), level: "error" });
      }
      this.saved = { image: name, aspect };
      setShared(SHARED, this.saved);
      notify({ title: "Focus background changed", body: base(source), level: "success", timeout: 2000 });
      cx.notify();
    });
  }

  picture() {
    const cfg = shared(SHARED);
    const chosen = cfg && typeof cfg === "object" && cfg.image ? cfg : this.saved;
    return chosen
      ? { path: `${DATA}/${chosen.image}`, aspect: Number(chosen.aspect) || DEFAULT_ASPECT }
      : { path: DEFAULT_IMAGE, aspect: DEFAULT_ASPECT };
  }

  render() {
    const { width: W, height: H } = this.size;
    const t = theme();
    const list = [...agents()].sort((a, b) =>
      (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) || a.address.localeCompare(b.address));
    const topH = Math.max(0, Math.round(H / 2));
    const pic = this.picture();
    const box = cover(W, topH, pic.aspect);
    const now = new Date();
    const clock = `${two(now.getHours())}:${two(now.getMinutes())}`;
    const date = `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
    const working = list.filter((a) => a.status === "working").length;
    const blocked = list.filter((a) => a.status === "blocked").length;
    const summary = list.length
      ? `${working} working${blocked ? ` · ${blocked} need you` : ""}`
      : "No agents running";
    // One row of tiles. A tile is about 170 px wide; the rest become a +N tile.
    const room = Math.max(1, Math.floor((W - 236) / 178));
    const shown = list.slice(0, room);
    const more = list.length - shown.length;
    const dot = (status) => div().flex_none().size(7).rounded_full().bg(t[status] ?? t.muted)
      .when(status === "blocked", (el) => el.loop("opacity", { from: 0.35, to: 1, period: 900, easing: "ease-in-out" }));
    const tile = (a) => h_flex().id(`focus-agent-${a.address}`).h(38).flex_none().gap(9).items_center().pl(10).pr(13)
      .rounded(9).bg(t.surface).border_1().border_color(t.border).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .tooltip(`${a.space_name} · ${a.program?.name ?? "agent"} · ${STATUS_TEXT[a.status] ?? a.status} — click to show it`)
      .on_click(() => run("pane.focus", { pane: a.pane }))
      .child(dot(a.status))
      .child(v_flex().min_w(0).gap(1)
        .child(div().max_w(132).truncate().text_size(11.5).font_medium().text_color(t.foreground).child(a.space_name || a.pane_name || "Agent"))
        .child(div().text_size(10).text_color(a.status === "blocked" ? t.blocked : t.muted).child(STATUS_TEXT[a.status] ?? a.status)));
    return div().id("office-focus").size_full().relative().overflow_hidden().bg(t.background)
      .on_size_change((size, cx) => { this.size = size; cx.notify(); })
      .children([
        // The top half is the picture: cover-cropped, never stretched or pixelated.
        div().absolute().left(0).top(0).w(W).h(topH).overflow_hidden()
          .tooltip("Click to change the background")
          .on_click((_e, cx) => { cx.stop_propagation(); this.choose(cx); })
          .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.choose(cx); })
          .child(image(pic.path).absolute().left(box.left).top(box.top).w(box.width).h(box.height))
          .child(h_flex().id("focus-change").absolute().right(14).bottom(10).h(26).px(11).gap(6).items_center()
            .rounded(7).bg("#0b0f14aa").border_1().border_color("#ffffff22").cursor_pointer()
            .hover((s) => s.bg("#0b0f14dd"))
            .tooltip("Use your own picture (right-click the picture works too)")
            .on_click((_e, cx) => { cx.stop_propagation(); this.choose(cx); })
            .child(div().text_size(10.5).font_medium().text_color("#f4f1ea").child("Change image"))),
        div().absolute().left(0).top(topH).w(W).h(1).bg(t.border),
        // The bottom half: who is here, in plain type.
        h_flex().absolute().left(0).top(topH).w(W).h(H - topH).px(18).gap(18).items_center()
          .child(v_flex().w(178).flex_none().gap(3)
            .child(h_flex().gap(8).items_center()
              .child(div().w(22).h(2).rounded(2).bg(t.accent))
              .child(div().text_size(18).font_semibold().text_color(t.foreground).child("FOCUS")))
            .child(div().font_family("JetBrains Mono").text_size(11.5).text_color(t.muted).child(`${clock}  ${date}`))
            .when(W >= 760, (el) => el.child(div().text_size(10.5).text_color(t.dim).child(summary))))
          .child(h_flex().flex_1().min_w(0).gap(8).items_center().overflow_hidden()
            .children(shown.map(tile))
            .when(more > 0, (el) => el.child(h_flex().h(38).flex_none().px(11).rounded(9).bg(t.surface).border_1().border_color(t.border)
              .items_center().child(div().text_size(11).text_color(t.muted).child(`+${more}`))))
            .when(!list.length, (el) => el.child(div().text_size(11.5).text_color(t.dim).child("Start an agent and it appears here.")))),
      ]);
  }
}

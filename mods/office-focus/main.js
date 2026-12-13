// Focus: the quiet scene. The whole strip is one picture, cover-cropped; drag it
// to move the crop, click it (or right-click) to swap in your own. No sprites, no pixel chrome, no staff deck,
// no mini room in the sidebar.
import { View, div, image, PathBuilder, Background } from "gpui-kit";
import { h_flex } from "gpui-base";
import { appHome, notify, pickFiles, readTextFile, setShared, shared } from "herdr";
import * as fs from "fs/promises";
import { DEFAULT_ASPECT, aspectOf, cover } from "./image.js";

const DATA = "data/office-focus";
const DEFAULT_IMAGE = "mods/office-focus/assets/focus-default.jpg";
const SHARED = "office-focus.image";
// FOCUS palette: graphite and one amber accent. The wash, veil and scrims keep the picture in that family.
const OVERLAY = "#10101266";
const VEIL = "#E0D8C81a";
// The top scrim fades into the dark tab bar; the foot fades into the dark agent pane.
const SCRIM_EDGE = "#1A1A1Dcc";
const SCRIM_FOOT = "#121214cc";
const SCRIM_TOP_CLEAR = "#1A1A1D00";
const SCRIM_FOOT_CLEAR = "#12121400";
const PAPER = "#101012";
const RECT = PathBuilder.fill().move_to("0%", "0%").line_to("100%", "0%").line_to("100%", "100%").line_to("0%", "100%").close().build();
const scrim = (from, to) =>
  globalThis.window.paint_path(RECT, Background.linear_gradient(180, from, to)).absolute().left(0).top(0).size_full();
const base = (path) => path.split(/[\\/]/).pop() || path;
// A stored pan is a fraction of the cover crop's slack; a missing or broken one is centred.
const clampPan = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5; };

export default class Focus extends View {
  init(_props, cx) {
    this.size = { width: 1400, height: 140 };
    this.saved = null;
    // How much of the slack the picture shows on each side: 0.5 is centred, the
    // range 0..1 is the room the cover crop leaves to pan across.
    this.pan = { x: 0.5, y: 0.5 };
    this.drag = null;
    this.suppressClick = false;
    // The picture choice lives in the app home so it survives a restart; `shared`
    // carries a change to every window at once.
    cx.spawn(async (cx) => {
      const text = await readTextFile(`${appHome()}/${DATA}/settings.json`).catch(() => null);
      if (!text) return;
      try {
        const cfg = JSON.parse(text);
        if (cfg?.image) this.saved = { image: String(cfg.image), aspect: Number(cfg.aspect) || DEFAULT_ASPECT };
        this.pan = { x: clampPan(cfg?.panX), y: clampPan(cfg?.panY) };
        cx.notify();
      } catch { /* a half-written settings file: keep the default */ }
    });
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
      let aspect = null;
      try { aspect = await aspectOf(source); } catch { aspect = null; }
      if (!aspect) return notify({ title: "Couldn't read that picture", body: "Its size could not be read; try a PNG, JPEG, GIF or WebP.", level: "error" });
      // A fresh name per pick: the image loader caches by path, so overwriting would show stale pixels.
      const name = `background-${Date.now()}${ext}`;
      const dir = `${appHome()}/${DATA}`;
      try {
        await fs.mkdir(dir, { recursive: true });
        // Herdr's fs has no copyFile: read the bytes and write the new file.
        await fs.writeFile(`${dir}/${name}`, await fs.readFile(source));
        await fs.writeFile(`${dir}/settings.json`, JSON.stringify({ image: name, aspect, panX: 0.5, panY: 0.5 }, null, 2) + "\n");
      } catch (e) {
        return notify({ title: "Couldn't use that picture", body: String(e?.message ?? e), level: "error" });
      }
      this.saved = { image: name, aspect };
      this.pan = { x: 0.5, y: 0.5 };
      setShared(SHARED, { image: name, aspect, panX: 0.5, panY: 0.5 });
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

  // Drag the picture inside its cover crop. The pointer delta moves the image, so
  // the fraction runs the other way; each axis is clamped to the slack it has.
  stir(e, cx) {
    const d = this.drag;
    if (!d) return;
    if (e.pressed_button !== "left") return this.release(cx);
    const dx = e.position.x - d.x, dy = e.position.y - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
    d.moved = true;
    const { width: W, height: H } = this.size;
    const box = cover(W, H, this.picture().aspect);
    const slackX = Math.max(0, box.width - W), slackY = Math.max(0, box.height - H);
    this.pan = {
      x: slackX > 0 ? clampPan(d.panX - dx / slackX) : 0.5,
      y: slackY > 0 ? clampPan(d.panY - dy / slackY) : 0.5,
    };
    cx.notify();
  }

  // The release may land outside the strip: this is the window's, not the hit layer's.
  release(cx) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    if (!d.moved) { cx.notify(); return; }
    // A drag ends with a click; the picker must not open on it.
    this.suppressClick = true;
    this.savePan(cx);
    cx.notify();
  }

  // Pan is kept per picture, beside the choice, so it survives a restart.
  savePan(cx) {
    const cfg = shared(SHARED);
    const chosen = cfg && cfg.image ? cfg : this.saved;
    const out = { panX: Math.round(this.pan.x * 1e4) / 1e4, panY: Math.round(this.pan.y * 1e4) / 1e4 };
    if (chosen?.image) { out.image = chosen.image; out.aspect = chosen.aspect ?? DEFAULT_ASPECT; }
    setShared(SHARED, out);
    cx.spawn(async () => {
      try {
        await fs.mkdir(`${appHome()}/${DATA}`, { recursive: true });
        await fs.writeFile(`${appHome()}/${DATA}/settings.json`, JSON.stringify(out, null, 2) + "\n");
      } catch { /* a failed save leaves the last one in place */ }
    });
  }

  render() {
    const { width: W, height: H } = this.size;
    const pic = this.picture();
    const box = cover(W, H, pic.aspect);
    const slackX = Math.max(0, box.width - W), slackY = Math.max(0, box.height - H);
    return div().id("office-focus").size_full().relative().overflow_hidden().bg(PAPER)
      .on_size_change((size, cx) => { this.size = size; cx.notify(); })
      .child(image(pic.path).absolute().left(-this.pan.x * slackX).top(-this.pan.y * slackY).w(box.width).h(box.height))
      .child(div().absolute().left(0).top(0).w(W).h(H).bg(OVERLAY))
      .child(div().absolute().left(0).top(0).w(W).h(H).bg(VEIL))
      .child(scrim(SCRIM_EDGE, SCRIM_TOP_CLEAR))
      .child(scrim(SCRIM_FOOT_CLEAR, SCRIM_FOOT))
      // The picture itself carries no handler; this transparent sibling above it takes
      // the click, so swapping works even when the image swallows pointer events.
      .child(div().id("focus-hit").absolute().left(0).top(0).w(W).h(H).cursor_grab()
        .when(Boolean(this.drag?.moved), (el) => el.cursor_grabbing())
        .tooltip("Drag to move the picture · click to change it")
        .on_mouse_down("left", (e, cx) => {
          this.suppressClick = false;
          this.drag = { x: e.position.x, y: e.position.y, panX: this.pan.x, panY: this.pan.y, moved: false };
          cx.notify();
        })
        .on_window_mouse_move((e, cx) => this.stir(e, cx))
        .on_window_mouse_up("left", (_e, cx) => this.release(cx))
        .on_click((_e, cx) => {
          if (this.suppressClick) { this.suppressClick = false; return; }
          cx.stop_propagation();
          this.choose(cx);
        })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.choose(cx); }))
      .child(h_flex().id("focus-change").absolute().right(14).bottom(10).h(26).px(11).gap(6).items_center()
        .rounded(7).bg("#232326cc").border_1().border_color("#E2B26866").cursor_pointer()
        .hover((s) => s.bg("#2B2B30ee"))
        .tooltip("Use your own picture (right-click the picture works too)")
        .on_click((_e, cx) => { cx.stop_propagation(); this.choose(cx); })
        .child(div().text_size(10.5).font_medium().text_color("#E7E4DE").child("Change image")));
  }
}

// Focus: the quiet scene. The whole strip is one picture, cover-cropped; click it
// (or right-click) to swap in your own. No sprites, no pixel chrome, no staff deck,
// no mini room in the sidebar.
import { View, div, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { appHome, notify, pickFiles, readTextFile, setShared, shared, theme } from "herdr";
import * as fs from "fs/promises";
import { DEFAULT_ASPECT, aspectOf, cover } from "./image.js";

const DATA = "data/office-focus";
const DEFAULT_IMAGE = "mods/office-focus/assets/focus-default.jpg";
const SHARED = "office-focus.image";
// The pink wash over the picture. Change the last two hex digits for more or less of it.
const OVERLAY = "#ffb6c140";
const base = (path) => path.split(/[\\/]/).pop() || path;

export default class Focus extends View {
  init(_props, cx) {
    this.size = { width: 1400, height: 140 };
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
    const pic = this.picture();
    const box = cover(W, H, pic.aspect);
    return div().id("office-focus").size_full().relative().overflow_hidden().bg(t.background)
      .on_size_change((size, cx) => { this.size = size; cx.notify(); })
      .child(image(pic.path).absolute().left(box.left).top(box.top).w(box.width).h(box.height))
      .child(div().absolute().left(0).top(0).w(W).h(H).bg(OVERLAY))
      // The picture itself carries no handler; this transparent sibling above it takes
      // the click, so swapping works even when the image swallows pointer events.
      .child(div().id("focus-hit").absolute().left(0).top(0).w(W).h(H).cursor_pointer()
        .tooltip("Click to change the background")
        .on_click((_e, cx) => { cx.stop_propagation(); this.choose(cx); })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.choose(cx); }))
      .child(h_flex().id("focus-change").absolute().right(14).bottom(10).h(26).px(11).gap(6).items_center()
        .rounded(7).bg("#0b0f14aa").border_1().border_color("#ffffff22").cursor_pointer()
        .hover((s) => s.bg("#0b0f14dd"))
        .tooltip("Use your own picture (right-click the picture works too)")
        .on_click((_e, cx) => { cx.stop_propagation(); this.choose(cx); })
        .child(div().text_size(10.5).font_medium().text_color("#f4f1ea").child("Change image")));
  }
}

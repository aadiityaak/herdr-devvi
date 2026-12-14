// The room's fixtures: wall pieces, the door, seasonal touches.
// Each function returns elements positioned in the scene's px.
import { div, image } from "gpui-kit";
import { run } from "herdr";
import * as A from "./art.js";

const INK = "#5b4a5e";

// A light CRT/pixel glitch for the portrait and the ship-it picture: shifted scan
// bands + a faint scanline grid. Set either alpha to 0 to turn that part off.
const GLITCH_ALPHA = 0.42;
const SCAN_ALPHA = 0.11;

// A framed picture, with a brass plate under it when it has something to say.
// `style` "frame" wraps the art in a soft pastel-blue frame and border.
export function picture(x, y, [name, caption, style]) {
  const w = A.w(name), h = A.h(name);
  const framed = style === "frame";
  const pad = framed ? 3 : 0;
  const bd = framed ? 2 : 0;
  const W = w + 2 * (pad + bd), H = h + 2 * (pad + bd);
  const glitch = name === "pic-boat";
  const band = (top, height, dx) => div().absolute().left(0).top(top).w(w).h(height).overflow_hidden()
    .child(A.still(name, dx, h - top).opacity(GLITCH_ALPHA)
      .loop("left", { from: dx, to: dx + 1, period: 900 + top * 20 }));
  const bands = glitch && GLITCH_ALPHA > 0 ? [
    band(Math.round(h * 0.18), 3, 2),
    band(Math.round(h * 0.52), 2, -1),
    band(Math.round(h * 0.78), 4, 1),
  ] : [];
  const scanlines = glitch && SCAN_ALPHA > 0
    ? Array.from({ length: Math.floor(h / 4) }, (_, i) =>
        div().absolute().left(0).top(i * 4).w(w).h(1).bg("#0b122a").opacity(SCAN_ALPHA))
    : [];
  return div().absolute().left(x - pad - bd).top(y - pad - bd).w(W).flex().flex_col().items_center()
    .child(div().relative().w(W).h(H)
      .when(framed, (el) => el.rounded(3).bg("#cfe6f7").border_2().border_color("#aecbe4").overflow_hidden())
      .child(A.still(name, pad, pad + h))
      .when(glitch, el => el.child(div().absolute().left(pad).top(pad).w(w).h(h).overflow_hidden()
        .children(bands)
        .children(scanlines))))
    .when(Boolean(caption), (el) => el.child(div().mt(3).px(4).py(1).rounded(3).bg("#f6d98a").border_1().border_color("#d9b45a")
      .flex().flex_col().items_center().text_size(7).font_bold().text_color("#6b4a1e").whitespace_nowrap()
      .children(caption.split("\n").map((l) => div().child(l)))));
}

// Something tall, standing against the wall with its bottom-left corner at (x, base).
export const against = (name, x, base) => A.still(name, x, base);

// A plant hanging from the ceiling.
export const hanging = (name, x) => A.still(name, x, A.h(name));

// The cat clock: the time where its hands would be.
export function clock(x, y, text) {
  const S = A.S;
  return div().absolute().left(x).top(y).w(A.w("clock-cat")).h(A.h("clock-cat"))
    .child(A.still("clock-cat", 0, A.h("clock-cat")))
    .child(div().absolute().left(3 * S).top(9 * S).w(17 * S).h(11 * S).flex().items_center().justify_center()
      .text_size(S >= 3 ? 11 : 8).font_bold().text_color(INK).child(text));
}

// A person's face in a box w wide: the top of their portrait sprite, `s` px per sprite pixel.
function face(who, w, s) {
  const name = `p-${who}`;
  return A.still(name, (w - A.w(name, s)) / 2, 2 * s + A.h(name, s), s);
}

// The Employee of the Month frame cycles through these, one every PORTRAIT_SLIDE_MS.
export const portraitSlides = [
  "mods/office-studio/assets/eotm-1.png",
  "mods/office-studio/assets/eotm-2.png",
  "mods/office-studio/assets/eotm-3.png",
  "mods/office-studio/assets/eotm-4.png",
];

// A gold-framed portrait of the busiest agent, kept short: the art fills the frame, the name
// is a tooltip (no caption line, so the picture gets the height).
export function portrait(x, y, h, who, slide = 0, prevSlide = null, fade = false) {
  // The pictures are 240x320 (3:4). Keep the inner frame that shape so the art is not
  // squashed: take the tallest height the wall allows, then derive the width from it.
  // The studio's frame is pastel blue, to match the paper and the lights.
  const winH = Math.max(48, Math.min(150, h + 44));
  const winW = Math.round(winH * 3 / 4);
  const art = portraitSlides[((slide % portraitSlides.length) + portraitSlides.length) % portraitSlides.length];
  const priorSlide = prevSlide != null && prevSlide !== slide ? prevSlide : null;
  const priorArt = priorSlide != null
    ? portraitSlides[((priorSlide % portraitSlides.length) + portraitSlides.length) % portraitSlides.length]
    : null;
  const s = ((slide % 4) + 4) % 4;
  // Three horizontal bands show the same picture shifted by a pixel or two; each
  // band is clipped, and the image inside drifts one pixel so the distortion breathes.
  const band = (top, height, dx) => div().absolute().left(0).top(top).w(winW).h(height).overflow_hidden()
    .child(image(art).absolute().left(2 + dx).top(-top - 2).w(winW + 4).h(winH + 4).opacity(GLITCH_ALPHA)
      .loop("left", { from: 2 + dx, to: 2 + dx + 1, period: 1100 + top * 30 }));
  const bands = GLITCH_ALPHA > 0 ? [
    band(Math.round(winH * 0.16), 3, s % 2 ? 2 : -2),
    band(Math.round(winH * 0.47), 2, s % 3 ? -1 : 2),
    band(Math.round(winH * 0.74), 4, s % 2 ? -2 : 2),
  ] : [];
  const scanlines = SCAN_ALPHA > 0
    ? Array.from({ length: Math.floor(winH / 4) }, (_, i) =>
        div().absolute().left(0).top(i * 4).w(winW).h(1).bg("#0b122a").opacity(SCAN_ALPHA))
    : [];
  return div().absolute().left(x - 6).top(y).w(winW + 40)
    .child(div().relative().w(winW + 8).h(winH + 8).rounded(3).bg("#c3daee")
      .tooltip(who ? `Employee of the Month · ${who.name}` : "Employee of the Month")
      .child(div().absolute().left(4).top(4).w(winW).h(winH).rounded(3).overflow_hidden().bg("#eef4f9")
        .child(image(art).absolute().left(0).top(0).w(winW).h(winH))
        .when(Boolean(priorArt), el => el.child(image(priorArt).id("eotm-prev").absolute().left(0).top(0).w(winW).h(winH)
          .opacity(fade ? 1 : 0).transition("opacity", { duration: 480, easing: "ease-out" })))
        .children(bands)
        .children(scanlines))
      .child(A.still("t-star", winW + 8 - A.w("t-star") + 5, A.h("t-star") - 6)));
}

// A call on the wall with everyone working from home (another machine, or over the desk
// cap): each tile shows how they're doing, and clicking one goes to their terminal.
export function videoWall(x, y, h, remotes) {
  const ring = { working: "#6aa9f0", blocked: "#f07a7a", done: "#7ad68f", idle: "#8a90a0" };
  const tile = (r) => {
    const st = r.status;
    return div().id(`call-${r.address}`).w(48).h(48).relative().overflow_hidden().rounded(6).bg("#cfe6f5")
      .border_2().border_color(ring[st] ?? ring.idle).cursor_pointer().tooltip(r.title)
      .on_click(() => run("pane.focus", { pane: r.pane }))
      .child(div().absolute().left(0).top(0).w(44).h(60).child(face(r.who, 44, 1.5))
        .when(st === "working", (el) => el.loop("top", { from: 0, to: -2, period: 320 })))
      .when(st === "idle", (el) => el.child(div().absolute().left(0).top(0).size_full().bg("#2a2440").opacity(0.45))
        .child(div().absolute().right(3).top(1).text_size(8).font_bold().text_color("#e4dcff").frames(["z", "zZ", "zZz"], 900)))
      .when(st === "blocked", (el) => el.child(div().absolute().right(2).top(1).px(3).rounded(3).bg("#e05252")
        .text_size(9).font_bold().text_color("#ffffff").child("!").loop("opacity", { from: 0.4, to: 1, period: 600 })))
      .when(st === "done", (el) => el.child(div().absolute().right(2).top(1).px(3).rounded(3).bg("#2f9a50")
        .text_size(9).font_bold().text_color("#ffffff").child("✓")))
      .child(div().absolute().left(0).bottom(0).w_full().h(10).bg("#3b3350cc").px(2).flex().items_center()
        .text_size(7).text_color("#ffffff").child(div().truncate().child(r.name)));
  };
  const machines = [...new Set(remotes.map((r) => r.machine))].join(", ");
  return div().absolute().left(x).top(y).p(4).bg("#4a3f5c").rounded(8).border_2().border_color("#6b5d80").flex().flex_col().gap(3)
    .child(div().flex().items_center().gap(4).max_w(48 * 3 + 6).text_size(8).font_bold()
      .child(div().size(5).flex_none().rounded_full().bg("#ff8a8a").loop("opacity", { from: 0.3, to: 1, period: 1200 }))
      .child(div().truncate().text_color("#efe8ff").child(`WFH · ${machines}`)))
    .child(div().flex().flex_wrap().gap(3).max_w(48 * 3 + 6).max_h(h - 22).overflow_hidden().children(remotes.slice(0, 6).map(tile)));
}

// The way in and out, on the back wall. Open while someone passes through.
export function door(x, base, open) {
  const S = A.S;
  const w = A.w("door"), h = A.h("door");
  return div().absolute().left(x).top(base - h).w(w).h(h)
    .child(div().absolute().left(w / 2 - 22).top(-24).w(44).h(18).rounded(5).bg("#4fb477").border_2().border_color("#e9fff0")
      .flex().items_center().justify_center().text_size(10).font_bold().text_color("#ffffff").child("OPEN"))
    .child(A.still("door", 0, h))
    .when(open, (el) => el
      .child(div().absolute().left(4 * S).top(4 * S).w(26 * S).h(54 * S).bg("#3a2c36"))
      .child(div().absolute().left(4 * S).top(50 * S).w(26 * S).h(8 * S).bg("#5a4650")));
}

export function stringLights(W, y) {
  const colors = ["#f07a7a", "#f6cf5a", "#7ad68f", "#6aa9f0"];
  const els = [div().absolute().left(0).top(y).w(W).h(1).bg("#5a7a5a")];
  for (let x = 14, k = 0; x < W; x += 28, k++)
    els.push(div().absolute().left(x).top(y + 1).w(5).h(7).rounded(3).bg(colors[k % 4])
      .loop("opacity", { from: k % 2 ? 0.35 : 1, to: k % 2 ? 1 : 0.35, period: 1600 }));
  return els;
}

export function banner(W, y, text, bg) {
  return div().absolute().left(W / 2 - 110).top(y).w(220).h(22).rounded(11).bg(bg).flex().items_center().justify_center()
    .text_size(12).font_bold().text_color("#fffaf0").child(text);
}

// A spinning red light over the desk, and the whole room washed red in time.
export function alarm(W, H, x) {
  return [
    div().absolute().left(0).top(0).w(W).h(H).bg("#ff2a2a").loop("opacity", { from: 0, to: 0.13, period: 900 }),
    div().absolute().left(x - 40).top(0).w(80).h(30).rounded_full().bg("#ff5a5a").loop("opacity", { from: 0, to: 0.35, period: 450 }),
    A.still("t-siren", x - A.w("t-siren") / 2, A.h("t-siren")).loop("opacity", { from: 0.55, to: 1, period: 450 }),
  ];
}

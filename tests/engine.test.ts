import { test } from "node:test";
import assert from "node:assert/strict";
import {
  Engine,
  pinched,
  swipe,
  straight,
  quad,
  expand,
  mirror,
} from "../src/gestures/engine";
import { simulatedHands } from "../src/vision/sim";
import { ribbon } from "../src/effects/pixels";
test("pinch hysteresis", () => {
  assert.ok(pinched(0.22));
  assert.ok(!pinched(0.4));
  assert.ok(pinched(0.4, true));
  assert.ok(!pinched(0.6, true));
});
test("swipe velocity and direction", () => {
  assert.equal(swipe(-0.25, 0.01, 200), 1);
  assert.equal(swipe(0.25, 0.01, 200), 0);
  assert.equal(swipe(0.25, 0.25, 200), 0);
  assert.equal(swipe(0.25, 0.01, 500), 0);
});
test("joint extension", () => {
  const p = { x: 0, y: 0 },
    j = { x: 1, y: 0 };
  assert.ok(straight(p, j, { x: 2, y: 0 }));
  assert.ok(!straight(p, j, { x: 1, y: 1 }));
});
test("reversed hand order", () => {
  const [a, b] = simulatedHands(0.5, 0.5);
  assert.deepEqual(quad(b, a), [a[8], b[8], b[4], a[4]]);
});
test("crossed thumbs retain their anatomical corners", () => {
  const [a, b] = simulatedHands(0.1, 0.5);
  assert.deepEqual(quad(a, b), [a[8], b[8], b[4], a[4]]);
  assert.equal(quad(a, a), null);
});
test("expansion threshold", () => {
  assert.ok(!expand(0.54));
  assert.ok(expand(0.6));
});
test("two pinches immediately draw a thin strip even at full reach", () => {
  const e = new Engine(),
    h = simulatedHands(0.81, 0.45);
  for (const hand of h) hand[4] = hand[8];
  for (const t of [10, 90, 190, 400]) {
    e.tick(h, t, 16 / 9);
    assert.equal(e.q.length, 4);
    const band = ribbon(e.q, 16 / 9);
    assert.ok(band[3].y - band[0].y > 0.03);
    assert.equal(e.full, false);
  }
});
test("inverting one hand preserves a bow tie at wide reach", () => {
  const e = new Engine(),
    h = simulatedHands(0.76, 0.55);
  const b = h[1];
  [b[4], b[8]] = [b[8], b[4]];
  for (const t of [10, 110, 240]) e.tick(h, t, 16 / 9);
  assert.ok(e.q[1].y > e.q[2].y && e.q[0].y < e.q[3].y);
  assert.equal(e.full, false);
});
test("a deliberate shorter stretch fills the frame", () => {
  const e = new Engine();
  e.tick(simulatedHands(0.26, 0.5), 10, 16 / 9);
  for (const t of [60, 120, 190, 240])
    e.tick(simulatedHands(0.5, 0.5), t, 16 / 9);
  assert.ok(e.full);
});
test("instant selection and hidden carousel keeps the selected filter", () => {
  const e = new Engine();
  e.select(2);
  e.hitTest = () => 2;
  const hand = simulatedHands(0.5, 0.6)[0];
  e.tick([hand], 10, 16 / 9);

  assert.equal(e.mask, 2);
  e.toggleCircles();
  e.hitTest = () => 1;
  for (const t of [380, 490, 700]) e.tick([hand], t, 16 / 9);
  assert.equal(e.mask, 2);
  assert.equal(e.target, -1);
});
test("mirrored coordinates", () =>
  assert.deepEqual(mirror({ x: 0.25, y: 0.6 }), { x: 0.75, y: 0.6 }));
test("framing, dropout recovery and expiry", () => {
  const e = new Engine(),
    h = simulatedHands(0.5, 0.5);
  e.tick(h, 10, 16 / 9);
  e.tick(h, 130, 16 / 9);
  assert.equal(e.state, "POP_ART_MANIPULATING");
  e.tick([], 250, 16 / 9);
  assert.equal(e.q.length, 4);
  e.tick([], 410, 16 / 9);
  assert.equal(e.state, "POP_ART_READY");
});
test("full screen latches until cleared", () => {
  const e = new Engine();
  for (let t = 10; t < 430; t += 55)
    e.tick(simulatedHands(0.82, 0.5), t, 16 / 9);
  assert.equal(e.state, "POP_ART_FULLSCREEN");
  e.tick([], 900, 16 / 9);
  assert.ok(e.full);
  e.select(1);
  assert.equal(e.state, "COLOR_FILTER_MODE");
  assert.ok(!e.full);
});
function palm(x: number) {
  const a = simulatedHands(0.5, 0.5)[0];
  for (const j of [9, 13, 17])
    for (let k = 0; k < 4; k++) a[j + k] = { x: a[j].x, y: 0.55 - k * 0.07 };
  return a.map((p) => ({ ...p, x: p.x + x }));
}
test("one change per continuous swipe", () => {
  const e = new Engine();
  e.select(1);
  for (let i = 0; i <= 12; i++) e.tick([palm(0.65 - i * 0.06)], i * 55, 16 / 9);
  assert.equal(e.color, 1);
});
test("held palm leaves Pop Art active", () => {
  const e = new Engine();
  for (let i = 0; i < 25; i++) e.tick([palm(0)], i * 55, 16 / 9);
  assert.equal(e.state, "POP_ART_READY");
});
test("pinch commits a browsed accessory once and release rearms", () => {
  const e = new Engine();
  e.select(2);
  e.cursor = 2;
  const hand = palm(0);
  hand[4] = hand[8];
  for (const t of [10, 60, 130]) e.tick([hand], t, 16 / 9);
  assert.equal(e.mask, 2);
  e.cursor = 3;
  e.tick([hand], 250, 16 / 9);
  assert.equal(e.mask, 2);
  e.tick([], 320, 16 / 9);
  assert.equal(e.motion, "Release");
  e.tick([hand], 380, 16 / 9);
  e.tick([hand], 500, 16 / 9);
  assert.equal(e.mask, 3);
});
test("a fist clears manual pop art after a deliberate hold", () => {
  const e = new Engine();
  e.full = true;
  const h = simulatedHands(0.5, 0.5)[0];
  h[8] = { ...h[9] };
  e.tick([h], 10, 16 / 9);
  assert.ok(e.full);
  e.tick([h], 400, 16 / 9);
  assert.ok(!e.full);
});
test("six separate left swipes from full Pop Art open the carousel exactly once", () => {
  const e = new Engine();
  e.full = true;
  e.fill = 1;
  for (let i = 0; i < 6; i++) {
    const t = 1000 + i * 900;
    for (let j = 0; j < 10; j++)
      e.tick([palm(0.65 - j * 0.06)], t + j * 52, 16 / 9);
    e.tick([], t + 600, 16 / 9);
    if (i < 5) {
      assert.equal(e.mode, 1);
      assert.equal(e.color, i);
      if (i === 0) assert.equal(e.previous, -1);
    }
  }
  assert.equal(e.mode, 2);
  assert.equal(e.cursor, 0);
  assert.equal(e.mask, 0);
});
test("back from Jakarta returns to full pop art", () => {
  const e = new Engine();
  e.select(1);
  e.advance(-1);
  assert.equal(e.state, "POP_ART_FULLSCREEN");
  assert.equal(e.fill, 1);
});
function side(x: number) {
  const h = palm(0);
  return h.map((p) => ({ ...p, x: x + (p.x - h[0].x) * 0.35 }));
}
test("edge swipe survives bent fingers and brief landmark loss", () => {
  const e = new Engine();
  e.select(1);
  e.tick([side(0.7)], 10, 16 / 9);
  assert.equal(e.hands[0].pose, "Edge");
  e.tick([side(0.65)], 80, 16 / 9);
  e.tick([], 140, 16 / 9);
  const h = side(0.51);
  h[20] = h[17];
  h[16] = h[13];
  e.tick([h], 200, 16 / 9);
  assert.equal(e.color, 1);
  e.tick([], 450, 16 / 9);
  for (let j = 0; j < 6; j++)
    e.tick([side(0.35 + j * 0.05)], 800 + 60 * j, 16 / 9);
  assert.equal(e.color, 1);
});
test("slow inference still recognizes a sweep and a stable point", () => {
  const e = new Engine();
  e.select(1);
  e.tick([side(0.8)], 10, 16 / 9);
  e.tick([side(0.55)], 270, 16 / 9);
  assert.equal(e.color, 1);
  e.select(2);
  e.hitTest = () => 2;
  const finger = simulatedHands(0.5, 0.6)[0];
  for (const t of [600, 860, 1120]) e.tick([finger], t, 16 / 9);
  assert.equal(e.mask, 2);
});
test("holding a palm leaves the next swipe available for filters", () => {
  for (const hand of [palm, side]) {
    const e = new Engine();
    e.select(1);
    for (let t = 0; t < 2000; t += 50) {
      e.tick([hand(0.65)], t, 16 / 9);
      assert.equal(e.state, "COLOR_FILTER_MODE");
    }
    e.tick([hand(0.4)], 2000, 16 / 9);
    assert.equal(e.color, 1);
  }
});
test("pointing across the carousel does not swipe and selects immediately", () => {
  const e = new Engine();
  e.select(2);
  e.hitTest = (p) => (p.x < 0.48 ? 1 : 3);
  const point = (x: number) =>
    simulatedHands(0, 0.6)[0].map((p) => ({ ...p, x: p.x + x - 0.5 }));
  for (let j = 0; j < 6; j++) e.tick([point(0.25 + j * 0.07)], j * 60, 16 / 9);
  assert.equal(e.mask, 3);
  assert.equal(e.cursor, 3);
  assert.equal(e.velocity, 0);
  for (let t = 360; t < 900; t += 60) e.tick([point(0.6)], t, 16 / 9);
  assert.equal(e.mask, 3);
  e.tick([], 1100, 16 / 9);
  assert.equal(e.target, -1);
});
test("fast side sweep survives a skipped center frame only when moving left", () => {
  for (const direction of [1, -1]) {
    const e = new Engine();
    e.select(1);
    e.color = 2;
    e.tick([side(0.5 + 0.18 * direction)], 100, 16 / 9);
    e.tick([side(0.5 - 0.18 * direction)], 133, 16 / 9);
    assert.equal(e.color, direction > 0 ? 3 : 2);
    e.tick([side(0.5 - 0.28 * direction)], 166, 16 / 9);
    assert.equal(e.color, direction > 0 ? 3 : 2);
  }
});
test("a quick wrist turn after a pause uses finger travel", () => {
  const e = new Engine();
  e.select(1);
  for (let t = 0; t <= 330; t += 33) e.tick([palm(0.42)], t, 16 / 9);
  const turn = palm(0.33);
  for (const i of [8, 12, 16, 20]) turn[i].x -= 0.16;
  e.tick([turn], 363, 16 / 9);
  assert.equal(e.color, 1);
});
test("fast vertical motion and a stationary wrist with moving tips do not swipe", () => {
  const e = new Engine();
  e.select(1);
  const h = palm(0.42);
  e.tick([h], 100, 16 / 9);
  e.tick([h.map((p) => ({ ...p, y: p.y + 0.16 }))], 133, 16 / 9);
  e.tick(
    [
      h.map((p, i) => ({
        ...p,
        x: p.x + ([8, 12, 16].includes(i) ? 0.31 : 0),
        y: p.y + 0.16,
      })),
    ],
    166,
    16 / 9,
  );
  assert.equal(e.color, 0);
});
test("rightward return does not consume the next left swipe", () => {
  const e = new Engine();
  e.select(1);
  e.tick([side(0.28)], 100, 16 / 9);
  e.tick([side(0.68)], 140, 16 / 9);
  assert.equal(e.color, 0);
  e.tick([side(0.28)], 180, 16 / 9);
  assert.equal(e.color, 1);
  assert.equal(e.motion, "Left");
});
test("short flicks advance on consecutive beats 90ms apart", () => {
  const e = new Engine();
  e.full = true;
  e.fill = 1;
  for (let i = 0; i < 5; i++) {
    const t = 100 + i * 90;
    e.tick([side(0.62)], t, 16 / 9);
    e.tick([side(0.53)], t + 40, 16 / 9);
    assert.equal(e.mode, 1);
    assert.equal(e.color, i);
  }
});
test("small hand jitters do not advance filters", () => {
  const e = new Engine();
  e.select(1);
  for (let i = 0; i < 20; i++)
    e.tick([side(i % 2 ? 0.46 : 0.5)], 100 + i * 33, 16 / 9);
  assert.equal(e.color, 0);
});
test("five rapid swipes with no pause between returns", () => {
  const e = new Engine();
  e.full = true;
  e.fill = 1;
  for (let i = 0; i < 5; i++) {
    const t = 100 + i * 150;
    e.tick([side(0.72)], t, 16 / 9);
    e.tick([side(0.43)], t + 45, 16 / 9);
    e.tick([side(0.34)], t + 80, 16 / 9);
    assert.equal(e.mode, 1);
    assert.equal(e.color, i);
  }
});
test("downward point selects immediately even with thumb projected next to fingertip", () => {
  const hand = [
    [0.565, 0.602],
    [0.534, 0.592],
    [0.512, 0.585],
    [0.511, 0.613],
    [0.518, 0.647],
    [0.537, 0.495],
    [0.519, 0.585],
    [0.511, 0.636],
    [0.511, 0.664],
    [0.569, 0.503],
    [0.551, 0.613],
    [0.543, 0.628],
    [0.544, 0.616],
    [0.595, 0.529],
    [0.575, 0.64],
    [0.562, 0.64],
    [0.561, 0.615],
    [0.615, 0.559],
    [0.597, 0.644],
    [0.585, 0.649],
    [0.584, 0.627],
  ].map(([x, y]) => ({ x, y }));
  const e = new Engine();
  e.select(2);
  e.choose(1);
  e.hitTest = (p) => (p.x > 0.4 && p.x < 0.6 ? 2 : 3);
  e.tick([hand], 10, 16 / 9);
  assert.equal(e.mask, 2);
  e.tick([hand.map((p) => ({ ...p, x: p.x + 0.34 }))], 43, 16 / 9);
  assert.equal(e.mask, 3);
});

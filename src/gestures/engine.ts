export type P = { x: number; y: number };
export const modes = ["Pop Art", "Color Filters", "Face FX"];
export const colors = [
  "Jakarta",
  "Melbourne",
  "Nashville",
  "Oslo",
  "Rio de Janeiro",
];
export const masks = ["None", "Hearts", "Puppy", "Glasses"];
export const mirror = ({ x, y }: P) => ({ x: 1 - x, y });
export const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
export const blend = (a: P, b: P, k: number) => ({
  x: a.x + (b.x - a.x) * k,
  y: a.y + (b.y - a.y) * k,
});
export const straight = (a: P, b: P, c: P) =>
  dist(a, c) > 0.94 * (dist(a, b) + dist(b, c));
export const pinched = (ratio: number, held = false, s = 1) =>
  ratio < (held ? 0.54 : 0.36) * s;
export const expand = (width: number, s = 1) =>
  width >= Math.min(0.68, 0.59 / s);
export const lost = (ms: number) => ms > 260;
export function swipe(dx: number, dy: number, dt: number, s = 1) {
  return dt >= 12 &&
    dt < 420 &&
    -dx > 0.135 / s &&
    Math.abs(dx) > 1.35 * Math.abs(dy) &&
    (Math.abs(dx) * 1000) / dt > 0.44 / s
    ? 1
    : 0;
}
// Use unsmoothed motion for sweeps. A hand rotating through its edge
// travels farther at the fingers than at the wrist.
function sweepSample(hand: P[], t: number) {
  const palm = blend(hand[0], hand[9], 0.78);
  const fingers = blend(blend(hand[8], hand[16], 0.5), hand[12], 0.5);
  return { p: palm, lead: blend(palm, fingers, 0.42), t };
}
export function quad(a: P[], b: P[]) {
  if (a[0].x > b[0].x) return quad(b, a);
  // Preserve anatomical order even when the edges cross.
  const q = [a[8], b[8], b[4], a[4]];
  return q.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) &&
    dist(a[0], b[0]) > 0.025
    ? q
    : null;
}
function describe(points: P[], aspect: number, s: number, held: boolean) {
  const p = points.map(({ x, y }) => ({ x: x * aspect, y })),
    size = Math.max(0.02, dist(p[0], p[9]));
  const extended = [8, 12, 16, 20].map(
    (i) =>
      straight(p[i - 3], p[i - 2], p[i]) &&
      dist(p[i], p[0]) > dist(p[i - 2], p[0]) * 1.13,
  );
  const gap = dist(p[4], p[8]) / size,
    frame =
      extended[0] &&
      gap > 0.68 / s &&
      dist(p[4], p[5]) / size > 0.43 / s &&
      straight(p[2], p[3], p[4]);
  const count = extended.filter(Boolean).length;
  // Edge-on hands have overlapping knuckles. Fingertip extension flags
  // can flicker, so verify reach independently of the joint angles.
  const width = dist(p[5], p[17]) / size;
  const long = [8, 12, 16, 20].filter(
    (i) => dist(p[i], p[0]) > 1.37 * size,
  ).length;
  const edge = width < 0.62 && long >= 2;
  // A bent wrist can put the index tip near the thumb in projection.
  const down = (i: number) => p[i].y - p[i - 2].y;
  const pointingDown =
    down(8) > 0.32 * size &&
    p[8].y - p[5].y > 0.78 * size &&
    [12, 16, 20].filter((i) => down(i) < 0.24 * size).length >= 2;
  const pointing = extended[0] && !extended[1] && count <= 2 && long <= 2;
  return {
    points,
    pointing,
    pointingDown,
    edge,
    sweep: edge || count >= 3 || (long >= 3 && width < 0.85),
    palm: blend(points[0], points[9], 0.72),
    angle: Math.atan2(p[9].y - p[0].y, p[9].x - p[0].x),
    gap,
    frame,
    pose: edge
      ? "Edge"
      : count === 0 && dist(p[8], p[0]) < size * 1.08
        ? "Fist"
        : pinched(gap, held, s)
          ? "Pinch"
          : count === 4
            ? "Palm"
            : count === 0
              ? "Fist"
              : frame
                ? "L"
                : extended[0] && count === 1
                  ? "Point"
                  : "Moving",
  };
}
export const initial = [
  { x: 0.22, y: 0.2 },
  { x: 0.78, y: 0.21 },
  { x: 0.7, y: 0.8 },
  { x: 0.3, y: 0.77 },
];
export class Engine {
  mode = 0;
  color = 0;
  previous = 0;
  direction = 1;
  change = -5000;
  mask = 0;
  cursor = 0;
  menu = false;
  sensitivity = 1;
  manual = false;
  full = false;
  q: P[] = [];
  fill = 0;
  hands: ReturnType<typeof describe>[] = [];
  motion = "";
  velocity = 0;
  separation = 0;
  private since = 0;
  private pose = "";
  private lastGood = -1000;
  private narrowest = 1;
  circles = true;
  toggleCircles() {
    this.circles = !this.circles;
    this.cancelAim();
  }
  private locked = 0;
  private history: ReturnType<typeof sweepSample>[] = [];
  private fired = false;
  private cooldown = 0;
  private strokeMin = Infinity;
  private armed = true;
  private wide = 0;
  target = -1;
  private lastSweep = -Infinity;
  // Provided by the carousel so layout and letterboxing stay out of vision math.
  hitTest?: (tip: P) => number;
  private cancelAim() {
    this.target = -1;
  }
  get state() {
    return this.menu
      ? "MODE_SELECTION"
      : this.mode === 2
        ? "FACE_FILTER_MODE"
        : this.mode === 1
          ? "COLOR_FILTER_MODE"
          : this.full
            ? "POP_ART_FULLSCREEN"
            : this.q.length
              ? "POP_ART_MANIPULATING"
              : "POP_ART_READY";
  }
  reset() {
    Object.assign(this, new Engine(), { sensitivity: this.sensitivity });
  }
  select(i: number) {
    this.cancelAim();
    this.mode = i;
    this.menu = false;
    this.cursor = i === 2 ? this.mask : 0;
    this.clear();
    this.history = [];
    this.armed = true;
    this.since = 0;
    this.pose = "";
  }
  clear() {
    this.q = [];
    this.manual = this.full = false;
    this.narrowest = 1;
    this.fill = this.wide = 0;
  }
  advance(d: number, t = performance.now()) {
    if (this.mode === 0) {
      if (this.full && d === 1) {
        this.select(1);
        this.grade(0, t);
        this.previous = -1;
      }
      return;
    }
    if (this.mode === 1) {
      const i = this.color + d;
      if (i === colors.length) {
        this.select(2);
        this.choose(0);
      } else if (i < 0) {
        this.select(0);
        this.q = initial.slice();
        this.full = true;
        this.fill = 1;
      } else this.grade(i, t, d);
      return;
    }
    if (this.circles)
      this.cursor =
        this.cursor === 0
          ? d > 0
            ? 1
            : 3
          : 1 + ((this.cursor - 1 + d + 3) % 3);
  }
  grade(i: number, t = performance.now(), d = 1) {
    this.previous = this.color;
    this.color = (i + colors.length) % colors.length;
    this.direction = d;
    this.change = t;
  }
  choose(i: number) {
    this.cancelAim();
    this.cursor = this.mask = i;
  }
  tick(raw: P[][], t: number, aspect: number) {
    const old = [...this.hands],
      s = this.sensitivity;
    this.hands = raw.map((points) => {
      old.sort(
        (a, b) => dist(points[0], a.points[0]) - dist(points[0], b.points[0]),
      );
      const h = old.shift();
      if (h && dist(points[0], h.points[0]) < 0.23)
        points = points.map((p, i) => blend(h.points[i], p, 0.7));
      return describe(points, aspect, s, h?.pose === "Pinch");
    });
    const [a, b] = this.hands,
      pose = b
        ? a.pose === "Fist" && b.pose === "Fist"
          ? "Fist"
          : "Pair"
        : a?.pose || "";
    this.motion = "";
    if (pose !== this.pose) {
      this.motion = this.pose === "Pinch" ? "Release" : "";
      this.pose = pose;
      this.since = t;
      this.fired = false;
    }
    const aiming =
      this.mode === 2 &&
      this.circles &&
      !this.menu &&
      !b &&
      (a?.pointingDown || (a?.pointing && pose !== "Pinch"));
    this.target = aiming ? (this.hitTest?.(raw[0][8]) ?? -1) : -1;
    if (this.target > 0) this.mask = this.cursor = this.target;
    const hold = t - this.since;
    if (pose !== "Palm" && hold > 180) this.armed = true;
    if (
      pose === "Palm" &&
      hold > 1100 &&
      this.armed &&
      Math.abs(this.velocity) < 0.25
    ) {
      if (this.mode === 2 && !this.circles) return;
      this.menu = true;
      this.cursor = this.mode;
      this.armed = false;
      this.history = [];
    }
    if (!aiming && pose === "Pinch" && hold >= 85 && !this.fired) {
      this.fired = true;
      if (this.menu) this.select(this.cursor);
      else if (this.mode === 2 && this.circles) this.choose(this.cursor);
    }
    if (!aiming && pose === "Fist" && !b && hold > 320 && !this.fired) {
      this.fired = true;
      this.clear();
      this.menu = false;
    }
    if (
      !b &&
      a &&
      !aiming &&
      pose !== "Pinch" &&
      (a.sweep ||
        (pose === "Moving" && t - this.lastSweep < 140 && this.history.length))
    ) {
      // Slow inference can space two valid observations farther apart than
      // the grace period used for explicit missing-hand observations below.
      if (t - this.lastSweep >= 400) {
        this.history = [];
        this.cooldown = 0;
      }
      this.lastSweep = t;
      this.history = this.history.filter((v) => t - v.t < 400);
      const sample = sweepSample(raw[0], t);
      const last = this.history.at(-1);
      // A rightward return starts a fresh stroke without spending the cooldown.
      if (this.cooldown) {
        this.strokeMin = Math.min(this.strokeMin, sample.p.x);
        if (sample.p.x - this.strokeMin > 0.055) {
          this.cooldown = 0;
          this.history = [];
        }
      }
      if (last && sample.p.x > last.p.x + 0.018) this.history = [];
      this.history.push(sample);
      const first = this.history[0],
        dt = t - first.t,
        dx = sample.p.x - first.p.x;
      this.velocity = (dx * 1000) / (dt || 1);
      let d = 0;
      // Search recent intervals so a pause before the flick doesn't dilute it.
      for (let j = this.history.length - 2; j >= 0; j--) {
        const prev = this.history[j],
          elapsed = t - prev.t;
        const travel = sample.p.x - prev.p.x;
        const lead = sample.lead.x - prev.lead.x;
        if (
          elapsed <= 175 &&
          Math.abs(travel) > 0.065 / s &&
          travel * lead > 0
        ) {
          d = swipe(lead, sample.lead.y - prev.lead.y, elapsed, s * 1.12);
        }
        if (!d && elapsed >= 55)
          d = swipe(
            travel,
            sample.p.y - prev.p.y,
            elapsed,
            s * (a.edge ? 1.15 : 1),
          );
        if (d) break;
      }
      if (Math.abs(this.velocity) < 0.15 && dt > 160 && !d) this.cooldown = 0;
      if (Math.abs(this.velocity) > 0.4) this.since = t;
      if (d && t > this.locked && !this.cooldown) {
        this.locked = t + 120;
        this.strokeMin = sample.p.x;
        this.cooldown = 1;
        this.motion = "Left";
        if (this.menu) this.cursor = (this.cursor + d + 3) % 3;
        else this.advance(d, t);
      }
    } else {
      this.velocity = 0;
      if (aiming || b || t - this.lastSweep > 235) {
        this.history = [];
        this.cooldown = 0;
      }
    }
    if (b) {
      const width = dist(a.palm, b.palm);
      if (Math.abs(width - this.separation) > 0.012)
        this.motion = width > this.separation ? "Apart" : "Together";
      this.separation = width;
    }
    if (this.mode || this.manual || this.menu || this.full) return;
    const next = b && quad(a.points, b.points);
    if (!next) {
      this.wide = 0;
      if (lost(t - this.lastGood)) this.clear();
      return;
    }
    this.lastGood = t;
    this.q = next;
    const width = Math.max(
      Math.abs(next[1].x - next[0].x),
      Math.abs(next[2].x - next[3].x),
    );
    this.narrowest = Math.min(this.narrowest, width);
    // Reserve thin strips and twisted frames for manipulation.
    const open =
      next[3].y - next[0].y > 0.056 &&
      next[2].y - next[1].y > 0.056 &&
      Math.min(a.gap, b.gap) > 0.38;
    const stretched = width > 0.44 && width - this.narrowest > 0.16 / s;
    if (open && (expand(width, s) || stretched)) {
      this.wide ||= t;
      if (t - this.wide >= 65) this.full = true;
    } else this.wide = 0;
  }
}

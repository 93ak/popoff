import { Engine, type P, colors, masks } from "../gestures/engine";
export function debug(
  c: CanvasRenderingContext2D,
  e: Engine,
  f: P[],
  fps: number,
  hz: number,
  sim: boolean,
  show: boolean,
) {
  const { width: w, height: h } = c.canvas;
  if (sim || show)
    for (const hand of e.hands) {
      c.strokeStyle = "#3affc2";
      c.lineWidth = 3;
      c.beginPath();
      for (const i of [1, 5, 9, 13, 17]) {
        c.moveTo(hand.points[0].x * w, hand.points[0].y * h);
        for (const p of hand.points.slice(i, i + 4)) c.lineTo(p.x * w, p.y * h);
      }
      c.stroke();
      c.fillStyle = "yellow";
      hand.points.forEach((p) => c.fillRect(p.x * w - 3, p.y * h - 3, 6, 6));
    }
  if (!show) return;
  c.fillStyle = "#00ffcf";
  f.forEach((p) => c.fillRect(p.x * w, p.y * h, 2, 2));
  c.save();
  c.scale(w / 720, w / 720);
  c.font = "14px monospace";
  c.fillStyle = "#001724cb";
  c.fillRect(0, 0, 526, 85);
  c.fillStyle = "white";
  [
    e.state + "   render " + fps + " FPS / inference " + hz + " FPS",
    e.hands
      .map(
        (a) =>
          a.pose +
          " pinch score " +
          Math.max(0, 1 - a.gap).toFixed(2) +
          " θ " +
          a.angle.toFixed(1),
      )
      .join(" | "),
    e.motion +
      " vx " +
      e.velocity.toFixed(2) +
      " distance " +
      e.separation.toFixed(2) +
      " sensitivity " +
      e.sensitivity.toFixed(2),
    e.mode === 1
      ? colors[e.color]
      : e.mode === 2
        ? masks[e.mask]
        : "Pop Art • corners " + e.q.length + " expansion " + e.fill.toFixed(2),
  ].forEach((v, i) => c.fillText(v, 10, 17 + i * 20));
  c.restore();
}

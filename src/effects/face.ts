import { blend, dist, type P } from "../gestures/engine";
type C = CanvasRenderingContext2D;
function texture(url: string, path: string) {
  const image = new Image();
  image.src = url;
  const outline = new Path2D(path);
  return (c: C, x: number, y: number, w: number, h: number) => {
    if (!image.naturalWidth) return;
    c.save();
    c.translate(x, y);
    c.scale(w / image.naturalWidth, h / image.naturalHeight);
    c.clip(outline);
    c.drawImage(image, 0, 0);
    c.restore();
  };
}
const ear = texture(
  "/ear.png",
  "M2 42 C5 30 38 32 54 10 Q67 -6 80 6 Q103 22 114 52 Q99 55 89 66 L76 77 L71 81 Q55 103 31 89 Q3 70 2 42Z",
);
const muzzle = texture(
  "/muzzle.png",
  "M2 42 C4 20 22 4 46 3 Q70 2 84 14 Q103 33 99 51 Q95 63 75 56 Q54 46 32 58 Q4 69 2 42Z",
);
const heart = new Path2D(
  "M0 .46 C-.11 .34 -.54 .06 -.5 -.19 C-.47 -.48 -.15 -.51 0 -.33 C.17 -.54 .51 -.44 .5 -.16 Q.5 .07 0 .46",
);
const crown = [
  [-62, -98, 33, 0.13, -0.25],
  [-45, -109, 37, 0.17, 0.1],
  [58, -90, 34, 0.18, -0.12],
  [92, -70, 39, 0.16, 0.16],
  [-76, -49, 29, 0.36, -0.31],
  [-57, -72, 41, 0.47, -0.19],
  [80, -68, 38, 0.49, 0.22],
  [63, -85, 41, 0.48, 0.1],
  [-62, -90, 40, 0.71, -0.13],
  [-71, -62, 31, 0.79, -0.18],
  [-59, -36, 16, 0.88, -0.2],
  [-29, -48, 15, 0.85, 0.3],
  [-17, -48, 6, 0.96, 0],
  [-19, -62, 7, 0.86, 0.1],
  [-5, -76, 33, 0.72, 0.03],
  [25, -92, 34, 0.63, 0.15],
  [34, -63, 7, 0.9, 0.22],
  [48, -60, 16, 0.84, -0.2],
  [33, -46, 7, 0.92, 0.26],
  [83, -38, 29, 0.69, 0.26],
];
function hearts(c: C) {
  for (const [x, y, size, alpha, angle] of crown) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(size, size);
    c.globalAlpha = alpha;
    const tint = c.createLinearGradient(0, -0.5, 0, 0.5);
    tint.addColorStop(0, "#ec6296");
    tint.addColorStop(0.65, "#cd2261");
    tint.addColorStop(1, "#a91f4b");
    c.fillStyle = tint;
    c.fill(heart);
    c.restore();
  }
}
function glasses(c: C) {
  const lens = new Path2D(
    "M9 -6 C10 -13 14 -15 24 -15 Q57 -16 63 -11 C69 -7 66 11 57 15 Q43 19 20 15 Q10 14 9 -6Z",
  );
  const metal = c.createLinearGradient(0, -5, 0, 4);
  ["#191715", "#eee8d2", "#494546", "#fffaf0", "#282324"].forEach((v, i) =>
    metal.addColorStop(i / 4, v),
  );
  c.strokeStyle = metal;
  c.lineWidth = 1.7;
  c.stroke(new Path2D("M-12 -1 Q0 -8 12 -1"));
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    const glass = c.createLinearGradient(0, -16, 0, 17);
    glass.addColorStop(0, "#f2bcdf5e");
    glass.addColorStop(0.32, "#69325864");
    glass.addColorStop(0.65, "#8137646e");
    glass.addColorStop(1, "#e2a6d27a");
    c.fillStyle = glass;
    c.fill(lens);
    c.strokeStyle = "#f4c2dfbb";
    c.lineWidth = 0.72;
    c.stroke(lens);
    c.strokeStyle = metal;
    c.lineWidth = 1.7;
    c.stroke(new Path2D("M58 -3 L72 -3 L77 7 M6 -1 L13 -1"));
    for (const x of [12, 60]) {
      c.fillStyle = metal;
      c.fillRect(x - 1, -3, 3, 4);
    }
    c.restore();
  }
}
export function attach(c: C, f: P[], i: number) {
  if (!i) return;
  const p = (j: number) => ({
    x: f[j].x * c.canvas.width,
    y: f[j].y * c.canvas.height,
  });
  const l = blend(p(263), p(362), 0.5),
    r = blend(p(33), p(133), 0.5),
    m = blend(l, r, 0.5);
  const a = Math.atan2(r.y - l.y, r.x - l.x),
    s = dist(l, r) / 100;
  if (s < 0.05) return;
  c.save();
  c.translate(m.x, m.y);
  c.rotate(a);
  c.scale(s, s);
  if (i === 1) {
    // Center the asymmetric heart cluster over the hairline.
    c.translate(-14, -12);
    c.scale(1.62, 1.46);
    hearts(c);
  }
  if (i === 2) {
    for (const sign of [1, -1]) {
      c.save();
      c.scale(sign, 1);
      ear(c, -119, -128, 95, 80);
      c.restore();
    }
    const dx = p(1).x - m.x,
      dy = p(1).y - m.y;
    const x = (dx * Math.cos(a) + dy * Math.sin(a)) / s,
      y = (dy * Math.cos(a) - dx * Math.sin(a)) / s;
    muzzle(c, x - 42, y - 19, 84, 54);
  }
  if (i === 3) {
    c.scale(1.58, 1.68);
    glasses(c);
  }
  c.restore();
}

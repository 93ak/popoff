import type { P } from "../gestures/engine";
export function simulation() {
  const v = document.createElement("canvas");
  v.width = 960;
  v.height = 540;
  const c = v.getContext("2d")!,
    g = c.createLinearGradient(0, 0, 960, 540);
  g.addColorStop(0, "#81daee");
  g.addColorStop(0.5, "#ffd589");
  g.addColorStop(1, "#bf5e99");
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 540);
  function circle(x: number, y: number, a: number, b: number, color: string) {
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, 7);
    c.fillStyle = color;
    c.fill();
  }
  circle(480, 300, 190, 265, "#342442");
  circle(480, 555, 238, 146, "#ec6190");
  circle(480, 258, 134, 155, "#ffbd97");
  for (const x of [416, 544]) {
    circle(x, 243, 25, 15, "white");
    circle(x, 243, 13, 16, "#341e35");
    circle(x - 5, 238, 5, 5, "white");
    circle(x, 300, 28, 12, "#ff917e");
  }
  circle(480, 342, 36, 16, "#c93958");
  circle(480, 336, 29, 7, "white");
  const face: P[] = Array(478).fill({ x: 0.5, y: 0.5 });
  face[263] = face[362] = { x: 416 / 960, y: 0.45 };
  face[33] = face[133] = { x: 544 / 960, y: 0.45 };
  face[1] = { x: 0.5, y: 0.55 };
  return { v, face };
}
export function simulatedHands(width: number, y: number) {
  return [1, -1].map((d) =>
    [
      [0, 95],
      [14, 68],
      [32, 58],
      [55, 49],
      [80, 42],
      [0, 29],
      [0, -4],
      [0, -38],
      [0, -72],
      [19, 29],
      [27, 10],
      [31, 31],
      [23, 52],
      [34, 36],
      [45, 24],
      [44, 39],
      [36, 57],
      [47, 45],
      [56, 41],
      [55, 56],
      [46, 62],
    ].map(([x, h]) => ({
      x: 0.5 - (d * width) / 2 + (d * x) / 960,
      y: y + h / 540,
    })),
  );
}

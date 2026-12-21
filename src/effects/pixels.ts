import { blend, type Engine, type P } from "../gestures/engine";
const corners = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];
const frag = `precision highp float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec2 q[4];
uniform float effect,old,split,dir,pop;
// Ray crossing works for concave and self-intersecting fingertip paths.
float crosses(vec2 a,vec2 b){
 if((a.y>uv.y)==(b.y>uv.y))return 0.;
 return uv.x<a.x+(b.x-a.x)*(uv.y-a.y)/(b.y-a.y)?1.:0.;
}
vec3 rio(vec3 c){
 float x=uv.x,y=uv.y;
 vec3 top=mix(vec3(64.,65.,139.),vec3(84.,53.,127.),x);
 vec3 mid=mix(vec3(99.,46.,116.),vec3(133.,38.,99.),x);
 vec3 low=mix(vec3(121.,45.,94.),vec3(150.,37.,80.),x);
 vec3 base=mix(vec3(155.,68.,61.),vec3(166.,76.,39.),x);
 vec3 ink=mix(top,mid,smoothstep(0.,.52,y));
 ink=mix(ink,low,smoothstep(.36,.72,y));
 ink=mix(ink,base,smoothstep(.63,1.08,y+.065*x))/255.;
 vec3 light=mix(2.*c*ink,1.-2.*(1.-c)*(1.-ink),step(.5,c));
 return mix(mix(c,light,.40),ink,.22)+vec3(.045,.008,.035);
}
vec3 grade(vec3 c,float f){
float y=dot(c,vec3(.299,.587,.114));
if(f==-1.){y+=.045*sin(gl_FragCoord.x*1.9)*cos(gl_FragCoord.y*1.9);return y<.27?vec3(.025,.014,.25):y<.405?vec3(.96,0.,.29):y<.59?vec3(1.,.94,.04):vec3(1.,.96,.99);}
if(f==1.)return c*vec3(1.22,1.02,.86)+.03;
if(f==2.)return mix(c,vec3(y),.32)*.87+vec3(.08,.075,.065);
if(f==3.)return c*vec3(.86,1.06,.84)+vec3(.06,.08,.07);
if(f==4.)return c*vec3(.93,1.,1.1)+vec3(.065,.055,.08);
if(f==5.)return rio(c);
return c;}
void main(){
vec3 c=texture2D(tex,vec2(1.-uv.x,uv.y)).rgb;
if(pop>0.&&mod(crosses(q[0],q[1])+crosses(q[1],q[2])+crosses(q[2],q[3])+crosses(q[3],q[0]),2.)>.5){
c=grade(c,-1.);
}else c=mix(grade(c,old),grade(c,effect),smoothstep(-.025,.025,split-(dir>0.?1.-uv.x:uv.x)));
gl_FragColor=vec4(c,1.);}`;
function gpu(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("webgl", { alpha: false, antialias: false })!;
  const program = g.createProgram()!;
  for (const [type, code] of [
    [
      g.VERTEX_SHADER,
      "attribute vec2 pos;varying vec2 uv;void main(){uv=vec2(pos.x,-pos.y)*.5+.5;gl_Position=vec4(pos,0.,1.);}",
    ],
    [g.FRAGMENT_SHADER, frag],
  ] as const) {
    const shader = g.createShader(type)!;
    g.shaderSource(shader, code);
    g.compileShader(shader);
    g.attachShader(program, shader);
  }
  g.linkProgram(program);
  if (!g.getProgramParameter(program, g.LINK_STATUS))
    throw Error("GL unavailable");
  g.useProgram(program);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(
    g.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    g.STATIC_DRAW,
  );
  const loc = g.getAttribLocation(program, "pos");
  g.enableVertexAttribArray(loc);
  g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
  g.bindTexture(g.TEXTURE_2D, g.createTexture());
  for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
    g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
  const uniforms = ["effect", "old", "split", "dir", "pop", "q[0]"].map((x) =>
    g.getUniformLocation(program, x),
  );
  return (
    v: CanvasImageSource,
    w: number,
    h: number,
    q: P[],
    params: number[],
  ) => {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      g.viewport(0, 0, w, h);
    }
    g.texImage2D(
      g.TEXTURE_2D,
      0,
      g.RGBA,
      g.RGBA,
      g.UNSIGNED_BYTE,
      v as TexImageSource,
    );
    params.forEach((p, i) => g.uniform1f(uniforms[i], p));
    if (q.length)
      g.uniform2fv(
        uniforms[5],
        q.flatMap((p) => [p.x, p.y]),
      );
    g.drawArrays(g.TRIANGLES, 0, 3);
  };
}
// Give coincident fingertips a visible ribbon, centered on the pinch.
export function ribbon(raw: P[], aspect: number) {
  if (!raw.length) return [];
  const q = raw.slice(),
    left = blend(q[0], q[3], 0.5),
    right = blend(q[1], q[2], 0.5);
  const dx = (right.x - left.x) * aspect,
    dy = right.y - left.y,
    len = Math.hypot(dx, dy);
  if (len < 0.02) return q;
  const nx = -dy / len,
    ny = dx / len;
  const gaps = [0, 1].map(
    (i) => (q[3 - i].x - q[i].x) * aspect * nx + (q[3 - i].y - q[i].y) * ny,
  );
  for (const i of [0, 1]) {
    if (Math.abs(gaps[i]) >= 0.036) continue;
    const sign =
      Math.abs(gaps[i]) < 0.015
        ? Math.abs(gaps[1 - i]) > 0.036
          ? Math.sign(gaps[1 - i])
          : 1
        : Math.sign(gaps[i]);
    const d = (sign * 0.036 - gaps[i]) / 2;
    q[i] = { x: q[i].x - (nx * d) / aspect, y: q[i].y - ny * d };
    q[3 - i] = { x: q[3 - i].x + (nx * d) / aspect, y: q[3 - i].y + ny * d };
  }
  return q;
}
export function pixels() {
  const canvas = document.createElement("canvas");
  let render: ReturnType<typeof gpu> | undefined;
  try {
    render = gpu(canvas);
  } catch {}
  return (
    c: CanvasRenderingContext2D,
    v: CanvasImageSource,
    e: Engine,
    t: number,
  ) => {
    const { width: w, height: h } = c.canvas;
    const k = e.fill * e.fill * (3 - 2 * e.fill),
      q = e.mode
        ? []
        : ribbon(e.q, w / h).map((p, i) => blend(p, corners[i], k)),
      f = e.mode === 1 ? e.color + 1 : 0;
    if (render) {
      render(v, w, h, q, [
        f,
        e.mode === 1 ? (e.previous < 0 ? -1 : e.previous + 1) : 0,
        (t - e.change) / 310,
        e.direction,
        q.length,
      ]);
      c.drawImage(canvas, 0, 0);
      return;
    }
    c.save();
    c.translate(w, 0);
    c.scale(-1, 1);
    c.filter = [
      "none",
      "sepia(.4) saturate(1.6)",
      "contrast(.78)",
      "sepia(.16) hue-rotate(42deg)",
      "brightness(1.12) hue-rotate(15deg)",
      "none",
    ][f];
    c.drawImage(v, 0, 0, w, h);
    c.restore();
    if (f === 5) {
      c.save();
      const ink = c.createLinearGradient(0, 0, w * 0.18, h);
      ink.addColorStop(0, "#40418b");
      ink.addColorStop(0.42, "#722b70");
      ink.addColorStop(0.7, "#922850");
      ink.addColorStop(1, "#a64c27");
      c.fillStyle = ink;
      c.globalCompositeOperation = "overlay";
      c.globalAlpha = 0.38;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = 0.21;
      c.fillRect(0, 0, w, h);
      c.restore();
    }
    if (q.length) {
      const data = c.getImageData(0, 0, w, h),
        a = data.data;
      for (let i = 0; i < a.length; i += 4) {
        const y = a[i] * 0.3 + a[i + 1] * 0.6 + a[i + 2] * 0.1;
        a.set(
          y < 69
            ? [6, 3, 70]
            : y < 104
              ? [255, 0, 74]
              : y < 151
                ? [255, 240, 10]
                : [255, 247, 255],
          i,
        );
      }
      const ctx = buffer(document.createElement("canvas"), w, h);
      ctx.putImageData(data, 0, 0);
      c.save();
      c.beginPath();
      q.forEach((p) => c.lineTo(p.x * w, p.y * h));
      c.clip("evenodd");
      c.drawImage(ctx.canvas, 0, 0);
      c.restore();
    }
  };
}
function buffer(canvas: HTMLCanvasElement, w: number, h: number) {
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d")!;
}

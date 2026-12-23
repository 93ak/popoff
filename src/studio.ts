import { Source } from "./camera/source";
import { Tracker } from "./vision/tracker";
import { simulation, simulatedHands } from "./vision/sim";
import { blend, mirror, Engine, type P, colors } from "./gestures/engine";
import { pixels } from "./effects/pixels";
import { attach } from "./effects/face";
import { debug } from "./effects/debug";
export class Studio {
  source = new Source();
  e = new Engine();

  sim = simulation();
  simPointUntil = 0;
  tracker?: Tracker;
  async preload() {
    const tracker = new Tracker(
      () => {},
      () => {
        this.error =
          "Tracking unavailable. Manual effects are still available.";
      },
    );
    try {
      await tracker.preload();
      this.tracker = tracker;
    } catch (err) {
      tracker.close();
      throw err;
    }
  }
  kind = "";
  error = "";
  pending = false;
  quality = 1;
  show = false;
  hints = true;
  snapshot() {
    this.canvas.toBlob((blob) => {
      if (!blob) {
        this.error = "Could not save snapshot.";
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "PopOff-" + Date.now() + ".png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    }, "image/png");
  }
  face: P[] = [];
  seen = 0;
  faceReady = false;
  last = 0;
  frames = 0;
  inferences = 0;
  fps = 0;
  hz = 0;
  counter = 0;
  raf = 0;
  pointer = { x: 0.77, y: 0.5 };
  canvas!: HTMLCanvasElement;
  paint = pixels();
  ready = false;
  previewPainted = false;
  calibrate = 0;
  notice = "";
  generation = 0;
  stop() {
    this.generation++;
    this.pending = false;

    this.tracker?.detach();
    this.source.stop();
    this.kind = "";
    this.ready = false;
    this.previewPainted = false;
    this.faceReady = false;
    this.face = [];
    this.e.hands = [];
    this.e.select(this.e.mode);
    this.error = "";
    this.notice = "";
    this.calibrate = 0;
  }
  async start(input?: File | string) {
    this.stop();
    const n = this.generation;
    this.pending = true;
    try {
      if (input === "demo") {
        this.kind = "Simulation";
        this.ready = true;
      } else {
        if (!(await this.source.start(input)) || n !== this.generation) return;
        this.kind = input instanceof File ? "Local video" : "Camera";
        const ended = () => {
          if (n === this.generation) {
            this.stop();
            this.error = "Source disconnected. Try again.";
          }
        };
        (this.source.video.srcObject as MediaStream | null)
          ?.getVideoTracks()
          .forEach((t) => (t.onended = ended));
        if (!this.tracker || this.tracker.stopped) {
          this.error =
            "Tracking unavailable. Manual effects are still available.";
          return;
        }
        this.faceReady = true;
        this.tracker.receive = ({ hands, face, t, need }) => {
          if (n !== this.generation) return;
          this.ready = true;
          this.inferences++;
          if (need) this.faceReady = true;
          this.e.tick(
            hands.map((h) => h.map(mirror)),
            t,
            this.canvas.width / this.canvas.height,
          );
          if (face) {
            this.face = face.map((p, i) =>
              this.face[i] ? blend(this.face[i], mirror(p), 0.65) : mirror(p),
            );
            this.seen = performance.now();
          }
          if (this.calibrate && hands.length === 2) {
            if (t - this.calibrate > 700) {
              this.e.sensitivity = Math.max(
                0.8,
                Math.min(1.3, 0.66 / Math.max(0.3, this.e.separation)),
              );
              this.calibrate = 0;
              this.notice =
                "Calibrated • " + Math.round(this.e.sensitivity * 100) + "%";
            }
          } else if (this.calibrate) this.calibrate = t;
        };
      }
    } catch (err) {
      if (n !== this.generation) return;
      this.stop();
      this.error =
        err instanceof DOMException
          ? err.name === "NotAllowedError"
            ? "Allow camera access in site settings and retry."
            : "No available camera or playable video. Check your device."
          : String(err);
    } finally {
      if (n === this.generation) this.pending = false;
    }
  }
  loop = (t: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.kind) return;
    const e = this.e,
      c = this.canvas.getContext("2d")!,
      sim = this.kind === "Simulation",
      v = this.source.video;
    if (!sim && (v.readyState < 2 || (!this.previewPainted && !this.error)))
      return;
    const aspect = sim ? 16 / 9 : v.videoWidth / v.videoHeight,
      w = [640, 960, 1280][this.quality],
      h = Math.round(w / aspect / 2) * 2;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.canvas.style.setProperty("--aspect", String(w / h));
    }
    if (sim) {
      this.face = this.sim.face;
      e.tick(
        e.mode === 2
          ? t < this.simPointUntil
            ? [
                simulatedHands(0, this.pointer.y + 72 / 540)[0].map((p) => ({
                  ...p,
                  x: p.x + this.pointer.x - 0.5,
                })),
              ]
            : []
          : simulatedHands(
              Math.min(0.98, 2 * Math.abs(this.pointer.x - 0.5)),
              this.pointer.y,
            ),
        t,
        aspect,
      );
    } else {
      this.tracker?.step(
        v,
        t,
        e.mode === 2 || this.show,
        (e.full || e.mode === 1 ? [30, 45, 60] : [10, 20, 30])[this.quality],
      );
      if (t - this.seen > 240) this.face = [];
    }
    const dt = Math.min(60, t - this.last);
    this.last = t;
    if (e.full) e.fill = Math.min(1, e.fill + dt / 310);
    this.paint(c, sim ? this.sim.v : v, e, t);
    if (e.mode === 2 && this.face.length) attach(c, this.face, e.mask);
    if (e.mode === 1 && t - e.change < 1200) {
      c.save();
      c.globalAlpha = Math.min(1, (1200 - t + e.change) / 350);
      c.font = w / 23 + "px Segoe UI";
      c.textAlign = "center";
      c.fillStyle = "white";
      c.shadowColor = "black";
      c.shadowBlur = 6;
      c.fillText(colors[e.color], w / 2, h / 2);
      c.restore();
    }
    if (e.manual && !e.full)
      for (const p of e.q) {
        c.beginPath();
        c.arc(p.x * w, p.y * h, w / 100, 0, 7);
        c.fillStyle = "white";
        c.fill();
        c.stroke();
      }
    debug(c, e, this.face, this.fps, this.hz, sim, this.show);

    this.frames++;
    if (t - this.counter > 1000) {
      this.fps = this.frames;
      this.hz = this.inferences;
      this.counter = t;
      this.frames = this.inferences = 0;
    }
  };
}

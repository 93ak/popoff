import WorkerClass from "./worker?worker";
import type { P } from "../gestures/engine";
import type { createModels } from "./models";
export class Tracker {
  worker?: Worker;
  local?: Awaited<ReturnType<typeof createModels>>;
  busy = false;
  stopped = false;
  last = -1;
  private frameNumber = 0;
  private watch = 0;
  private source?: HTMLVideoElement;
  private initialized?: () => void;
  async preload() {
    const worker = this.worker;
    if (worker) {
      await new Promise<void>((resolve) => {
        this.initialized = resolve;
        worker.postMessage({ init: true });
      });
      this.initialized = undefined;
    }
    if (!this.worker)
      this.local = await (await import("./models")).createModels();
  }
  detach() {
    this.source?.cancelVideoFrameCallback(this.watch);
    this.source = undefined;
    this.last = -1;
    this.receive = () => {};
  }
  private nextFrame = () => {
    this.frameNumber++;
    if (this.source && !this.stopped)
      this.watch = this.source.requestVideoFrameCallback(this.nextFrame);
  };
  time = -1000;
  constructor(
    public receive: (r: {
      hands: P[][];
      face?: P[];
      need: boolean;
      t: number;
    }) => void,
    public fail: () => void,
  ) {
    try {
      if (
        typeof OffscreenCanvas !== "undefined" &&
        typeof createImageBitmap === "function"
      ) {
        const w = (this.worker = new WorkerClass());
        w.onmessage = (e) => {
          if (e.data.ready) {
            this.initialized?.();
            return;
          }
          if (e.data.error) this.fallback();
          else {
            this.busy = false;
            this.receive(e.data);
          }
        };
        w.onerror = () => this.fallback();
      }
    } catch {
      this.fallback();
    }
  }
  fallback() {
    this.worker?.terminate();
    this.worker = undefined;
    this.initialized?.();
    this.busy = false;
  }
  async step(v: HTMLVideoElement, t: number, need: boolean, hz: number) {
    if (
      this.stopped ||
      this.busy ||
      (this.source ? this.frameNumber : v.currentTime) === this.last ||
      t - this.time < 1000 / hz - 2
    )
      return;
    if (!this.source && typeof v.requestVideoFrameCallback === "function") {
      this.source = v;
      this.nextFrame();
    }
    this.last = this.source ? this.frameNumber : v.currentTime;
    this.time = t;
    this.busy = true;
    try {
      if (this.worker) {
        const frame = await createImageBitmap(v);
        if (this.stopped || !this.worker) {
          frame.close();
          return;
        }
        this.worker.postMessage({ frame, t, need }, [frame]);
        return;
      }
      this.local ??= await (await import("./models")).createModels();
      if (this.stopped) {
        this.local.close();
        return;
      }
      const data = await this.local.run(v, t, need);
      if (this.stopped) this.local.close();
      else this.receive(data);
      this.busy = false;
    } catch {
      if (this.worker) this.fallback();
      else if (!this.stopped) {
        this.busy = false;
        this.close();
        this.fail();
      }
    }
  }
  close() {
    this.stopped = true;
    this.source?.cancelVideoFrameCallback(this.watch);
    this.worker?.terminate();
    if (!this.busy) this.local?.close();
  }
}

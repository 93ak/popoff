import {
  FilesetResolver,
  HandLandmarker,
  FaceLandmarker,
} from "@mediapipe/tasks-vision";
function fastWebGL() {
  try {
    const canvas =
      typeof OffscreenCanvas === "function"
        ? new OffscreenCanvas(1, 1)
        : document.createElement("canvas");
    const gl = canvas.getContext("webgl2", {
      failIfMajorPerformanceCaveat: true,
    }) as WebGL2RenderingContext | null;
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = info
      ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
      : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|software|basic render/i.test(renderer);
  } catch {
    return false;
  }
}
export async function createModels() {
  const accelerate = fastWebGL();
  const files = await FilesetResolver.forVisionTasks("/wasm");
  async function load<T>(create: (delegate: "GPU" | "CPU") => Promise<T>) {
    try {
      if (accelerate) return await create("GPU");
      return create("CPU");
    } catch {
      return create("CPU");
    }
  }
  const hand = await load((delegate) =>
    HandLandmarker.createFromOptions(files, {
      baseOptions: { delegate, modelAssetPath: "/hand.task" },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.36,
      minHandPresenceConfidence: 0.35,
      minTrackingConfidence: 0.38,
    }),
  );
  let face: FaceLandmarker | undefined;
  return {
    async run(frame: ImageBitmap | HTMLVideoElement, t: number, need: boolean) {
      const hands = hand.detectForVideo(frame, t).landmarks;
      if (need && !face)
        face = await load((delegate) =>
          FaceLandmarker.createFromOptions(files, {
            baseOptions: { delegate, modelAssetPath: "/face.task" },
            runningMode: "VIDEO",
          }),
        );
      return {
        hands,
        need,
        face: need
          ? face!.detectForVideo(frame, t).faceLandmarks[0]
          : undefined,
        t,
      };
    },
    close() {
      hand.close();
      face?.close();
    },
  };
}

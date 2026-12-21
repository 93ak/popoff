import { createModels } from "./models";
let models: ReturnType<typeof createModels>;
self.onmessage = async ({ data: { frame, t, need } }) => {
  try {
    self.postMessage(
      await (await (models ??= createModels())).run(frame, t, need),
    );
  } catch {
    self.postMessage({ error: true });
  } finally {
    frame.close();
  }
};

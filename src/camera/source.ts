export class Source {
  video = document.createElement("video");
  url = "";
  id = 0;
  devices: MediaDeviceInfo[] = [];
  constructor() {
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.loop = true;
  }
  stop() {
    this.id++;
    const v = this.video;
    v.pause();
    (v.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
    v.srcObject = null;
    v.removeAttribute("src");
    v.load();
    URL.revokeObjectURL(this.url);
  }
  async start(input?: File | string) {
    this.stop();
    const n = this.id,
      v = this.video;
    if (input instanceof File) v.src = this.url = URL.createObjectURL(input);
    else {
      if (!navigator.mediaDevices)
        throw Error("Use HTTPS or localhost to enable the camera.");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          deviceId: input ? { exact: input } : undefined,
          facingMode: input ? undefined : "user",
        },
      });
      if (n !== this.id) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      v.srcObject = stream;
      this.devices = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === "videoinput",
      );
    }
    if (n !== this.id) return false;
    await v.play();
    return n === this.id;
  }
  next() {
    const id = (this.video.srcObject as MediaStream)
      ?.getVideoTracks()[0]
      .getSettings().deviceId;
    return this.devices[
      (1 + this.devices.findIndex((d) => d.deviceId === id)) %
        this.devices.length
    ]?.deviceId;
  }
}

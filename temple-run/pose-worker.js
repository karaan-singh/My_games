// Body (pose) tracking runs in this background worker so the game's render loop never waits for the AI model.
// Classic worker (not module) so MediaPipe can use importScripts() to load its WASM loader.
let landmarker = null;

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "init") {
    try {
      const { FilesetResolver, PoseLandmarker } = await import(m.bundleUrl);
      const vision = await FilesetResolver.forVisionTasks(m.wasmUrl);
      const opts = (delegate) => ({
        baseOptions: { modelAssetPath: m.modelUrl, delegate },
        runningMode: "VIDEO",
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      let delegate = "GPU";
      try { landmarker = await PoseLandmarker.createFromOptions(vision, opts("GPU")); }
      catch (err) { delegate = "CPU"; landmarker = await PoseLandmarker.createFromOptions(vision, opts("CPU")); }
      try { // warm-up so the first real frame isn't slow
        const c = new OffscreenCanvas(640, 480);
        c.getContext("2d").fillRect(0, 0, 640, 480);
        landmarker.detectForVideo(c, 1);
      } catch (err) {}
      self.postMessage({ type: "ready", delegate });
    } catch (err) {
      self.postMessage({ type: "error", message: String((err && err.message) || err) });
    }
    return;
  }

  if (m.type === "frame") {
    let pose = null;
    try {
      if (landmarker) {
        const res = landmarker.detectForVideo(m.bitmap, m.ts);
        const lm = res.landmarks && res.landmarks[0];
        if (lm) {
          // [x, y, visibility] per landmark (raw, un-mirrored, normalized)
          pose = new Float32Array(lm.length * 3);
          for (let i = 0; i < lm.length; i++) { pose[i * 3] = lm[i].x; pose[i * 3 + 1] = lm[i].y; pose[i * 3 + 2] = lm[i].visibility ?? 1; }
        }
      }
    } catch (err) {
      self.postMessage({ type: "warn", message: String((err && err.message) || err) });
    }
    m.bitmap.close();
    self.postMessage({ type: "result", pose, ts: m.ts }, pose ? [pose.buffer] : []);
  }
};

// Background Web Worker for MediaPipe HandLandmarker (21 3D landmarks x up to 2 hands).
// Runs off the main thread so Stereo VR WebGL rendering stays locked at 60 FPS on smartphones.
let landmarker = null;

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "init") {
    try {
      const { FilesetResolver, HandLandmarker } = await import(m.bundleUrl);
      const vision = await FilesetResolver.forVisionTasks(m.wasmUrl);
      const opts = (delegate) => ({
        baseOptions: { modelAssetPath: m.modelUrl, delegate },
        runningMode: "VIDEO",
        numHands: m.numHands || 2,
        minHandDetectionConfidence: 0.35,
        minHandPresenceConfidence: 0.35,
        minTrackingConfidence: 0.3,
      });
      let delegate = "GPU";
      try {
        landmarker = await HandLandmarker.createFromOptions(vision, opts("GPU"));
      } catch (err) {
        delegate = "CPU";
        landmarker = await HandLandmarker.createFromOptions(vision, opts("CPU"));
      }
      // Warm-up shader compilation during loading screen
      try {
        const c = new OffscreenCanvas(320, 240);
        c.getContext("2d").fillRect(0, 0, 320, 240);
        landmarker.detectForVideo(c, 1);
      } catch (_) {}
      self.postMessage({ type: "ready", delegate });
    } catch (err) {
      self.postMessage({ type: "error", message: String((err && err.message) || err) });
    }
    return;
  }

  if (m.type === "frame") {
    const hands = [];
    const transfers = [];
    try {
      if (landmarker) {
        const res = landmarker.detectForVideo(m.bitmap, m.ts);
        const lms = res.landmarks || [];
        for (let i = 0; i < lms.length; i++) {
          const lm = lms[i];
          const pts = new Float32Array(63);
          for (let j = 0; j < 21; j++) {
            pts[j * 3] = lm[j].x;
            pts[j * 3 + 1] = lm[j].y;
            pts[j * 3 + 2] = lm[j].z || 0;
          }
          transfers.push(pts.buffer);
          hands.push({
            label: res.handednesses?.[i]?.[0]?.categoryName || (i === 0 ? "Right" : "Left"),
            pts,
          });
        }
      }
    } catch (err) {
      self.postMessage({ type: "warn", message: String((err && err.message) || err) });
    }
    m.bitmap.close();
    self.postMessage({ type: "result", hands, ts: m.ts }, transfers);
  }
};

// Hand-tracking runs in this background worker so the game's render loop never waits for the AI model.
// Classic worker (not module) so MediaPipe can use importScripts() to load its WASM loader.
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
        numHands: 2,
        minHandDetectionConfidence: 0.35,
        minHandPresenceConfidence: 0.35,
        minTrackingConfidence: 0.3,
      });
      let delegate = "GPU";
      try { landmarker = await HandLandmarker.createFromOptions(vision, opts("GPU")); }
      catch (err) { delegate = "CPU"; landmarker = await HandLandmarker.createFromOptions(vision, opts("CPU")); }
      // Warm-up run so the first real frame isn't slow (compiles GPU shaders now, during loading)
      try {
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
    let hands = [];
    try {
      if (landmarker) {
        const res = landmarker.detectForVideo(m.bitmap, m.ts);
        hands = (res.landmarks || []).map((lm, i) => ({
          label: res.handednesses?.[i]?.[0]?.categoryName || "h" + i,
          // flat [x0,y0,x1,y1,...] – small & fast to send back
          pts: lm.flatMap((p) => [p.x, p.y]),
        }));
      }
    } catch (err) {
      self.postMessage({ type: "warn", message: String((err && err.message) || err) });
    }
    m.bitmap.close();
    self.postMessage({ type: "result", hands, ts: m.ts });
  }
};

// Face tracking runs in this background worker so the racing render loop never waits for the AI model.
// Classic worker (not module) so MediaPipe can use importScripts() to load its WASM loader.
let landmarker = null;

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "init") {
    try {
      const { FilesetResolver, FaceLandmarker } = await import(m.bundleUrl);
      const vision = await FilesetResolver.forVisionTasks(m.wasmUrl);
      const opts = (delegate) => ({
        baseOptions: { modelAssetPath: m.modelUrl, delegate },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: true,
        minFaceDetectionConfidence: 0.4,
        minFacePresenceConfidence: 0.4,
        minTrackingConfidence: 0.4,
      });
      let delegate = "GPU";
      try { landmarker = await FaceLandmarker.createFromOptions(vision, opts("GPU")); }
      catch (err) { delegate = "CPU"; landmarker = await FaceLandmarker.createFromOptions(vision, opts("CPU")); }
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
    let face = null;
    const transfer = [];
    try {
      if (landmarker) {
        const res = landmarker.detectForVideo(m.bitmap, m.ts);
        face = analyze(res, m.bitmap.width / m.bitmap.height);
        if (face) transfer.push(face.pts.buffer);
      }
    } catch (err) {
      self.postMessage({ type: "warn", message: String((err && err.message) || err) });
    }
    m.bitmap.close();
    self.postMessage({ type: "result", face, ts: m.ts }, transfer);
  }
};

// Turns raw landmarks into simple controls: head roll (tilt), yaw (turn), mouth open.
function analyze(res, aspect) {
  const lm = res.faceLandmarks && res.faceLandmarks[0];
  if (!lm) return null;
  const L = lm[33], R = lm[263], nose = lm[1];         // outer eye corners + nose tip (raw, un-mirrored image)
  const dx = (R.x - L.x) * aspect, dy = R.y - L.y;
  const roll = Math.atan2(dy, dx);
  const eyeDist = Math.hypot(dx, dy) || 1e-6;
  const yaw = ((nose.x - (L.x + R.x) / 2) * aspect) / eyeDist;
  let jaw = 0;
  const bs = res.faceBlendshapes && res.faceBlendshapes[0];
  if (bs) { const c = bs.categories.find((k) => k.categoryName === "jawOpen"); if (c) jaw = c.score; }
  else { jaw = Math.min(1, Math.abs(lm[14].y - lm[13].y) / (eyeDist / aspect) * 2.5); }
  const pts = new Float32Array(lm.length * 2);
  for (let i = 0; i < lm.length; i++) { pts[i * 2] = lm[i].x; pts[i * 2 + 1] = lm[i].y; }
  return { roll, yaw, jaw, pts };
}

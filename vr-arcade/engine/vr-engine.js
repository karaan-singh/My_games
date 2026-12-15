import * as THREE from "../lib/three.module.min.js";

const ENGINE_URL = new URL(".", import.meta.url).href;
const LIB_URL = new URL("../lib/", import.meta.url).href;

class OneEuro {
  constructor(minCutoff = 2.6, beta = 0.025, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.x = null;
    this.dx = 0;
  }
  static alpha(c, dt) {
    const tau = 1 / (2 * Math.PI * c);
    return 1 / (1 + tau / Math.max(0.001, dt));
  }
  filter(v, dt) {
    if (this.x === null) {
      this.x = v;
      return v;
    }
    const dx = (v - this.x) / Math.max(0.001, dt);
    this.dx += OneEuro.alpha(this.dCutoff, dt) * (dx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuro.alpha(cutoff, dt) * (v - this.x);
    return this.x;
  }
  reset() {
    this.x = null;
    this.dx = 0;
  }
}

export class VRAudio {
  constructor() {
    this.ctx = null;
    this.noiseBuf = null;
    this.ambientNode = null;
    this.muted = false;
  }
  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.ctx.resume().catch(() => {});
      const len = this.ctx.sampleRate * 1.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (_) {}
  }
  tone(freq, dur = 0.15, type = "sine", vol = 0.12, slide = 1) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(20, freq), t);
      if (slide !== 1) {
        o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
      }
      g.gain.setValueAtTime(Math.max(0.0001, vol), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.01);
    } catch (_) {}
  }
  noise(dur = 0.2, freq = 1000, q = 1.0, vol = 0.18, filterType = "bandpass") {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const s = this.ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.0001, vol), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g).connect(this.ctx.destination);
      s.start(t, Math.random() * 0.4);
      s.stop(t + dur + 0.01);
    } catch (_) {}
  }
  click() { this.tone(720, 0.05, "triangle", 0.08, 1.3); }
  grab() { this.tone(360, 0.08, "sine", 0.1, 1.5); }
  release() { this.tone(480, 0.07, "sine", 0.07, 0.7); }
  laser() { this.tone(980, 0.14, "sawtooth", 0.09, 0.28); this.noise(0.08, 2200, 2, 0.08); }
  fireball() { this.noise(0.38, 420, 0.7, 0.32, "lowpass"); this.tone(180, 0.3, "sawtooth", 0.1, 0.45); }
  lightning() { this.noise(0.26, 3200, 0.9, 0.26, "highpass"); this.tone(1400, 0.12, "square", 0.07, 0.35); }
  shield() { this.tone(260, 0.28, "sine", 0.11, 1.8); this.tone(520, 0.28, "triangle", 0.06, 1.4); }
  explosion() { this.noise(0.55, 220, 0.6, 0.42, "lowpass"); this.tone(85, 0.45, "sine", 0.22, 0.35); }
  hit() { this.noise(0.22, 350, 0.8, 0.3, "lowpass"); this.tone(130, 0.18, "square", 0.12, 0.5); }
  coin() { this.tone(988, 0.08, "triangle", 0.1); setTimeout(() => this.tone(1319, 0.14, "triangle", 0.1), 55); }
  success() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, "triangle", 0.1), i * 75)); }
  powerup() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, "sine", 0.1, 1.15), i * 55)); }
  error() { this.tone(200, 0.22, "sawtooth", 0.1, 0.65); }
  swim() { this.noise(0.32, 380, 1.2, 0.18, "lowpass"); }
  pour() { this.noise(0.18, 1300, 1.8, 0.09, "bandpass"); }
  bubble() { this.tone(380 + Math.random() * 280, 0.09, "sine", 0.06, 1.7); }
  jump() { this.tone(240, 0.18, "sine", 0.11, 2.1); }
  spooky() { this.tone(210, 0.7, "sine", 0.07, 0.82); this.tone(217, 0.7, "sine", 0.06, 0.85); }
  startAmbient(preset = "space") {
    if (!this.ctx || this.ambientNode || this.muted) return;
    try {
      const o = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      const map = {
        space: [55, "sawtooth", 140, 0.025],
        ocean: [65, "sine", 180, 0.03],
        spooky: [48, "triangle", 160, 0.028],
        cyber: [73, "sawtooth", 240, 0.022],
        wind: [110, "triangle", 220, 0.02],
        magic: [82, "sine", 260, 0.025],
      };
      const [freq, type, cut, vol] = map[preset] || map.space;
      o.type = type;
      o.frequency.value = freq;
      f.type = "lowpass";
      f.frequency.value = cut;
      g.gain.value = vol;
      o.connect(f).connect(g).connect(this.ctx.destination);
      o.start();
      this.ambientNode = { o, g };
    } catch (_) {}
  }
}

class GraphicsHelper {
  constructor(renderer) {
    this.renderer = renderer;
    this.cache = new Map();
  }
  glowTexture(color = "#ffffff") {
    const key = "glow:" + color;
    if (this.cache.has(key)) return this.cache.get(key);
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    grd.addColorStop(0, "#ffffff");
    grd.addColorStop(0.32, color);
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    this.cache.set(key, tex);
    return tex;
  }
  gridTexture(bg = "#0a1020", line = "#00f0ff", cells = 8, lineW = 2) {
    const key = `grid:${bg}:${line}:${cells}:${lineW}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = line;
    g.lineWidth = lineW;
    const step = 256 / cells;
    g.beginPath();
    for (let i = 0; i <= cells; i++) {
      const p = Math.round(i * step);
      g.moveTo(p, 0); g.lineTo(p, 256);
      g.moveTo(0, p); g.lineTo(256, p);
    }
    g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    this.cache.set(key, tex);
    return tex;
  }
  noiseTexture(c1 = "#3a3f4b", c2 = "#222630", dots = 500) {
    const key = `noise:${c1}:${c2}:${dots}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = c1;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = c2;
    for (let i = 0; i < dots; i++) {
      const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * 128;
      const y = (Math.cos(i * 57.3) * 0.5 + 0.5) * 128;
      const s = 2 + (i % 5);
      g.fillRect(x, y, s, s);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, tex);
    return tex;
  }
  makeEnvMap(topHex = 0x4477cc, midHex = 0x1a2436, botHex = 0x090c12) {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      const geo = new THREE.SphereGeometry(20, 16, 12);
      const count = geo.attributes.position.count;
      const cols = new Float32Array(count * 3);
      const cTop = new THREE.Color(topHex);
      const cMid = new THREE.Color(midHex);
      const cBot = new THREE.Color(botHex);
      const tmp = new THREE.Color();
      for (let i = 0; i < count; i++) {
        const y = geo.attributes.position.getY(i) / 20;
        if (y >= 0) tmp.copy(cMid).lerp(cTop, y);
        else tmp.copy(cMid).lerp(cBot, -y);
        cols[i * 3] = tmp.r;
        cols[i * 3 + 1] = tmp.g;
        cols[i * 3 + 2] = tmp.b;
      }
      geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
      envScene.add(dome);
      // Bright accent light panels for crisp metallic specular highlights
      const panelGeo = new THREE.PlaneGeometry(8, 8);
      const p1 = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
      p1.position.set(10, 12, -8);
      p1.lookAt(0, 0, 0);
      const p2 = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: topHex, side: THREE.DoubleSide }));
      p2.position.set(-12, 6, 10);
      p2.lookAt(0, 0, 0);
      envScene.add(p1, p2);
      const rt = pmrem.fromScene(envScene, 0.04);
      pmrem.dispose();
      geo.dispose();
      panelGeo.dispose();
      return rt.texture;
    } catch (_) {
      return null;
    }
  }
  skyDome(topHex = 0x0a1228, midHex = 0x182b49, botHex = 0x060810, stars = 350, radius = 140) {
    const group = new THREE.Group();
    const geo = new THREE.SphereGeometry(radius, 24, 16);
    const count = geo.attributes.position.count;
    const cols = new Float32Array(count * 3);
    const cTop = new THREE.Color(topHex);
    const cMid = new THREE.Color(midHex);
    const cBot = new THREE.Color(botHex);
    const tmp = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const y = geo.attributes.position.getY(i) / radius;
      if (y >= 0) tmp.copy(cMid).lerp(cTop, Math.pow(y, 0.7));
      else tmp.copy(cMid).lerp(cBot, Math.min(1, -y * 1.4));
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    const sky = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false })
    );
    group.add(sky);

    if (stars > 0) {
      const sGeo = new THREE.BufferGeometry();
      const pos = new Float32Array(stars * 3);
      for (let i = 0; i < stars; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random() * 0.92 + 0.05);
        const r = radius * 0.92;
        pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pos[i * 3 + 1] = r * Math.cos(phi);
        pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      sGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const sMat = new THREE.PointsMaterial({
        size: 1.4,
        map: this.glowTexture("#ffffff"),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      group.add(new THREE.Points(sGeo, sMat));
    }
    return group;
  }
}

class ParticlePool {
  constructor(scene, gfx, max = 520) {
    this.max = max;
    this.cursor = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -9999;

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.PointsMaterial({
      size: 0.16,
      map: gfx.glowTexture("#ffffff"),
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this._tmpColor = new THREE.Color();
  }
  emit({ pos, count = 14, color = 0xffaa33, speed = 3.2, spread = 1.0, life = 0.65, gravity = 3.5 }) {
    if (!pos) return;
    this._tmpColor.set(color);
    for (let k = 0; k < count; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      this.pos[i * 3] = pos.x + (Math.random() - 0.5) * 0.08 * spread;
      this.pos[i * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.08 * spread;
      this.pos[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.08 * spread;
      const a = Math.random() * Math.PI * 2;
      const el = (Math.random() - 0.35) * Math.PI;
      const sp = speed * (0.35 + Math.random() * 0.85);
      this.vel[i * 3] = Math.cos(a) * Math.cos(el) * sp * spread;
      this.vel[i * 3 + 1] = Math.sin(el) * sp + speed * 0.22;
      this.vel[i * 3 + 2] = Math.sin(a) * Math.cos(el) * sp * spread;
      this.col[i * 3] = this._tmpColor.r;
      this.col[i * 3 + 1] = this._tmpColor.g;
      this.col[i * 3 + 2] = this._tmpColor.b;
      this.maxLife[i] = life * (0.65 + Math.random() * 0.6);
      this.life[i] = this.maxLife[i];
      this.grav[i] = gravity;
    }
  }
  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      dirty = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.pos[i * 3 + 1] = -9999;
        continue;
      }
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    if (dirty) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
    }
  }
}

function createHandState(index) {
  return {
    index,
    side: index === 0 ? "right" : "left",
    tracked: false,
    active: false,
    lastSeen: -1e9,
    localPos: new THREE.Vector3(index === 0 ? 0.18 : -0.18, -0.16, -0.58),
    prevLocalPos: new THREE.Vector3(index === 0 ? 0.18 : -0.18, -0.16, -0.58),
    rawTargetPos: new THREE.Vector3(index === 0 ? 0.18 : -0.18, -0.16, -0.58),
    worldPos: new THREE.Vector3(),
    prevWorldPos: new THREE.Vector3(),
    localVel: new THREE.Vector3(),
    worldVel: new THREE.Vector3(),
    speed: 0,
    forward: new THREE.Vector3(0, 0, -1),
    raycaster: new THREE.Raycaster(),
    roll: 0,
    rawRoll: 0,
    pinch: false,
    justPinched: false,
    justReleased: false,
    pinchStrength: 0,
    fist: false,
    justFist: false,
    justReleasedFist: false,
    openPalm: false,
    justOpenPalm: false,
    point: false,
    justPoint: false,
    peace: false,
    justPeace: false,
    action: false,
    justAction: false,
    justReleasedAction: false,
    gesture: "neutral",
    landmarks: null,
    held: null,
    fx: new OneEuro(2.8, 0.03),
    fy: new OneEuro(2.8, 0.03),
    fz: new OneEuro(2.0, 0.02),
    fRoll: new OneEuro(2.2, 0.02),
  };
}

export class VREngine {
  constructor(opts = {}) {
    this.opts = Object.assign(
      {
        id: "vr-game",
        title: "VR Experience",
        icon: "🥽",
        subtitle: "Smartphone VR + Hand Tracking",
        accent: "#00e5ff",
        instructions: [],
        eyeHeight: 1.6,
        fov: 76,
        near: 0.06,
        far: 260,
        numHands: 2,
        ambientPreset: "space",
      },
      opts
    );
    this.THREE = THREE;
    this.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    this.stereo = false;
    this.ipd = parseFloat(localStorage.getItem("vrArcade_ipd") || "0.064");
    this.facingMode = localStorage.getItem("vrArcade_cam") || (this.isMobile ? "environment" : "user");
    this.useCamera = false;
    this.started = false;
    this.paused = false;
    this.time = 0;
    this.fps = 60;
    this.detectHz = 0;
    this.trackerInfo = "off";

    this.sfx = new VRAudio();
    this._setupDOM();
    this._setupRenderer();
    this.gfx = new GraphicsHelper(this.renderer);
    this.particles = new ParticlePool(this.scene, this.gfx);
    this._setupHands3D();
    this._setupVisorHUD();
    this._setupInputs();

    this.interactives = [];
    this.dwellTarget = null;
    this.dwellProgress = 0;
    this._updateCb = null;

    window.__vrEngine = this;
  }

  _setupDOM() {
    document.title = `${this.opts.title} – VR Arcade`;
    const style = document.createElement("style");
    style.textContent = `
      * { margin:0; padding:0; box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
      html, body { width:100%; height:100%; overflow:hidden; background:#05070d; font-family:"Segoe UI",system-ui,sans-serif; color:#fff; user-select:none; touch-action:none; }
      #vrCanvas { position:fixed; inset:0; width:100vw; height:100vh; display:block; }
      #vrVideo { position:fixed; right:12px; bottom:12px; width:136px; height:102px; border-radius:10px; object-fit:cover; border:2px solid rgba(0,229,255,0.6); z-index:8; display:none; pointer-events:none; background:#000; opacity:0.86; }
      #vrStereoDivider { position:fixed; top:0; bottom:0; left:50%; width:2px; transform:translateX(-1px); background:rgba(255,255,255,0.28); z-index:7; display:none; pointer-events:none; }
      #vrLensMask { position:fixed; inset:0; pointer-events:none; z-index:6; display:none; }
      #vrLensMask::before, #vrLensMask::after {
        content:""; position:absolute; top:0; bottom:0; width:50%;
        background:radial-gradient(ellipse 68% 76% at 50% 50%, transparent 68%, rgba(0,0,0,0.72) 100%);
      }
      #vrLensMask::before { left:0; }
      #vrLensMask::after { left:50%; }
      #vrTopBar { position:fixed; top:10px; left:12px; right:12px; display:flex; align-items:center; justify-content:space-between; gap:8px; z-index:9; pointer-events:none; transition:opacity .25s; }
      #vrTopBar.vr-minimal { opacity:0.22; }
      #vrTopBar.vr-minimal:hover { opacity:1; }
      .vr-pill-row { display:flex; align-items:center; gap:6px; flex-wrap:wrap; pointer-events:auto; }
      .vr-pill { background:rgba(8,14,28,0.78); backdrop-filter:blur(8px); color:#e9f4ff; border:1px solid rgba(255,255,255,0.18); border-radius:999px; padding:6px 12px; font:600 12px "Segoe UI",system-ui,sans-serif; cursor:pointer; text-decoration:none; display:inline-flex; align-items:center; gap:5px; transition:background .15s,border-color .15s; }
      .vr-pill:hover { background:rgba(22,36,68,0.92); border-color:${this.opts.accent}; }
      .vr-pill.active { background:${this.opts.accent}; color:#041019; border-color:${this.opts.accent}; font-weight:800; }
      #vrStat { position:fixed; left:12px; bottom:10px; font:600 11px "Segoe UI",monospace; color:rgba(255,255,255,0.5); z-index:8; pointer-events:none; }
      #vrOverlay { position:fixed; inset:0; z-index:20; display:flex; align-items:center; justify-content:center; padding:18px;
        background:radial-gradient(circle at 50% 25%, rgba(0,229,255,0.16), transparent 55%), linear-gradient(160deg,#080d1a 0%,#04060c 100%); overflow-y:auto; }
      .vr-card { max-width:650px; width:100%; background:rgba(13,20,38,0.88); border:1px solid rgba(255,255,255,0.14); border-radius:24px; padding:26px 24px; text-align:center; box-shadow:0 24px 70px rgba(0,0,0,0.65); }
      .vr-icon { font-size:52px; line-height:1.1; margin-bottom:6px; }
      .vr-title { font-size:clamp(26px,5vw,42px); font-weight:900; letter-spacing:1px; color:#fff; text-shadow:0 0 28px ${this.opts.accent}66; }
      .vr-sub { color:#9ec6e6; font-size:15px; margin:6px 0 16px; line-height:1.45; }
      .vr-gestures { display:grid; grid-template-columns:repeat(auto-fit,minmax(175px,1fr)); gap:8px; text-align:left; margin:14px 0 18px; }
      .vr-gitem { background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:9px 11px; font-size:13px; line-height:1.35; }
      .vr-gitem b { color:${this.opts.accent}; display:block; margin-bottom:2px; }
      .vr-btns { display:flex; flex-direction:column; gap:10px; align-items:center; margin-top:8px; }
      .vr-btn-main { width:100%; max-width:440px; padding:14px 22px; border:none; border-radius:999px; font:800 16px "Segoe UI",system-ui,sans-serif; cursor:pointer;
        background:linear-gradient(135deg, ${this.opts.accent}, #2979ff); color:#031018; box-shadow:0 8px 26px ${this.opts.accent}55; transition:transform .12s; }
      .vr-btn-main:hover { transform:scale(1.02); }
      .vr-btn-sec { width:100%; max-width:440px; padding:11px 18px; border-radius:999px; font:700 14px "Segoe UI",system-ui,sans-serif; cursor:pointer;
        background:rgba(255,255,255,0.08); color:#fff; border:1px solid rgba(255,255,255,0.2); }
      .vr-btn-sec:hover { background:rgba(255,255,255,0.15); }
      .vr-btn-txt { background:none; border:none; color:#9ec6e6; text-decoration:underline; cursor:pointer; font-size:13px; margin-top:2px; }
      #vrStatus { margin-top:12px; min-height:20px; font-size:13px; color:#ffd257; }
    `;
    document.head.appendChild(style);

    this.canvas = document.createElement("canvas");
    this.canvas.id = "vrCanvas";
    this.video = document.createElement("video");
    this.video.id = "vrVideo";
    this.video.playsInline = true;
    this.video.muted = true;

    this.divider = document.createElement("div");
    this.divider.id = "vrStereoDivider";
    this.lensMask = document.createElement("div");
    this.lensMask.id = "vrLensMask";
    this.statEl = document.createElement("div");
    this.statEl.id = "vrStat";

    this.topBar = document.createElement("div");
    this.topBar.id = "vrTopBar";
    this.topBar.innerHTML = `
      <div class="vr-pill-row">
        <a class="vr-pill" href="../../index.html">← VR Hub</a>
        <button class="vr-pill" id="vrBtnStereo" title="Toggle Smartphone Split-Screen Stereo VR">🥽 VR Split</button>
        <button class="vr-pill" id="vrBtnCam" title="Toggle or Flip Rear/Front Camera">📷 Cam</button>
        <button class="vr-pill" id="vrBtnRecenter" title="Recenter Gyro / View (R)">🎯 Recenter</button>
      </div>
      <div class="vr-pill-row" id="vrIpdRow" style="display:none">
        <button class="vr-pill" id="vrIpdDec">IPD −</button>
        <span class="vr-pill" id="vrIpdVal">64mm</span>
        <button class="vr-pill" id="vrIpdInc">IPD +</button>
      </div>
    `;

    const gestureCards = (this.opts.instructions || [])
      .map(([k, v]) => `<div class="vr-gitem"><b>${k}</b><span>${v}</span></div>`)
      .join("");

    this.overlay = document.createElement("div");
    this.overlay.id = "vrOverlay";
    this.overlay.innerHTML = `
      <div class="vr-card">
        <div class="vr-icon">${this.opts.icon}</div>
        <div class="vr-title">${this.opts.title}</div>
        <div class="vr-sub">${this.opts.subtitle}</div>
        ${gestureCards ? `<div class="vr-gestures">${gestureCards}</div>` : ""}
        <div class="vr-btns">
          <button class="vr-btn-main" id="vrStartStereo">🥽 Smartphone VR Headset (Split-Screen + Camera Hands)</button>
          <button class="vr-btn-sec" id="vrStartCam3D">✋ Single-Screen 3D + Camera Hand Tracking</button>
          <button class="vr-btn-sec" id="vrStartNoCam">🎮 Play without Camera (Gyro Gaze / Touch / Mouse & Keys)</button>
          <button class="vr-btn-txt" id="vrFlipPre">Camera: ${this.facingMode === "environment" ? "Rear (Headset Outward)" : "Front (Selfie / Webcam)"} — tap to switch</button>
        </div>
        <div id="vrStatus"></div>
      </div>
    `;

    document.body.append(
      this.canvas,
      this.lensMask,
      this.divider,
      this.video,
      this.topBar,
      this.statEl,
      this.overlay
    );

    this.statusEl = this.overlay.querySelector("#vrStatus");
    const flipPre = this.overlay.querySelector("#vrFlipPre");
    flipPre.addEventListener("click", () => {
      this.facingMode = this.facingMode === "environment" ? "user" : "environment";
      localStorage.setItem("vrArcade_cam", this.facingMode);
      flipPre.textContent = `Camera: ${this.facingMode === "environment" ? "Rear (Headset Outward)" : "Front (Selfie / Webcam)"} — tap to switch`;
    });

    this.overlay.querySelector("#vrStartStereo").addEventListener("click", () => this._launch({ stereo: true, camera: true }));
    this.overlay.querySelector("#vrStartCam3D").addEventListener("click", () => this._launch({ stereo: false, camera: true }));
    this.overlay.querySelector("#vrStartNoCam").addEventListener("click", () => this._launch({ stereo: false, camera: false }));

    this.topBar.querySelector("#vrBtnStereo").addEventListener("click", () => this.setStereo(!this.stereo));
    this.topBar.querySelector("#vrBtnRecenter").addEventListener("click", () => this.recenter());
    this.topBar.querySelector("#vrBtnCam").addEventListener("click", () => this.flipCamera());
    this.topBar.querySelector("#vrIpdDec").addEventListener("click", () => this.setIPD(this.ipd - 0.002));
    this.topBar.querySelector("#vrIpdInc").addEventListener("click", () => this.setIPD(this.ipd + 0.002));
  }

  _setupRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.isMobile,
      powerPreference: "high-performance",
      alpha: false,
    });
    const maxDPR = this.isMobile ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDPR));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    this.rig = new THREE.Group();
    this.scene.add(this.rig);

    this.camera = new THREE.PerspectiveCamera(
      this.opts.fov,
      window.innerWidth / window.innerHeight,
      this.opts.near,
      this.opts.far
    );
    this.camera.position.set(0, this.opts.eyeHeight, 0);
    this.rig.add(this.camera);

    this.stereoCam = new THREE.StereoCamera();
    this.stereoCam.aspect = 0.5;
    this.stereoCam.eyeSep = this.ipd;

    window.addEventListener("resize", () => this._onResize());
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setStereo(enable) {
    this.stereo = !!enable;
    this.divider.style.display = this.stereo ? "block" : "none";
    this.lensMask.style.display = this.stereo ? "block" : "none";
    this.topBar.classList.toggle("vr-minimal", this.stereo);
    this.topBar.querySelector("#vrBtnStereo").classList.toggle("active", this.stereo);
    this.topBar.querySelector("#vrIpdRow").style.display = this.stereo ? "flex" : "none";
    // Hide corner PiP video in stereo mode so it never interferes with right-eye lens
    this.video.style.display = this.useCamera && !this.stereo ? "block" : "none";
    if (this.stereo) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      screen.orientation?.lock?.("landscape").catch(() => {});
      navigator.wakeLock?.request?.("screen").catch(() => {});
    }
    this._onResize();
  }

  setIPD(val) {
    this.ipd = THREE.MathUtils.clamp(val, 0.05, 0.078);
    this.stereoCam.eyeSep = this.ipd;
    localStorage.setItem("vrArcade_ipd", this.ipd.toFixed(3));
    const el = this.topBar.querySelector("#vrIpdVal");
    if (el) el.textContent = `${Math.round(this.ipd * 1000)}mm`;
  }

  _setupHands3D() {
    this.hands = [createHandState(0), createHandState(1)];
    this.handMeshes = [];

    const FINGER_CHAINS = [
      [0, 1, 2, 3, 4],
      [0, 5, 6, 7, 8],
      [0, 9, 10, 11, 12],
      [0, 13, 14, 15, 16],
      [0, 17, 18, 19, 20],
    ];

    for (let h = 0; h < 2; h++) {
      const root = new THREE.Group();
      root.visible = false;

      const palmMat = new THREE.MeshStandardMaterial({
        color: h === 0 ? 0x00e5ff : 0xffb300,
        emissive: h === 0 ? 0x0088aa : 0x995500,
        emissiveIntensity: 0.7,
        roughness: 0.25,
        metalness: 0.7,
      });

      // Cyber-glove palm core + wrist ring
      const palm = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 1), palmMat);
      palm.scale.set(1.15, 0.55, 1.25);
      root.add(palm);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.046, 0.0045, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.8 })
      );
      root.add(ring);

      // Aim beam laser whisper
      const beamGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -2.2),
      ]);
      const beam = new THREE.Line(
        beamGeo,
        new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.28 })
      );
      root.add(beam);

      // 21 articulated joint nodes (for real landmark articulation + procedural fallback pose)
      const joints = [];
      const jGeo = new THREE.SphereGeometry(0.009, 8, 6);
      for (let j = 0; j < 21; j++) {
        const jm = new THREE.Mesh(jGeo, palmMat);
        jm.visible = false;
        root.add(jm);
        joints.push(jm);
      }

      const bonePos = new Float32Array(FINGER_CHAINS.length * 4 * 2 * 3);
      const boneGeo = new THREE.BufferGeometry();
      boneGeo.setAttribute("position", new THREE.BufferAttribute(bonePos, 3));
      const bones = new THREE.LineSegments(
        boneGeo,
        new THREE.LineBasicMaterial({ color: 0x99ffff, transparent: true, opacity: 0.85 })
      );
      bones.visible = false;
      root.add(bones);

      this.camera.add(root);
      this.handMeshes.push({ root, palm, palmMat, ring, beam, joints, bones, bonePos, chains: FINGER_CHAINS });
    }
  }

  _setupVisorHUD() {
    // 3D Diegetic Holographic Visor HUD attached to camera so it renders identically in Stereo VR!
    this.hudCanvas = document.createElement("canvas");
    this.hudCanvas.width = 768;
    this.hudCanvas.height = 176;
    this.hudCtx = this.hudCanvas.getContext("2d");
    this.hudTex = new THREE.CanvasTexture(this.hudCanvas);
    this.hudTex.colorSpace = THREE.SRGBColorSpace;
    const hudPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.22),
      new THREE.MeshBasicMaterial({ map: this.hudTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
    );
    hudPlane.position.set(0, 0.46, -1.28);
    hudPlane.renderOrder = 999;
    this.camera.add(hudPlane);
    this.hudPlane = hudPlane;
    this._hudKey = "";

    // 3D Toast popup plane
    this.toastCanvas = document.createElement("canvas");
    this.toastCanvas.width = 640;
    this.toastCanvas.height = 128;
    this.toastCtx = this.toastCanvas.getContext("2d");
    this.toastTex = new THREE.CanvasTexture(this.toastCanvas);
    this.toastTex.colorSpace = THREE.SRGBColorSpace;
    this.toastPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.15),
      new THREE.MeshBasicMaterial({ map: this.toastTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
    );
    this.toastPlane.position.set(0, 0.25, -1.16);
    this.toastPlane.renderOrder = 1000;
    this.toastPlane.visible = false;
    this.camera.add(this.toastPlane);
    this._toastUntil = 0;

    // 3D Center Gaze Reticle + Dwell Ring
    const retGroup = new THREE.Group();
    retGroup.position.set(0, 0, -1.25);
    const dot = new THREE.Mesh(
      new THREE.RingGeometry(0.005, 0.011, 20),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthTest: false })
    );
    dot.renderOrder = 998;
    const dwellGeo = new THREE.RingGeometry(0.017, 0.025, 28, 1, Math.PI / 2, 0.001);
    const dwellMat = new THREE.MeshBasicMaterial({
      color: this.opts.accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    });
    const dwellMesh = new THREE.Mesh(dwellGeo, dwellMat);
    dwellMesh.renderOrder = 998;
    dwellMesh.visible = false;
    retGroup.add(dot, dwellMesh);
    this.camera.add(retGroup);
    this.reticle = { group: retGroup, dot, dwellMesh };
    this.gazeRaycaster = new THREE.Raycaster();
  }

  setHUD(data = {}) {
    const key = JSON.stringify(data);
    if (key === this._hudKey) return;
    this._hudKey = key;
    const g = this.hudCtx;
    const W = 768, H = 176;
    g.clearRect(0, 0, W, H);

    // Sleek translucent visor card
    g.fillStyle = "rgba(6, 14, 28, 0.72)";
    g.strokeStyle = data.alert ? "#ff4d5a" : this.opts.accent;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(12, 10, W - 24, H - 20, 22);
    g.fill();
    g.stroke();

    g.textBaseline = "middle";
    if (data.left) {
      g.font = "800 25px 'Segoe UI', sans-serif";
      g.fillStyle = "#ffffff";
      g.textAlign = "left";
      g.fillText(String(data.left), 32, 52, 225);
    }
    if (data.center) {
      g.font = "900 27px 'Segoe UI', sans-serif";
      g.fillStyle = data.alert ? "#ff6470" : this.opts.accent;
      g.textAlign = "center";
      g.fillText(String(data.center), W / 2, 52, 240);
    }
    if (data.right) {
      g.font = "800 24px 'Segoe UI', sans-serif";
      g.fillStyle = "#ffd966";
      g.textAlign = "right";
      g.fillText(String(data.right), W - 32, 52, 225);
    }
    if (data.sub) {
      g.font = "600 20px 'Segoe UI', sans-serif";
      g.fillStyle = "#b5d6f6";
      g.textAlign = "center";
      g.fillText(String(data.sub), W / 2, data.bar !== undefined ? 96 : 114, W - 76);
    }
    if (data.bar !== undefined) {
      const bx = 42, by = 124, bw = W - 84, bh = 20;
      g.fillStyle = "rgba(255,255,255,0.14)";
      g.beginPath(); g.roundRect(bx, by, bw, bh, 10); g.fill();
      const pct = THREE.MathUtils.clamp(data.bar, 0, 1);
      g.fillStyle = data.barColor || this.opts.accent;
      if (pct > 0.005) {
        g.beginPath(); g.roundRect(bx, by, bw * pct, bh, 10); g.fill();
      }
      if (data.barLabel) {
        g.font = "700 15px 'Segoe UI', sans-serif";
        g.fillStyle = "#ffffff";
        g.textAlign = "center";
        g.fillText(data.barLabel, W / 2, by + bh / 2 + 1);
      }
    }
    this.hudTex.needsUpdate = true;
  }

  toast(msg, color = "#ffffff", dur = 1.6) {
    const g = this.toastCtx;
    g.clearRect(0, 0, 640, 128);
    g.fillStyle = "rgba(5, 10, 22, 0.82)";
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.beginPath(); g.roundRect(14, 16, 612, 96, 24); g.fill(); g.stroke();
    g.font = "900 34px 'Segoe UI', sans-serif";
    g.fillStyle = color;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(msg), 320, 65);
    this.toastTex.needsUpdate = true;
    this.toastPlane.visible = true;
    this._toastUntil = performance.now() + dur * 1000;
  }

  vibrate(pattern = 25) {
    try { navigator.vibrate?.(pattern); } catch (_) {}
  }

  getBest(suffix = "") {
    return parseFloat(localStorage.getItem(`vrArcade_best_${this.opts.id}${suffix}`) || "0");
  }

  saveBest(val, suffix = "", higherIsBetter = true) {
    const k = `vrArcade_best_${this.opts.id}${suffix}`;
    const cur = localStorage.getItem(k);
    if (cur === null || (higherIsBetter ? val > parseFloat(cur) : val < parseFloat(cur))) {
      localStorage.setItem(k, String(val));
      return true;
    }
    return false;
  }

  _setupInputs() {
    // Head orientation: Gyroscope quaternion + Mouse/Touch drag yaw/pitch
    this.yaw = 0;
    this.pitch = 0;
    this.gyroEnabled = false;
    this.gyroRawQuat = new THREE.Quaternion();
    this.gyroYawOffset = 0;
    this._needGyroCalib = true;

    this.mouse = {
      nx: 0.22,
      ny: -0.15,
      nz: -0.6,
      downL: false,
      downR: false,
      roll: 0,
      looking: false,
      lastX: 0,
      lastY: 0,
    };
    this.keys = {};

    // Gyroscope handler (standard Three.js Z-X'-Y'' DeviceOrientation math, gimbal-lock free)
    const zee = new THREE.Vector3(0, 0, 1);
    const euler = new THREE.Euler();
    const q0 = new THREE.Quaternion();
    const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));

    window.addEventListener("deviceorientation", (e) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return;
      const alpha = THREE.MathUtils.degToRad(e.alpha);
      const beta = THREE.MathUtils.degToRad(e.beta);
      const gamma = THREE.MathUtils.degToRad(e.gamma);
      const orientAngle = THREE.MathUtils.degToRad(screen.orientation?.angle || window.orientation || 0);
      euler.set(beta, alpha, -gamma, "YXZ");
      this.gyroRawQuat.setFromEuler(euler);
      this.gyroRawQuat.multiply(q1);
      this.gyroRawQuat.multiply(q0.setFromAxisAngle(zee, -orientAngle));
      this.gyroEnabled = true;
      if (this._needGyroCalib) {
        this._calibrateGyro();
        this._needGyroCalib = false;
      }
    });

    // Pointer / Touch controls
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    this.canvas.addEventListener("pointerdown", (e) => {
      this.sfx.init();
      this.mouse.lastX = e.clientX;
      this.mouse.lastY = e.clientY;
      if (e.button === 2 || e.button === 1) {
        this.mouse.downR = true;
        this.mouse.looking = true;
      } else {
        this.mouse.downL = true;
        if (e.pointerType === "touch") {
          this.mouse.looking = !this.gyroEnabled;
        }
      }
      this._updateMouseNorm(e);
    });

    window.addEventListener("pointermove", (e) => {
      const dx = e.clientX - this.mouse.lastX;
      const dy = e.clientY - this.mouse.lastY;
      this.mouse.lastX = e.clientX;
      this.mouse.lastY = e.clientY;

      if (document.pointerLockElement === this.canvas || this.mouse.looking || (this.mouse.downL && this.keys.AltLeft)) {
        this.yaw -= dx * 0.0032;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0032, -1.42, 1.42);
      }
      this._updateMouseNorm(e);
    });

    window.addEventListener("pointerup", (e) => {
      if (e.button === 2 || e.button === 1) {
        this.mouse.downR = false;
        this.mouse.looking = false;
      } else {
        this.mouse.downL = false;
        if (e.pointerType === "touch") this.mouse.looking = false;
      }
    });

    window.addEventListener("wheel", (e) => {
      this.mouse.roll = THREE.MathUtils.clamp(this.mouse.roll + e.deltaY * 0.0025, -Math.PI, Math.PI);
    }, { passive: true });

    window.addEventListener("keydown", (e) => {
      this.keys[e.code] = true;
      if (e.code === "KeyR") this.recenter();
      if (e.code === "KeyV") this.setStereo(!this.stereo);
    });
    window.addEventListener("keyup", (e) => {
      this.keys[e.code] = false;
    });
  }

  _updateMouseNorm(e) {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    // In stereo split-screen, allow mouse inside either half
    let nx = (e.clientX / w) * 2 - 1;
    if (this.stereo) {
      nx = e.clientX < w * 0.5 ? (e.clientX / (w * 0.5)) * 2 - 1 : ((e.clientX - w * 0.5) / (w * 0.5)) * 2 - 1;
    }
    const ny = -((e.clientY / h) * 2 - 1);
    this.mouse.nx = THREE.MathUtils.clamp(nx, -1, 1) * 0.52;
    this.mouse.ny = THREE.MathUtils.clamp(ny, -1, 1) * 0.38;
  }

  _calibrateGyro() {
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.gyroRawQuat);
    this.gyroYawOffset = Math.atan2(-fwd.x, -fwd.z);
  }

  recenter() {
    if (this.gyroEnabled) this._calibrateGyro();
    this.yaw = 0;
    this.pitch = 0;
    this.mouse.roll = 0;
    this.toast("VIEW RECENTERED 🎯", this.opts.accent, 1.0);
  }

  async _requestGyroPermission() {
    try {
      if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        await DeviceOrientationEvent.requestPermission();
      }
    } catch (_) {}
  }

  async _setupCameraStream() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.statusEl.textContent = `Opening ${this.facingMode === "environment" ? "rear" : "front"} camera...`;
    const constraints = {
      audio: false,
      video: {
        facingMode: { ideal: this.facingMode },
        width: { ideal: 480 },
        height: { ideal: 360 },
        frameRate: { ideal: 30, max: 60 },
      },
    };
    this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.video.srcObject = this.stream;
    this.video.style.transform = this.facingMode === "user" ? "scaleX(-1)" : "none";
    await new Promise((res) => {
      this.video.onloadedmetadata = res;
    });
    await this.video.play();
  }

  async _setupHandTracker() {
    if (this.worker || this.mainLandmarker) return;
    this.statusEl.textContent = "Initializing 3D Hand-Tracking AI...";
    const bundleUrl = LIB_URL + "vision_bundle.mjs";
    const wasmUrl = LIB_URL + "wasm";
    const modelUrl = LIB_URL + "hand_landmarker.task";

    this._workerBusy = false;
    this._workerSentAt = 0;
    this._lastVideoTime = -1;
    this._detectCounter = 0;

    try {
      if (!window.Worker || !window.createImageBitmap || !window.OffscreenCanvas) {
        throw new Error("Worker unavailable");
      }
      this.worker = await new Promise((resolve, reject) => {
        const w = new Worker(ENGINE_URL + "hand-worker.js");
        const timer = setTimeout(() => {
          w.terminate();
          reject(new Error("Worker timeout"));
        }, 20000);
        w.onmessage = (ev) => {
          const m = ev.data;
          if (m.type === "ready") {
            clearTimeout(timer);
            this.trackerInfo = `worker/${m.delegate}`;
            w.onmessage = (e2) => {
              if (e2.data.type === "result") {
                this._workerBusy = false;
                this._onDetectedHands(e2.data.hands, performance.now());
              }
            };
            resolve(w);
          } else if (m.type === "error") {
            clearTimeout(timer);
            w.terminate();
            reject(new Error(m.message));
          }
        };
        w.onerror = (err) => {
          clearTimeout(timer);
          w.terminate();
          reject(err);
        };
        w.postMessage({
          type: "init",
          bundleUrl,
          wasmUrl,
          modelUrl,
          numHands: this.opts.numHands,
        });
      });
    } catch (err) {
      console.warn("Falling back to main-thread hand tracking:", err);
      const { FilesetResolver, HandLandmarker } = await import(bundleUrl);
      const vision = await FilesetResolver.forVisionTasks(wasmUrl);
      const opts = (delegate) => ({
        baseOptions: { modelAssetPath: modelUrl, delegate },
        runningMode: "VIDEO",
        numHands: this.opts.numHands,
        minHandDetectionConfidence: 0.35,
        minHandPresenceConfidence: 0.35,
        minTrackingConfidence: 0.3,
      });
      try {
        this.mainLandmarker = await HandLandmarker.createFromOptions(vision, opts("GPU"));
        this.trackerInfo = "main/GPU";
      } catch (_) {
        this.mainLandmarker = await HandLandmarker.createFromOptions(vision, opts("CPU"));
        this.trackerInfo = "main/CPU";
      }
    }

    if (this.video.requestVideoFrameCallback) {
      const pump = () => {
        if (this.useCamera && this.worker) this._pumpWorker();
        this.video.requestVideoFrameCallback(pump);
      };
      this.video.requestVideoFrameCallback(pump);
    }
  }

  _pumpWorker() {
    if (!this.worker || !this.useCamera) return;
    const now = performance.now();
    if (this._workerBusy && now - this._workerSentAt > 2500) this._workerBusy = false;
    if (this._workerBusy || this.video.readyState < 2 || this.video.currentTime === this._lastVideoTime) return;
    this._lastVideoTime = this.video.currentTime;
    this._workerBusy = true;
    this._workerSentAt = now;
    createImageBitmap(this.video).then(
      (bmp) => this.worker.postMessage({ type: "frame", bitmap: bmp, ts: now }, [bmp]),
      () => { this._workerBusy = false; }
    );
  }

  _pollMainTracker(now) {
    if (!this.mainLandmarker || !this.useCamera || this.video.readyState < 2) return;
    if (this.video.currentTime === this._lastVideoTime) return;
    this._lastVideoTime = this.video.currentTime;
    const res = this.mainLandmarker.detectForVideo(this.video, now);
    const hands = (res.landmarks || []).map((lm, i) => {
      const pts = new Float32Array(63);
      for (let j = 0; j < 21; j++) {
        pts[j * 3] = lm[j].x;
        pts[j * 3 + 1] = lm[j].y;
        pts[j * 3 + 2] = lm[j].z || 0;
      }
      return {
        label: res.handednesses?.[i]?.[0]?.categoryName || (i === 0 ? "Right" : "Left"),
        pts,
      };
    });
    this._onDetectedHands(hands, now);
  }

  async flipCamera() {
    this.sfx.init();
    this.sfx.click();
    if (!this.useCamera) {
      try {
        await this._setupCameraStream();
        await this._setupHandTracker();
        this.useCamera = true;
        this.video.style.display = this.stereo ? "none" : "block";
        this.topBar.querySelector("#vrBtnCam").classList.add("active");
        this.toast(`CAMERA ON (${this.facingMode === "environment" ? "REAR" : "FRONT"})`, "#4cff9a");
      } catch (err) {
        this.toast("CAMERA UNAVAILABLE", "#ff5c6c");
      }
      return;
    }
    this.facingMode = this.facingMode === "environment" ? "user" : "environment";
    localStorage.setItem("vrArcade_cam", this.facingMode);
    try {
      await this._setupCameraStream();
      this.toast(`SWITCHED TO ${this.facingMode === "environment" ? "REAR" : "FRONT"} CAM`, this.opts.accent);
    } catch (_) {
      this.toast("COULD NOT SWITCH CAMERA", "#ff5c6c");
    }
  }

  _onDetectedHands(rawHands, now) {
    this._detectCounter++;
    const mirror = this.facingMode === "user";

    for (let idx = 0; idx < rawHands.length && idx < 2; idx++) {
      const rh = rawHands[idx];
      // Assign slot 0 to first/right hand, slot 1 to second/left hand
      const slot = rawHands.length === 1 ? 0 : idx;
      const h = this.hands[slot];
      const p = rh.pts;

      const lx = (i) => (mirror ? 1 - p[i * 3] : p[i * 3]);
      const ly = (i) => p[i * 3 + 1];
      const lz = (i) => p[i * 3 + 2];

      // Palm center (wrist 0, index MCP 5, middle MCP 9, pinky MCP 17)
      const cx = (lx(0) + lx(5) + lx(9) + lx(17)) * 0.25;
      const cy = (ly(0) + ly(5) + ly(9) + ly(17)) * 0.25;
      const palmLen = Math.hypot(lx(9) - lx(0), ly(9) - ly(0)) || 0.15;

      // Map normalized image coords -> 3D camera-local view space
      const tx = THREE.MathUtils.clamp((cx - 0.5) * 1.15, -0.62, 0.62);
      const ty = THREE.MathUtils.clamp((0.5 - cy) * 0.88, -0.48, 0.48);
      const tz = THREE.MathUtils.clamp(-0.88 + (palmLen - 0.12) * 1.85, -0.98, -0.34);

      h.rawTargetPos.set(tx, ty, tz);
      h.landmarks = p;
      h.tracked = true;
      h.lastSeen = now;

      // Wrist roll angle from index MCP (5) to pinky MCP (17)
      h.rawRoll = Math.atan2(ly(17) - ly(5), lx(17) - lx(5));

      // Scale-invariant gesture classification
      const dist = (a, b) => Math.hypot(lx(a) - lx(b), ly(a) - ly(b), (lz(a) - lz(b)) * 0.5);
      const pinchDist = dist(4, 8) / palmLen;
      const extIndex = dist(8, 0) / palmLen > 1.52;
      const extMid = dist(12, 0) / palmLen > 1.52;
      const extRing = dist(16, 0) / palmLen > 1.44;
      const extPinky = dist(20, 0) / palmLen > 1.36;
      const extCount = (extIndex ? 1 : 0) + (extMid ? 1 : 0) + (extRing ? 1 : 0) + (extPinky ? 1 : 0);

      h._rawPinchStrength = THREE.MathUtils.clamp(1.35 - pinchDist * 2.3, 0, 1);
      h._rawPinch = pinchDist < 0.46;
      h._rawFist = extCount === 0 && !h._rawPinch;
      h._rawPoint = extIndex && !extMid && !extRing && !extPinky && !h._rawPinch;
      h._rawPeace = extIndex && extMid && !extRing && !extPinky && !h._rawPinch;
      h._rawOpen = extCount >= 3 && !h._rawPinch;
    }
  }

  async _launch({ stereo, camera }) {
    this.sfx.init();
    this.sfx.click();
    await this._requestGyroPermission();

    if (camera) {
      try {
        this.overlay.querySelectorAll("button").forEach((b) => (b.disabled = true));
        await this._setupCameraStream();
        await this._setupHandTracker();
        this.useCamera = true;
        this.topBar.querySelector("#vrBtnCam").classList.add("active");
      } catch (err) {
        console.warn("Camera unavailable, continuing with Gaze/Mouse fallback:", err);
        this.statusEl.textContent = `Camera unavailable (${err.message || err}) — launching with Gaze/Mouse controls...`;
        this.useCamera = false;
      }
    }

    this.overlay.style.display = "none";
    this.setStereo(stereo);
    this.sfx.startAmbient(this.opts.ambientPreset);
    if (!this.started) {
      this.started = true;
      this._lastFrame = performance.now();
      this._fpsTimer = this._lastFrame;
      this._fpsCount = 0;
      requestAnimationFrame((t) => this._loop(t));
    }
  }

  // Headless test / instant programmatic start helper
  quickStart(opts = { stereo: false, camera: false }) {
    return this._launch(opts);
  }

  registerInteractive(obj, config = {}) {
    const entry = Object.assign(
      {
        obj,
        label: "",
        radius: 0.45,
        dwell: true,
        dwellTime: 0.85,
        onActivate: null,
        onHover: null,
      },
      config
    );
    this.interactives.push(entry);
    return entry;
  }

  unregisterInteractive(obj) {
    this.interactives = this.interactives.filter((e) => e.obj !== obj);
  }

  clearInteractives() {
    this.interactives.length = 0;
  }

  get primaryHand() {
    return this.hands[0];
  }

  _updateHead(dt) {
    // Keyboard look / wrist twist support
    const lookSpeed = 1.65;
    if (this.keys.ArrowLeft) this.yaw += lookSpeed * dt;
    if (this.keys.ArrowRight) this.yaw -= lookSpeed * dt;
    if (this.keys.ArrowUp) this.pitch = THREE.MathUtils.clamp(this.pitch + lookSpeed * dt, -1.4, 1.4);
    if (this.keys.ArrowDown) this.pitch = THREE.MathUtils.clamp(this.pitch - lookSpeed * dt, -1.4, 1.4);
    if (this.keys.KeyQ) this.mouse.roll -= 2.4 * dt;
    if (this.keys.KeyE) this.mouse.roll += 2.4 * dt;

    if (this.gyroEnabled) {
      const offsetQ = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        -this.gyroYawOffset + this.yaw
      );
      this.camera.quaternion.copy(offsetQ).multiply(this.gyroRawQuat);
    } else {
      this.camera.rotation.order = "YXZ";
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      this.camera.rotation.z = 0;
    }
    this.rig.updateMatrixWorld(true);
  }

  _updateHands(dt, now) {
    if (this.useCamera) {
      if (this.worker) this._pumpWorker();
      else this._pollMainTracker(now);
    }

    const mirror = this.facingMode === "user";

    for (let i = 0; i < 2; i++) {
      const h = this.hands[i];
      const hm = this.handMeshes[i];
      const cameraSeen = this.useCamera && now - h.lastSeen < 420;
      h.tracked = cameraSeen;

      const prevPinch = h.pinch;
      const prevFist = h.fist;
      const prevOpen = h.openPalm;
      const prevPoint = h.point;
      const prevPeace = h.peace;
      const prevAction = h.action;

      h.prevLocalPos.copy(h.localPos);
      h.prevWorldPos.copy(h.worldPos);

      if (cameraSeen) {
        h.active = true;
        h.localPos.set(
          h.fx.filter(h.rawTargetPos.x, dt),
          h.fy.filter(h.rawTargetPos.y, dt),
          h.fz.filter(h.rawTargetPos.z, dt)
        );
        h.roll = h.fRoll.filter(h.rawRoll, dt);
        h.pinch = !!h._rawPinch;
        h.pinchStrength = h._rawPinchStrength || (h.pinch ? 1 : 0);
        h.fist = !!h._rawFist;
        h.openPalm = !!h._rawOpen;
        h.point = !!h._rawPoint;
        h.peace = !!h._rawPeace;
      } else if (i === 0) {
        // Universal fallback on Primary Hand: Mouse / Touch / VR Gaze-Tap
        h.active = true;
        const tx = this.stereo && this.gyroEnabled ? 0.0 : this.mouse.nx;
        const ty = this.stereo && this.gyroEnabled ? -0.1 : this.mouse.ny;
        const tz = this.keys.ShiftLeft ? -0.78 : -0.58;
        h.localPos.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 18));
        h.roll = this.mouse.roll;
        h.pinch = this.mouse.downL || !!this.keys.KeyF;
        h.pinchStrength = h.pinch ? 1 : 0;
        h.fist = this.mouse.downR || !!this.keys.KeyG;
        h.openPalm = !!this.keys.Space;
        h.point = !!this.keys.Digit1;
        h.peace = !!this.keys.Digit2;
      } else {
        // Secondary hand keyboard assist (Z/X or two-hand combos)
        const secActive = !!(this.keys.KeyZ || this.keys.KeyX || this.keys.ShiftRight);
        h.active = secActive;
        if (secActive) {
          h.localPos.lerp(new THREE.Vector3(-this.mouse.nx, this.mouse.ny, -0.58), Math.min(1, dt * 14));
          h.pinch = !!this.keys.KeyZ;
          h.fist = !!this.keys.KeyX;
          h.openPalm = !!this.keys.ShiftRight;
          h.point = false;
          h.peace = false;
        } else {
          h.pinch = h.fist = h.openPalm = h.point = h.peace = false;
        }
      }

      h.action = h.pinch || h.fist;
      h.justPinched = h.pinch && !prevPinch;
      h.justReleased = !h.pinch && prevPinch;
      h.justFist = h.fist && !prevFist;
      h.justReleasedFist = !h.fist && prevFist;
      h.justOpenPalm = h.openPalm && !prevOpen;
      h.justPoint = h.point && !prevPoint;
      h.justPeace = h.peace && !prevPeace;
      h.justAction = h.action && !prevAction;
      h.justReleasedAction = !h.action && prevAction;

      h.gesture = h.pinch
        ? "pinch"
        : h.fist
        ? "fist"
        : h.peace
        ? "peace"
        : h.point
        ? "point"
        : h.openPalm
        ? "open"
        : "neutral";

      // Velocities & world transform
      const invDt = 1 / Math.max(0.004, dt);
      h.localVel.copy(h.localPos).sub(h.prevLocalPos).multiplyScalar(invDt);

      hm.root.visible = h.active;
      hm.root.position.copy(h.localPos);
      hm.root.rotation.set(0, 0, -h.roll);
      hm.root.updateMatrixWorld(true);

      h.worldPos.copy(h.localPos).applyMatrix4(this.camera.matrixWorld);
      if (h.prevWorldPos.lengthSq() === 0) h.prevWorldPos.copy(h.worldPos);
      h.worldVel.copy(h.worldPos).sub(h.prevWorldPos).multiplyScalar(invDt);
      h.speed = h.localVel.length();

      // Aim ray from eye slightly below camera through hand out into the 3D world
      const eyeOrigin = new THREE.Vector3(h.localPos.x * 0.25, h.localPos.y * 0.25 - 0.04, 0.05).applyMatrix4(
        this.camera.matrixWorld
      );
      h.forward.copy(h.worldPos).sub(eyeOrigin).normalize();
      h.raycaster.camera = this.camera;
      h.raycaster.set(eyeOrigin, h.forward);

      // Update 3D hand visual styling & articulated finger skeleton
      const colHex =
        h.gesture === "pinch"
          ? 0x38ef7d
          : h.gesture === "fist"
          ? 0xff9100
          : h.gesture === "point"
          ? 0xff4081
          : h.gesture === "peace"
          ? 0xb388ff
          : h.gesture === "open"
          ? 0x00e5ff
          : i === 0
          ? 0x00e5ff
          : 0xffca28;
      hm.palmMat.color.setHex(colHex);
      hm.palmMat.emissive.setHex(colHex);
      hm.ring.material.color.setHex(colHex);
      hm.beam.material.color.setHex(colHex);
      const s = h.action ? 0.82 : h.openPalm ? 1.18 : 1.0;
      hm.palm.scale.set(1.15 * s, 0.55 * s, 1.25 * s);

      if (cameraSeen && h.landmarks) {
        const p = h.landmarks;
        const lx = (k) => (mirror ? 1 - p[k * 3] : p[k * 3]);
        const ly = (k) => p[k * 3 + 1];
        const lz = (k) => p[k * 3 + 2];
        const cx = (lx(0) + lx(5) + lx(9) + lx(17)) * 0.25;
        const cy = (ly(0) + ly(5) + ly(9) + ly(17)) * 0.25;
        for (let j = 0; j < 21; j++) {
          const jm = hm.joints[j];
          jm.visible = true;
          jm.position.set((lx(j) - cx) * 0.55, (cy - ly(j)) * 0.55, -lz(j) * 0.45);
        }
        let ptr = 0;
        for (const chain of hm.chains) {
          for (let sIdx = 0; sIdx < 4; sIdx++) {
            const a = hm.joints[chain[sIdx]].position;
            const b = hm.joints[chain[sIdx + 1]].position;
            hm.bonePos[ptr++] = a.x; hm.bonePos[ptr++] = a.y; hm.bonePos[ptr++] = a.z;
            hm.bonePos[ptr++] = b.x; hm.bonePos[ptr++] = b.y; hm.bonePos[ptr++] = b.z;
          }
        }
        hm.bones.geometry.attributes.position.needsUpdate = true;
        hm.bones.visible = true;
      } else {
        for (let j = 0; j < 21; j++) hm.joints[j].visible = false;
        hm.bones.visible = false;
      }
    }
  }

  _updateInteractives(dt) {
    if (!this.interactives.length) {
      this.reticle.dwellMesh.visible = false;
      return;
    }

    // 1. Hand proximity or hand raycast activation
    const tmpPos = new THREE.Vector3();
    for (const h of this.hands) {
      if (!h.active || !h.justAction) continue;
      let best = null;
      let bestScore = Infinity;
      for (const item of this.interactives) {
        if (!item.obj.visible) continue;
        item.obj.getWorldPosition(tmpPos);
        const d = tmpPos.distanceTo(h.worldPos);
        if (d < item.radius && d < bestScore) {
          best = item;
          bestScore = d;
        }
      }
      if (!best) {
        const meshes = this.interactives.filter((e) => e.obj.visible).map((e) => e.obj);
        const hits = h.raycaster.intersectObjects(meshes, true);
        if (hits.length) {
          const hitObj = hits[0].object;
          best = this.interactives.find((e) => e.obj === hitObj || e.obj.getObjectById(hitObj.id));
        }
      }
      if (best && best.onActivate) {
        this.vibrate(25);
        best.onActivate(h, best.obj);
      }
    }

    // 2. Center Gaze Reticle Dwell (ensures closed-front smartphone VR headsets work hands-free!)
    const camOrigin = new THREE.Vector3().setFromMatrixPosition(this.camera.matrixWorld);
    const camDir = new THREE.Vector3(0, 0, -1).transformDirection(this.camera.matrixWorld);
    this.gazeRaycaster.camera = this.camera;
    this.gazeRaycaster.set(camOrigin, camDir);
    const activeEntries = this.interactives.filter((e) => e.dwell && e.obj.visible);
    const hits = this.gazeRaycaster.intersectObjects(
      activeEntries.map((e) => e.obj),
      true
    );

    let gazed = null;
    if (hits.length) {
      const ho = hits[0].object;
      gazed = activeEntries.find((e) => e.obj === ho || e.obj.getObjectById(ho.id));
    }

    if (gazed) {
      if (gazed.onHover) gazed.onHover(gazed.obj);
      if (this.dwellTarget !== gazed) {
        this.dwellTarget = gazed;
        this.dwellProgress = 0;
      }
      this.dwellProgress += dt / Math.max(0.3, gazed.dwellTime);
      this.reticle.dwellMesh.visible = true;
      this.reticle.dwellMesh.geometry.dispose();
      this.reticle.dwellMesh.geometry = new THREE.RingGeometry(
        0.017,
        0.026,
        28,
        1,
        Math.PI / 2,
        Math.min(1, this.dwellProgress) * Math.PI * 2
      );
      if (this.dwellProgress >= 1) {
        this.dwellProgress = 0;
        this.dwellTarget = null;
        this.vibrate(30);
        if (gazed.onActivate) gazed.onActivate(this.primaryHand, gazed.obj);
      }
    } else {
      this.dwellTarget = null;
      this.dwellProgress = 0;
      this.reticle.dwellMesh.visible = false;
    }
  }

  start(updateFn) {
    this._updateCb = updateFn;
    return this;
  }

  _renderScene() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!this.stereo) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Smartphone Cardboard Side-by-Side Stereo Split-Screen Rendering
    this.scene.updateMatrixWorld();
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.stereoCam.eyeSep = this.ipd;
    this.stereoCam.update(this.camera);

    const halfW = Math.floor(w * 0.5);
    this.renderer.setScissorTest(true);

    // Left Eye
    this.renderer.setScissor(0, 0, halfW, h);
    this.renderer.setViewport(0, 0, halfW, h);
    this.renderer.render(this.scene, this.stereoCam.cameraL);

    // Right Eye
    this.renderer.setScissor(halfW, 0, w - halfW, h);
    this.renderer.setViewport(halfW, 0, w - halfW, h);
    this.renderer.render(this.scene, this.stereoCam.cameraR);

    this.renderer.setScissorTest(false);
  }

  _loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastFrame) / 1000));
    this._lastFrame = now;
    this.time += dt;

    if (this.toastPlane.visible && now > this._toastUntil) {
      this.toastPlane.visible = false;
    }

    this._updateHead(dt);
    this._updateHands(dt, now);
    this._updateInteractives(dt);

    if (this._updateCb && !this.paused) {
      this._updateCb(dt, this.time, this);
    }

    this.particles.update(dt);
    this._renderScene();

    this._fpsCount++;
    if (now - this._fpsTimer >= 1000) {
      this.fps = this._fpsCount;
      this.detectHz = this._detectCounter || 0;
      this._fpsCount = 0;
      this._detectCounter = 0;
      this._fpsTimer = now;
      this.statEl.textContent =
        `${this.fps} FPS` +
        (this.stereo ? " • VR STEREO" : "") +
        (this.gyroEnabled ? " • GYRO" : "") +
        (this.useCamera ? ` • HANDS ${this.detectHz}Hz (${this.trackerInfo})` : "");
    }

    requestAnimationFrame((t) => this._loop(t));
  }
}

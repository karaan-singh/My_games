#!/usr/bin/env python3
"""
IRON MAN: REPULSOR DEFENSE (OpenCV + MediaPipe Hand Tracking)
-------------------------------------------------------------
- CLOSED HAND (Fist) -> Repulsor LOCKED / SAFE (will NOT shoot; charges Arc Reactor)
- OPEN HAND   (Palm) -> Repulsor FIRES glowing Arc-Reactor plasma beams to blast zombies!
- Supports up to 2 hands simultaneously (Dual Mark-85 Gauntlets + Unibeam Overdrive!)
"""

import math
import os
import queue
import random
import sys
import threading
import time
from dataclasses import dataclass, field

import cv2
import mediapipe as mp
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(HERE, "hand_landmarker.task")

WIN_NAME = "IRON MAN: REPULSOR DEFENSE (OpenCV + MediaPipe)"
W, H = 1280, 720

# MediaPipe 21-landmark hand bone connections
HAND_CONNECTIONS = [
    (0, 1), (1, 2), (2, 3), (3, 4),
    (0, 5), (5, 6), (6, 7), (7, 8),
    (5, 9), (9, 10), (10, 11), (11, 12),
    (9, 13), (13, 14), (14, 15), (15, 16),
    (13, 17), (17, 18), (18, 19), (19, 20),
    (0, 17),
]


# ============================================================================
# Non-Blocking Procedural Repulsor Sound Synthesizer (sounddevice + numpy)
# ============================================================================
class RepulsorAudio:
    def __init__(self):
        self.q: "queue.Queue[np.ndarray]" = queue.Queue(maxsize=16)
        self.sr = 22050
        self.enabled = False
        self.sounds: dict[str, np.ndarray] = {}
        try:
            import sounddevice as sd
            self.sd = sd
            self._build_sounds()
            self.enabled = True
            t = threading.Thread(target=self._worker, daemon=True)
            t.start()
        except Exception:
            self.enabled = False

    def _build_sounds(self):
        sr = self.sr

        # Iconic Iron Man Repulsor Blast: fast high-frequency turbine whine + punchy plasma thump
        t = np.linspace(0, 0.22, int(sr * 0.22), endpoint=False)
        whine = np.sin(2 * np.pi * (420 + 1800 * (1 - np.exp(-t * 24))) * t) * np.exp(-t * 11)
        thump = np.sin(2 * np.pi * (170 * np.exp(-t * 14)) * t) * np.exp(-t * 9)
        noise = np.random.uniform(-1, 1, len(t)) * np.exp(-t * 18) * 0.35
        self.sounds["repulsor"] = ((whine * 0.35 + thump * 0.55 + noise) * 0.38).astype(np.float32)

        # Heavy Unibeam / Charged Shot
        t2 = np.linspace(0, 0.36, int(sr * 0.36), endpoint=False)
        uni = (
            np.sin(2 * np.pi * (110 * np.exp(-t2 * 6)) * t2) * 0.6
            + np.sin(2 * np.pi * (880 * np.exp(-t2 * 4)) * t2) * 0.3
            + np.random.uniform(-1, 1, len(t2)) * np.exp(-t2 * 10) * 0.35
        ) * np.exp(-t2 * 5)
        self.sounds["unibeam"] = (uni * 0.45).astype(np.float32)

        # Zombie vaporized / splat
        t3 = np.linspace(0, 0.18, int(sr * 0.18), endpoint=False)
        kill = (
            np.sin(2 * np.pi * (240 * np.exp(-t3 * 12)) * t3) * 0.5
            + np.random.uniform(-1, 1, len(t3)) * np.exp(-t3 * 14) * 0.45
        )
        self.sounds["kill"] = (kill * 0.32).astype(np.float32)

        # Suit hit warning
        t4 = np.linspace(0, 0.24, int(sr * 0.24), endpoint=False)
        hit = np.sign(np.sin(2 * np.pi * 145 * t4)) * np.exp(-t4 * 9)
        self.sounds["damage"] = (hit * 0.25).astype(np.float32)

        # Wave clear fanfare
        t5 = np.linspace(0, 0.35, int(sr * 0.35), endpoint=False)
        wave = (
            np.sin(2 * np.pi * 523 * t5) * (t5 < 0.12)
            + np.sin(2 * np.pi * 659 * t5) * ((t5 >= 0.12) & (t5 < 0.23))
            + np.sin(2 * np.pi * 784 * t5) * (t5 >= 0.23)
        ) * np.exp(-t5 * 3.5)
        self.sounds["wave"] = (wave * 0.25).astype(np.float32)

    def _worker(self):
        while True:
            buf = self.q.get()
            try:
                self.sd.play(buf, self.sr, blocking=True)
            except Exception:
                pass

    def play(self, name: str):
        if not self.enabled or name not in self.sounds:
            return
        if self.q.qsize() < 3:
            try:
                self.q.put_nowait(self.sounds[name])
            except queue.Full:
                pass


# ============================================================================
# Low-Latency Background Webcam Reader
# ============================================================================
class CameraStream:
    def __init__(self, index: int = 0):
        self.cap = None
        self.frame = None
        self.ok = False
        self.running = True
        self.lock = threading.Lock()

        for backend in (cv2.CAP_DSHOW, cv2.CAP_ANY):
            cap = cv2.VideoCapture(index, backend)
            if cap is not None and cap.isOpened():
                cap.set(cv2.CAP_PROP_FRAME_WIDTH, W)
                cap.set(cv2.CAP_PROP_FRAME_HEIGHT, H)
                cap.set(cv2.CAP_PROP_FPS, 60)
                ret, frm = cap.read()
                if ret and frm is not None:
                    self.cap = cap
                    self.frame = frm
                    self.ok = True
                    break
                cap.release()

        if self.ok:
            threading.Thread(target=self._loop, daemon=True).start()

    def _loop(self):
        while self.running and self.cap is not None:
            ret, frm = self.cap.read()
            if ret and frm is not None:
                with self.lock:
                    self.frame = frm
            else:
                time.sleep(0.01)

    def read(self):
        with self.lock:
            return (True, self.frame.copy()) if (self.ok and self.frame is not None) else (False, None)

    def stop(self):
        self.running = False
        if self.cap is not None:
            try:
                self.cap.release()
            except Exception:
                pass


# ============================================================================
# Gesture Classification: OPEN HAND (SHOOT) vs CLOSED HAND (NO SHOOT)
# ============================================================================
def classify_hand_open_closed(landmarks) -> tuple[bool, int, tuple[float, float], float]:
    """
    Inspects 21 MediaPipe hand landmarks (normalized [0..1] after horizontal mirror).
    Returns:
      (is_open, extended_count, (palm_nx, palm_ny), palm_scale)
    Rule:
      - CLOSED HAND (fist / fingers curled: extended_count <= 2 without open spread) -> is_open = False (WILL NOT SHOOT)
      - OPEN HAND   (palm open: >= 3 fingers clearly extended)                        -> is_open = True  (SHOOTS REPULSOR!)
    """
    wrist = landmarks[0]
    mid_mcp = landmarks[9]
    palm_len = math.hypot(mid_mcp[0] - wrist[0], mid_mcp[1] - wrist[1])
    palm_len = max(palm_len, 1e-4)

    # Palm core (average of wrist + 4 finger MCP knuckles — exact spot of Iron Man's palm repulsor!)
    px = (landmarks[0][0] + landmarks[5][0] + landmarks[9][0] + landmarks[13][0] + landmarks[17][0]) / 5.0
    py = (landmarks[0][1] + landmarks[5][1] + landmarks[9][1] + landmarks[13][1] + landmarks[17][1]) / 5.0

    # Check the 4 main fingers: (tip_idx, pip_idx, mcp_idx)
    finger_specs = [
        (8, 6, 5),    # Index
        (12, 10, 9),  # Middle
        (16, 14, 13), # Ring
        (20, 18, 17), # Pinky
    ]
    extended = 0
    for tip_i, pip_i, mcp_i in finger_specs:
        d_tip = math.hypot(landmarks[tip_i][0] - wrist[0], landmarks[tip_i][1] - wrist[1])
        d_pip = math.hypot(landmarks[pip_i][0] - wrist[0], landmarks[pip_i][1] - wrist[1])
        d_mcp = math.hypot(landmarks[mcp_i][0] - wrist[0], landmarks[mcp_i][1] - wrist[1])
        # A finger is extended ONLY if its tip is significantly farther from the wrist than its middle joint & knuckle
        if d_tip > d_pip * 1.13 and d_tip > d_mcp * 1.32 and (d_tip / palm_len) > 1.38:
            extended += 1

    # Check thumb spread away from pinky knuckle (#17) and index knuckle (#5)
    thumb_spread = math.hypot(landmarks[4][0] - landmarks[17][0], landmarks[4][1] - landmarks[17][1]) / palm_len
    thumb_tip_w = math.hypot(landmarks[4][0] - wrist[0], landmarks[4][1] - wrist[1])
    thumb_ip_w = math.hypot(landmarks[3][0] - wrist[0], landmarks[3][1] - wrist[1])
    thumb_open = thumb_spread > 1.15 and thumb_tip_w > thumb_ip_w * 1.05
    total_open = extended + (1 if thumb_open else 0)

    # Open palm requires at least 3 of the 4 fingers extended (or 2 fingers + wide thumb with >=3 total & high spread),
    # while a closed fist / curled hand has 0-1 extended fingers -> strictly DOES NOT SHOOT!
    is_open = extended >= 3
    return is_open, total_open, (px, py), palm_len


# ============================================================================
# Pre-Rendered RGBA Zombie Sprites & Fast NumPy Alpha Blitter
# ============================================================================
def build_zombie_sprites() -> dict[str, np.ndarray]:
    """Pre-renders crisp 220x260 BGRA procedural zombie sprites for 4 zombie classes."""
    sprites = {}
    configs = {
        "walker": {
            "skin": (85, 155, 95), "dark": (45, 95, 52), "coat": (65, 60, 58),
            "eyes": (40, 235, 255), "blood": (45, 35, 160), "helmet": False, "bulk": 1.0,
        },
        "runner": {
            "skin": (80, 95, 165), "dark": (45, 52, 105), "coat": (45, 38, 85),
            "eyes": (30, 50, 255), "blood": (30, 20, 210), "helmet": False, "bulk": 0.88,
        },
        "armored": {
            "skin": (105, 145, 95), "dark": (60, 88, 55), "coat": (95, 88, 75),
            "eyes": (0, 195, 255), "blood": (45, 35, 150), "helmet": True, "bulk": 1.12,
        },
        "boss": {
            "skin": (70, 125, 75), "dark": (38, 72, 42), "coat": (48, 35, 55),
            "eyes": (40, 255, 120), "blood": (50, 255, 90), "helmet": True, "bulk": 1.3,
        },
    }

    SW, SH = 220, 260
    for kind, cfg in configs.items():
        img = np.zeros((SH, SW, 3), dtype=np.uint8)
        mask = np.zeros((SH, SW), dtype=np.uint8)
        cx = SW // 2
        bw = int(46 * cfg["bulk"])

        def draw_both(fn, *args, **kwargs):
            fn(img, *args, **kwargs)
            kw_m = dict(kwargs)
            fn(mask, *args[:-1], 255, **kw_m)

        # Legs
        draw_both(cv2.rectangle, (cx - bw // 2 - 4, 175), (cx - 8, 248), cfg["coat"], thickness=-1)
        draw_both(cv2.rectangle, (cx + 8, 175), (cx + bw // 2 + 4, 248), cfg["coat"], thickness=-1)

        # Torso / tattered jacket
        pts_torso = np.array([
            [cx - bw - 6, 98], [cx + bw + 6, 98],
            [cx + bw - 4, 186], [cx - bw + 4, 186]
        ], np.int32)
        cv2.fillPoly(img, [pts_torso], cfg["coat"], cv2.LINE_AA)
        cv2.fillPoly(mask, [pts_torso], 255, cv2.LINE_AA)

        # Exposed ribs / toxic core on chest
        cv2.ellipse(img, (cx, 138), (bw // 2, 24), 0, 0, 360, cfg["blood"], -1, cv2.LINE_AA)
        for ry in (126, 138, 150):
            cv2.line(img, (cx - bw // 3, ry), (cx + bw // 3, ry), (190, 200, 185), 3, cv2.LINE_AA)

        # Outstretched clawing zombie arms
        for side in (-1, 1):
            ax0, ay0 = cx + side * (bw + 2), 108
            ax1, ay1 = cx + side * min(98, bw + 44), 146
            cv2.line(img, (ax0, ay0), (ax1, ay1), cfg["coat"], 20, cv2.LINE_AA)
            cv2.line(mask, (ax0, ay0), (ax1, ay1), 255, 20, cv2.LINE_AA)
            cv2.circle(img, (ax1, ay1), 13, cfg["skin"], -1, cv2.LINE_AA)
            cv2.circle(mask, (ax1, ay1), 13, 255, -1, cv2.LINE_AA)
            # Claws
            for c_off in (-7, 0, 7):
                cv2.line(img, (ax1 + c_off, ay1 + 6), (ax1 + c_off + side * 4, ay1 + 18), (30, 30, 40), 2, cv2.LINE_AA)
                cv2.line(mask, (ax1 + c_off, ay1 + 6), (ax1 + c_off + side * 4, ay1 + 18), 255, 2, cv2.LINE_AA)

        # Head
        hr = int(34 * min(1.15, cfg["bulk"]))
        cv2.circle(img, (cx, 62), hr, cfg["skin"], -1, cv2.LINE_AA)
        cv2.circle(mask, (cx, 62), hr, 255, -1, cv2.LINE_AA)
        cv2.circle(img, (cx, 62), hr, cfg["dark"], 3, cv2.LINE_AA)

        # Helmet / Armor visor if armored
        if cfg["helmet"]:
            cv2.ellipse(img, (cx, 50), (hr + 4, hr - 4), 0, 180, 360, (130, 140, 150), -1, cv2.LINE_AA)
            cv2.ellipse(mask, (cx, 50), (hr + 4, hr - 4), 0, 180, 360, 255, -1, cv2.LINE_AA)
            cv2.rectangle(img, (cx - bw + 6, 98), (cx + bw - 6, 128), (115, 125, 135), -1)

        # Glowing zombie eyes & snarling jaw
        for side in (-1, 1):
            ex = cx + side * 13
            cv2.circle(img, (ex, 58), 7, (15, 15, 20), -1, cv2.LINE_AA)
            cv2.circle(img, (ex, 58), 5, cfg["eyes"], -1, cv2.LINE_AA)
            cv2.circle(img, (ex, 58), 2, (255, 255, 255), -1, cv2.LINE_AA)

        cv2.rectangle(img, (cx - 15, 75), (cx + 15, 88), (20, 15, 30), -1)
        for tx in range(cx - 12, cx + 13, 6):
            cv2.line(img, (tx, 75), (tx, 86), (215, 220, 200), 2)

        bgra = np.dstack([img, mask])
        sprites[kind] = bgra
    return sprites


def blit_bgra(canvas: np.ndarray, sprite: np.ndarray, cx: int, cy: int, scale: float, tint_flash: float = 0.0):
    """Fast clipped NumPy alpha-blend of a scaled BGRA sprite onto BGR canvas."""
    sh, sw = sprite.shape[:2]
    nw = max(12, int(sw * scale))
    nh = max(12, int(sh * scale))
    x0 = cx - nw // 2
    y0 = cy - nh // 2
    x1 = x0 + nw
    y1 = y0 + nh

    H_c, W_c = canvas.shape[:2]
    if x1 <= 0 or y1 <= 0 or x0 >= W_c or y0 >= H_c:
        return

    resized = cv2.resize(sprite, (nw, nh), interpolation=cv2.INTER_LINEAR)
    sx0 = max(0, -x0)
    sy0 = max(0, -y0)
    sx1 = nw - max(0, x1 - W_c)
    sy1 = nh - max(0, y1 - H_c)

    dx0 = max(0, x0)
    dy0 = max(0, y0)
    dx1 = dx0 + (sx1 - sx0)
    dy1 = dy0 + (sy1 - sy0)
    if sx1 <= sx0 or sy1 <= sy0:
        return

    patch = resized[sy0:sy1, sx0:sx1]
    alpha = (patch[:, :, 3:4].astype(np.float32)) * (1.0 / 255.0)
    fg = patch[:, :, :3].astype(np.float32)
    if tint_flash > 0.01:
        # Cyan-white plasma electrocution flash when hit by Iron Man's Repulsor!
        flash_col = np.array([255.0, 245.0, 190.0], dtype=np.float32)
        fg = fg * (1.0 - tint_flash) + flash_col * tint_flash
    roi = canvas[dy0:dy1, dx0:dx1].astype(np.float32)
    canvas[dy0:dy1, dx0:dx1] = (fg * alpha + roi * (1.0 - alpha)).astype(np.uint8)


# ============================================================================
# Game Entities
# ============================================================================
@dataclass
class Zombie:
    kind: str
    x: float          # normalized 0.12 .. 0.88
    y_base: float     # normalized vertical lane 0.44 .. 0.72
    depth: float      # 0.22 (far) -> 1.0 (at suit visor = attacks player!)
    speed: float
    hp: float
    max_hp: float
    wobble_phase: float = field(default_factory=lambda: random.uniform(0, 6.28))
    hit_flash: float = 0.0
    attack_cd: float = 0.0
    points: int = 100

    def screen_pos(self, t: float) -> tuple[int, int, float, int]:
        wobble_x = math.sin(t * 3.8 + self.wobble_phase) * 0.016 * self.depth
        bob_y = abs(math.sin(t * 7.2 + self.wobble_phase)) * 12 * self.depth
        sx = int((self.x + wobble_x) * W)
        sy = int((self.y_base + (self.depth - 0.3) * 0.22) * H - bob_y)
        scale = 0.34 + self.depth * 0.88
        if self.kind == "boss":
            scale *= 1.28
        hit_r = int(58 * scale)
        return sx, sy, scale, hit_r


@dataclass
class RepulsorBeamFX:
    p0: tuple[int, int]
    p1: tuple[int, int]
    life: float = 0.16
    max_life: float = 0.16
    unibeam: bool = False


@dataclass
class ShockRingFX:
    x: int
    y: int
    r0: float
    r1: float
    color: tuple[int, int, int]
    life: float = 0.28
    max_life: float = 0.28


@dataclass
class SparkFX:
    x: float
    y: float
    vx: float
    vy: float
    color: tuple[int, int, int]
    life: float
    max_life: float


@dataclass
class FloatingText:
    x: float
    y: float
    text: str
    color: tuple[int, int, int]
    life: float = 0.75
    max_life: float = 0.75


@dataclass
class GauntletState:
    slot: int
    active: bool = False
    is_open: bool = False
    was_open: bool = False
    fingers_open: int = 0
    px: int = W // 2
    py: int = H // 2
    smooth_x: float = W / 2
    smooth_y: float = H / 2
    palm_px_r: int = 44
    fire_cd: float = 0.0
    charge_bonus: float = 0.0
    recoil: float = 0.0
    landmarks_px: list[tuple[int, int]] = field(default_factory=list)


# ============================================================================
# Iron Man Mark-85 Gauntlet & J.A.R.V.I.S. HUD Renderer
# ============================================================================
class IronManGame:
    def __init__(self, headless_test_frames: int = 0):
        self.headless_test_frames = headless_test_frames
        self.sprites = build_zombie_sprites()
        self.audio = RepulsorAudio() if headless_test_frames == 0 else None
        self.landmarker = self._init_landmarker()

        self.gauntlets = [GauntletState(0), GauntletState(1)]
        self.mouse_x, self.mouse_y = W // 2, H // 2
        self.mouse_open = False  # Mouse fallback: Left button held = OPEN HAND (shoot), released = CLOSED (safe)

        self.best_score = 0
        self.reset()

    def _init_landmarker(self):
        BaseOptions = mp.tasks.BaseOptions
        VisionRunningMode = mp.tasks.vision.RunningMode
        HandLandmarker = mp.tasks.vision.HandLandmarker
        HandLandmarkerOptions = mp.tasks.vision.HandLandmarkerOptions
        opts = HandLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=MODEL_PATH),
            running_mode=VisionRunningMode.VIDEO,
            num_hands=2,
            min_hand_detection_confidence=0.4,
            min_hand_presence_confidence=0.4,
            min_tracking_confidence=0.35,
        )
        return HandLandmarker.create_from_options(opts)

    def reset(self):
        self.score = 0
        self.kills = 0
        self.wave = 1
        self.wave_kills_needed = 8
        self.wave_kills = 0
        self.armor = 100.0
        self.arc_energy = 100.0
        self.combo = 0
        self.combo_timer = 0.0
        self.game_over = False
        self.damage_flash = 0.0
        self.banner_text = "WAVE 1 - OPEN PALM TO FIRE REPULSORS!"
        self.banner_timer = 2.6

        self.zombies: list[Zombie] = []
        self.beams: list[RepulsorBeamFX] = []
        self.rings: list[ShockRingFX] = []
        self.sparks: list[SparkFX] = []
        self.texts: list[FloatingText] = []
        self.spawn_cd = 0.5

    def _play(self, sfx_name: str):
        if self.audio is not None:
            self.audio.play(sfx_name)

    def spawn_zombie(self):
        r = random.random()
        if self.wave >= 3 and self.wave_kills == self.wave_kills_needed - 1 and not any(z.kind == "boss" for z in self.zombies):
            kind = "boss"
            hp = 260 + self.wave * 45
            spd = 0.055 + min(0.04, self.wave * 0.004)
            pts = 500
        elif r < 0.22 and self.wave >= 2:
            kind = "armored"
            hp = 125 + self.wave * 18
            spd = 0.075 + min(0.05, self.wave * 0.006)
            pts = 200
        elif r < 0.50:
            kind = "runner"
            hp = 55 + self.wave * 10
            spd = 0.13 + min(0.07, self.wave * 0.009)
            pts = 140
        else:
            kind = "walker"
            hp = 75 + self.wave * 12
            spd = 0.088 + min(0.05, self.wave * 0.007)
            pts = 100

        # Avoid overlapping existing zombies horizontally
        best_x = random.uniform(0.14, 0.86)
        for _ in range(6):
            cand = random.uniform(0.14, 0.86)
            if all(abs(cand - z.x) > 0.11 for z in self.zombies if z.depth < 0.45):
                best_x = cand
                break

        self.zombies.append(
            Zombie(
                kind=kind,
                x=best_x,
                y_base=random.uniform(0.45, 0.66),
                depth=0.22,
                speed=spd,
                hp=hp,
                max_hp=hp,
                points=pts,
            )
        )

    def fire_repulsor(self, g: GauntletState, t: float, unibeam: bool = False):
        """
        Fires Iron Man's palm repulsor ONLY when g.is_open is True!
        Locks onto the zombie under the palm reticle (or closest within the repulsor magnet cone).
        """
        px, py = g.px, g.py
        dmg = (68.0 + g.charge_bonus * 45.0) * (1.45 if unibeam else 1.0)
        g.charge_bonus = 0.0
        g.recoil = 1.0

        self._play("unibeam" if unibeam else "repulsor")
        self.rings.append(
            ShockRingFX(
                px, py, 14, g.palm_px_r * (2.6 if unibeam else 1.9),
                (255, 245, 140) if unibeam else (255, 235, 80),
                life=0.24, max_life=0.24
            )
        )

        # Find zombies hit directly inside palm blast radius OR closest target inside auto-aim lock cone
        target = None
        best_score = 1e9
        lock_radius = max(195, int(g.palm_px_r * 3.8))
        splash_targets: list[tuple[Zombie, int, int]] = []

        for z in self.zombies:
            zx, zy, _, hit_r = z.screen_pos(t)
            # Aim slightly toward upper chest/head
            zy_aim = int(zy - hit_r * 0.18)
            d = math.hypot(zx - px, zy_aim - py)
            if d <= hit_r + g.palm_px_r * 0.85:
                splash_targets.append((z, zx, zy_aim))
            if d <= lock_radius + hit_r:
                # Prioritize zombie closest to palm crosshair (weighted slightly by danger depth)
                sc = d - z.depth * 55
                if sc < best_score:
                    best_score = sc
                    target = (z, zx, zy_aim)

        hit_any = False
        if target is not None:
            z_main, tx, ty = target
            self.beams.append(RepulsorBeamFX((px, py), (tx, ty), life=0.17, max_life=0.17, unibeam=unibeam))
            self._damage_zombie(z_main, dmg, tx, ty)
            hit_any = True
            for z_sp, sx, sy in splash_targets:
                if z_sp is not z_main:
                    self.beams.append(RepulsorBeamFX((px, py), (sx, sy), life=0.13, max_life=0.13))
                    self._damage_zombie(z_sp, dmg * 0.65, sx, sy)
        else:
            # No zombie in lock cone: fire repulsor pulse burst straight at palm center
            for _ in range(10):
                ang = random.uniform(0, math.tau)
                sp = random.uniform(120, 340)
                self.sparks.append(
                    SparkFX(px, py, math.cos(ang) * sp, math.sin(ang) * sp, (255, 235, 110), 0.25, 0.25)
                )

        if not hit_any:
            self.arc_energy = max(8.0, self.arc_energy - 3.0)

    def _damage_zombie(self, z: Zombie, dmg: float, tx: int, ty: int):
        z.hp -= dmg
        z.hit_flash = 1.0
        # Knockback slightly from repulsor kinetic force!
        z.depth = max(0.20, z.depth - 0.045)

        self.rings.append(ShockRingFX(tx, ty, 8, 58, (255, 240, 120), life=0.2, max_life=0.2))
        for _ in range(12):
            ang = random.uniform(0, math.tau)
            sp = random.uniform(90, 380)
            col = (255, 245, 160) if random.random() < 0.65 else (80, 220, 255)
            self.sparks.append(SparkFX(tx, ty, math.cos(ang) * sp, math.sin(ang) * sp, col, 0.32, 0.32))

        if z.hp <= 0:
            self.kills += 1
            self.wave_kills += 1
            self.combo += 1
            self.combo_timer = 3.2
            mult = min(5, 1 + self.combo // 3)
            gained = z.points * mult
            self.score += gained
            self.best_score = max(self.best_score, self.score)
            self.arc_energy = min(100.0, self.arc_energy + 10.0)
            self._play("kill")
            label = f"+{gained}" + (f" x{mult}!" if mult > 1 else "")
            self.texts.append(FloatingText(tx, ty - 24, label, (100, 255, 255)))
            for _ in range(18):
                ang = random.uniform(0, math.tau)
                sp = random.uniform(120, 440)
                self.sparks.append(SparkFX(tx, ty, math.cos(ang) * sp, math.sin(ang) * sp, (90, 245, 130), 0.44, 0.44))
        else:
            self.texts.append(FloatingText(tx, ty - 14, f"-{int(dmg)}", (255, 230, 140), life=0.45, max_life=0.45))

    def process_hands(self, rgb_small: np.ndarray, ts_ms: int, dt: float, has_camera: bool):
        detected = []
        if has_camera:
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_small)
            res = self.landmarker.detect_for_video(mp_img, ts_ms)
            for lm in (res.hand_landmarks or []):
                # Frame was already flipped horizontally before RGB conversion, so x is already mirrored!
                pts = [(p.x, p.y, p.z) for p in lm]
                is_open, f_cnt, (nx, ny), p_len = classify_hand_open_closed(pts)
                detected.append((is_open, f_cnt, nx, ny, p_len, pts))

        for slot in range(2):
            g = self.gauntlets[slot]
            g.was_open = g.is_open
            if slot < len(detected):
                is_open, f_cnt, nx, ny, p_len, pts = detected[slot]
                g.active = True
                g.is_open = is_open
                g.fingers_open = f_cnt
                tx, ty = nx * W, ny * H
                # Fast low-latency smoothing
                alpha = min(1.0, dt * 26.0)
                g.smooth_x += (tx - g.smooth_x) * alpha
                g.smooth_y += (ty - g.smooth_y) * alpha
                g.px, g.py = int(g.smooth_x), int(g.smooth_y)
                g.palm_px_r = max(32, min(95, int(p_len * W * 0.42)))
                g.landmarks_px = [(int(p[0] * W), int(p[1] * H)) for p in pts]
            elif slot == 0 and not has_camera:
                # Mouse simulation fallback when running without a physical webcam
                g.active = True
                g.is_open = self.mouse_open
                g.fingers_open = 5 if self.mouse_open else 0
                g.px, g.py = self.mouse_x, self.mouse_y
                g.smooth_x, g.smooth_y = float(self.mouse_x), float(self.mouse_y)
                g.palm_px_r = 46
                g.landmarks_px = []
            else:
                g.active = False
                g.is_open = False
                g.fingers_open = 0
                g.landmarks_px = []

    def update(self, dt: float, t: float):
        if self.combo_timer > 0:
            self.combo_timer -= dt
            if self.combo_timer <= 0:
                self.combo = 0
        if self.banner_timer > 0:
            self.banner_timer -= dt
        if self.damage_flash > 0:
            self.damage_flash = max(0.0, self.damage_flash - dt * 2.8)

        # Restart in Game Over by opening BOTH hands (or pressing R)
        if self.game_over:
            if all(g.active and g.is_open for g in self.gauntlets):
                self.reset()
            self._update_fx(dt)
            return

        # Wave progression
        if self.wave_kills >= self.wave_kills_needed and len(self.zombies) == 0:
            self.wave += 1
            self.wave_kills = 0
            self.wave_kills_needed = 8 + self.wave * 3
            self.armor = min(100.0, self.armor + 20.0)
            self.banner_text = f"WAVE {self.wave} INCOMING - ARMOR REPAIRED +20%"
            self.banner_timer = 2.4
            self._play("wave")

        # Spawn zombies up to wave quota
        spawned_so_far = self.wave_kills + len(self.zombies)
        max_on_screen = min(9, 3 + self.wave)
        self.spawn_cd -= dt
        if self.spawn_cd <= 0 and spawned_so_far < self.wave_kills_needed and len(self.zombies) < max_on_screen:
            self.spawn_zombie()
            self.spawn_cd = max(0.55, 1.55 - self.wave * 0.11)

        # Dual-palm Unibeam check: both hands active and open simultaneously!
        both_open = self.gauntlets[0].active and self.gauntlets[1].active and self.gauntlets[0].is_open and self.gauntlets[1].is_open

        # Gauntlet state machine:
        # - CLOSED HAND (not g.is_open): NEVER SHOOTS! Rapidly charges Arc Reactor & charges snap-shot bonus.
        # - OPEN HAND   (g.is_open):     SHOOTS REPULSOR!
        for g in self.gauntlets:
            g.fire_cd = max(0.0, g.fire_cd - dt)
            g.recoil = max(0.0, g.recoil - dt * 5.5)
            if not g.active:
                continue

            if not g.is_open:
                # HAND IS CLOSED -> DO NOT SHOOT! Charge up repulsor capacitor instead.
                g.charge_bonus = min(1.0, g.charge_bonus + dt * 1.4)
                self.arc_energy = min(100.0, self.arc_energy + dt * 24.0)
            else:
                # HAND IS OPEN -> SHOOT REPULSOR!
                just_opened = not g.was_open
                if just_opened or g.fire_cd <= 0:
                    self.fire_repulsor(g, t, unibeam=both_open)
                    g.fire_cd = 0.21 if not both_open else 0.18

        self.arc_energy = min(100.0, self.arc_energy + dt * 8.0)

        # Update zombies
        alive: list[Zombie] = []
        for z in self.zombies:
            if z.hp <= 0:
                continue
            z.hit_flash = max(0.0, z.hit_flash - dt * 5.5)
            if z.depth < 1.0:
                z.depth = min(1.0, z.depth + z.speed * dt)
            else:
                z.attack_cd -= dt
                if z.attack_cd <= 0:
                    z.attack_cd = 1.15
                    dmg = 16.0 if z.kind == "boss" else (11.0 if z.kind == "armored" else 8.0)
                    self.armor = max(0.0, self.armor - dmg)
                    self.damage_flash = 0.75
                    self._play("damage")
                    if self.armor <= 0:
                        self.game_over = True
                        self.banner_text = "SUIT CRITICAL - PRESS [R] OR OPEN BOTH HANDS TO REBOOT"
                        self.banner_timer = 999.0
            alive.append(z)
        self.zombies = alive

        self._update_fx(dt)

    def _update_fx(self, dt: float):
        for b in self.beams:
            b.life -= dt
        self.beams = [b for b in self.beams if b.life > 0]

        for r in self.rings:
            r.life -= dt
        self.rings = [r for r in self.rings if r.life > 0]

        for s in self.sparks:
            s.life -= dt
            s.x += s.vx * dt
            s.y += s.vy * dt
            s.vy += 320 * dt
        self.sparks = [s for s in self.sparks if s.life > 0]

        for ft in self.texts:
            ft.life -= dt
            ft.y -= 48 * dt
        self.texts = [ft for ft in self.texts if ft.life > 0]

    # ------------------------------------------------------------------------
    # Rendering: Zombies, Iron Man Exo-Glove, Repulsor Beams & J.A.R.V.I.S. HUD
    # ------------------------------------------------------------------------
    def render(self, frame: np.ndarray, t: float, fps: float, has_camera: bool) -> np.ndarray:
        # Slight cool cyan Stark Helmet Visor color grade while keeping camera bright and fast
        canvas = cv2.convertScaleAbs(frame, alpha=0.88, beta=6)

        # Sort zombies far -> near (painter's algorithm)
        for z in sorted(self.zombies, key=lambda item: item.depth):
            sx, sy, scale, hit_r = z.screen_pos(t)
            blit_bgra(canvas, self.sprites[z.kind], sx, sy, scale, z.hit_flash)

            # Zombie HP bar & threat ring when close
            bw = max(44, int(76 * scale))
            bx = sx - bw // 2
            by = max(18, sy - int(128 * scale))
            pct = max(0.0, z.hp / z.max_hp)
            cv2.rectangle(canvas, (bx - 1, by - 1), (bx + bw + 1, by + 8), (15, 20, 25), -1)
            bar_col = (60, 235, 95) if pct > 0.5 else ((0, 190, 255) if pct > 0.25 else (50, 60, 255))
            cv2.rectangle(canvas, (bx, by), (bx + int(bw * pct), by + 7), bar_col, -1)
            if z.depth > 0.82:
                pulse = int(abs(math.sin(t * 10)) * 8)
                cv2.circle(canvas, (sx, sy - int(15 * scale)), hit_r + pulse, (40, 40, 255), 2, cv2.LINE_AA)

        # Draw Repulsor Plasma Beams (glowing additive-look multi-pass lines)
        overlay = canvas.copy()
        for b in self.beams:
            k = b.life / b.max_life
            w_outer = int((26 if b.unibeam else 18) * k) + 4
            w_mid = int((13 if b.unibeam else 9) * k) + 2
            w_core = max(2, int((6 if b.unibeam else 4) * k))
            cv2.line(overlay, b.p0, b.p1, (255, 210, 0), w_outer, cv2.LINE_AA)
            cv2.line(canvas, b.p0, b.p1, (255, 245, 130), w_mid, cv2.LINE_AA)
            cv2.line(canvas, b.p0, b.p1, (255, 255, 255), w_core, cv2.LINE_AA)
        if self.beams:
            cv2.addWeighted(overlay, 0.52, canvas, 0.48, 0, canvas)

        # Draw Shockwave Rings & Sparks
        for r in self.rings:
            prog = 1.0 - (r.life / r.max_life)
            rad = int(r.r0 + (r.r1 - r.r0) * prog)
            thick = max(1, int(5 * (1.0 - prog)))
            cv2.circle(canvas, (r.x, r.y), rad, r.color, thick, cv2.LINE_AA)

        for s in self.sparks:
            rad = max(1, int(4 * (s.life / s.max_life)))
            cv2.circle(canvas, (int(s.x), int(s.y)), rad, s.color, -1, cv2.LINE_AA)

        # Draw Iron Man Mark-85 Exo-Gauntlet & Palm Repulsor Core on each tracked hand!
        for g in self.gauntlets:
            if not g.active:
                continue
            self._draw_gauntlet(canvas, g, t)

        # Floating combat score popups
        for ft in self.texts:
            cv2.putText(canvas, ft.text, (int(ft.x) - 28, int(ft.y)), cv2.FONT_HERSHEY_DUPLEX, 0.78, (0, 0, 0), 4, cv2.LINE_AA)
            cv2.putText(canvas, ft.text, (int(ft.x) - 28, int(ft.y)), cv2.FONT_HERSHEY_DUPLEX, 0.78, ft.color, 2, cv2.LINE_AA)

        # Red visor flash when zombie hits armor
        if self.damage_flash > 0.02:
            red_border = np.zeros_like(canvas)
            red_border[:, :] = (20, 20, 220)
            a = min(0.42, self.damage_flash * 0.45)
            cv2.addWeighted(red_border, a, canvas, 1.0 - a, 0, canvas)

        self._draw_jarvis_hud(canvas, t, fps, has_camera)
        return canvas

    def _draw_gauntlet(self, canvas: np.ndarray, g: GauntletState, t: float):
        px, py = g.px, g.py
        r = g.palm_px_r

        # Draw Iron Man Red & Gold Armor Exo-Skeleton over all 21 MediaPipe landmarks
        if len(g.landmarks_px) == 21:
            bone_col = (35, 195, 255) if g.is_open else (45, 55, 190)  # BGR: Gold when firing, Red when closed/safe
            for a, b in HAND_CONNECTIONS:
                cv2.line(canvas, g.landmarks_px[a], g.landmarks_px[b], bone_col, 3, cv2.LINE_AA)
            for idx, pt in enumerate(g.landmarks_px):
                j_col = (255, 245, 180) if (g.is_open and idx in (4, 8, 12, 16, 20)) else (30, 175, 240)
                cv2.circle(canvas, pt, 5 if idx in (4, 8, 12, 16, 20) else 3, j_col, -1, cv2.LINE_AA)

        if g.is_open:
            # OPEN PALM -> BLAZING CYAN-WHITE ARC-REACTOR REPULSOR NODE (FIRING!)
            glow_r = int(r * (1.15 + g.recoil * 0.35 + 0.08 * math.sin(t * 22)))
            cv2.circle(canvas, (px, py), int(glow_r * 1.45), (255, 195, 0), 2, cv2.LINE_AA)
            cv2.circle(canvas, (px, py), glow_r, (255, 230, 90), -1, cv2.LINE_AA)
            cv2.circle(canvas, (px, py), int(glow_r * 0.62), (255, 255, 255), -1, cv2.LINE_AA)
            # Rotating turbine segments around palm repulsor
            for k in range(6):
                ang = t * 7.0 + k * (math.pi / 3)
                x0 = int(px + math.cos(ang) * (glow_r * 1.15))
                y0 = int(py + math.sin(ang) * (glow_r * 1.15))
                x1 = int(px + math.cos(ang) * (glow_r * 1.55))
                y1 = int(py + math.sin(ang) * (glow_r * 1.55))
                cv2.line(canvas, (x0, y0), (x1, y1), (255, 250, 180), 3, cv2.LINE_AA)
            tag = "OPEN: FIRING!"
            tag_col = (255, 245, 110)
        else:
            # CLOSED FIST -> SAFE / NON-FIRING TARGETING RETICLE + CHARGE ARC
            cv2.circle(canvas, (px, py), r, (50, 75, 235), 2, cv2.LINE_AA)
            cv2.circle(canvas, (px, py), 6, (60, 180, 255), -1, cv2.LINE_AA)
            for k in range(4):
                ang = k * (math.pi / 2) + math.pi / 4
                x0 = int(px + math.cos(ang) * (r - 8))
                y0 = int(py + math.sin(ang) * (r - 8))
                x1 = int(px + math.cos(ang) * (r + 10))
                y1 = int(py + math.sin(ang) * (r + 10))
                cv2.line(canvas, (x0, y0), (x1, y1), (60, 180, 255), 2, cv2.LINE_AA)
            if g.charge_bonus > 0.05:
                cv2.ellipse(
                    canvas, (px, py), (r + 7, r + 7), -90, 0, int(360 * g.charge_bonus),
                    (80, 215, 255), 3, cv2.LINE_AA
                )
            tag = "CLOSED: SAFE (NO FIRE)"
            tag_col = (90, 140, 255)

        lbl_y = min(H - 58, py + int(r * (1.75 if g.is_open else 1.15)) + 22)
        cv2.putText(canvas, tag, (px - 85, lbl_y), cv2.FONT_HERSHEY_SIMPLEX, 0.56, (0, 0, 0), 3, cv2.LINE_AA)
        cv2.putText(canvas, tag, (px - 85, lbl_y), cv2.FONT_HERSHEY_SIMPLEX, 0.56, tag_col, 2, cv2.LINE_AA)

    def _draw_jarvis_hud(self, canvas: np.ndarray, t: float, fps: float, has_camera: bool):
        cyan = (255, 225, 65)   # BGR glowing Stark Cyan
        gold = (60, 205, 255)   # BGR Stark Gold

        # Helmet corner HUD brackets
        m = 22
        L = 58
        for (x, y, sx, sy) in ((m, m, 1, 1), (W - m, m, -1, 1), (m, H - m, 1, -1), (W - m, H - m, -1, -1)):
            cv2.line(canvas, (x, y), (x + sx * L, y), cyan, 2, cv2.LINE_AA)
            cv2.line(canvas, (x, y), (x, y + sy * L), cyan, 2, cv2.LINE_AA)

        # Top-Left: Suit Armor Integrity & Arc Reactor Energy
        cv2.putText(canvas, "J.A.R.V.I.S. // MARK LXXXV", (42, 48), cv2.FONT_HERSHEY_SIMPLEX, 0.62, cyan, 2, cv2.LINE_AA)

        # Armor bar
        cv2.putText(canvas, f"SUIT ARMOR  {int(self.armor)}%", (42, 78), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (235, 245, 255), 1, cv2.LINE_AA)
        cv2.rectangle(canvas, (42, 86), (292, 102), (35, 45, 55), -1)
        arm_col = (95, 240, 110) if self.armor > 40 else (50, 70, 255)
        cv2.rectangle(canvas, (42, 86), (42 + int(2.5 * self.armor), 102), arm_col, -1)
        cv2.rectangle(canvas, (42, 86), (292, 102), cyan, 1)

        # Arc Reactor bar
        cv2.putText(canvas, f"ARC OUTPUT  {int(self.arc_energy)}%", (42, 126), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (235, 245, 255), 1, cv2.LINE_AA)
        cv2.rectangle(canvas, (42, 134), (292, 147), (35, 45, 55), -1)
        cv2.rectangle(canvas, (42, 134), (42 + int(2.5 * self.arc_energy), 147), cyan, -1)

        # Top-Center: Mini spinning Arc Reactor emblem + Wave progress
        acx, acy = W // 2, 54
        cv2.circle(canvas, (acx, acy), 24, cyan, 2, cv2.LINE_AA)
        cv2.circle(canvas, (acx, acy), 11, (255, 250, 210), -1, cv2.LINE_AA)
        for k in range(3):
            a = t * 2.5 + k * (math.tau / 3)
            cv2.line(canvas, (acx, acy), (int(acx + math.cos(a) * 23), int(acy + math.sin(a) * 23)), cyan, 2, cv2.LINE_AA)
        rem = max(0, self.wave_kills_needed - self.wave_kills)
        w_txt = f"WAVE {self.wave}   |   HOSTILES LEFT: {rem}"
        cv2.putText(canvas, w_txt, (acx - 148, 102), cv2.FONT_HERSHEY_DUPLEX, 0.62, gold, 2, cv2.LINE_AA)

        # Top-Right: Score, Kills, Best, Gauntlet Status
        cv2.putText(canvas, f"SCORE: {self.score:06d}", (W - 295, 52), cv2.FONT_HERSHEY_DUPLEX, 0.85, gold, 2, cv2.LINE_AA)
        cv2.putText(canvas, f"KILLS: {self.kills}   BEST: {self.best_score}", (W - 295, 82), cv2.FONT_HERSHEY_SIMPLEX, 0.56, (230, 240, 255), 1, cv2.LINE_AA)
        if self.combo >= 3:
            cv2.putText(canvas, f"COMBO x{min(5, 1 + self.combo // 3)} ({self.combo} STREAK!)", (W - 295, 110), cv2.FONT_HERSHEY_DUPLEX, 0.62, cyan, 2, cv2.LINE_AA)

        # Live Gauntlet State Pill
        any_hand = any(g.active for g in self.gauntlets)
        any_open = any(g.active and g.is_open for g in self.gauntlets)
        if not any_hand:
            st_txt = "SHOW HAND TO CAMERA: FIST = SAFE  |  OPEN PALM = SHOOT"
            st_col = (90, 195, 255)
        elif any_open:
            st_txt = "REPULSOR WEAPONS: [OPEN PALM - FIRING!]"
            st_col = (255, 245, 110)
        else:
            st_txt = "REPULSOR WEAPONS: [CLOSED FIST - LOCKED / RECHARGING]"
            st_col = (110, 165, 255)
        cv2.putText(canvas, st_txt, (42, H - 36), cv2.FONT_HERSHEY_SIMPLEX, 0.60, (0, 0, 0), 4, cv2.LINE_AA)
        cv2.putText(canvas, st_txt, (42, H - 36), cv2.FONT_HERSHEY_SIMPLEX, 0.60, st_col, 2, cv2.LINE_AA)

        mode_hint = f"{int(fps)} FPS  |  [F] Fullscreen  [R] Restart  [Q/ESC] Quit" + ("" if has_camera else "  |  SIM MODE (Hold Left-Click = Open Palm)")
        cv2.putText(canvas, mode_hint, (W - 520, H - 36), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (185, 210, 230), 1, cv2.LINE_AA)

        # Center Banner / Game Over Overlay
        if self.banner_timer > 0 or self.game_over:
            if self.game_over:
                dark = canvas.copy()
                cv2.rectangle(dark, (W // 2 - 390, H // 2 - 110), (W // 2 + 390, H // 2 + 110), (10, 14, 24), -1)
                cv2.addWeighted(dark, 0.82, canvas, 0.18, 0, canvas)
                cv2.rectangle(canvas, (W // 2 - 390, H // 2 - 110), (W // 2 + 390, H // 2 + 110), (50, 70, 255), 2)
                cv2.putText(canvas, "STARK ARMOR OFFLINE", (W // 2 - 235, H // 2 - 42), cv2.FONT_HERSHEY_DUPLEX, 1.25, (60, 80, 255), 3, cv2.LINE_AA)
                cv2.putText(canvas, f"FINAL SCORE: {self.score}   |   ZOMBIES BLASTED: {self.kills}   |   WAVE: {self.wave}", (W // 2 - 295, H // 2 + 10), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (240, 245, 255), 2, cv2.LINE_AA)
                cv2.putText(canvas, "OPEN BOTH HANDS OR PRESS [R] TO REBOOT SUIT", (W // 2 - 255, H // 2 + 62), cv2.FONT_HERSHEY_DUPLEX, 0.66, cyan, 2, cv2.LINE_AA)
            else:
                (tw, _), _ = cv2.getTextSize(self.banner_text, cv2.FONT_HERSHEY_DUPLEX, 0.78, 2)
                bx = W // 2 - tw // 2
                cv2.putText(canvas, self.banner_text, (bx, 152), cv2.FONT_HERSHEY_DUPLEX, 0.78, (0, 0, 0), 5, cv2.LINE_AA)
                cv2.putText(canvas, self.banner_text, (bx, 152), cv2.FONT_HERSHEY_DUPLEX, 0.78, cyan, 2, cv2.LINE_AA)

    # ------------------------------------------------------------------------
    # Main OpenCV Loop
    # ------------------------------------------------------------------------
    def run(self):
        cam = CameraStream(0) if self.headless_test_frames == 0 else None
        has_camera = bool(cam and cam.ok)

        if self.headless_test_frames == 0:
            cv2.namedWindow(WIN_NAME, cv2.WINDOW_NORMAL)
            cv2.resizeWindow(WIN_NAME, W, H)

            def on_mouse(event, x, y, flags, _):
                self.mouse_x, self.mouse_y = x, y
                if event == cv2.EVENT_LBUTTONDOWN:
                    self.mouse_open = True
                elif event == cv2.EVENT_LBUTTONUP:
                    self.mouse_open = False

            cv2.setMouseCallback(WIN_NAME, on_mouse)

        fullscreen = False
        t0 = time.perf_counter()
        last = t0
        fps = 60.0
        frame_idx = 0

        # Pre-built Stark Simulation Grid background if no webcam is attached
        sim_bg = np.zeros((H, W, 3), dtype=np.uint8)
        sim_bg[:, :] = (24, 16, 10)
        for gx in range(0, W, 64):
            cv2.line(sim_bg, (gx, 0), (gx, H), (44, 32, 18), 1)
        for gy in range(0, H, 64):
            cv2.line(sim_bg, (0, gy), (W, gy), (44, 32, 18), 1)

        try:
            while True:
                now = time.perf_counter()
                dt = min(0.05, max(0.001, now - last))
                last = now
                elapsed = now - t0
                fps = fps * 0.9 + (1.0 / dt) * 0.1

                ok, raw = cam.read() if has_camera else (False, None)
                if ok and raw is not None:
                    frame = cv2.resize(raw, (W, H))
                    frame = cv2.flip(frame, 1)
                    # Downscale 480x270 RGB copy for ultra-fast MediaPipe inference (~3-5 ms!)
                    small_rgb = cv2.cvtColor(cv2.resize(frame, (480, 270)), cv2.COLOR_BGR2RGB)
                    ts_ms = max(frame_idx + 1, int(elapsed * 1000))
                    self.process_hands(small_rgb, ts_ms, dt, True)
                else:
                    frame = sim_bg.copy()
                    self.process_hands(frame, frame_idx + 1, dt, False)

                self.update(dt, elapsed)
                out = self.render(frame, elapsed, fps, ok)

                frame_idx += 1
                if self.headless_test_frames > 0:
                    if frame_idx >= self.headless_test_frames:
                        return out
                    continue

                cv2.imshow(WIN_NAME, out)
                key = cv2.waitKey(1) & 0xFF
                if key in (27, ord("q"), ord("Q")):
                    break
                if key in (ord("r"), ord("R")):
                    self.reset()
                if key in (ord("f"), ord("F")):
                    fullscreen = not fullscreen
                    cv2.setWindowProperty(
                        WIN_NAME,
                        cv2.WND_PROP_FULLSCREEN,
                        cv2.WINDOW_FULLSCREEN if fullscreen else cv2.WINDOW_NORMAL,
                    )
                if cv2.getWindowProperty(WIN_NAME, cv2.WND_PROP_VISIBLE) < 1:
                    break
        finally:
            if cam is not None:
                cam.stop()
            if self.headless_test_frames == 0:
                cv2.destroyAllWindows()


if __name__ == "__main__":
    test_n = int(sys.argv[1]) if (len(sys.argv) > 1 and sys.argv[1].isdigit()) else 0
    game = IronManGame(headless_test_frames=test_n)
    game.run()

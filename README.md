# 🎮 My_games — AI Camera Motion, Smartphone VR Arcade & Classic Games

🌐 **Play All 21 Games Live on GitHub Pages:** **[https://karaan-singh.github.io/My_games/](https://karaan-singh.github.io/My_games/)**  
✨ **Mixed Reality (MR) Camera Passthrough:** **[https://karaan-singh.github.io/My_games/mr-passthrough/](https://karaan-singh.github.io/My_games/mr-passthrough/)** *(Turns any normal mobile VR headset into Mixed Reality!)*  
🥽 **Direct 12-World Smartphone VR Hub:** **[https://karaan-singh.github.io/My_games/vr-arcade/](https://karaan-singh.github.io/My_games/vr-arcade/)**  
🦾 **Direct Iron Man: Repulsor Defense (Live Camera):** **[https://karaan-singh.github.io/My_games/iron-man/](https://karaan-singh.github.io/My_games/iron-man/)**

A collection of **21 lightweight, offline-capable games** powered by **Mixed Reality Stereo Camera Passthrough**, **Computer Vision (MediaPipe + OpenCV)**, **WebGL / Three.js Stereoscopic Smartphone VR**, and **Vanilla HTML5 Canvas** — all playable live in the browser at **60 FPS** (with trusted GitHub Pages HTTPS unlocking smartphone **Rear/Front Camera + 360° Gyroscope VR/MR** out of the box!).

---

## ✨ NEW: Mixed Reality (MR) Camera Passthrough & 3D Air Pen (`mr-passthrough/`)

Turns any **smartphone** or **normal smartphone VR headset** (with an open front or camera cutout) into a **Crystal-Clear Mixed Reality (MR) Studio & Game**:
- **📷 Crystal-Clear 1080p Full-HD Camera Passthrough:** Requests 1920×1080 @ 60 FPS with continuous hardware autofocus/exposure, full-brightness unmasked reality view (no dark vignette dimming), adjustable **Lens Zoom (`0.72×–1.45×`)**, reality filters (*Crystal Clear HD*, *Spatial Grid*, *Cyber Night-Vision*), and a **1-tap Clean HUD (`👁️`)** toggle.
- **✏️ MR 3D Air Pen (Draw in Real Space!):** Pinch your **Thumb + Index finger** together in front of the camera (or drag on your phone touchscreen / mouse) to sculpt **world-locked volumetric 3D neon tubes** floating in mid-air inside your real room! Walk or look around your 3D drawings from any angle — includes **7 neon colors** (plus *Prismatic Rainbow*), **3 brush sizes** (*Thin*, *Med*, *Bold*), a **Touch Depth slider**, **Undo**, and **Clear** (both on a mobile thumb palette and floating 3D VR buttons).
- **🔄 Mobile Orientation Switcher:** Switch smoothly between **Auto**, **Landscape ↻**, **Landscape ↺**, and **Portrait** at any time — combines `screen.orientation.lock` with a full CSS + gyroscope + touch coordinate rotation engine so Landscape VR works even on Portrait-locked phones and iOS Safari!
- **⚡ MR Portal Invasion & 🧊 MR Room Studio:** Blast dimensional rifts and alien drones with an **Open Palm** plasma beam, or pinch-grab and arrange PBR 3D Solar Orreries, Companion Bots, Tesseracts, and Hoverjets in your room with real-surface contact shadows.

---

## 🗂️ What's Inside

| Category | Games | Tech Stack | How to Launch |
| :--- | :---: | :--- | :--- |
| **✨ [MR Passthrough & 3D Air Pen](#-new-mixed-reality-mr-camera-passthrough--3d-air-pen-mr-passthrough)** | **1** | 1080p Stereo Camera Passthrough, Three.js PBR + 3D Air Pen, Mobile Orientation Switcher, MediaPipe Hands | [Play Live](https://karaan-singh.github.io/My_games/mr-passthrough/) or `mr-passthrough\start.bat` (`localhost:8015`) |
| **🥽 [VR Arcade (12 Worlds)](#-1-vr-arcade--12-smartphone-vr--hand-tracking-worlds-vr-arcade)** | **12** | Three.js WebGL2, Stereo VR, Gyroscope, MediaPipe 3D Hands, HTTPS QR Server | `vr-arcade\start.bat` → `http://localhost:8010` or Smartphone Wi-Fi QR |
| **🦾 [Iron Man: Repulsor Defense](#-2-iron-man-repulsor-defense-iron-man)** | **1** | Python, OpenCV (`cv2`), MediaPipe `HandLandmarker`, NumPy, `sounddevice` | `iron-man\start.bat` (`py -3.14 iron_man_game.py`) |
| **📷 [Webcam AI Motion Arcade](#-3-webcam-ai-motion-arcade-5-camera-games)** | **5** | HTML5 Canvas, Web Workers, MediaPipe Hand / Face / Pose Landmarkers | `start.bat` inside each game folder (`localhost:8000`–`8004`) |
| **🕹️ [Classic Browser Games](#-4-classic-browser-games)** | **2** | Pure HTML, CSS & Vanilla JS (zero dependencies) | Open `chess.html` or `Ground_crawler.html` directly |

---

## 🥽 1. VR Arcade — 12 Smartphone VR & Hand-Tracking Worlds (`vr-arcade/`)

Engineered specifically to run **smoothly on a smartphone mounted inside a VR headset** (Google Cardboard / VR Box / mobile VR viewers) as well as desktop browsers:

- **Side-by-Side Stereoscopic 3D VR** with adjustable **IPD (`52–76 mm`)**, fullscreen + landscape + screen wake-lock, and stereo-safe **3D Diegetic Holographic Visor HUD**.
- **360° Gyroscope Head Tracking** (`DeviceOrientation` quaternion math with zero gimbal lock + 1-tap Recenter).
- **Outward Rear-Camera 3D Hand Tracking** (`facingMode: "environment"` on mobile VR so the phone's back camera tracks your real hands in front of the headset; `user` front webcam on PC) running in a background Web Worker.
- **Universal Fallbacks:** Every interactive 3D object also supports **Hands-Free Gaze-Dwell Reticle + Screen Tap** (for closed-front VR headsets) and **Desktop Mouse/Keyboard**.

### 📱 Quick Start (PC & Smartphone VR Headset)
```bat
cd vr-arcade
start.bat
```
- **On PC:** Opens `http://localhost:8010`
- **On Smartphone VR:** Connect your phone to the same Wi-Fi and scan the **live QR code** on the Hub (`https://<YOUR-LAN-IP>:8443`). Accept the local self-signed HTTPS prompt once (*Advanced → Proceed*) so mobile browsers unlock **Camera + Gyroscope**, choose any game, tap **🥽 Smartphone VR Headset**, and slide your phone into your headset!

### 🌍 All 12 VR Worlds

| # | World | Difficulty | Hand Gestures & Core Gameplay |
| :-: | :--- | :---: | :--- |
| **1** | ⭐ **Space Station Survival** *(Top Pick)* | Advanced | Explore a 4-bay 360° orbital spaceship overlooking a rotating 3D Earth; grab zero-G O₂ canisters, plasma-weld sparking hull breaches, pull breakers, purge the airlock, and blast alien drones. |
| **2** | **Wizard's Realm** | Advanced | Defend a floating Sky-Citadel Mana Core using spell gestures: AoE Fireball thrusts, 3-target Chain Lightning points, projectile-reflecting Hexagonal Arcane Shields, and Arcane Novas. |
| **3** | **Haunted Mansion VR** | Advanced | Explore 5 storm-lit Gothic Victorian mansion rooms with a 3D volumetric UV flashlight; search drawers for skeleton keys, solve 5 cursed puzzles, and banish phantoms. |
| **4** | **Deep Ocean Explorer** | Intermediate | Swim with physical arm strokes across 4 underwater biomes (Coral Reef, Crystal Caverns, Sunken Galleon, Hydrothermal Trench), loot chests & giant pearls, bio-scan 5 marine species, and pulse sonic waves. |
| **5** | **Zombie Apocalypse VR** | Advanced | Defend a 3-window survivor bunker with an upgradeable 3D Pistol / Shotgun / Pulse Carbine (2.5× headshots), physical waist-pouch reloading, supply drops, and scrap barricade repairs. |
| **6** | **Cyber Hacker VR** | Intermediate | Jack into a neon mainframe to physically tap 3D holographic hex-keys (`A1`–`F6`), twist your wrist to rotate a 3D Encryption Data-Cube, route laser logic gates, and shatter Black-ICE drones. |
| **7** | **Dragon Rider** | Advanced | First-person saddle flight on an articulated wing-flapping 3D Dragon across Alpine Peaks, Cloud Citadels, and Volcanic Calderas; steer glowing reins, breathe Dragonfire, and fly through mana rings. |
| **8** | **Robot Factory VR** | Intermediate | Grab 3D cores, servo legs, plasma arms, and sensor heads, twist-align them to blueprint angles, wire chest conduits, and pull the Test Lever to watch 5 robot classes walk and fire in the arena. |
| **9** | **Time Travel Dimension** | Advanced | Trigger a spherical Chrono-Wave to shift the entire 3D sanctuary between Golden Antiquity (1000 BCE) and Quantum Midnight (3026 CE) across 5 cross-century paradox puzzles. |
| **10** | **Asteroid Miner** | Intermediate | Sit inside a glass-canopy mining pod, crack crystal-veined asteroids with twin plasma lasers, reel Quantum Cores into your scoop with a tractor cone, and press 3D cockpit upgrade buttons. |
| **11** | **Cyber Parkour VR** | Advanced | *STRIDE*-inspired neon rooftop parkour: swing arms to sprint, flick upward to vault skyline chasms, climb vertical cyber-towers hand-over-hand, duck drone lasers, and ride zip-rails. |
| **12** | **Alchemy Simulator** | Intermediate | Grab 6 enchanted reagent flasks in a candlelit wizard lab, tilt your wrist to pour glowing fluid streams into a bubbling cauldron, stir brews, and discover 10 secret potion recipes. |

---

## 🦾 2. Iron Man: Repulsor Defense (`iron-man/`)

A desktop **Python + OpenCV + MediaPipe** AR shooter featuring a Mark-85 J.A.R.V.I.S. helmet visor HUD, red-and-gold exo-gauntlet hand tracking for up to **2 hands**, 4 zombie classes, and synthesized repulsor plasma audio.

- **✊ Closed Hand (Fist) → SAFE / NO FIRE:** Locks your repulsor (`CLOSED: SAFE (NO FIRE)`) so you can aim freely while charging the Arc Reactor.
- **🖐️ Open Hand (Open Palm) → SHOOTS REPULSOR:** Ignites a spinning cyan-white palm repulsor turbine (`OPEN: FIRING!`) that blasts plasma beams into zombies!
- **🙌 Both Hands Open → UNIBEAM OVERDRIVE:** Fires dual repulsors with 1.45× Unibeam bonus damage.

```bat
pip install mediapipe opencv-contrib-python sounddevice
cd iron-man
start.bat
```

---

## 📷 3. Webcam AI Motion Arcade (5 Camera Games)

Each game runs entirely locally in your browser with off-thread Web Worker AI tracking and procedural WebAudio:

1. **🍉 Hand Ninja (`fruit-ninja/`)** — `fruit-ninja\start.bat` (`http://localhost:8000`)  
   Slice 10 falling fruits per round using your index fingertip & palm with One-Euro low-latency tracking, combos, and split-half physics.
2. **🏀 Hand Hoops (`basketball/`)** — `basketball\start.bat` (`http://localhost:8001`)  
   Grab the 3D basketball on-screen and flick your hand upward to shoot swishes and *On Fire* streaks against a 60-second clock.
3. **🏎️ Face Racer (`face-racer/`)** — `face-racer\start.bat` (`http://localhost:8002`)  
   Retro pseudo-3D highway racer: tilt or turn your head left/right to steer through traffic and **open your mouth wide** for 🔥 NITRO boost!
4. **🏃‍♂️ Real-Life Temple Run (`temple-run/`)** — `temple-run\start.bat` (`http://localhost:8003`)  
   Full-body pose-tracked endless runner where the explorer mirrors your arms and lean: step left/right for lanes, jump over logs/fire, and squat to slide under branches.
5. **⚽ Flick Football (`football/`)** — `football\start.bat` (`http://localhost:8004`)  
   3D night-stadium penalty shootout: place your hand over the ball and flick upward at an angle to curve shots past a diving goalkeeper into top-corner targets.

---

## 🕹️ 4. Classic Browser Games

- **`chess.html`** — Interactive browser Chess game (open directly in any browser).
- **`Ground_crawler.html`** — Retro 8×8 grid dungeon crawler built with HTML, CSS, and vanilla JavaScript (`WASD` movement, treasures, enemies, health system, and level progression).

---

*See [`readme.txt`](./readme.txt) for the full plain-text quick-reference manual.*

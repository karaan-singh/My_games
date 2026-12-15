================================================================================
  MY_GAMES - AI CAMERA MOTION, SMARTPHONE VR ARCADE & CLASSIC GAMES COLLECTION
  Repository: https://github.com/karaan-singh/My_games
  Live Play : https://karaan-singh.github.io/My_games/
  MR Reality: https://karaan-singh.github.io/My_games/mr-passthrough/
  VR Arcade : https://karaan-singh.github.io/My_games/vr-arcade/
  Iron Man  : https://karaan-singh.github.io/My_games/iron-man/
================================================================================

OVERVIEW
--------
A complete collection of 21 playable games spanning five categories:
  0. MR REALITY BREACH & 3D AIR PEN (Mixed Reality Camera Passthrough!)
     - Location: mr-passthrough/  |  Live: https://karaan-singh.github.io/My_games/mr-passthrough/
     - Crystal-Clear 1080p Full-HD Camera Passthrough (continuous autofocus,
       full-brightness unmasked reality feed, and 1-tap Clean HUD toggle).
     - Mobile Portrait / Landscape Orientation Switcher (cycles Auto, Landscape ↻,
       Landscape ↺, and Portrait — works even when OS auto-rotate is locked or on iOS!).
     - MR 3D Air Pen: Pinch thumb + index finger in front of the camera (or drag
       with your finger/mouse) to paint floating, world-locked 3D volumetric neon
       sculptures in mid-air inside your real room (7 colors incl. Rainbow, 3 brush
       sizes, touch depth slider, Undo & Clear).
     - Also includes MR Portal Invasion (Open Palm blasts rifts & drones) and
       MR Room Studio (grab & place 3D orreries, bots, tesseracts & hoverjets).
  1. VR ARCADE (12 Lightweight 3D WebGL Smartphone-VR + Hand-Tracking Worlds)
  2. IRON MAN: REPULSOR DEFENSE (Python + OpenCV + MediaPipe Desktop AR Game)
  3. WEBCAM AI MOTION ARCADE (5 Browser Camera Games: Hand, Face & Body Pose AI)
  4. CLASSIC BROWSER GAMES (2 Zero-Dependency HTML Games: Chess & Ground Crawler)

Every camera/VR game bundles its own AI models and 3D runtime locally for fast,
offline-capable 60 FPS gameplay AND includes full mouse/keyboard or gaze-dwell
fallbacks so every game is playable even without a webcam or VR headset.


================================================================================
1. VR ARCADE - 12 SMARTPHONE VR & 3D HAND-TRACKING WORLDS (vr-arcade/)
================================================================================
Location : vr-arcade/
Launcher : Double-click  vr-arcade\start.bat  (or run: python vr-arcade/server.py)
Desktop  : http://localhost:8010
Phone VR : https://<YOUR-PC-WIFI-IP>:8443  (scan the live QR code on the Hub!)

HOW TO PLAY ON A SMARTPHONE ATTACHED TO A VR HEADSET:
  1. Run vr-arcade\start.bat on your PC.
  2. Connect your smartphone to the same Wi-Fi network and scan the QR code
     shown at http://localhost:8010 (on first connect, tap "Advanced -> Proceed"
     on the local self-signed HTTPS prompt so mobile browsers unlock Camera &
     Gyroscope sensors).
  3. Select Rear Camera (default on mobile so your phone's outward-facing back
     camera tracks your hands in front of the VR headset) and tune your VR Lens
     IPD (52-76 mm).
  4. Pick any of the 12 worlds -> tap "Smartphone VR Headset (Split-Screen +
     Camera Hands)" -> place your phone inside the VR headset!
  5. Closed-front VR headset? Every interactive target also supports hands-free
     3D Gaze-Dwell Reticle + Screen Tap, as well as Desktop Mouse & Keyboard.

THE 12 VR WORLDS:
  01. Space Station Survival [TOP PICK | Advanced] (vr-arcade/games/01-space-station/)
      - Multi-bay 360-degree orbital station overlooking a rotating 3D Earth.
      - Hands: Grab drifting zero-G O2 canisters, plasma-weld sparking hull
        breaches, pull power breakers, purge airlock, and blast alien drones.

  02. Wizard's Realm [Advanced] (vr-arcade/games/02-wizards-realm/)
      - Defend a floating Sky-Citadel Mana Core against waves of fantasy beasts.
      - Hands: Thrust/pinch for AoE Fireballs, point/V-sign for Chain Lightning,
        raise an Open Palm for projectile-reflecting Arcane Shields, and cast
        Arcane Nova Ultimates.

  03. Haunted Mansion VR [Advanced] (vr-arcade/games/03-haunted-mansion/)
      - Explore 5 storm-lit Gothic Victorian mansion rooms and escape the crypt.
      - Hands: Aim a 3D volumetric UV flashlight, open drawers/chests, grab
        skeleton keys, solve 5 tactile cursed puzzles, and banish phantoms.

  04. Deep Ocean Explorer [Intermediate] (vr-arcade/games/04-deep-ocean/)
      - Dive across Sunlit Coral Reefs, Bioluminescent Caverns, a Sunken Galleon,
        and a Deep Hydrothermal Trench.
      - Hands: Physical arm-stroke swimming, loot treasure chests & giant pearls,
        bio-scan 5 marine species, refill O2 at bubble vents, pulse sonic waves.

  05. Zombie Apocalypse VR [Advanced] (vr-arcade/games/05-zombie-apocalypse/)
      - Hold a fortified 3-window survivor bunker at night against zombie hordes.
      - Hands: Aim & fire 3D Pistol / Shotgun / Pulse Carbine (2.5x headshots),
        lower hand to waist pouch to reload, scavenge crates & repair barricades.

  06. Cyber Hacker VR [Intermediate] (vr-arcade/games/06-cyber-hacker/)
      - Jack into a glowing neon cyberspace mainframe to breach security ICE.
      - Hands: Physically tap 3D holographic hex-keys (A1-F6), twist your wrist
        to rotate the 3D Encryption Data-Cube, route laser conduits & swat viruses.

  07. Dragon Rider [Advanced] (vr-arcade/games/07-dragon-rider/)
      - Soar first-person on a wing-flapping 3D Dragon through Alpine Peaks,
        Cloud Citadels, and Volcanic Calderas.
      - Hands: Steer glowing reins, unleash roaring Dragonfire on blockades and
        sky-goblins, and fly through golden mana rings.

  08. Robot Factory VR [Intermediate] (vr-arcade/games/08-robot-factory/)
      - Assemble 5 classes of 3D robots in a futuristic robotics bay.
      - Hands: Grab cores, servo legs, plasma arms & sensor heads, twist wrist
        to align blueprint angles, wire chest conduits & pull the Test Arena Lever.

  09. Time Travel Dimension [Advanced] (vr-arcade/games/09-time-travel/)
      - Solve 5 cross-century paradox chambers by shifting between Golden
        Antiquity (1000 BCE) and Quantum Midnight (3026 CE).
      - Hands: Trigger the Chrono-Portal ripple wave, plant seeds in the Past to
        grow giant tree bridges in the Future, block lasers & align light prisms.

  10. Asteroid Miner [Intermediate] (vr-arcade/games/10-asteroid-miner/)
      - Pilot a panoramic glass-canopy mining pod in a glittering asteroid belt.
      - Hands: Fire twin plasma mining lasers, reel rare Quantum Cores in with a
        tractor cone, blast volatile meteors & press 3D cockpit upgrade buttons.

  11. Cyber Parkour VR [Advanced] (vr-arcade/games/11-cyber-parkour/)
      - First-person rooftop parkour high above a neon cyberpunk metropolis.
      - Hands: Swing arms to sprint, flick upward to leap skyline gaps, climb
        vertical cyber-towers hand-over-hand, duck drone lasers & ride zip-rails.

  12. Alchemy Simulator [Intermediate] (vr-arcade/games/12-alchemy-simulator/)
      - Brew enchanted potions inside a cozy candlelit 3D wizard's laboratory.
      - Hands: Grab 6 reagent flasks, tilt wrist to pour glowing fluid streams
        into a bubbling cauldron, stir brews, and discover 10 magical recipes.


================================================================================
2. IRON MAN: REPULSOR DEFENSE - PYTHON + OPENCV + MEDIAPIPE (iron-man/)
================================================================================
Location     : iron-man/
Requirements : Python 3.10+ with opencv-contrib-python, mediapipe, numpy, sounddevice
               Install:  pip install mediapipe opencv-contrib-python sounddevice
Launch       : Double-click  iron-man\start.bat  (or run: python iron_man_game.py)

HAND GESTURE RULES:
  - CLOSED HAND (Fist)      -> SAFE / LOCKED: Will NOT shoot! Freely aim your
                               red Stark reticle while charging the Arc Reactor.
  - OPEN HAND   (Open Palm) -> FIRES REPULSOR: Blasts glowing cyan-white plasma
                               beams from your palm core to vaporize zombies!
  - BOTH HANDS OPEN         -> DUAL REPULSORS + UNIBEAM OVERDRIVE (1.45x damage)!
  - Shortcuts               -> [F] Fullscreen | [R] Restart | [Q / ESC] Quit


================================================================================
3. WEBCAM AI MOTION ARCADE - 5 BROWSER CAMERA GAMES
================================================================================
Each game runs locally via Python's built-in HTTP server (just double-click its
start.bat file) and runs AI tracking in a background Web Worker for 60 FPS play:

  * Hand Ninja (Fruit Slicer)   - fruit-ninja/start.bat   (http://localhost:8000)
      Swipe your index finger & palm in front of the camera to slice 10 falling
      fruits per round with combos, split-half physics, juice splashes & audio.

  * Hand Hoops (3D Basketball)  - basketball/start.bat    (http://localhost:8001)
      Grab the 3D basketball with your hand and flick upward to shoot 3-pointers,
      swishes, and "On Fire" streaks against a 60-second shot clock.

  * Face Racer (Head Steering)  - face-racer/start.bat    (http://localhost:8002)
      OutRun-style retro 3D highway racer controlled with your face: tilt or turn
      your head left/right to steer through traffic, and open your mouth wide to
      ignite NITRO flames!

  * Real-Life Temple Run        - temple-run/start.bat    (http://localhost:8003)
      Full-body pose tracking endless runner where the 3D explorer mirrors your
      body: step left/right to switch lanes, jump to clear logs & fire, squat to
      slide under vine branches, and raise both hands to start!

  * Flick Football (Penalties)  - football/start.bat      (http://localhost:8004)
      3D night-stadium penalty shootout: place your hand over the ball and flick
      upward at an angle to curve shots past a diving goalkeeper into top-corner
      bonus targets (10 penalties per round).


================================================================================
4. CLASSIC BROWSER GAMES (ROOT FOLDER)
================================================================================
Open directly in any browser (no server or install required):
  * chess.html          - Classic interactive browser Chess game.
  * Ground_crawler.html - Retro 8x8 dungeon crawler (WASD movement, treasures,
                          enemies, health & level progression).


================================================================================
PROJECT STRUCTURE
================================================================================
My_games/
|-- readme.txt                  (This complete plain-text documentation guide)
|-- README.md                   (GitHub Markdown documentation)
|-- chess.html                  (Classic Chess browser game)
|-- Ground_crawler.html         (8x8 Retro Dungeon Crawler browser game)
|-- index.html                  (21-Game GitHub Pages Master Portal + Smartphone QR)
|-- mr-passthrough/             (Mixed Reality 1080p Passthrough + MR 3D Air Pen + Mobile Orient)
|-- iron-man/                   (Python + OpenCV + Web MediaPipe Iron Man Repulsor game)
|-- vr-arcade/                  (12 Smartphone Stereo VR + 3D Hand-Tracking Worlds)
|   |-- server.py               (Dual HTTP :8010 + Auto-SSL HTTPS :8443 + QR SVG)
|   |-- index.html              (VR Arcade Launcher Hub with Wi-Fi QR pairing)
|   |-- engine/                 (Shared Three.js Stereo VR + MediaPipe Hand Engine)
|   `-- games/                  (01-space-station ... 12-alchemy-simulator)
|-- fruit-ninja/                (Camera Hand-Swipe Fruit Slicer)
|-- basketball/                 (Camera Hand-Flick 3D Basketball)
|-- face-racer/                 (Camera Face-Controlled 3D Highway Racer)
|-- temple-run/                 (Camera Full-Body Pose-Tracked Endless Runner)
`-- football/                   (Camera Hand-Flick 3D Penalty Shootout)
================================================================================

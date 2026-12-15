@echo off
cd /d "%~dp0"
echo Starting VR Arcade (12 Smartphone VR Games)...
start "" http://localhost:8010
python server.py

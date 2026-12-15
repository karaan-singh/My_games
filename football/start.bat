@echo off
cd /d "%~dp0"
echo Starting Flick Football at http://localhost:8004
start "" http://localhost:8004
python -m http.server 8004

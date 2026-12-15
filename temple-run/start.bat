@echo off
cd /d "%~dp0"
echo Starting Real-Life Temple Run at http://localhost:8003
start "" http://localhost:8003
python -m http.server 8003

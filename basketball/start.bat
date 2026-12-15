@echo off
cd /d "%~dp0"
echo Starting Hand Hoops at http://localhost:8001
start "" http://localhost:8001
python -m http.server 8001

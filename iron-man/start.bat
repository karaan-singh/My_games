@echo off
cd /d "%~dp0"
echo Launching IRON MAN: REPULSOR DEFENSE (OpenCV + MediaPipe)...
py -3.14 iron_man_game.py
if errorlevel 1 pause

@echo off
cd /d "%~dp0.."
echo Starting MR Passthrough Reality Breach at http://localhost:8015/mr-passthrough/
start "" http://localhost:8015/mr-passthrough/
python -m http.server 8015

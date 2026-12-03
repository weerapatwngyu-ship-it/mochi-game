@echo off
rem Double-click to play: starts the local server and opens the game in your browser.
rem Close this window to stop the server.
cd /d "%~dp0"
start "" http://localhost:5173/
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Port 5173

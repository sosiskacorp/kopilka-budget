@echo off
cd /d "%~dp0"
echo Building production bundle...
call npm run build
if errorlevel 1 exit /b 1
echo Starting local offline server on http://localhost:4173 ...
start "" "http://localhost:4173"
call npx vite preview --port 4173 --strictPort

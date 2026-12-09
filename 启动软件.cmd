@echo off
setlocal
cd /d "%~dp0"
set "ELECTRON_RUN_AS_NODE="
set "FILE_ORBIT_TEST_DATA="
if not exist "node_modules\electron\dist\electron.exe" (
  echo Local dependencies are missing. Run npm ci in this folder first.
  pause
  exit /b 1
)
start "" "node_modules\electron\dist\electron.exe" "."

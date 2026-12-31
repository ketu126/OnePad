@echo off
setlocal
cd /d "%~dp0"
set "PY_EXE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if not exist "%PY_EXE%" set "PY_EXE=python"
"%PY_EXE%" build.py || goto fail
"%PY_EXE%" build.py --rf 2 || goto fail
echo Both TL3228X firmware sets are ready in images.
exit /b 0
:fail
echo Build failed. See README.md for the compiler path.
exit /b 1

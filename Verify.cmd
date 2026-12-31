@echo off
cd /d "%~dp0"
".\driver\runtime\node.exe" verify.cjs
if errorlevel 1 goto bad
if "%~1"=="" pause
exit /b 0
:bad
if "%~1"=="" pause
exit /b 1

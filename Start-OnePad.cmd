@echo off
cd /d "%~dp0driver"
title OnePad TL3228X
".\runtime\node.exe" onepad.cjs --open
if errorlevel 1 pause

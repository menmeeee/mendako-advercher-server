@echo off
set PYTHONUTF8=1
chcp 65001 >nul
where py >nul 2>nul
if %errorlevel%==0 (py -3 "%~dp0mendako.py" %*) else (python "%~dp0mendako.py" %*)

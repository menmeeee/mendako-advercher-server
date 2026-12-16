@echo off
chcp 65001 >nul
set "D=%~dp0"
if "%D:~-1%"=="\" set "D=%D:~0,-1%"
powershell -NoProfile -Command "$d='%D%'; $p=[Environment]::GetEnvironmentVariable('Path','User'); if(-not $p){$p=''}; $n=($p -split ';' | Where-Object { $_ -and $_ -ne $d }) -join ';'; [Environment]::SetEnvironmentVariable('Path',$n,'User'); Write-Host '登録を解除しました'"
echo.
echo 続けて mendako_install.bat をダブルクリックすると、登録し直せます。
pause

@echo off
chcp 65001 >nul
set "D=%~dp0"
if "%D:~-1%"=="\" set "D=%D:~0,-1%"
powershell -NoProfile -Command "$d='%D%'; $p=[Environment]::GetEnvironmentVariable('Path','User'); if(-not $p){$p=''}; if(($p -split ';') -notcontains $d){[Environment]::SetEnvironmentVariable('Path',(($p.TrimEnd(';')+';'+$d).TrimStart(';')),'User'); Write-Host '登録しました'} else {Write-Host 'すでに登録済みです'}"
echo.
echo 新しいコマンドプロンプトを開いて  mendako  と入力してください。
pause

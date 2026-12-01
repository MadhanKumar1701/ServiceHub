@echo off
setlocal
REM =========================================================
REM Start the isolated ServiceHub MySQL instance on 127.0.0.1:3307
REM Does NOT touch the MySQL80 service on port 3306.
REM The real work is in start-local-mysql.ps1 (fully detached spawn).
REM =========================================================
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-local-mysql.ps1"
exit /b %ERRORLEVEL%

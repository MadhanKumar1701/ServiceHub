@echo off
setlocal
REM =========================================================
REM Stop ONLY the isolated ServiceHub MySQL instance (port 3307).
REM The MySQL80 service on 3306 is never touched.
REM =========================================================
set "ROOT=%~dp0..\.."
for %%I in ("%ROOT%") do set "ROOT=%%~fI"

set "MYSQLADMIN=C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqladmin.exe"
set "ADMINCNF=%ROOT%\.localdb\mysqladmin.cnf"

netstat -ano | findstr /R /C:"127.0.0.1:3307 .*LISTENING" >nul 2>&1
if errorlevel 1 (
  echo [INFO] Port 3307 is not listening - isolated instance is already down.
  exit /b 0
)

if not exist "%ADMINCNF%" (
  echo [ERROR] Missing credential file: %ADMINCNF%
  exit /b 1
)

echo [INFO] Requesting graceful shutdown of the isolated instance ...
"%MYSQLADMIN%" --defaults-extra-file="%ADMINCNF%" shutdown
if errorlevel 1 (
  echo [ERROR] Graceful shutdown failed. Nothing was force-killed.
  exit /b 1
)

set /a TRIES=0
:w1
set /a TRIES+=1
netstat -ano | findstr /R /C:"127.0.0.1:3307 .*LISTENING" >nul 2>&1
if errorlevel 1 goto done
if %TRIES% GEQ 20 goto stuck
REM ping is used instead of timeout: Git for Windows' GNU timeout would shadow it.
ping -n 2 127.0.0.1 >nul
goto w1

:stuck
echo [WARN] Port 3307 still listening after 40s - check the process manually.
exit /b 1

:done
echo [OK] Isolated MySQL stopped. Port 3307 is free. MySQL80 on 3306 untouched.
exit /b 0

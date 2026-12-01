@echo off
setlocal
REM =========================================================
REM Run ServiceHub backend on the project-scoped JDK 25 against the
REM isolated MySQL instance (127.0.0.1:3307 / servicehub_demo).
REM The machine-wide Java configuration is not touched.
REM =========================================================
set "ROOT=%~dp0..\.."
for %%I in ("%ROOT%") do set "ROOT=%%~fI"

if not exist "%ROOT%\.tools\jdk-25\bin\java.exe" (
  echo [ERROR] Project JDK 25 not found at %ROOT%\.tools\jdk-25
  exit /b 1
)
if not exist "%ROOT%\backend\target\servicehub-backend-1.0.0.jar" (
  echo [ERROR] Jar missing - build first:  cd backend ^&^& mvn package
  exit /b 1
)

call "%ROOT%\scripts\local-db\env.cmd"
if errorlevel 1 exit /b 1

echo [INFO] Starting ServiceHub backend on JDK 25 ^(default port 8080, or SERVER_PORT^) ...
set "JAVA_HOME=%ROOT%\.tools\jdk-25"
cd /d "%ROOT%\backend"
"%ROOT%\.tools\jdk-25\bin\java.exe" -jar target\servicehub-backend-1.0.0.jar
exit /b %ERRORLEVEL%

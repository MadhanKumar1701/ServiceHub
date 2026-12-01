@echo off
REM =========================================================
REM Load ServiceHub local-dev settings into the CURRENT CMD session.
REM   call scripts\local-db\env.cmd
REM No secrets are stored here: the loopback URL and user are literal,
REM everything secret is read from the git-ignored .localdb\servicehub.env.
REM Deliberately NO setlocal, so the variables survive in your shell.
REM =========================================================
set "ROOT=%~dp0..\.."
for %%I in ("%ROOT%") do set "ROOT=%%~fI"

REM The URL deliberately carries no '&' query parameters: cmd splits an
REM unquoted '&' even inside set "X=...", and Connector/J already negotiates
REM TLS by default, so allowPublicKeyRetrieval is not needed here.
if not defined DB_URL set "DB_URL=jdbc:mysql://127.0.0.1:3307/servicehub_demo"
if not defined DB_USERNAME set "DB_USERNAME=servicehub_app"

if not exist "%ROOT%\.localdb\servicehub.env" (
  echo [ERROR] "%ROOT%\.localdb\servicehub.env" not found.
  exit /b 1
)

for /f "usebackq tokens=1,* delims==" %%A in ("%ROOT%\.localdb\servicehub.env") do (
  if "%%A"=="DB_PASSWORD" if not defined DB_PASSWORD set "DB_PASSWORD=%%B"
  if "%%A"=="JWT_SECRET" if not defined JWT_SECRET set "JWT_SECRET=%%B"
  if "%%A"=="ADMIN_EMAIL" if not defined ADMIN_EMAIL set "ADMIN_EMAIL=%%B"
  if "%%A"=="ADMIN_PASSWORD" if not defined ADMIN_PASSWORD set "ADMIN_PASSWORD=%%B"
)

REM Spring Boot reads the standard names with the highest precedence.
set "SPRING_DATASOURCE_URL=%DB_URL%"
set "SPRING_DATASOURCE_USERNAME=%DB_USERNAME%"
set "SPRING_DATASOURCE_PASSWORD=%DB_PASSWORD%"
if not defined JWT_EXPIRATION_MS set "JWT_EXPIRATION_MS=3600000"

if not defined DB_PASSWORD (
  echo [ERROR] DB_PASSWORD not found in "%ROOT%\.localdb\servicehub.env"
  exit /b 1
)
if not defined JWT_SECRET (
  echo [ERROR] JWT_SECRET not found in "%ROOT%\.localdb\servicehub.env"
  exit /b 1
)
echo [OK] Local dev settings loaded ^(127.0.0.1:3307 / servicehub_demo / %DB_USERNAME%^)
exit /b 0

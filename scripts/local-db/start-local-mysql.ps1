# =========================================================
# Start the isolated ServiceHub MySQL instance (127.0.0.1:3307).
# Launched through WMI so the server is fully detached from the
# calling console and keeps running after the window closes.
# The MySQL80 service on port 3306 is never touched.
# =========================================================
$ErrorActionPreference = 'Stop'

$root    = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$mysqld  = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe'
$conf    = Join-Path $root '.localdb\my-local.ini'
$logdir  = Join-Path $root '.localdb\logs'
$errlog  = Join-Path $logdir 'mysqld-3307.err'

if (-not (Test-Path $conf)) { Write-Host "[ERROR] Missing config: $conf"; exit 1 }
if (-not (Test-Path $logdir)) { New-Item -ItemType Directory -Path $logdir | Out-Null }

function Test-Listening {
    return [bool](Get-NetTCPConnection -LocalPort 3307 -State Listen -ErrorAction SilentlyContinue)
}

if (Test-Listening) { Write-Host '[INFO] Port 3307 is already listening - instance is up.'; exit 0 }

Write-Host '[INFO] Starting isolated MySQL on 127.0.0.1:3307 ...'
# No --console: output goes to the log-error file configured in my-local.ini.
$cmdLine = '"{0}" --defaults-file="{1}"' -f $mysqld, $conf
$res = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmdLine }
if ($res.ReturnValue -ne 0) { Write-Host "[ERROR] CreateProcess failed, code $($res.ReturnValue)"; exit 1 }

Write-Host '[INFO] Waiting for readiness ...'
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    if (Test-Listening) { Write-Host '[OK] Isolated MySQL is listening on 127.0.0.1:3307'; exit 0 }
}

Write-Host "[ERROR] Not listening after 30s. Last log lines from $errlog :"
if (Test-Path $errlog) { Get-Content $errlog -Tail 15 }
exit 1

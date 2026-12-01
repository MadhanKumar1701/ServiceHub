# Isolated local MySQL for ServiceHub (port 3307)

A **second, independent** MySQL instance used only for ServiceHub development.
It owns its own data directory and port. It never touches the `MySQL80`
service on port `3306`, `servicehub_db`, `travigo_db`, or any existing records.

| Item | Value |
| --- | --- |
| Server | MySQL Community Server 8.0.46 (same binaries as the Microsoft-installed server) |
| Port / bind | `3307` on `127.0.0.1` only (loopback) |
| Data directory | `.localdb/data` (git-ignored) |
| Config | `.localdb/my-local.ini` (git-ignored) |
| Error log | `.localdb/logs/mysqld-3307.err` |
| Database | `servicehub_demo` (`utf8mb4` / `utf8mb4_0900_ai_ci`) |
| App user | `servicehub_app` — privileges on `servicehub_demo.*` only |
| Credentials | `.localdb/servicehub.env` (git-ignored, never commit) |
| Admin credential file | `.localdb/mysqladmin.cnf` (git-ignored, used for graceful shutdown) |
| X Protocol | disabled (`mysqlx=0`) — the 3306 instance already owns 33060 |

## Start

```cmd
scripts\local-db\start-local-mysql.cmd
```

Wraps `start-local-mysql.ps1`, which launches `mysqld` fully detached (WMI `Win32_Process`,
hidden window) so it keeps running after the terminal closes. Waits up to 30 s for
`127.0.0.1:3307` to accept connections, prints the tail of `mysqld-3307.err` on failure
and exits non-zero.

## Stop

```cmd
scripts\local-db\stop-local-mysql.cmd
```

Issues a graceful `mysqladmin shutdown` using the credential file (so the password never
appears on a command line) and waits up to 40 s for the port to close. If the graceful path
fails it reports the error and force-kills nothing. The `MySQL80` service is never referenced.

## Load the connection settings (CMD)

```cmd
call scripts\local-db\env.cmd
```

This sets `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and the equivalent
`SPRING_DATASOURCE_*` names in the current window (no `setlocal`, so they
persist). The password is read from the git-ignored `.localdb\servicehub.env`;
the loopback URL and user are literal because they are not secrets.

Do **not** source `.localdb\servicehub.env` with `set VAR=...`-style loops:
cmd splits an unquoted `&`, which would truncate a JDBC URL that carries query
parameters. For that reason this database's `DB_URL` uses no `&` parameters at
all — Connector/J negotiates TLS by default, so `allowPublicKeyRetrieval` and
`useSSL` are unnecessary against the local instance.

Spring Boot reads the standard `SPRING_DATASOURCE_*` names from the
environment. The backend no longer ships an `application-local.properties`
profile file at all, so there is nothing that can shadow these values. The same
helper also loads `JWT_SECRET` and the optional `ADMIN_*` bootstrap values from
`.localdb\servicehub.env`.

## Verify by hand

```cmd
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" --protocol=TCP -h 127.0.0.1 -P 3307 -u servicehub_app -p servicehub_demo -e "SELECT @@port, DATABASE();"
```

## Notes

- The instance is **not** installed as a Windows service and does not start on boot.
- `.localdb/` is git-ignored: data, config, logs and credentials stay local.
- To rebuild from scratch: stop it, delete `.localdb/data`, then run
  `mysqld --defaults-file=.localdb/my-local.ini --initialize-insecure --console`
  and re-run the provisioning SQL. Rebuilding only affects this isolated instance.
- Never point this config at `C:\ProgramData\MySQL\MySQL Server 8.0\Data`.

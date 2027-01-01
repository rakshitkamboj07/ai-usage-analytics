# ============================================================
# AI Usage Pulse
# Local Alembic Migration Launcher
#
# Uses the existing Alembic database safety validation.
# Does not replace or disable alembic/env.py protection.
# ============================================================

$ErrorActionPreference = "Stop"

$backendDirectory = $PSScriptRoot

$python = Join-Path `
    $backendDirectory `
    ".venv\Scripts\python.exe"

$approvedTarget = "ai_analytics"

$previousTarget = $env:ALEMBIC_LOCAL_TARGET

$alembicArguments = @($args)

if (-not (Test-Path $python -PathType Leaf)) {
    throw "Backend Python virtual environment unavailable."
}

if ($alembicArguments.Count -eq 0) {
    $alembicArguments = @("current")
}

Push-Location $backendDirectory

try {

    $env:ALEMBIC_LOCAL_TARGET = $approvedTarget

    Write-Host "`nAI Usage Pulse - Alembic" -ForegroundColor Cyan

    Write-Host "Database target: $approvedTarget" -ForegroundColor Cyan

    $validation = @"
from app.core.config import settings
from app.db.session import engine

if settings.ENVIRONMENT != "development":
    raise SystemExit(
        "Local Alembic launcher requires development mode."
    )

if engine.url.get_backend_name() != "postgresql":
    raise SystemExit(
        "PostgreSQL is required."
    )

if engine.url.host not in ("localhost", "127.0.0.1", "::1"):
    raise SystemExit(
        "Remote database targets are not permitted."
    )

print("Database:", engine.url.database)
print("Local development validation: PASS")
"@

    $validation | & $python -

    if ($LASTEXITCODE -ne 0) {
        throw "Local development validation failed."
    }

    & $python -m alembic @alembicArguments

    if ($LASTEXITCODE -ne 0) {
        throw "Alembic command failed."
    }

}
finally {

    $env:ALEMBIC_LOCAL_TARGET = $previousTarget

    Pop-Location
}
# ============================================================
# AI USAGE PULSE
# Permanent Local Development Backend Launcher
# File: start-backend.ps1
# ============================================================

[CmdletBinding()]
param(
    [switch]$CheckOnly
)

$ErrorActionPreference = "Stop"

$python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"

Write-Host ""
Write-Host "================================================" -ForegroundColor Cyan
Write-Host "AI USAGE PULSE - BACKEND STARTUP" -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan

# ============================================================
# SECTION 01 - Verify backend environment
# ============================================================

if (-not (Test-Path $python -PathType Leaf)) {
    throw "Backend virtual environment was not found."
}

if (-not (Test-Path (Join-Path $PSScriptRoot "local_preview.py"))) {
    throw "local_preview.py was not found."
}

Push-Location -LiteralPath $PSScriptRoot

try {

    $launcher = @'
import os
import sys
import base64
import secrets
import tempfile
from pathlib import Path

from pydantic import ValidationError


def main():

    # ========================================================
    # SECTION 02 - Local development configuration
    # ========================================================

    print("\n=== 01 - PREVIEW CONFIGURATION ===")

    os.environ.update(

        # Administration
        LOCAL_PREVIEW_ADMIN_OVERVIEW_APPROVED="true",

        # Copilot Studio employee directory
        COPILOT_STUDIO_MEMBERS_ENABLED="true",

        # Department analytics
        LOCAL_PREVIEW_DEPARTMENT_DETAIL_APPROVED="true",
        LOCAL_PREVIEW_DEPARTMENT_ADOPTION_APPROVED="true",

        # Cost Centres
        LOCAL_PREVIEW_COST_CENTRE_EMPLOYEES="true",

        # Report Exports
        REPORT_EXPORT_ENABLED="true",
        REPORT_EXPORT_RETENTION_HOURS="1",
        LOCAL_PREVIEW_REPORT_EXPORTS_APPROVED="true",
        LOCAL_PREVIEW_REPORT_GENERATION_ENABLED="true",
    )

    # ========================================================
    # SECTION 03 - Secure temporary report storage
    # ========================================================

    with tempfile.TemporaryDirectory(
        prefix="AIUsagePulse-ReportPreview-",
        ignore_cleanup_errors=True,
    ) as temporary_directory:

        directory = Path(temporary_directory).resolve()

        os.environ["REPORT_EXPORT_STORAGE_DIR"] = str(
            directory
        )

        encryption_key = secrets.token_bytes(32)

        encoded_key = base64.b64encode(
            encryption_key
        ).decode("ascii")

        os.environ["REPORT_EXPORT_ENCRYPTION_KEY"] = (
            encoded_key
        )

        print("\n=== 02 - REPORT STORAGE ===")

        print("Temporary report directory: PASS")
        print("Absolute directory:", directory.is_absolute())
        print("Directory exists:", directory.is_dir())
        print("Standard Base64 encryption: PASS")
        print("32-byte encryption key: PASS")
        print("Encryption key remains private.")

        # ====================================================
        # SECTION 04 - Application settings validation
        # ====================================================

        print("\n=== 03 - APPLICATION SETTINGS ===")

        try:

            from app.core.config import settings

        except ValidationError as error:

            print("\nSETTINGS VALIDATION FAILED")

            for item in error.errors():

                print(
                    "Field:",
                    ".".join(
                        str(part) for part in item["loc"]
                    ) or "Settings",
                )

                print("Reason:", item["msg"])

            return 1

        if settings.ENVIRONMENT != "development":

            print("Development environment required.")
            return 1

        # Existing privacy approvals must come from
        # the approved backend configuration.

        checks = {

            "Development environment":
                settings.ENVIRONMENT == "development",

            "Live analytics approved":
                settings.PRIVACY_LIVE_DATA_RELEASE_APPROVED,

            "Report exports enabled":
                settings.REPORT_EXPORT_ENABLED,

            "Report retention approved":
                settings.PRIVACY_REPORT_EXPORT_RETENTION_APPROVED,

            "Report storage configured":
                settings.REPORT_EXPORT_STORAGE_DIR is not None,

            "Report encryption configured":
                settings.REPORT_EXPORT_ENCRYPTION_KEY is not None,

            "Valid report retention":
                (
                    settings.REPORT_EXPORT_RETENTION_HOURS
                    is not None
                    and
                    settings.REPORT_EXPORT_RETENTION_HOURS >= 1
                ),
        }

        for name, value in checks.items():

            result = "PASS" if value is True else "FAILED"

            print(f"{name:<42} {result}")

        if not all(value is True for value in checks.values()):

            print("\nBackend configuration validation failed.")
            return 1

        actual_key = settings.get_report_export_encryption_key()

        if len(actual_key) != 32:

            print("Application encryption validation failed.")
            return 1

        print("Application encryption validation: PASS")

        # ====================================================
        # SECTION 05 - Preview feature validation
        # ====================================================

        print("\n=== 04 - FEATURE VALIDATION ===")

        import local_preview

        feature_checks = {

            "Report preview approved":
                local_preview.report_preview_approved(),

            "Report generation approved":
                local_preview.generation_approved(),

            "Department detail approved":
                local_preview.department_detail_preview_approved(),

            "Cost Centre employee flag":
                os.getenv(
                    "LOCAL_PREVIEW_COST_CENTRE_EMPLOYEES"
                ) == "true",

            "Local backend binding":
                local_preview.HOST in (
                    "127.0.0.1",
                    "localhost",
                    "::1",
                ),
        }

        for name, value in feature_checks.items():

            result = "PASS" if value is True else "FAILED"

            print(f"{name:<42} {result}")

        print(
            "Department adoption approved:",
            local_preview.department_adoption_preview_approved(),
        )

        print(
            "Admin overview approved:",
            local_preview.admin_overview_preview_approved(),
        )

        # DATAVERSE_STARTUP_CONFIGURATION_BEGIN

        from app.integrations.dataverse_client import (
            get_dataverse_environment,
        )

        dataverse_k_hub = get_dataverse_environment(
            "K-HUB-ENV"
        )

        dataverse_preprod = get_dataverse_environment(
            "PREPROD-COPILOT"
        )

        if (
            dataverse_k_hub.base_url
            == dataverse_preprod.base_url
        ):

            raise RuntimeError(
                "Dataverse environments must have distinct URLs."
            )

        print("Dataverse K-HUB-ENV configured: PASS")

        print("Dataverse PREPROD-COPILOT configured: PASS")

        print("Dataverse environment isolation: PASS")

        # DATAVERSE_STARTUP_CONFIGURATION_END

        if not all(
            value is True
            for value in feature_checks.values()
        ):

            print("\nFeature validation failed.")
            return 1

        # ====================================================
        # SECTION 06 - PostgreSQL database verification
        # ====================================================

        print("\n=== 05 - DATABASE VERIFICATION ===")

        from sqlalchemy import inspect, text
        from app.db.session import get_db

        dependency = get_db()

        db = next(dependency)

        try:

            connection_test = db.execute(
                text("SELECT 1")
            ).scalar_one()

            if connection_test != 1:

                print("PostgreSQL connection failed.")
                return 1

            print("PostgreSQL connection: PASS")

            inspector = inspect(db.connection())

            if not inspector.has_table("report_exports"):

                print("Report exports table missing.")
                return 1

            print("Report exports table: PASS")

        finally:

            db.rollback()
            dependency.close()

        # ====================================================
        # SECTION 07 - Validation completed
        # ====================================================

        print()
        print("================================================")
        print("ALL REQUIRED BACKEND CHECKS PASSED")
        print("================================================")

        if sys.argv[1] == "check":

            print("\nValidation completed successfully.")
            print("Backend startup skipped in check-only mode.")

            return 0

        # ====================================================
        # SECTION 08 - Start FastAPI backend
        # ====================================================

        print("\nStarting AI Usage Pulse backend...\n")

        import uvicorn

        uvicorn.run(

            local_preview.app,

            host=local_preview.HOST,

            port=local_preview.PORT,

            reload=False,

            workers=1,

            access_log=False,

            proxy_headers=False,
        )

        return 0


try:

    exit_code = main()

except KeyboardInterrupt:

    print("\nBackend stopped.")
    exit_code = 0

except Exception as error:

    print("\nBACKEND STARTUP ERROR")
    print("Exception type:", type(error).__name__)

    if isinstance(error, ValidationError):

        for item in error.errors():
            print("Reason:", item["msg"])

    else:

        import traceback

        for frame in traceback.extract_tb(error.__traceback__):

            print(
                f"{Path(frame.filename).name} "
                f"line {frame.lineno}: "
                f"{frame.name}"
            )

    exit_code = 1

sys.exit(exit_code)
'@

    # ========================================================
    # SECTION 09 - Execute backend launcher
    # ========================================================

    $mode = if ($CheckOnly) {
        "check"
    }
    else {
        "run"
    }

    $launcher | & $python -u - $mode

    if ($LASTEXITCODE -ne 0) {

        throw "Backend startup failed. Review the validation output above."
    }

}
finally {

    Pop-Location

}
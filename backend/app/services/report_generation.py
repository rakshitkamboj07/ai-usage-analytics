from sqlalchemy.orm import Session

from app.schemas.report_exports import (
    ReportExportRequest,
    ReportFormat,
)

from app.services.report_csv import (
    generate_report_csv,
)

from app.services.report_data_collection import (
    ReportDataUnavailableError,
    ReportDataValidationError,
    collect_report_data,
)

from app.services.report_excel import (
    generate_report_excel,
)

from app.services.report_pdf import (
    generate_report_pdf,
)


# ============================================================
# SECTION 01 - Report Generation Exception
# ============================================================


class ReportGenerationError(Exception):
    pass


# ============================================================
# SECTION 02 - Unified Report Generation
# ============================================================


def generate_report(
    db: Session,
    *,
    configuration: ReportExportRequest,
    allow_recommendations: bool = False,
) -> bytes:

    report = collect_report_data(
        db,
        configuration=configuration,
        allow_recommendations=(
            allow_recommendations is True
        ),
    )

    if not report.data_available:

        raise ReportDataUnavailableError(
            "No report data available."
        )

    renderer = {
        ReportFormat.PDF: generate_report_pdf,
        ReportFormat.EXCEL: generate_report_excel,
        ReportFormat.CSV: generate_report_csv,
    }.get(
        report.configuration.format
    )

    if renderer is None:

        raise ReportDataValidationError(
            "Unsupported report format."
        )

    try:

        content = renderer(report)

    except (
        ReportDataUnavailableError,
        ReportDataValidationError,
        TimeoutError,
    ):

        raise

    except Exception as exc:

        raise ReportGenerationError(
            "Report rendering failed."
        ) from exc

    if (
        not isinstance(content, bytes)
        or not content
    ):

        raise ReportGenerationError(
            "Invalid report output."
        )

    return content


# ============================================================
# DATA INTEGRITY AND SECURITY NOTES
# ============================================================
#
# - Uses validated report configurations.
# - Reuses existing approved analytics services.
# - Supports PDF, Excel and CSV generation.
# - Missing data remains unavailable.
# - Recommendations require explicit authorization.
# - No direct Microsoft Graph requests.
# - No database commits or rollbacks.
# - No permanent file storage.
# - Authentication is enforced by the caller.
# - Export ownership is enforced separately.
#
# ============================================================
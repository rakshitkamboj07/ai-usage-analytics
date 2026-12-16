import csv
import math
import unicodedata

from datetime import date
from io import StringIO

from app.schemas.report_exports import (
    ReportExportRequest,
)

from app.services.report_data_collection import (
    CollectedReportData,
    ReportDataUnavailableError,
    ReportDataValidationError,
)


# ============================================================
# SECTION 01 - Approved Inventory Fields
# ============================================================

INVENTORY = (
    "snapshot_date enabled_seats assigned_seats "
    "available_seats overallocated_seats allocation_percent"
)


# ============================================================
# SECTION 02 - Approved CSV Export Fields
# ============================================================

FIELDS = {

    "copilot_summary": (
        "metric value unit"
    ),

    "application_activity": (
        "application observed_active_users"
    ),

    "license_inventory": (
        "product category " + INVENTORY
    ),

    "copilot_trends": (
        "report_date active_users adoption_rate "
        "prompts_submitted engagement_intensity"
    ),

    "department_adoption": (
        "department reported_users active_users "
        "adoption_percent"
    ),

    "department_licenses": (
        "department product category snapshot_date "
        "directory_users assigned_seats assignment_percent"
    ),

    "teams_license_history": (
        INVENTORY + " product_count"
    ),

    "seat_optimization": (
        "product category requested_days observed_days "
        "coverage_complete minimum_available_seats "
        "maximum_available_seats capacity_change "
        "overallocation_days first_snapshot_date "
        "latest_snapshot_date"
    ),

    "seat_inventory_history": (
        "product category " + INVENTORY
    ),
}


# ============================================================
# SECTION 03 - CSV Value Formatting
# ============================================================

def _cell(value):

    # Preserve unavailable and suppressed metrics.

    if value is None:

        return "N/A"

    # ISO reporting dates.

    if isinstance(value, date):

        return value.isoformat()

    # Boolean values.

    if isinstance(value, bool):

        return "true" if value else "false"

    # Preserve genuine numerical zero and negative values.

    if isinstance(value, int):

        return str(value)

    if isinstance(value, float) and math.isfinite(value):

        return str(value)

    # Reject unsupported values.

    if (
        not isinstance(value, str)
        or "\x00" in value
    ):

        raise ReportDataValidationError(
            "Invalid CSV value."
        )


    # ========================================================
    # SECTION 04 - Spreadsheet Formula Protection
    # ========================================================

    probe = unicodedata.normalize(
        "NFKC",
        value,
    )

    for char in probe:

        if (
            char.isspace()
            or unicodedata.category(char) == "Cf"
        ):

            continue

        if char in "=+-@":

            return "'" + value

        break

    return value


# ============================================================
# SECTION 05 - CSV Report Generator
# ============================================================

def generate_report_csv(
    report: CollectedReportData,
) -> bytes:

    cfg = ReportExportRequest.model_validate(
        report.configuration.model_dump()
    )


    # ========================================================
    # SECTION 06 - Configuration Validation
    # ========================================================

    if (
        cfg.format != "csv"
        or cfg.template == "complete_report"
        or cfg.include_charts
        or cfg.include_recommendations
        or cfg.include_methodology
    ):

        raise ReportDataValidationError(
            "Invalid CSV configuration."
        )

    if not report.data_available:

        raise ReportDataUnavailableError(
            "No report data available."
        )


    # ========================================================
    # SECTION 07 - Common CSV Metadata
    # ========================================================

    headers = [

        "template",

        "period_code",

        "selected_product",

        "section_id",

    ]

    tables = []

    seen = set()


    # ========================================================
    # SECTION 08 - Validate Report Sections
    # ========================================================

    for section in report.sections:

        key = section.section_id

        if key in seen or key not in FIELDS:

            raise ReportDataValidationError(
                "Unexpected CSV section."
            )

        seen.add(key)

        fields = FIELDS[key].split()

        if section.columns != fields:

            raise ReportDataValidationError(
                "Unexpected CSV columns."
            )

        headers.extend(

            field

            for field in fields

            if field not in headers

        )

        if (
            section.data_available
            and section.rows
        ):

            tables.append(
                (
                    key,
                    fields,
                    section.rows,
                )
            )


    # ========================================================
    # SECTION 09 - Availability Validation
    # ========================================================

    if not tables:

        raise ReportDataUnavailableError(
            "No released CSV rows."
        )


    # ========================================================
    # SECTION 10 - CSV Writer Configuration
    # ========================================================

    stream = StringIO(
        newline=""
    )

    writer = csv.DictWriter(

        stream,

        fieldnames=headers,

        quoting=csv.QUOTE_ALL,

    )

    writer.writeheader()


    # ========================================================
    # SECTION 11 - CSV Row Generation
    # ========================================================

    for key, fields, rows in tables:

        for row in rows:

            if set(row) != set(fields):

                raise ReportDataValidationError(
                    "CSV row mismatch."
                )


            # ================================================
            # Product isolation
            # ================================================

            if "category" in fields and (

                row["category"] not in {
                    "teams_premium",
                    "paid_copilot",
                }

                or (

                    cfg.product != "all"

                    and row["category"] != cfg.product

                )

            ):

                raise ReportDataValidationError(
                    "CSV product mismatch."
                )


            # ================================================
            # Approved row serialization
            # ================================================

            writer.writerow({

                "template":
                    cfg.template.value,

                "period_code":
                    cfg.period_code.value,

                "selected_product":
                    cfg.product.value,

                "section_id":
                    key,

                **{

                    field: _cell(row[field])

                    for field in fields

                },

            })


    # ========================================================
    # SECTION 12 - Final CSV Serialization
    # ========================================================

    return stream.getvalue().encode(
        "utf-8-sig"
    )


# ============================================================
# DATA INTEGRITY AND PRIVACY NOTES
# ============================================================
#
# - Existing report collection services remain authoritative.
# - Only approved analytics fields are exported.
# - No employee-level leaderboard records.
# - No administrative cost data.
# - No direct Microsoft Graph requests.
# - No fabricated records.
# - Missing values remain N/A.
# - Genuine zero values remain zero.
# - Numeric negative values remain numeric.
# - Formula-like text is escaped.
# - Unicode text is preserved.
# - No recommendations, charts or methodology in CSV.
# - The caller must enforce authenticated access.
#
# ============================================================
import csv
import io

from datetime import UTC, datetime
from unittest.mock import Mock

import pytest

from openpyxl import load_workbook

from app.schemas.report_exports import (
    ReportExportRequest,
)

from app.services import (
    report_generation as generation,
)

from app.services.report_data_collection import (
    CollectedReportData,
    ReportTable,
    ReportDataUnavailableError,
    ReportDataValidationError,
)


# ============================================================
# SECTION 01 - Approved Department Adoption Columns
# ============================================================

DEPARTMENT_COLUMNS = [
    "department",
    "reported_users",
    "active_users",
    "adoption_percent",
]


# ============================================================
# SECTION 02 - Synthetic Report Configuration
# ============================================================

def create_configuration(
    export_format="pdf",
    include_methodology=True,
):

    is_csv = export_format == "csv"

    return ReportExportRequest(
        template=(
            "copilot_adoption"
            if is_csv
            else "executive_summary"
        ),
        product=(
            "paid_copilot"
            if is_csv
            else "all"
        ),
        period_code="D90",
        format=export_format,
        include_charts=False,
        include_recommendations=False,
        include_methodology=(
            False
            if is_csv
            else include_methodology
        ),
    )


# ============================================================
# SECTION 03 - Synthetic Report Dataset
# ============================================================

def create_report(
    configuration,
    *,
    rows=None,
    data_available=True,
):

    if rows is None:

        rows = [
            {
                "department": "Engineering",
                "reported_users": 40,
                "active_users": 25,
                "adoption_percent": 62.5,
            },
            {
                "department": "Operations",
                "reported_users": 40,
                "active_users": 18,
                "adoption_percent": 45.0,
            },
            {
                "department": "Finance",
                "reported_users": None,
                "active_users": None,
                "adoption_percent": None,
            },
        ]

    for row in rows:

        assert set(row) == set(
            DEPARTMENT_COLUMNS
        ), "Invalid synthetic department columns."

    return CollectedReportData(
        report_title=(
            "Copilot Adoption"
            if configuration.format.value == "csv"
            else "Executive Summary"
        ),

        generated_at=datetime.now(UTC),

        configuration=configuration,

        data_available=data_available,

        datasets=[],

        sections=[
            ReportTable(
                section_id="department_adoption",

                title="Department Adoption",

                description=(
                    "Synthetic department adoption "
                    "data for report testing."
                ),

                columns=list(
                    DEPARTMENT_COLUMNS
                ),

                rows=rows,

                data_available=bool(rows),
            ),
        ],

        source_limitations=[
            "Synthetic test data only.",
            "Missing metrics remain unavailable.",
        ],
    )


# ============================================================
# SECTION 04 - Generation Helper
# ============================================================

def generate_test_report(
    monkeypatch,
    export_format="pdf",
    *,
    rows=None,
    include_methodology=True,
    data_available=True,
):

    configuration = create_configuration(
        export_format,
        include_methodology,
    )

    report = create_report(
        configuration,
        rows=rows,
        data_available=data_available,
    )

    collector = Mock(
        return_value=report,
    )

    monkeypatch.setattr(
        generation,
        "collect_report_data",
        collector,
    )

    db = Mock()

    content = generation.generate_report(
        db,
        configuration=configuration,
        allow_recommendations=False,
    )

    collector.assert_called_once_with(
        db,
        configuration=configuration,
        allow_recommendations=False,
    )

    return content


# ============================================================
# SECTION 05 - Actual PDF Generation
# ============================================================

def test_actual_pdf_generation(monkeypatch):

    content = generate_test_report(
        monkeypatch,
        "pdf",
    )

    assert isinstance(content, bytes)

    assert content.startswith(b"%PDF-")

    assert content.rstrip().endswith(b"%%EOF")

    assert len(content) > 100


# ============================================================
# SECTION 06 - Actual Excel Generation
# ============================================================

def test_actual_excel_generation(monkeypatch):

    content = generate_test_report(
        monkeypatch,
        "xlsx",
    )

    assert isinstance(content, bytes)

    assert content.startswith(b"PK")

    workbook = load_workbook(
        io.BytesIO(content),
        read_only=True,
        data_only=True,
    )

    try:

        assert len(workbook.sheetnames) > 0

        values = [
            value
            for sheet in workbook.worksheets
            for row in sheet.iter_rows(
                values_only=True
            )
            for value in row
        ]

        assert "Engineering" in values

        assert "Operations" in values

        assert 40 in values

        assert 25 in values

        assert 18 in values

    finally:

        workbook.close()


# ============================================================
# SECTION 07 - Actual CSV Generation
# ============================================================

def test_actual_csv_generation(monkeypatch):

    content = generate_test_report(
        monkeypatch,
        "csv",
    )

    assert isinstance(content, bytes)

    decoded = content.decode("utf-8-sig")

    reader = csv.DictReader(
        io.StringIO(decoded)
    )

    assert reader.fieldnames == [
        "template",
        "period_code",
        "selected_product",
        "section_id",
        "department",
        "reported_users",
        "active_users",
        "adoption_percent",
    ]

    records = list(reader)

    departments = {
        row["department"]: row
        for row in records
    }

    assert "Engineering" in departments

    assert "Operations" in departments

    assert "Finance" in departments

    engineering = departments["Engineering"]

    assert engineering["reported_users"] == "40"

    assert engineering["active_users"] == "25"

    assert float(
        engineering["adoption_percent"]
    ) == 62.5

    operations = departments["Operations"]

    assert operations["active_users"] == "18"

    finance = departments["Finance"]

    assert finance["reported_users"] == "N/A"

    assert finance["active_users"] == "N/A"

    assert finance["adoption_percent"] == "N/A"


# ============================================================
# SECTION 08 - All Formats Produce Binary Content
# ============================================================

@pytest.mark.parametrize(
    "export_format",
    ["pdf", "xlsx", "csv"],
)
def test_all_formats_return_bytes(
    monkeypatch,
    export_format,
):

    content = generate_test_report(
        monkeypatch,
        export_format,
    )

    assert isinstance(content, bytes)

    assert len(content) > 0


# ============================================================
# SECTION 09 - Missing Metrics
# ============================================================

@pytest.mark.parametrize(
    "export_format",
    ["pdf", "xlsx", "csv"],
)
def test_missing_metrics_are_supported(
    monkeypatch,
    export_format,
):

    content = generate_test_report(
        monkeypatch,
        export_format,
        rows=[
            {
                "department": "Finance",
                "reported_users": None,
                "active_users": None,
                "adoption_percent": None,
            },
        ],
    )

    assert isinstance(content, bytes)

    assert content

    if export_format == "csv":

        reader = csv.DictReader(
            io.StringIO(
                content.decode("utf-8-sig")
            )
        )

        records = list(reader)

        assert len(records) == 1

        assert records[0]["reported_users"] == "N/A"

        assert records[0]["active_users"] == "N/A"

        assert records[0]["adoption_percent"] == "N/A"


# ============================================================
# SECTION 10 - Special Characters
# ============================================================

@pytest.mark.parametrize(
    "export_format",
    ["pdf", "xlsx", "csv"],
)
def test_special_characters_supported(
    monkeypatch,
    export_format,
):

    content = generate_test_report(
        monkeypatch,
        export_format,
        rows=[
            {
                "department": "Research & Development",
                "reported_users": 40,
                "active_users": 20,
                "adoption_percent": 50.0,
            },
            {
                "department": 'Operations, "Global"',
                "reported_users": 40,
                "active_users": 15,
                "adoption_percent": 37.5,
            },
        ],
    )

    assert isinstance(content, bytes)

    assert content

    if export_format == "csv":

        records = list(
            csv.DictReader(
                io.StringIO(
                    content.decode("utf-8-sig")
                )
            )
        )

        names = {
            row["department"]
            for row in records
        }

        assert "Research & Development" in names

        assert 'Operations, "Global"' in names


# ============================================================
# SECTION 11 - Unavailable Data Rejection
# ============================================================

@pytest.mark.parametrize(
    "export_format",
    ["pdf", "xlsx", "csv"],
)
def test_unavailable_data_is_rejected(
    monkeypatch,
    export_format,
):

    configuration = create_configuration(
        export_format,
    )

    report = create_report(
        configuration,
        rows=[],
        data_available=False,
    )

    monkeypatch.setattr(
        generation,
        "collect_report_data",
        Mock(return_value=report),
    )

    with pytest.raises(
        ReportDataUnavailableError
    ):

        generation.generate_report(
            Mock(),
            configuration=configuration,
        )


# ============================================================
# SECTION 12 - Methodology Configuration
# ============================================================

@pytest.mark.parametrize(
    "export_format",
    ["pdf", "xlsx"],
)
@pytest.mark.parametrize(
    "include_methodology",
    [True, False],
)
def test_methodology_configuration(
    monkeypatch,
    export_format,
    include_methodology,
):

    content = generate_test_report(
        monkeypatch,
        export_format,
        include_methodology=include_methodology,
    )

    assert isinstance(content, bytes)

    assert content


# ============================================================
# SECTION 13 - Data Validation Error Propagation
# ============================================================

def test_collection_validation_error(
    monkeypatch,
):

    monkeypatch.setattr(
        generation,
        "collect_report_data",
        Mock(
            side_effect=ReportDataValidationError(
                "Synthetic validation failure."
            ),
        ),
    )

    with pytest.raises(
        ReportDataValidationError
    ):

        generation.generate_report(
            Mock(),
            configuration=create_configuration(),
        )


# ============================================================
# SECTION 14 - Renderer Error Handling
# ============================================================

def test_renderer_failure_is_wrapped(
    monkeypatch,
):

    configuration = create_configuration()

    report = create_report(configuration)

    monkeypatch.setattr(
        generation,
        "collect_report_data",
        Mock(return_value=report),
    )

    monkeypatch.setattr(
        generation,
        "generate_report_pdf",
        Mock(
            side_effect=RuntimeError(
                "Synthetic renderer failure."
            ),
        ),
    )

    with pytest.raises(
        generation.ReportGenerationError,
        match="Report rendering failed.",
    ):

        generation.generate_report(
            Mock(),
            configuration=configuration,
        )


# ============================================================
# SECTION 15 - Invalid Renderer Output
# ============================================================

@pytest.mark.parametrize(
    "invalid_content",
    [b"", None, "invalid output"],
)
def test_invalid_renderer_output_rejected(
    monkeypatch,
    invalid_content,
):

    configuration = create_configuration()

    report = create_report(configuration)

    monkeypatch.setattr(
        generation,
        "collect_report_data",
        Mock(return_value=report),
    )

    monkeypatch.setattr(
        generation,
        "generate_report_pdf",
        Mock(return_value=invalid_content),
    )

    with pytest.raises(
        generation.ReportGenerationError,
        match="Invalid report output.",
    ):

        generation.generate_report(
            Mock(),
            configuration=configuration,
        )


# ============================================================
# END OF REPORT GENERATION TESTS
# ============================================================
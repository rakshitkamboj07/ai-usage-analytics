from datetime import date
from io import BytesIO
from textwrap import wrap

from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter as col


# =========================================
# SECTION 01 - Approved Export Fields
# =========================================

FIELDS = {
    "copilot_summary":
        "metric value unit",

    "application_activity":
        "application observed_active_users",

    "license_inventory":
        "product snapshot_date enabled_seats "
        "assigned_seats available_seats "
        "overallocated_seats allocation_percent",

    "copilot_trends":
        "report_date active_users adoption_rate "
        "prompts_submitted engagement_intensity",

    "department_adoption":
        "department reported_users active_users "
        "adoption_percent",

    "department_licenses":
        "department product snapshot_date "
        "directory_users assigned_seats "
        "assignment_percent",

    "teams_license_history":
        "snapshot_date enabled_seats assigned_seats "
        "available_seats overallocated_seats "
        "allocation_percent product_count",

    "seat_optimization":
        "product requested_days observed_days "
        "coverage_complete minimum_available_seats "
        "maximum_available_seats capacity_change "
        "overallocation_days first_snapshot_date "
        "latest_snapshot_date",

    "seat_inventory_history":
        "product snapshot_date enabled_seats "
        "assigned_seats available_seats "
        "overallocated_seats allocation_percent",

    "recommendations":
        "priority title category product "
        "rationale recommended_action",
}


# =========================================
# SECTION 02 - Chart Configuration
# =========================================

CHARTS = {
    "license_inventory": (
        "assigned_seats",
        "Assigned seats",
    ),

    "application_activity": (
        "observed_active_users",
        "Observed active users",
    ),

    "department_adoption": (
        "adoption_percent",
        "Copilot adoption",
    ),

    "seat_optimization": (
        "minimum_available_seats",
        "Minimum free seats",
    ),
}


# =========================================
# SECTION 03 - Excel Report Generator
# =========================================

def generate_report_excel(report) -> bytes:

    cfg = report.configuration

    if cfg.format != "xlsx" or not report.data_available:

        raise ValueError(
            "An available XLSX report is required."
        )

    book = Workbook()

    book.remove(book.active)

    book.properties.creator = "Infocepts"

    book.properties.title = report.report_title


    # =====================================
    # SECTION 04 - Worksheet Creation
    # =====================================

    def sheet(title, keys, rows, kind=""):

        ws = book.create_sheet(title)

        ws.sheet_view.showGridLines = False

        ws.freeze_panes = "B5"

        ws.sheet_properties.pageSetUpPr.fitToPage = True

        ws.page_setup.orientation = "landscape"

        ws.page_setup.fitToWidth = 1

        ws.page_setup.fitToHeight = 0

        ws.print_title_rows = "1:4"

        widths = []


        # =================================
        # SECTION 05 - Column Formatting
        # =================================

        for j, key in enumerate(keys, 1):

            width = max(19, len(key) + 6)

            if key in (
                "dataset",
                "metric",
                "department",
                "application",
                "product",
                "title",
            ):
                width = 38

            if key in (
                "rationale",
                "recommended_action",
            ):
                width = 55

            if key == "methodology":
                width = 100

            widths.append(width)

            ws.column_dimensions[col(j)].width = width


        # =================================
        # SECTION 06 - Safe Cell Rendering
        # =================================

        def put(i, j, value, color, bold=False):

            cell = ws.cell(i, j, value)

            if isinstance(value, str):

                if len(value) > 32767:

                    raise ValueError(
                        "Excel text limit exceeded."
                    )

                # Force source strings to remain text.
                cell.data_type = "s"

            cell.font = Font(
                name="Calibri",
                size=11,
                bold=bold,
                color="FFFFFF" if bold else "102941",
            )

            cell.fill = PatternFill(
                "solid",
                fgColor=color,
            )

            cell.alignment = Alignment(
                vertical="center",
                wrap_text=True,
            )

            return cell


        # =================================
        # SECTION 07 - Report Header
        # =================================

        for i, label in enumerate(

            (
                "INFOCEPTS   /   " + title,

                f"{cfg.period_code}   /   "
                f"{cfg.product}   /   Internal use",
            ),

            1,

        ):

            ws.merge_cells(
                start_row=i,
                start_column=1,
                end_row=i,
                end_column=len(keys),
            )

            put(
                i,
                1,
                label,
                "102941" if i == 1 else "00766F",
                True,
            )

            ws.row_dimensions[i].height = 30


        # =================================
        # SECTION 08 - Table Headers
        # =================================

        for j, key in enumerate(keys, 1):

            put(
                4,
                j,
                key.replace("_", " ").title(),
                "29506A",
                True,
            )

        ws.row_dimensions[4].height = 32

        if not rows:

            put(
                5,
                1,
                "No released records",
                "F1F6F8",
            )

            return


        # =================================
        # SECTION 09 - Data Ordering
        # =================================

        if kind == "department_licenses":

            rows.sort(
                key=lambda r: (
                    r["product"],
                    r["snapshot_date"],
                    -r["assigned_seats"],
                )
            )

        elif kind in CHARTS:

            key = CHARTS[kind][0]

            rows.sort(
                key=lambda r: (
                    r.get(key) is None,
                    -(r.get(key) or 0),
                )
            )

        ws.auto_filter.ref = (
            f"A4:{col(len(keys))}{4 + len(rows)}"
        )


        # =================================
        # SECTION 10 - Data Population
        # =================================

        for i, row in enumerate(rows, 5):

            height = 24

            for j, key in enumerate(keys, 1):

                v = row.get(key)

                rate = (
                    key.endswith(("_percent", "_rate"))
                    or (
                        key == "value"
                        and row.get("metric")
                        == "Copilot adoption rate"
                    )
                )

                if v is None:

                    v = "N/A"

                elif rate:

                    v = float(v) / 100

                elif (
                    key.endswith("_date")
                    and isinstance(v, str)
                ):

                    v = date.fromisoformat(v)

                elif (
                    type(v) is int
                    and abs(v) >= 10**15
                ):

                    v = str(v)

                c = put(
                    i,
                    j,
                    v,
                    "F1F6F8" if i % 2 else "FFFFFF",
                )

                if isinstance(v, date):

                    c.number_format = "dd mmm yyyy"

                elif rate:

                    c.number_format = "0.00%"

                elif type(v) is int:

                    c.number_format = "#,##0"

                if isinstance(v, str):

                    lines = sum(
                        max(
                            1,
                            len(wrap(t, widths[j - 1] - 6)),
                        )
                        for t in v.splitlines()
                    )

                    height = max(
                        height,
                        16 * lines + 6,
                    )

            ws.row_dimensions[i].height = min(
                409,
                height,
            )


        # =================================
        # SECTION 11 - Chart Preparation
        # =================================

        if not cfg.include_charts:
            return

        if kind == "department_licenses":

            groups = {}

            for row in rows:

                groups.setdefault(
                    (
                        row["product"],
                        row["snapshot_date"],
                    ),
                    [],
                ).append(row)

            charts = [

                (
                    group,
                    "assigned_seats",
                    str(name).replace("_", " ")
                    + " assignments / "
                    + str(day),
                )

                for (name, day), group
                in groups.items()

            ]

        elif kind in CHARTS:

            charts = [
                (rows, *CHARTS[kind])
            ]

        else:

            return


        # =================================
        # SECTION 12 - Native Excel Charts
        # =================================

        start = len(rows) + 7

        for group, key, label in charts:

            known = [
                r
                for r in group
                if r.get(key) is not None
            ]

            known.sort(
                key=lambda r: r[key],
                reverse=True,
            )

            if not known or known[0][key] <= 0:
                continue

            if len(known) > 12:

                label += " (top 12)"

            known = known[:12]

            chart = BarChart()

            chart.type = "bar"

            chart.title = label

            chart.legend = None

            chart.width = 18

            chart.height = max(
                7,
                len(known) * 0.8,
            )

            first = next(
                k
                for k, item in enumerate(rows, 5)
                if item is known[0]
            )

            end = first + len(known) - 1

            chart.add_data(
                Reference(
                    ws,
                    min_col=keys.index(key) + 1,
                    min_row=first,
                    max_row=end,
                )
            )

            chart.set_categories(
                Reference(
                    ws,
                    min_col=1,
                    min_row=first,
                    max_row=end,
                )
            )

            chart.series[
                0
            ].graphicalProperties.solidFill = "00766F"

            ws.add_chart(
                chart,
                f"A{start}",
            )

            start += 24


    # =====================================
    # SECTION 13 - Overview Worksheet
    # =====================================

    sheet(
        "Report Overview",

        [
            "dataset",
            "latest_data_date",
            "observed_days",
        ],

        [
            {
                "dataset": dataset.dataset_name,

                "latest_data_date":
                    dataset.latest_data_date,

                "observed_days": getattr(
                    dataset,
                    "observed_days",
                    None,
                ),
            }

            for dataset in report.datasets
        ],
    )


    # =====================================
    # SECTION 14 - Analytics Worksheets
    # =====================================

    for section in report.sections:

        kind = section.section_id

        if (
            kind == "recommendations"
            and not cfg.include_recommendations
        ):

            continue

        rows = (
            list(section.rows)
            if section.data_available
            else []
        )

        keys = [
            key

            for key in FIELDS[kind].split()

            if (
                not rows
                or any(key in row for row in rows)
            )
        ]

        if not keys:

            raise ValueError(
                f"Unexpected report fields for {kind}"
            )

        sheet(
            kind.replace("_", " ").title(),
            keys,
            rows,
            kind,
        )


    # =====================================
    # SECTION 15 - Methodology Worksheet
    # =====================================

    if cfg.include_methodology:

        notes = [
            "N/A means unavailable, suppressed "
            "or not applicable."
        ] + list(report.source_limitations)

        sheet(
            "Methodology",

            ["methodology"],

            [
                {"methodology": note}
                for note in dict.fromkeys(notes)
            ],
        )


    # =====================================
    # SECTION 16 - Workbook Serialization
    # =====================================

    stream = BytesIO()

    book.save(stream)

    return stream.getvalue()
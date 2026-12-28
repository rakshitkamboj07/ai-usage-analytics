from datetime import datetime, timedelta
from uuid import UUID

from sqlalchemy import (
    and_,
    case,
    func,
    select,
    update,
)

from sqlalchemy.orm import Session

from app.models.report_export import ReportExport

from app.schemas.report_exports import (
    ReportExportErrorCode,
    ReportExportHistory,
    ReportExportRecord,
    ReportExportRequest,
    ReportExportStatus,
    ReportFormat,
    ReportTemplate,
)


# ============================================================
# SECTION 01 - Configuration
# ============================================================


_MAX_PAGE_SIZE = 50

_MAX_PAGE_NUMBER = 1_000_000

_MAX_SEARCH_LENGTH = 100

_MAX_SAFE_INTEGER = 9_007_199_254_740_991


_REPORT_TITLES = {

    ReportTemplate.EXECUTIVE_SUMMARY:
        "Executive Summary",

    ReportTemplate.COPILOT_ADOPTION:
        "Copilot Adoption",

    ReportTemplate.TEAMS_PREMIUM:
        "Teams Premium",

    ReportTemplate.USERS_DEPARTMENTS:
        "Users & Departments",

    ReportTemplate.SEAT_OPTIMIZATION:
        "Seat Optimization",

    ReportTemplate.COMPLETE_REPORT:
        "Complete Report",
}


# ============================================================
# SECTION 02 - Service Exceptions
# ============================================================


class ReportExportNotFoundError(Exception):

    """The requested export is unavailable."""


class InvalidExportTransitionError(Exception):

    """The requested export status transition is invalid."""


# ============================================================
# SECTION 03 - Input Validation
# ============================================================


def _validate_owner_scope(
    owner_scope: str,
) -> str:

    if (
        not isinstance(owner_scope, str)
        or not owner_scope.strip()
        or len(owner_scope) > 160
        or owner_scope != owner_scope.strip()
        or not owner_scope.isprintable()
    ):

        raise ValueError(
            "Invalid export owner scope."
        )

    return owner_scope


def _validate_export_id(
    export_id: UUID,
) -> UUID:

    if not isinstance(export_id, UUID):

        raise ValueError(
            "Invalid export identifier."
        )

    return export_id


def _validate_pagination(
    page: int,
    page_size: int,
) -> None:

    if (
        type(page) is not int
        or not 1 <= page <= _MAX_PAGE_NUMBER
    ):

        raise ValueError(
            "Invalid export history page."
        )

    if (
        type(page_size) is not int
        or not 1 <= page_size <= _MAX_PAGE_SIZE
    ):

        raise ValueError(
            "Export history page size must be "
            "between 1 and 50."
        )


def _validate_search(
    search: str | None,
) -> str | None:

    if search is None:
        return None

    if (
        not isinstance(search, str)
        or len(search) > _MAX_SEARCH_LENGTH
        or (search and not search.isprintable())
    ):

        raise ValueError(
            "Invalid report search value."
        )

    normalized = search.strip()

    return normalized or None


def _validate_file_size(
    file_size_bytes: int,
) -> None:

    if (
        type(file_size_bytes) is not int
        or not 1 <= file_size_bytes <= _MAX_SAFE_INTEGER
    ):

        raise ValueError(
            "Invalid generated report file size."
        )


# ============================================================
# SECTION 04 - Database Time
# ============================================================


def _database_time(
    db: Session,
) -> datetime:

    value = db.scalar(
        select(func.clock_timestamp())
    )

    if (
        not isinstance(value, datetime)
        or value.tzinfo is None
        or value.utcoffset() is None
    ):

        raise RuntimeError(
            "A timezone-aware database timestamp "
            "is required."
        )

    return value


# ============================================================
# SECTION 05 - Export Status Resolution
# ============================================================


def _effective_status(
    record: ReportExport,
    now: datetime,
) -> ReportExportStatus:

    status = ReportExportStatus(
        record.status
    )

    if (
        status == ReportExportStatus.COMPLETED
        and record.expires_at is not None
        and record.expires_at <= now
    ):

        return ReportExportStatus.EXPIRED

    return status


def _effective_status_expression(
    now: datetime,
):

    return case(

        (
            and_(
                ReportExport.status
                == ReportExportStatus.COMPLETED.value,

                ReportExport.expires_at.is_not(None),

                ReportExport.expires_at <= now,
            ),

            ReportExportStatus.EXPIRED.value,
        ),

        else_=ReportExport.status,
    )


# ============================================================
# SECTION 06 - Public Export Response Mapping
# ============================================================


def _build_export_record(
    record: ReportExport,
    *,
    now: datetime,
    file_available: bool = False,
) -> ReportExportRecord:

    template = ReportTemplate(
        record.template
    )

    configuration = ReportExportRequest(
        template=template,
        product=record.product,
        period_code=record.period_code,
        format=record.export_format,
        include_charts=record.include_charts,
        include_recommendations=(
            record.include_recommendations
        ),
        include_methodology=(
            record.include_methodology
        ),
    )

    status = _effective_status(
        record,
        now,
    )

    download_available = (
        file_available is True
        and status == ReportExportStatus.COMPLETED
        and record.file_size_bytes is not None
        and record.expires_at is not None
        and record.expires_at > now
    )

    return ReportExportRecord(
        export_id=record.export_id,

        report_title=_REPORT_TITLES[template],

        configuration=configuration,

        status=status,

        created_at=record.created_at,

        completed_at=record.completed_at,

        expires_at=record.expires_at,

        file_size_bytes=record.file_size_bytes,

        download_available=download_available,

        error_code=record.error_code,
    )


# ============================================================
# SECTION 07 - Retrieve Owned Export
# ============================================================


def _get_owned_export(
    db: Session,
    *,
    owner_scope: str,
    export_id: UUID,
    for_update: bool = False,
) -> ReportExport:

    owner_scope = _validate_owner_scope(
        owner_scope
    )

    export_id = _validate_export_id(
        export_id
    )

    statement = (
        select(ReportExport)
        .where(
            ReportExport.owner_scope == owner_scope,
            ReportExport.export_id == export_id,
        )
        .execution_options(
            populate_existing=True
        )
    )

    if for_update:

        statement = statement.with_for_update()

    record = db.scalar(statement)

    if record is None:

        raise ReportExportNotFoundError(
            "The requested report export "
            "is unavailable."
        )

    return record


# ============================================================
# SECTION 08 - Create Export
# ============================================================


def create_report_export(
    db: Session,
    *,
    owner_scope: str,
    configuration: ReportExportRequest,
) -> ReportExportRecord:

    owner_scope = _validate_owner_scope(
        owner_scope
    )

    if not isinstance(
        configuration,
        ReportExportRequest,
    ):

        raise ValueError(
            "A validated report configuration "
            "is required."
        )

    # Revalidate the configuration before persistence.

    validated = ReportExportRequest.model_validate(
        configuration.model_dump()
    )

    now = _database_time(db)

    record = ReportExport(

        owner_scope=owner_scope,

        template=validated.template.value,

        product=validated.product.value,

        period_code=validated.period_code.value,

        export_format=validated.format.value,

        include_charts=validated.include_charts,

        include_recommendations=(
            validated.include_recommendations
        ),

        include_methodology=(
            validated.include_methodology
        ),

        status=ReportExportStatus.PROCESSING.value,

        created_at=now,
    )

    db.add(record)

    db.flush()

    return _build_export_record(
        record,
        now=now,
    )


# ============================================================
# SECTION 09 - Complete Export
# ============================================================


def complete_report_export(
    db: Session,
    *,
    owner_scope: str,
    export_id: UUID,
    file_size_bytes: int,
    retention: timedelta,
) -> ReportExportRecord:

    _validate_file_size(
        file_size_bytes
    )

    if (
        not isinstance(retention, timedelta)
        or retention <= timedelta(0)
    ):

        raise ValueError(
            "A positive export retention "
            "duration is required."
        )

    record = _get_owned_export(
        db,
        owner_scope=owner_scope,
        export_id=export_id,
        for_update=True,
    )

    if (
        record.status
        != ReportExportStatus.PROCESSING.value
    ):

        raise InvalidExportTransitionError(
            "Only processing exports "
            "can be completed."
        )

    now = _database_time(db)

    try:

        expires_at = now + retention

    except OverflowError as exc:

        raise ValueError(
            "Invalid export retention duration."
        ) from exc

    record.status = (
        ReportExportStatus.COMPLETED.value
    )

    record.completed_at = now

    record.expires_at = expires_at

    record.file_size_bytes = file_size_bytes

    record.error_code = None

    db.flush()

    return _build_export_record(
        record,
        now=now,
    )


# ============================================================
# SECTION 10 - Fail Export
# ============================================================


def fail_report_export(
    db: Session,
    *,
    owner_scope: str,
    export_id: UUID,
    error_code: ReportExportErrorCode,
) -> ReportExportRecord:

    if not isinstance(
        error_code,
        ReportExportErrorCode,
    ):

        raise ValueError(
            "A supported export error code "
            "is required."
        )

    record = _get_owned_export(
        db,
        owner_scope=owner_scope,
        export_id=export_id,
        for_update=True,
    )

    if (
        record.status
        != ReportExportStatus.PROCESSING.value
    ):

        raise InvalidExportTransitionError(
            "Only processing exports "
            "can be marked as failed."
        )

    now = _database_time(db)

    record.status = (
        ReportExportStatus.FAILED.value
    )

    record.completed_at = now

    record.error_code = error_code.value

    record.file_size_bytes = None

    record.expires_at = None

    db.flush()

    return _build_export_record(
        record,
        now=now,
    )


# ============================================================
# SECTION 11 - Retrieve Single Export
# ============================================================


def get_report_export(
    db: Session,
    *,
    owner_scope: str,
    export_id: UUID,
) -> ReportExportRecord:

    record = _get_owned_export(
        db,
        owner_scope=owner_scope,
        export_id=export_id,
    )

    now = _database_time(db)

    return _build_export_record(
        record,
        now=now,
    )


# ============================================================
# SECTION 12 - Retrieve Export History
# ============================================================


def get_report_export_history(
    db: Session,
    *,
    owner_scope: str,
    page: int = 1,
    page_size: int = 10,
    search: str | None = None,
    status: ReportExportStatus | None = None,
    export_format: ReportFormat | None = None,
) -> ReportExportHistory:

    owner_scope = _validate_owner_scope(
        owner_scope
    )

    _validate_pagination(
        page,
        page_size,
    )

    search = _validate_search(
        search
    )

    if (
        status is not None
        and not isinstance(
            status,
            ReportExportStatus,
        )
    ):

        raise ValueError(
            "Invalid export status filter."
        )

    if (
        export_format is not None
        and not isinstance(
            export_format,
            ReportFormat,
        )
    ):

        raise ValueError(
            "Invalid report format filter."
        )

    now = _database_time(db)

    # --------------------------------------------------------
    # Mandatory export ownership restriction
    # --------------------------------------------------------

    filters = [
        ReportExport.owner_scope == owner_scope,

        # Exclude reports cleared from history.
        ReportExport.history_cleared_at.is_(None),
    ]

    # --------------------------------------------------------
    # Search report titles
    # --------------------------------------------------------

    if search is not None:

        normalized_search = search.casefold()

        matched_templates = [

            template.value

            for template, title
            in _REPORT_TITLES.items()

            if (
                normalized_search
                in title.casefold()

                or normalized_search
                in template.value.casefold()
            )
        ]

        filters.append(
            ReportExport.template.in_(
                matched_templates
            )
        )

    # --------------------------------------------------------
    # Status filter
    # --------------------------------------------------------

    if status is not None:

        filters.append(
            _effective_status_expression(now)
            == status.value
        )

    # --------------------------------------------------------
    # Format filter
    # --------------------------------------------------------

    if export_format is not None:

        filters.append(
            ReportExport.export_format
            == export_format.value
        )

    # --------------------------------------------------------
    # Pagination
    # --------------------------------------------------------

    offset = (
        page - 1
    ) * page_size

    # Count and page retrieval share one SQL statement.
    # This keeps pagination consistent during concurrent
    # export creation and status updates.

    totals = (
        select(
            func.count(
                ReportExport.id
            ).label("total_records")
        )
        .where(*filters)
        .subquery()
    )

    page_ids = (
        select(ReportExport.id)
        .where(*filters)
        .order_by(
            ReportExport.created_at.desc(),
            ReportExport.id.desc(),
        )
        .offset(offset)
        .limit(page_size)
        .subquery()
    )

    statement = (
        select(
            totals.c.total_records,
            ReportExport,
        )
        .select_from(totals)
        .outerjoin(
            ReportExport,
            and_(
                ReportExport.owner_scope
                == owner_scope,

                ReportExport.id.in_(
                    select(page_ids.c.id)
                ),
            ),
        )
        .order_by(
            ReportExport.created_at.desc(),
            ReportExport.id.desc(),
        )
        .execution_options(
            populate_existing=True
        )
    )

    rows = db.execute(
        statement
    ).all()

    total_records = int(
        rows[0][0]
    )

    records = [

        _build_export_record(
            record,
            now=now,
        )

        for _, record in rows

        if record is not None
    ]

    return ReportExportHistory(
        generated_at=now,
        page=page,
        page_size=page_size,
        total_records=total_records,
        records=records,
    )


# ============================================================
# SECTION 12A - Clear Report Export History
# ============================================================


def clear_report_export_history(
    db: Session,
    *,
    owner_scope: str,
) -> int:

    """
    Hide existing report exports for the authenticated owner.

    Report records and storage metadata remain available
    to existing authorized lifecycle and retention services.

    Newly generated exports remain visible.

    The caller manages transaction commits and rollbacks.
    """

    # Validate the backend-derived owner scope.

    owner_scope = _validate_owner_scope(
        owner_scope
    )

    # Use the database timestamp.

    now = _database_time(db)

    # Update only visible exports belonging to this owner.

    statement = (
        update(ReportExport)
        .where(
            ReportExport.owner_scope == owner_scope,

            ReportExport.history_cleared_at.is_(None),
        )
        .values(
            history_cleared_at=now,
        )
        .execution_options(
            synchronize_session="fetch"
        )
    )

    result = db.execute(
        statement
    )

    db.flush()

    return int(
        result.rowcount
    )


# ============================================================
# SECTION 13 - Expire Completed Exports
# ============================================================


def expire_report_exports(
    db: Session,
    *,
    owner_scope: str,
) -> int:

    """
    Mark expired export metadata for one owner.

    Physical file deletion is handled separately
    by the private storage cleanup service.
    """

    owner_scope = _validate_owner_scope(
        owner_scope
    )

    now = _database_time(db)

    statement = (
        update(ReportExport)
        .where(
            ReportExport.owner_scope == owner_scope,

            ReportExport.status
            == ReportExportStatus.COMPLETED.value,

            ReportExport.expires_at.is_not(None),

            ReportExport.expires_at <= now,
        )
        .values(
            status=ReportExportStatus.EXPIRED.value,
        )
        .execution_options(
            synchronize_session="fetch"
        )
    )

    result = db.execute(
        statement
    )

    db.flush()

    return int(
        result.rowcount
    )


# ============================================================
# TRANSACTION AND PRIVACY NOTES
# ============================================================
#
# - The caller manages transaction commits and rollbacks.
# - Every user-facing query requires an owner scope.
# - Owner scopes must come from trusted backend identity.
# - Browser-provided ownership values are prohibited.
# - Export identifiers alone cannot authorize access.
# - Raw authentication tokens must never be persisted.
# - Failed exports store controlled error codes only.
# - Expired exports are identified during retrieval.
# - Storage availability is verified separately.
# - Download authorization requires current access checks.
# - This service does not expose internal storage paths.
# - This service does not retrieve employee-level analytics.
#
# ============================================================
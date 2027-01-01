"""
AI Usage Pulse
Centralized SQLAlchemy Model Registry

Registers application database models with
SQLAlchemy metadata for:

- Database schema management
- Alembic migrations
- Microsoft Graph synchronization
- Dashboard analytics
- Department analytics
- License inventory management
- Report export management

All models share the application's existing
SQLAlchemy declarative Base.
"""


# ============================================================
# SECTION 01 - Organization and Directory Models
# ============================================================

from app.models.user import User

from app.models.department import Department


# ============================================================
# SECTION 02 - AI Tools and License Management
# ============================================================

from app.models.tool import Tool

from app.models.license import License

from app.models.license_inventory import LicenseInventory

from app.models.license_pricing import LicensePricing


# ============================================================
# SECTION 03 - Daily Usage Analytics
# ============================================================

from app.models.usage_daily import UsageDaily

from app.models.meeting_daily import MeetingDaily

from app.models.surface_usage_daily import SurfaceUsageDaily


# ============================================================
# SECTION 04 - Microsoft 365 Copilot Analytics
# ============================================================

from app.models.copilot_usage_period import (
    CopilotUsagePeriod,
)

from app.models.copilot_usage_aggregate import (
    CopilotUsageAggregate,
)

from app.models.copilot_usage_trend import (
    CopilotUsageTrend,
)


# ============================================================
# SECTION 05 - Microsoft Teams Analytics
# ============================================================

from app.models.teams_activity_period import (
    TeamsActivityPeriod,
)


# ============================================================
# SECTION 06 - Department Analytics
# ============================================================

from app.models.department_license_aggregate import (
    DepartmentLicenseAggregate,
)

from app.models.department_license_detail import (
    DepartmentLicenseDetail,
)

from app.models.department_adoption_detail import (
    DepartmentAdoptionDetail,
)


# ============================================================
# SECTION 08 - Data Synchronization and Monitoring
# ============================================================

from app.models.sync_history import SyncHistory


# ============================================================
# SECTION 09 - Report Export Management
# ============================================================

from app.models.report_export import ReportExport


# ============================================================
# SECTION 10 - Public Model Registry
# ============================================================


# ============================================================
# GitHub Copilot Analytics
# ============================================================

from app.models.github_copilot import (
    GitHubCopilotSnapshot,
    GitHubCopilotDailyUsage,
)


# ============================================================
# GitHub Copilot Developer Analytics
# ============================================================

from app.models.github_copilot_users import (
    GitHubCopilotUserSnapshot,
    GitHubCopilotUserDailyUsage,
)

__all__ = [
    "GitHubCopilotSnapshot",
    "GitHubCopilotDailyUsage",

    # --------------------------------------------------------
    # Organization and directory
    # --------------------------------------------------------

    "User",
    "Department",

    # --------------------------------------------------------
    # AI tools and license management
    # --------------------------------------------------------

    "Tool",
    "License",
    "LicenseInventory",
    "LicensePricing",

    # --------------------------------------------------------
    # Daily usage analytics
    # --------------------------------------------------------

    "UsageDaily",
    "MeetingDaily",
    "SurfaceUsageDaily",

    # --------------------------------------------------------
    # Microsoft 365 Copilot analytics
    # --------------------------------------------------------

    "CopilotUsagePeriod",
    "CopilotUsageAggregate",
    "CopilotUsageTrend",

    # --------------------------------------------------------
    # Microsoft Teams analytics
    # --------------------------------------------------------

    "TeamsActivityPeriod",

    # --------------------------------------------------------
    # Department analytics
    # --------------------------------------------------------

    "DepartmentLicenseAggregate",
    "DepartmentLicenseDetail",
    "DepartmentAdoptionDetail",

    # --------------------------------------------------------
    # Synchronization and monitoring
    # --------------------------------------------------------

    "SyncHistory",

    # --------------------------------------------------------
    # Report export management
    # --------------------------------------------------------

    "ReportExport",


    # GitHub Copilot developer analytics

    "GitHubCopilotUserSnapshot",
    "GitHubCopilotUserDailyUsage",

]


# ============================================================
# DATABASE AND IMPLEMENTATION NOTES
#
# - All existing application models remain registered.
#
# - Database schema changes are managed through Alembic.
#
# - Importing this registry does not create database tables.
#
# - Importing this registry does not synchronize Graph data.
#
# - Model registration does not grant API permissions.
#
# - Existing authentication, authorization and privacy
#   controls remain unchanged.
# ============================================================


# GitHub Copilot Surface and Token Analytics
from app.models.github_copilot_surfaces import (
    GitHubCopilotSurfaceUsage,
    GitHubCopilotClientUsage,
    GitHubCopilotModelUsage,
)

__all__ += [
    "GitHubCopilotSurfaceUsage",
    "GitHubCopilotClientUsage",
    "GitHubCopilotModelUsage",
]

# Copilot Studio analytics models
from app.models.copilot_studio_analytics import (
    CopilotStudioSyncRun,
    CopilotStudioAgentUsage,
    CopilotStudioDailyUsage,
    CopilotStudioEmployeeUsage,
    CopilotStudioDepartmentUsage,
    CopilotStudioEnvironmentUsage,
)

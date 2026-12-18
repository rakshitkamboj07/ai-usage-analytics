import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Building2,
  Database,
  FileDown,
  Headphones,
  Info,
  Layers3,
  Mail,
  ShieldCheck,
  Sparkles,
  Video,
} from "lucide-react";

import { Link } from "react-router-dom";

import { APP_ROUTES } from "../../../config/navigation";

import {
  SettingsBadge,
  SettingsNotice,
  SettingsPageHeader,
  SettingsReadOnly,
  SettingsRow,
  SettingsSection,
} from "./SettingsControls";

/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

interface AboutSettingsProps {
  releaseVersion?: string;
  supportEmail?: string;
}

/* ============================================================
   SECTION 02 - Application Information
   ============================================================ */

const APPLICATION_NAME = "AI Usage Pulse";

const ORGANIZATION_NAME = "Infocepts";

const APPLICATION_DESCRIPTION =
  "Centralized analytics for monitoring AI adoption, " +
  "engagement, license utilization and optimization " +
  "across supported enterprise AI products.";

/* ============================================================
   SECTION 03 - Supported Products
   ============================================================ */

const SUPPORTED_PRODUCTS = [
  {
    id: "paid_copilot",

    name: "Microsoft 365 Copilot",

    description:
      "Monitor adoption, active users, prompt activity, " +
      "application engagement and license allocation " +
      "where reporting data is available.",

    icon: Sparkles,

    iconClassName: "text-violet-600",

    backgroundClassName: "bg-violet-50",

    capabilities: [
      "Adoption",
      "Engagement",
      "Application usage",
      "Licenses",
    ],
  },

  {
    id: "teams_premium",

    name: "Microsoft Teams Premium",

    description:
      "Monitor enabled licenses, assigned seats, " +
      "available capacity, overallocation and " +
      "historical inventory.",

    icon: Video,

    iconClassName: "text-indigo-600",

    backgroundClassName: "bg-indigo-50",

    capabilities: [
      "License allocation",
      "Inventory history",
      "Seat optimization",
    ],
  },
] as const;

/* ============================================================
   SECTION 04 - Supported Export Formats
   ============================================================ */

const EXPORT_FORMATS = [
  {
    id: "pdf",

    label: "PDF",

    description: "Formatted reports",

    className:
      "border-red-100 bg-red-50 text-red-700",
  },

  {
    id: "xlsx",

    label: "Excel",

    description: "Structured workbooks",

    className:
      "border-emerald-100 bg-emerald-50 text-emerald-700",
  },

  {
    id: "csv",

    label: "CSV",

    description: "Tabular data",

    className:
      "border-blue-100 bg-blue-50 text-blue-700",
  },
] as const;

/* ============================================================
   SECTION 05 - Application Version
   ============================================================ */

function resolveApplicationVersion(
  releaseVersion?: string,
): string {
  const configuredVersion =
    releaseVersion?.trim() ||
    String(
      import.meta.env.VITE_APP_VERSION ?? "",
    ).trim();

  if (
    configuredVersion &&
    configuredVersion !== "0.0.0"
  ) {
    return configuredVersion;
  }

  return import.meta.env.DEV
    ? "Development build"
    : "Version unavailable";
}

/* ============================================================
   SECTION 06 - Support Email Validation
   ============================================================ */

function resolveSupportEmail(
  supportEmail?: string,
): string | null {
  const configuredEmail =
    supportEmail?.trim() ||
    String(
      import.meta.env.VITE_SUPPORT_EMAIL ?? "",
    ).trim();

  if (!configuredEmail) {
    return null;
  }

  if (configuredEmail.length > 254) {
    return null;
  }

  const emailPattern =
    /^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  if (!emailPattern.test(configuredEmail)) {
    return null;
  }

  return configuredEmail;
}

/* ============================================================
   SECTION 07 - Product Information
   ============================================================ */

function SupportedProducts() {
  return (
    <div className="space-y-3">
      {SUPPORTED_PRODUCTS.map((product) => {
        const Icon = product.icon;

        return (
          <article
            key={product.id}
            className="
              rounded-xl border border-slate-200
              bg-white p-4
              transition-colors
              hover:border-slate-300
            "
          >
            <div className="flex items-start gap-3">
              <div
                className={`
                  flex h-10 w-10 shrink-0
                  items-center justify-center
                  rounded-xl
                  ${product.backgroundClassName}
                `}
              >
                <Icon
                  size={20}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className={product.iconClassName}
                />
              </div>

              <div className="min-w-0 flex-1">
                <h4
                  className="
                    text-sm font-semibold
                    text-slate-900
                  "
                >
                  {product.name}
                </h4>

                <p
                  className="
                    mt-1 text-sm leading-6
                    text-slate-500
                  "
                >
                  {product.description}
                </p>

                <div
                  className="
                    mt-3 flex flex-wrap
                    items-center gap-2
                  "
                >
                  {product.capabilities.map(
                    (capability) => (
                      <span
                        key={capability}
                        className="
                          inline-flex items-center
                          rounded-md border
                          border-slate-200
                          bg-slate-50
                          px-2.5 py-1
                          text-xs font-medium
                          text-slate-600
                        "
                      >
                        {capability}
                      </span>
                    ),
                  )}
                </div>
              </div>
            </div>
          </article>
        );
      })}

      <p
        className="
          flex items-start gap-2
          text-xs leading-5 text-slate-500
        "
      >
        <Info
          size={15}
          className="mt-0.5 shrink-0"
          aria-hidden="true"
        />

        <span>
          Teams Premium reporting currently covers
          license inventory and allocation. Premium-specific
          activity metrics are unavailable.
        </span>
      </p>
    </div>
  );
}

/* ============================================================
   SECTION 08 - Export Format Information
   ============================================================ */

function ExportFormats() {
  return (
    <div
      className="
        grid grid-cols-1 gap-3
        sm:grid-cols-3
      "
    >
      {EXPORT_FORMATS.map((format) => (
        <div
          key={format.id}
          className="
            flex items-center gap-3
            rounded-xl border
            border-slate-200 bg-white
            p-3
          "
        >
          <div
            className={`
              flex h-9 w-9 shrink-0
              items-center justify-center
              rounded-lg border
              ${format.className}
            `}
          >
            <FileDown
              size={17}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0">
            <p
              className="
                text-sm font-semibold
                text-slate-800
              "
            >
              {format.label}
            </p>

            <p
              className="
                mt-0.5 text-xs leading-5
                text-slate-500
              "
            >
              {format.description}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ============================================================
   SECTION 09 - Quick Navigation
   ============================================================ */

interface ResourceLinkProps {
  title: string;
  description: string;
  path: string;
  icon: typeof Database;
}

function ResourceLink({
  title,
  description,
  path,
  icon: Icon,
}: ResourceLinkProps) {
  return (
    <Link
      to={path}
      className="
        group flex min-w-0
        items-center gap-3
        rounded-xl border
        border-slate-200 bg-white
        p-4
        transition-colors
        hover:border-teal-300
        hover:bg-teal-50/40
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-teal-600
        focus-visible:ring-offset-2
      "
    >
      <div
        className="
          flex h-10 w-10 shrink-0
          items-center justify-center
          rounded-xl bg-teal-50
          text-teal-700
        "
      >
        <Icon
          size={19}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </div>

      <div className="min-w-0 flex-1">
        <p
          className="
            text-sm font-semibold
            text-slate-900
            group-hover:text-teal-800
          "
        >
          {title}
        </p>

        <p
          className="
            mt-1 text-xs leading-5
            text-slate-500
          "
        >
          {description}
        </p>
      </div>

      <ArrowUpRight
        size={17}
        strokeWidth={1.8}
        aria-hidden="true"
        className="
          shrink-0 text-slate-400
          transition-colors
          group-hover:text-teal-700
        "
      />
    </Link>
  );
}

/* ============================================================
   SECTION 10 - Main About Settings Component
   ============================================================ */

export default function AboutSettings({
  releaseVersion,
  supportEmail,
}: AboutSettingsProps) {
  const version =
    resolveApplicationVersion(releaseVersion);

  const email =
    resolveSupportEmail(supportEmail);

  const developmentBuild =
    import.meta.env.DEV;

  return (
    <div className="min-w-0 space-y-8">
      {/* =====================================================
          Page Header
          ===================================================== */}

      <SettingsPageHeader
        title="About"
        description="
          Learn about AI Usage Pulse, supported products,
          reporting capabilities and available resources.
        "
      />

      {/* =====================================================
          Application Identity
          ===================================================== */}

      <section
        aria-label="Application overview"
        className="
          overflow-hidden rounded-2xl
          border border-teal-100
          bg-gradient-to-br
          from-teal-50 via-white to-slate-50
          p-5 sm:p-6
        "
      >
        <div
          className="
            flex flex-col gap-5
            sm:flex-row sm:items-start
          "
        >
          <div
            className="
              flex h-14 w-14 shrink-0
              items-center justify-center
              rounded-2xl bg-teal-700
              text-white shadow-sm
            "
          >
            <Bot
              size={29}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div
              className="
                flex flex-wrap
                items-center gap-2
              "
            >
              <h3
                className="
                  text-xl font-semibold
                  tracking-tight text-slate-900
                "
              >
                {APPLICATION_NAME}
              </h3>

              <SettingsBadge tone="neutral">
                {version}
              </SettingsBadge>
            </div>

            <p
              className="
                mt-2 max-w-2xl
                text-sm leading-6
                text-slate-600
              "
            >
              {APPLICATION_DESCRIPTION}
            </p>

            <div
              className="
                mt-4 flex flex-wrap
                items-center gap-2
                text-xs font-medium
                text-slate-500
              "
            >
              <Building2
                size={15}
                aria-hidden="true"
              />

              <span>
                {ORGANIZATION_NAME}
              </span>

              <span
                aria-hidden="true"
                className="text-slate-300"
              >
                •
              </span>

              <span>
                Internal analytics platform
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================
          Application Details
          ===================================================== */}

      <SettingsSection
        title="Application information"
        description="
          Review the application details and current
          frontend build information.
        "
      >
        <SettingsRow
          label="Application name"
          description="Name of your analytics platform."
        >
          <SettingsReadOnly
            value={APPLICATION_NAME}
          />
        </SettingsRow>

        <SettingsRow
          label="Organization"
          description="Organization using this dashboard."
        >
          <SettingsReadOnly
            value={ORGANIZATION_NAME}
          />
        </SettingsRow>

        <SettingsRow
          label="Application version"
          description="Current application release."
        >
          <SettingsReadOnly
            value={version}
          />
        </SettingsRow>

        <SettingsRow
          label="Build type"
          description="
            Frontend build currently running
            in your browser.
          "
        >
          <SettingsBadge
            tone={
              developmentBuild
                ? "info"
                : "neutral"
            }
          >
            {developmentBuild
              ? "Development"
              : "Production build"}
          </SettingsBadge>
        </SettingsRow>
      </SettingsSection>

      {/* =====================================================
          Supported Products
          ===================================================== */}

      <SettingsSection
        title="Supported AI products"
        description="
          Enterprise products currently supported
          by the analytics dashboard.
        "
      >
        <SupportedProducts />
      </SettingsSection>

      {/* =====================================================
          Data Integration
          ===================================================== */}

      <SettingsSection
        title="Data integration"
        description="
          Sources used to collect and prepare
          analytics information.
        "
      >
        <SettingsRow
          label="Primary data source"
          description="
            Microsoft 365 usage reports
            and licensing information.
          "
        >
          <div
            className="
              flex items-center gap-2
              text-sm font-medium
              text-slate-700
            "
          >
            <Database
              size={17}
              className="text-teal-700"
              aria-hidden="true"
            />

            <span>Microsoft Graph</span>
          </div>
        </SettingsRow>

        <SettingsRow
          label="Directory information"
          description="
            Organizational and department
            information where approved.
          "
        >
          <div
            className="
              flex items-center gap-2
              text-sm font-medium
              text-slate-700
            "
          >
            <Building2
              size={17}
              className="text-teal-700"
              aria-hidden="true"
            />

            <span>Microsoft Entra ID</span>
          </div>
        </SettingsRow>

        <SettingsRow
          label="Synchronization"
          description="
            Analytics data is refreshed through
            backend synchronization processes.
          "
        >
          <SettingsReadOnly
            value="Scheduled and manual"
          />
        </SettingsRow>

        <SettingsRow
          label="Data freshness"
          description="
            Review reporting dates and recent
            synchronization results.
          "
        >
          <Link
            to={APP_ROUTES.DATA_SOURCES}
            className="
              inline-flex items-center gap-1.5
              rounded-md text-sm
              font-medium text-teal-700
              hover:text-teal-900
              hover:underline
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-teal-600
              focus-visible:ring-offset-2
            "
          >
            View data sources

            <ArrowUpRight
              size={15}
              aria-hidden="true"
            />
          </Link>
        </SettingsRow>
      </SettingsSection>

      {/* =====================================================
          Reporting Capabilities
          ===================================================== */}

      <SettingsSection
        title="Reporting capabilities"
        description="
          Available reporting periods,
          report templates and export formats.
        "
      >
        <SettingsRow
          label="Copilot reporting period"
          description="
            Usage and adoption analytics use
            the available Microsoft Graph D90 report.
          "
        >
          <SettingsReadOnly
            value="Last 90 days"
          />
        </SettingsRow>

        <SettingsRow
          label="Inventory reporting periods"
          description="
            Historical license inventory and
            seat optimization reports.
          "
        >
          <div
            className="
              flex flex-wrap items-center gap-2
            "
          >
            <SettingsBadge tone="neutral">
              7 days
            </SettingsBadge>

            <SettingsBadge tone="neutral">
              30 days
            </SettingsBadge>

            <SettingsBadge tone="neutral">
              90 days
            </SettingsBadge>
          </div>
        </SettingsRow>

        <SettingsRow
          label="Report templates"
          description="
            Available templates for enterprise
            analytics reporting.
          "
        >
          <div
            className="
              flex items-center gap-2
              text-sm font-medium
              text-slate-700
            "
          >
            <Layers3
              size={17}
              className="text-teal-700"
              aria-hidden="true"
            />

            <span>6 templates</span>
          </div>
        </SettingsRow>

        <div className="pt-5">
          <h4
            className="
              mb-3 text-sm font-medium
              text-slate-800
            "
          >
            Supported export formats
          </h4>

          <ExportFormats />

          <p
            className="
              mt-3 text-xs leading-5
              text-slate-500
            "
          >
            Available formats depend on the selected
            report template and your access permissions.
          </p>
        </div>
      </SettingsSection>

      {/* =====================================================
          Privacy and Governance
          ===================================================== */}

      <SettingsSection
        title="Privacy and governance"
        description="
          Information about analytics availability
          and data protection.
        "
      >
        <div className="space-y-4">
          <div
            className="
              flex items-start gap-3
              rounded-xl border
              border-slate-200
              bg-slate-50/70 p-4
            "
          >
            <ShieldCheck
              size={21}
              strokeWidth={1.8}
              aria-hidden="true"
              className="
                mt-0.5 shrink-0
                text-teal-700
              "
            />

            <div className="min-w-0">
              <h4
                className="
                  text-sm font-semibold
                  text-slate-800
                "
              >
                Responsible analytics
              </h4>

              <p
                className="
                  mt-1.5 text-sm leading-6
                  text-slate-600
                "
              >
                Analytics availability depends on
                approved data release policies,
                access permissions and source
                reporting capabilities.
              </p>
            </div>
          </div>

          <ul
            className="
              space-y-3 text-sm
              leading-6 text-slate-600
            "
          >
            {[
              "Department-level analytics may be restricted by privacy thresholds.",

              "Unavailable or suppressed metrics remain unavailable.",

              "Historical reporting depends on verified observations.",

              "Report generation and downloads require appropriate access.",

              "Reporting dates may differ across connected datasets.",
            ].map((item) => (
              <li
                key={item}
                className="flex items-start gap-3"
              >
                <span
                  aria-hidden="true"
                  className="
                    mt-2.5 h-1.5 w-1.5
                    shrink-0 rounded-full
                    bg-teal-600
                  "
                />

                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </SettingsSection>

      {/* =====================================================
          Resources
          ===================================================== */}

      <SettingsSection
        title="Resources"
        description="
          Access related dashboard features
          and reporting information.
        "
      >
        <div
          className="
            grid grid-cols-1 gap-3
            xl:grid-cols-2
          "
        >
          <ResourceLink
            title="Data Sources"
            description="
              Review dataset freshness,
              synchronization and coverage.
            "
            path={APP_ROUTES.DATA_SOURCES}
            icon={Database}
          />

          <ResourceLink
            title="Report Exports"
            description="
              Configure reports and review
              your recent exports.
            "
            path={APP_ROUTES.REPORT_EXPORTS}
            icon={FileDown}
          />
        </div>

        <div
          className="
            mt-4 flex items-start gap-2
            text-xs leading-5
            text-slate-500
          "
        >
          <BookOpen
            size={15}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />

          <p>
            Metric definitions and reporting methodology
            are available within the relevant analytics
            pages and Data Sources.
          </p>
        </div>
      </SettingsSection>

      {/* =====================================================
          Help and Support
          ===================================================== */}

      <SettingsSection
        title="Help and support"
        description="
          Get assistance with dashboard access,
          reporting or technical issues.
        "
      >
        <div
          className="
            flex flex-col gap-4
            rounded-xl border
            border-slate-200 bg-white
            p-4 sm:flex-row
            sm:items-center
          "
        >
          <div
            className="
              flex h-11 w-11 shrink-0
              items-center justify-center
              rounded-xl bg-teal-50
              text-teal-700
            "
          >
            <Headphones
              size={21}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h4
              className="
                text-sm font-semibold
                text-slate-900
              "
            >
              Internal IT support
            </h4>

            <p
              className="
                mt-1 text-sm leading-6
                text-slate-500
              "
            >
              Contact your organization's IT support
              team for assistance with permissions,
              data availability or technical issues.
            </p>
          </div>

          {email && (
            <a
              href={`mailto:${email}`}
              className="
                inline-flex shrink-0
                items-center justify-center gap-2
                rounded-lg border border-slate-300
                bg-white px-4 py-2.5
                text-sm font-medium text-slate-700
                transition-colors
                hover:border-teal-300
                hover:bg-teal-50
                hover:text-teal-800
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-teal-600
                focus-visible:ring-offset-2
              "
            >
              <Mail
                size={16}
                aria-hidden="true"
              />

              Contact support
            </a>
          )}
        </div>

        <div className="mt-4">
          <SettingsNotice>
            When reporting an issue, include the affected
            dashboard page, the approximate time of the
            issue and any available request ID. Avoid
            sharing authentication tokens, credentials
            or confidential report contents.
          </SettingsNotice>
        </div>
      </SettingsSection>

      {/* =====================================================
          Application Footer
          ===================================================== */}

      <footer
        className="
          flex flex-col gap-2
          border-t border-slate-200
          pt-5 sm:flex-row
          sm:items-center
          sm:justify-between
        "
      >
        <div
          className="
            flex items-center gap-2
            text-xs text-slate-500
          "
        >
          <span
            className="
              font-bold italic
              tracking-wide text-slate-700
            "
          >
            INFOCEPTS
          </span>

          <span
            aria-hidden="true"
            className="text-slate-300"
          >
            |
          </span>

          <span>{APPLICATION_NAME}</span>
        </div>

        <span
          className="
            text-xs text-slate-500
          "
        >
          Internal use only
        </span>
      </footer>
    </div>
  );
}

/* ============================================================
   IMPLEMENTATION NOTES

   - Read-only application information.
   - No additional backend requests.
   - No authentication token exposure.
   - No fabricated application version.
   - No hardcoded support email.
   - No simulated integration health.
   - Reuses existing dashboard routes.
   - Supports responsive layouts.
   - Supports future product expansion.
   - Distinguishes Teams Premium licensing from activity.
   - Application capabilities remain subject to authorization.

   ============================================================ */
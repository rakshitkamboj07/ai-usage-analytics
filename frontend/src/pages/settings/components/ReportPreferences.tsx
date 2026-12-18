import {
  FileText,
  FileSpreadsheet,
  FileDown,
  Check,
  ChartColumn,
  BookOpen,
  CalendarDays,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  DashboardPreferences,
} from "../settings.preferences";

import {
  reportDefaults,
} from "../settings.preferences";

import {
  SettingsPageHeader,
  SettingsSection,
  SettingsRow,
  SettingsSelect,
  SettingsToggle,
  SettingsDivider,
  SettingsBadge,
  SettingsNotice,
} from "./SettingsControls";

import type {
  SettingsOption,
} from "./SettingsControls";


/* ============================================================
   INFOCEPTS AI USAGE PULSE
   Professional Settings - Report Preferences

   Responsibilities

   - Default report template
   - Default export format
   - Default reporting period
   - Chart inclusion preferences
   - Methodology inclusion preferences
   - Report configuration compatibility
   - Dynamic configuration summary
   ============================================================ */


/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

interface ReportPreferencesProps {

  readonly preferences: DashboardPreferences;

  readonly onChange: (

    preferences: DashboardPreferences,

  ) => void;

  readonly disabled?: boolean;
}


/* ============================================================
   SECTION 02 - Report Preference Types
   ============================================================ */

type ReportTemplate =
  DashboardPreferences["reportTemplate"];


type ReportFormat =
  DashboardPreferences["reportFormat"];


type ReportPeriod =
  DashboardPreferences["reportPeriod"];


type EffectiveReportConfiguration =
  ReturnType<typeof reportDefaults>;


/* ============================================================
   SECTION 03 - Report Template Configuration
   ============================================================ */

interface ReportTemplateOption {

  readonly value: ReportTemplate;

  readonly label: string;

  readonly description: string;
}


const REPORT_TEMPLATES:
  readonly ReportTemplateOption[] = [

    {
      value: "executive_summary",

      label: "Executive Summary",

      description:
        "Review AI adoption, engagement and license allocation.",
    },

    {
      value: "copilot_adoption",

      label: "Copilot Adoption",

      description:
        "Review Copilot activity, adoption and application usage.",
    },

    {
      value: "teams_premium",

      label: "Teams Premium",

      description:
        "Review license capacity, allocation and historical trends.",
    },

    {
      value: "users_departments",

      label: "Users & Departments",

      description:
        "Compare available adoption and license information by department.",
    },

    {
      value: "seat_optimization",

      label: "Seat Optimization",

      description:
        "Identify spare capacity, overallocation and historical changes.",
    },

    {
      value: "complete_report",

      label: "Complete Report",

      description:
        "Combine available adoption, department and license analytics.",
    },
  ];


/* ============================================================
   SECTION 04 - Report Format Configuration
   ============================================================ */

interface ReportFormatOption {

  readonly value: ReportFormat;

  readonly label: string;

  readonly extension: string;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly iconStyle: string;
}


const REPORT_FORMATS:
  readonly ReportFormatOption[] = [

    {
      value: "pdf",

      label: "PDF",

      extension: ".pdf",

      description:
        "Formatted reports for sharing and review.",

      icon: FileText,

      iconStyle:
        "bg-red-50 text-red-600",
    },

    {
      value: "xlsx",

      label: "Excel",

      extension: ".xlsx",

      description:
        "Structured workbooks for detailed analysis.",

      icon: FileSpreadsheet,

      iconStyle:
        "bg-emerald-50 text-emerald-600",
    },

    {
      value: "csv",

      label: "CSV",

      extension: ".csv",

      description:
        "Tabular data for external analysis.",

      icon: FileDown,

      iconStyle:
        "bg-blue-50 text-blue-600",
    },
  ];


/* ============================================================
   SECTION 05 - Reporting Period Options
   ============================================================ */

const REPORT_PERIODS:
  readonly SettingsOption<ReportPeriod>[] = [

    {
      value: "D7",

      label: "Last 7 days",
    },

    {
      value: "D30",

      label: "Last 30 days",
    },

    {
      value: "D90",

      label: "Last 90 days",
    },
  ];


/* ============================================================
   SECTION 06 - Compatibility Helpers
   ============================================================ */

function supportsCSV(

  template: ReportTemplate,

): boolean {

  return (

    template !== "executive_summary" &&

    template !== "complete_report"
  );
}


function supportsFlexiblePeriods(

  template: ReportTemplate,

): boolean {

  return (

    template === "teams_premium" ||

    template === "seat_optimization"
  );
}


/* ============================================================
   SECTION 07 - Report Template Lookup
   ============================================================ */

function getTemplateDetails(

  template: ReportTemplate,

): ReportTemplateOption | undefined {

  return REPORT_TEMPLATES.find(

    (item) => item.value === template,
  );
}


function getFormatDetails(

  format: ReportFormat,

): ReportFormatOption | undefined {

  return REPORT_FORMATS.find(

    (item) => item.value === format,
  );
}


function getPeriodLabel(

  period: ReportPeriod,

): string {

  return (

    REPORT_PERIODS.find(

      (item) => item.value === period,

    )?.label

    ?? "Unavailable"
  );
}


/* ============================================================
   SECTION 08 - Export Format Card Properties
   ============================================================ */

interface ReportFormatCardProps {

  readonly option: ReportFormatOption;

  readonly selected: boolean;

  readonly supported: boolean;

  readonly disabled: boolean;

  readonly onSelect: (

    format: ReportFormat,

  ) => void;
}


/* ============================================================
   SECTION 09 - Export Format Selection Card
   ============================================================ */

function ReportFormatCard({

  option,

  selected,

  supported,

  disabled,

  onSelect,

}: ReportFormatCardProps) {

  const Icon =
    option.icon;


  const unavailable =

    disabled || !supported;


  return (

    <label
      className={`
        relative

        flex
        min-w-0
        flex-col

        rounded-xl

        border

        p-4

        transition-colors
        duration-150

        motion-reduce:transition-none

        focus-within:ring-2
        focus-within:ring-teal-600
        focus-within:ring-offset-2

        ${
          unavailable

            ? `
              cursor-not-allowed
              border-slate-200
              bg-slate-50
              opacity-60
            `

            : selected

              ? `
                cursor-pointer
                border-teal-600
                bg-teal-50/50
                ring-1
                ring-teal-600
              `

              : `
                cursor-pointer
                border-slate-200
                bg-white
                hover:border-teal-400
              `
        }
      `}
    >

      <input

        type="radio"

        name="default-report-format"

        value={option.value}

        checked={selected}

        disabled={unavailable}

        onChange={() => {

          if (!unavailable) {

            onSelect(option.value);
          }
        }}

        className="sr-only"

      />


      {/* ------------------------------------------------------
          Format Icon and Selection Indicator
          ------------------------------------------------------ */}

      <div
        className="
          flex
          items-start
          justify-between
          gap-3
        "
      >

        <span
          className={`
            flex
            h-11
            w-11
            shrink-0
            items-center
            justify-center

            rounded-xl

            ${option.iconStyle}
          `}
        >

          <Icon

            size={22}

            strokeWidth={1.8}

            aria-hidden="true"

          />

        </span>


        <span

          aria-hidden="true"

          className={`
            flex
            h-5
            w-5
            shrink-0
            items-center
            justify-center

            rounded-full

            border

            ${
              selected

                ? "border-teal-700 bg-teal-700"

                : "border-slate-300 bg-white"
            }
          `}

        >

          {selected && (

            <Check

              size={13}

              strokeWidth={2.5}

              className="text-white"

            />

          )}

        </span>

      </div>


      {/* ------------------------------------------------------
          Format Title
          ------------------------------------------------------ */}

      <span
        className="
          mt-4
          flex
          flex-wrap
          items-center
          gap-2
        "
      >

        <span
          className={`
            text-sm
            font-semibold

            ${
              selected

                ? "text-teal-800"

                : "text-slate-900"
            }
          `}
        >

          {option.label}

        </span>


        <span
          className="
            rounded
            bg-slate-100
            px-1.5
            py-0.5
            text-xs
            font-medium
            text-slate-500
          "
        >

          {option.extension}

        </span>

      </span>


      {/* ------------------------------------------------------
          Description
          ------------------------------------------------------ */}

      <span
        className="
          mt-2
          block
          text-xs
          leading-5
          text-slate-500
        "
      >

        {supported

          ? option.description

          : "Unavailable for the selected report template."}

      </span>

    </label>
  );
}


/* ============================================================
   SECTION 10 - Configuration Summary Item
   ============================================================ */

interface SummaryItemProps {

  readonly label: string;

  readonly value: string;

  readonly icon: LucideIcon;
}


function SummaryItem({

  label,

  value,

  icon: Icon,

}: SummaryItemProps) {

  return (

    <div
      className="
        flex
        min-w-0
        items-start
        gap-3
      "
    >

      <span
        className="
          mt-0.5
          flex
          h-9
          w-9
          shrink-0
          items-center
          justify-center

          rounded-lg

          border
          border-slate-200
          bg-white

          text-teal-700
        "
      >

        <Icon

          size={17}

          strokeWidth={1.8}

          aria-hidden="true"

        />

      </span>


      <div className="min-w-0">

        <p
          className="
            text-xs
            font-medium
            text-slate-500
          "
        >

          {label}

        </p>


        <p
          className="
            mt-1
            break-words
            text-sm
            font-semibold
            text-slate-900
          "
        >

          {value}

        </p>

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 11 - Effective Report Configuration Summary
   ============================================================ */

interface ReportSummaryProps {

  readonly configuration:
    EffectiveReportConfiguration;
}


function ReportSummary({

  configuration,

}: ReportSummaryProps) {

  const template =

    getTemplateDetails(
      configuration.template,
    );


  const format =

    getFormatDetails(
      configuration.format,
    );


  const csv =

    configuration.format === "csv";


  return (

    <div

      aria-live="polite"

      className="
        mt-5

        rounded-xl

        border
        border-slate-200

        bg-slate-50

        p-5
      "

    >

      {/* ------------------------------------------------------
          Summary Header
          ------------------------------------------------------ */}

      <div
        className="
          flex
          flex-wrap
          items-center
          justify-between
          gap-3
        "
      >

        <h4
          className="
            text-sm
            font-semibold
            text-slate-900
          "
        >

          Report configuration preview

        </h4>


        <SettingsBadge

          tone="info"

          showDot={false}

        >

          {format?.label ?? "Unavailable"}

        </SettingsBadge>

      </div>


      <p
        className="
          mt-1.5
          text-xs
          leading-5
          text-slate-500
        "
      >

        Review the default configuration for
        your selected report template.

      </p>


      {/* ------------------------------------------------------
          Configuration Summary
          ------------------------------------------------------ */}

      <div
        className="
          mt-5

          grid
          grid-cols-1

          gap-5

          sm:grid-cols-2
        "
      >

        <SummaryItem

          label="Report template"

          value={

            template?.label ??

            "Unavailable"
          }

          icon={FileText}

        />


        <SummaryItem

          label="Reporting period"

          value={

            getPeriodLabel(
              configuration.period_code,
            )
          }

          icon={CalendarDays}

        />


        <SummaryItem

          label="Charts"

          value={

            csv

              ? "Not applicable"

              : configuration.include_charts

                ? "Included"

                : "Excluded"
          }

          icon={ChartColumn}

        />


        <SummaryItem

          label="Methodology"

          value={

            csv

              ? "Not applicable"

              : configuration.include_methodology

                ? "Included"

                : "Excluded"
          }

          icon={BookOpen}

        />

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 12 - Main Report Preferences Component
   ============================================================ */

export default function ReportPreferences({

  preferences,

  onChange,

  disabled = false,

}: ReportPreferencesProps) {


  /* ----------------------------------------------------------
     Effective Report Configuration
     ---------------------------------------------------------- */

  const configuration =

    reportDefaults(
      preferences,
    );


  const selectedTemplate =

    getTemplateDetails(
      preferences.reportTemplate,
    );


  const csvSupported =

    supportsCSV(
      preferences.reportTemplate,
    );


  const flexiblePeriod =

    supportsFlexiblePeriods(
      preferences.reportTemplate,
    );


  const csvSelected =

    configuration.format === "csv";


  /* ----------------------------------------------------------
     Reporting Period Options
     ---------------------------------------------------------- */

  const reportingPeriods:
    readonly SettingsOption<ReportPeriod>[] =

    REPORT_PERIODS.map(

      (period) => ({

        ...period,

        disabled:

          !flexiblePeriod &&

          period.value !== "D90",
      }),
    );


  /* ----------------------------------------------------------
     Type-Safe Preference Updates
     ---------------------------------------------------------- */

  function updatePreference<

    K extends keyof DashboardPreferences,

  >(

    key: K,

    value: DashboardPreferences[K],

  ): void {

    if (disabled) {

      return;
    }


    if (
      preferences[key] === value
    ) {

      return;
    }


    onChange({

      ...preferences,

      [key]: value,
    });
  }


  /* ----------------------------------------------------------
     Template Change Handler

     Incompatible reporting periods and formats
     are normalized when a new template is selected.
     ---------------------------------------------------------- */

  function handleTemplateChange(

    template: ReportTemplate,

  ): void {

    if (disabled) {

      return;
    }


    const next: DashboardPreferences = {

      ...preferences,

      reportTemplate: template,
    };


    const compatible =

      reportDefaults(
        next,
        template,
      );


    onChange({

      ...next,

      reportFormat:
        compatible.format,

      reportPeriod:
        compatible.period_code,
    });
  }


  /* ----------------------------------------------------------
     Export Format Change Handler
     ---------------------------------------------------------- */

  function handleFormatChange(

    format: ReportFormat,

  ): void {

    if (disabled) {

      return;
    }


    if (

      format === "csv" &&

      !csvSupported

    ) {

      return;
    }


    updatePreference(

      "reportFormat",

      format,
    );
  }


  /* ==========================================================
     SECTION 13 - Report Preferences Layout
     ========================================================== */

  return (

    <div className="min-w-0">

      {/* ------------------------------------------------------
          Page Header
          ------------------------------------------------------ */}

      <SettingsPageHeader

        title="Report Preferences"

        description={
          "Customize the default configuration for your analytics reports."
        }

      />


      {/* ======================================================
          SECTION 14 - Default Report Settings
          ====================================================== */}

      <SettingsSection

        title="Default report"

      >

        {/* ----------------------------------------------------
            Report Template
            ---------------------------------------------------- */}

        <SettingsRow

          label="Report template"

          htmlFor="settings-report-template"

          description={

            selectedTemplate?.description ??

            "Choose your preferred analytics report."
          }

        >

          <SettingsSelect<ReportTemplate>

            id="settings-report-template"

            value={
              preferences.reportTemplate
            }

            options={REPORT_TEMPLATES}

            disabled={disabled}

            describedBy={
              "settings-report-template-description"
            }

            onChange={
              handleTemplateChange
            }

          />

        </SettingsRow>


        {/* ----------------------------------------------------
            Reporting Period
            ---------------------------------------------------- */}

        <SettingsRow

          label="Reporting period"

          htmlFor="settings-report-period"

          description={

            flexiblePeriod

              ? "Select the default historical reporting period."

              : "This report supports the latest 90-day reporting period."
          }

        >

          <SettingsSelect<ReportPeriod>

            id="settings-report-period"

            value={
              configuration.period_code
            }

            options={
              reportingPeriods
            }

            disabled={

              disabled ||

              !flexiblePeriod
            }

            describedBy={
              "settings-report-period-description"
            }

            onChange={(value) => {

              if (

                !flexiblePeriod &&

                value !== "D90"

              ) {

                return;
              }


              updatePreference(

                "reportPeriod",

                value,
              );
            }}

          />

        </SettingsRow>

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 15 - Default Export Format
          ====================================================== */}

      <SettingsSection

        title="Export format"

        description={
          "Choose the file format you use most frequently."
        }

      >

        <fieldset
          className="
            mt-5
            min-w-0
          "
        >

          <legend className="sr-only">

            Default report export format

          </legend>


          <div
            className="
              grid
              grid-cols-1
              gap-4

              sm:grid-cols-2

              xl:grid-cols-3
            "
          >

            {REPORT_FORMATS.map(

              (option) => (

                <ReportFormatCard

                  key={option.value}

                  option={option}

                  selected={

                    configuration.format ===
                    option.value
                  }

                  supported={

                    option.value !== "csv" ||

                    csvSupported
                  }

                  disabled={disabled}

                  onSelect={
                    handleFormatChange
                  }

                />

              ),
            )}

          </div>

        </fieldset>


        {!csvSupported && (

          <p
            className="
              mt-3
              text-xs
              leading-5
              text-slate-500
            "
          >

            CSV is available for supported
            tabular report templates.

          </p>

        )}

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 16 - Report Content
          ====================================================== */}

      <SettingsSection

        title="Report content"

        description={
          "Choose which supporting information to include in generated reports."
        }

      >

        {/* ----------------------------------------------------
            Include Charts
            ---------------------------------------------------- */}

        <SettingsRow

          label="Include charts"

          htmlFor="settings-report-charts"

          description={
            "Include available charts and visual summaries in supported reports."
          }

        >

          <SettingsToggle

            id="settings-report-charts"

            checked={

              configuration.include_charts
            }

            disabled={

              disabled ||

              csvSelected
            }

            showStatus={true}

            describedBy={
              "settings-report-charts-description"
            }

            onChange={(value) => {

              if (csvSelected) {

                return;
              }


              updatePreference(

                "includeCharts",

                value,
              );
            }}

          />

        </SettingsRow>


        {/* ----------------------------------------------------
            Include Methodology
            ---------------------------------------------------- */}

        <SettingsRow

          label="Include methodology"

          htmlFor="settings-report-methodology"

          description={
            "Include available metric definitions, reporting methodology and source limitations."
          }

        >

          <SettingsToggle

            id="settings-report-methodology"

            checked={

              configuration.include_methodology
            }

            disabled={

              disabled ||

              csvSelected
            }

            showStatus={true}

            describedBy={
              "settings-report-methodology-description"
            }

            onChange={(value) => {

              if (csvSelected) {

                return;
              }


              updatePreference(

                "includeMethodology",

                value,
              );
            }}

          />

        </SettingsRow>


        {/* ----------------------------------------------------
            CSV Information
            ---------------------------------------------------- */}

        {csvSelected && (

          <SettingsNotice

            tone="info"

            title="CSV export"

            className="mt-4"

          >

            CSV exports contain tabular data only.
            Charts and methodology are excluded
            automatically. Your document preferences
            are retained for PDF and Excel.

          </SettingsNotice>

        )}

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 17 - Report Configuration Preview
          ====================================================== */}

      <ReportSummary

        configuration={
          configuration
        }

      />

    </div>
  );
}


/* ============================================================
   IMPLEMENTATION NOTES

   - All six existing report templates are supported.

   - PDF and Excel are available for all templates.

   - CSV is restricted to compatible report templates.

   - Unsupported periods are normalized to D90.

   - CSV automatically excludes report charts
     and methodology.

   - Existing document preferences are retained
     when switching to CSV.

   - Recommendation permissions remain independently
     controlled by application authorization.

   - Preference changes are managed by the parent.

   - No reports are generated by this component.

   - No analytics data is persisted in browser storage.

   - Backend request validation remains authoritative.

   ============================================================ */
import {
  useMemo,
} from "react";

import {
  Eye,
} from "lucide-react";

import type {
  DashboardPreferences,
} from "../settings.preferences";

import {
  SETTINGS_LANDING_PAGES,
  getLandingPageDetails,
} from "../settings.preferences";

import {
  SettingsPageHeader,
  SettingsSection,
  SettingsRow,
  SettingsSelect,
  SettingsDivider,
} from "./SettingsControls";

import type {
  SettingsOption,
} from "./SettingsControls";


/* ============================================================
   INFOCEPTS AI USAGE PULSE
   Professional Settings - General Settings

   Responsibilities

   - Default dashboard landing page
   - Default dashboard reporting period
   - Regional date formatting
   - Regional time formatting
   - Time zone selection
   - Number formatting
   - Dynamic formatting preview
   - Accessible form controls
   ============================================================ */


/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

interface GeneralSettingsProps {

  readonly preferences: DashboardPreferences;

  readonly onChange: (

    preferences: DashboardPreferences,

  ) => void;

  readonly disabled?: boolean;
}


/* ============================================================
   SECTION 02 - Landing Page Options
   ============================================================ */

const LANDING_PAGE_OPTIONS:
  readonly SettingsOption<string>[] =

  SETTINGS_LANDING_PAGES.map(

    (page) => ({

      value: page.value,

      label: page.label,
    }),
  );


/* ============================================================
   SECTION 03 - Dashboard Reporting Period
   ============================================================ */

const REPORTING_PERIOD_OPTIONS:
  readonly SettingsOption<

    DashboardPreferences["dashboardPeriod"]

  >[] = [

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
   SECTION 04 - Date Format Options
   ============================================================ */

const DATE_FORMAT_OPTIONS:
  readonly SettingsOption<

    DashboardPreferences["dateFormat"]

  >[] = [

    {
      value: "short",

      label: "16 Dec 2026",
    },

    {
      value: "numeric",

      label: "16/12/2026",
    },

    {
      value: "iso",

      label: "2026-12-16",
    },

    {
      value: "long",

      label: "December 16, 2026",
    },
  ];


/* ============================================================
   SECTION 05 - Time Format Options
   ============================================================ */

const TIME_FORMAT_OPTIONS:
  readonly SettingsOption<

    DashboardPreferences["timeFormat"]

  >[] = [

    {
      value: "12h",

      label: "12-hour (2:30 PM)",
    },

    {
      value: "24h",

      label: "24-hour (14:30)",
    },
  ];


/* ============================================================
   SECTION 06 - Time Zone Options
   ============================================================ */

const TIME_ZONE_OPTIONS:
  readonly SettingsOption<

    DashboardPreferences["timeZone"]

  >[] = [

    {
      value: "Asia/Kolkata",

      label:
        "India Standard Time (UTC+05:30)",
    },

    {
      value: "UTC",

      label:
        "Coordinated Universal Time (UTC)",
    },

    {
      value: "Europe/London",

      label:
        "United Kingdom (London)",
    },

    {
      value: "America/New_York",

      label:
        "Eastern Time (New York)",
    },
  ];


/* ============================================================
   SECTION 07 - Number Format Options
   ============================================================ */

const NUMBER_FORMAT_OPTIONS:
  readonly SettingsOption<

    DashboardPreferences["numberLocale"]

  >[] = [

    {
      value: "en-IN",

      label:
        "English (India) · 12,34,567.89",
    },

    {
      value: "en-US",

      label:
        "English (US) · 1,234,567.89",
    },

    {
      value: "de-DE",

      label:
        "German (Germany) · 1.234.567,89",
    },
  ];


/* ============================================================
   SECTION 08 - Formatting Preview Types
   ============================================================ */

interface RegionalFormatPreview {

  readonly date: string;

  readonly time: string;

  readonly number: string;
}


/* ============================================================
   SECTION 09 - Date Formatting Helper
   ============================================================ */

function formatPreviewDate(

  date: Date,

  preferences: DashboardPreferences,

): string {

  const timeZone =
    preferences.timeZone;


  switch (preferences.dateFormat) {

    case "numeric":

      return new Intl.DateTimeFormat(

        "en-GB",

        {
          day: "2-digit",

          month: "2-digit",

          year: "numeric",

          timeZone,
        },

      ).format(date);


    case "iso": {

      const parts =
        new Intl.DateTimeFormat(

          "en-GB",

          {
            day: "2-digit",

            month: "2-digit",

            year: "numeric",

            timeZone,
          },

        ).formatToParts(date);


      const year =

        parts.find(

          (part) => part.type === "year",

        )?.value;


      const month =

        parts.find(

          (part) => part.type === "month",

        )?.value;


      const day =

        parts.find(

          (part) => part.type === "day",

        )?.value;


      if (!year || !month || !day) {

        return "Unavailable";
      }


      return `${year}-${month}-${day}`;
    }


    case "long":

      return new Intl.DateTimeFormat(

        "en-US",

        {
          month: "long",

          day: "numeric",

          year: "numeric",

          timeZone,
        },

      ).format(date);


    case "short":

    default:

      return new Intl.DateTimeFormat(

        "en-GB",

        {
          day: "2-digit",

          month: "short",

          year: "numeric",

          timeZone,
        },

      ).format(date);
  }
}


/* ============================================================
   SECTION 10 - Time Formatting Helper
   ============================================================ */

function formatPreviewTime(

  date: Date,

  preferences: DashboardPreferences,

): string {

  return new Intl.DateTimeFormat(

    preferences.timeFormat === "12h"

      ? "en-US"

      : "en-GB",

    {
      hour:

        preferences.timeFormat === "12h"

          ? "numeric"

          : "2-digit",

      minute: "2-digit",

      hour12:
        preferences.timeFormat === "12h",

      timeZone:
        preferences.timeZone,
    },

  ).format(date);
}


/* ============================================================
   SECTION 11 - Number Formatting Helper
   ============================================================ */

function formatPreviewNumber(

  preferences: DashboardPreferences,

): string {

  return new Intl.NumberFormat(

    preferences.numberLocale,

    {
      minimumFractionDigits: 2,

      maximumFractionDigits: 2,
    },

  ).format(1234567.89);
}


/* ============================================================
   SECTION 12 - Generate Regional Preview

   Example values are used only to demonstrate
   formatting preferences.

   No analytics or employee records are involved.
   ============================================================ */

function buildRegionalPreview(

  preferences: DashboardPreferences,

): RegionalFormatPreview {

  try {

    const exampleDate = new Date(

      "2026-12-16T09:00:00.000Z",
    );


    return {

      date:

        formatPreviewDate(
          exampleDate,
          preferences,
        ),

      time:

        formatPreviewTime(
          exampleDate,
          preferences,
        ),

      number:

        formatPreviewNumber(
          preferences,
        ),
    };

  } catch {

    return {

      date: "Unavailable",

      time: "Unavailable",

      number: "Unavailable",
    };
  }
}


/* ============================================================
   SECTION 13 - Regional Preview Component
   ============================================================ */

interface RegionalPreviewProps {

  readonly preview: RegionalFormatPreview;
}


function RegionalPreview({

  preview,

}: RegionalPreviewProps) {

  return (

    <div
      className="
        mt-5
        rounded-xl
        border
        border-slate-200
        bg-slate-50
        p-4
        sm:p-5
      "
    >

      {/* ------------------------------------------------------
          Preview Header
          ------------------------------------------------------ */}

      <div
        className="
          flex
          items-center
          gap-2
        "
      >

        <Eye

          size={17}

          strokeWidth={1.8}

          aria-hidden="true"

          className="text-teal-700"

        />


        <h4
          className="
            text-sm
            font-semibold
            text-slate-900
          "
        >

          Format preview

        </h4>

      </div>


      <p
        className="
          mt-1.5
          text-xs
          leading-5
          text-slate-500
        "
      >

        See how dates, times and numbers will
        appear using your selected preferences.

      </p>


      {/* ------------------------------------------------------
          Preview Values
          ------------------------------------------------------ */}

      <dl

        aria-live="polite"

        className="
          mt-4
          grid
          grid-cols-1
          gap-4

          sm:grid-cols-3
        "

      >

        {/* Date */}

        <div className="min-w-0">

          <dt
            className="
              text-xs
              font-medium
              text-slate-500
            "
          >

            Date

          </dt>


          <dd
            className="
              mt-1
              break-words
              text-sm
              font-semibold
              text-slate-900
              tabular-nums
            "
          >

            {preview.date}

          </dd>

        </div>


        {/* Time */}

        <div
          className="
            min-w-0

            sm:border-l
            sm:border-slate-200
            sm:pl-5
          "
        >

          <dt
            className="
              text-xs
              font-medium
              text-slate-500
            "
          >

            Time

          </dt>


          <dd
            className="
              mt-1
              text-sm
              font-semibold
              text-slate-900
              tabular-nums
            "
          >

            {preview.time}

          </dd>

        </div>


        {/* Number */}

        <div
          className="
            min-w-0

            sm:border-l
            sm:border-slate-200
            sm:pl-5
          "
        >

          <dt
            className="
              text-xs
              font-medium
              text-slate-500
            "
          >

            Number

          </dt>


          <dd
            className="
              mt-1
              break-words
              text-sm
              font-semibold
              text-slate-900
              tabular-nums
            "
          >

            {preview.number}

          </dd>

        </div>

      </dl>


      <p
        className="
          mt-4
          text-xs
          text-slate-500
        "
      >

        Example values for display purposes only.

      </p>

    </div>
  );
}


/* ============================================================
   SECTION 14 - General Settings Component
   ============================================================ */

export default function GeneralSettings({

  preferences,

  onChange,

  disabled = false,

}: GeneralSettingsProps) {


  /* ----------------------------------------------------------
     Selected Landing Page
     ---------------------------------------------------------- */

  const selectedLandingPage =

    getLandingPageDetails(
      preferences.landingPage,
    );


  /* ----------------------------------------------------------
     Regional Format Preview
     ---------------------------------------------------------- */

  const regionalPreview = useMemo(

    () => buildRegionalPreview(
      preferences,
    ),

    [preferences],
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


  /* ==========================================================
     SECTION 15 - General Settings Layout
     ========================================================== */

  return (

    <div className="min-w-0">

      {/* ======================================================
          General Settings Header
          ====================================================== */}

      <SettingsPageHeader

        title="General"

        description={
          "Choose how the dashboard opens and displays information."
        }

      />


      {/* ======================================================
          SECTION 16 - Dashboard Preferences
          ====================================================== */}

      <SettingsSection
        title="Dashboard"
      >

        {/* ----------------------------------------------------
            Start Page
            ---------------------------------------------------- */}

        <SettingsRow

          label="Start page"

          htmlFor="settings-landing-page"

          description={
            selectedLandingPage?.description ??

            "Opens when you visit the application home page."
          }

        >

          <SettingsSelect

            id="settings-landing-page"

            value={
              preferences.landingPage
            }

            options={
              LANDING_PAGE_OPTIONS
            }

            disabled={disabled}

            describedBy={
              "settings-landing-page-description"
            }

            onChange={(value) => {

              updatePreference(

                "landingPage",

                value,
              );
            }}

          />

        </SettingsRow>


        {/* ----------------------------------------------------
            Dashboard Reporting Period
            ---------------------------------------------------- */}

        <SettingsRow

          label="Reporting period"

          htmlFor="settings-dashboard-period"

          description={
            "Used when the selected dashboard supports this reporting period."
          }

        >

          <SettingsSelect

            id="settings-dashboard-period"

            value={
              preferences.dashboardPeriod
            }

            options={
              REPORTING_PERIOD_OPTIONS
            }

            disabled={disabled}

            describedBy={
              "settings-dashboard-period-description"
            }

            onChange={(value) => {

              updatePreference(

                "dashboardPeriod",

                value,
              );
            }}

          />

        </SettingsRow>

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 17 - Regional Formats
          ====================================================== */}

      <SettingsSection
        title="Regional formats"
      >

        {/* ----------------------------------------------------
            Date Format
            ---------------------------------------------------- */}

        <SettingsRow

          label="Date format"

          htmlFor="settings-date-format"

        >

          <SettingsSelect

            id="settings-date-format"

            value={
              preferences.dateFormat
            }

            options={
              DATE_FORMAT_OPTIONS
            }

            disabled={disabled}

            onChange={(value) => {

              updatePreference(

                "dateFormat",

                value,
              );
            }}

          />

        </SettingsRow>


        {/* ----------------------------------------------------
            Time Format
            ---------------------------------------------------- */}

        <SettingsRow

          label="Time format"

          htmlFor="settings-time-format"

        >

          <SettingsSelect

            id="settings-time-format"

            value={
              preferences.timeFormat
            }

            options={
              TIME_FORMAT_OPTIONS
            }

            disabled={disabled}

            onChange={(value) => {

              updatePreference(

                "timeFormat",

                value,
              );
            }}

          />

        </SettingsRow>


        {/* ----------------------------------------------------
            Time Zone
            ---------------------------------------------------- */}

        <SettingsRow

          label="Time zone"

          htmlFor="settings-time-zone"

          description={
            "Applies to timestamps in supported dashboard views."
          }

        >

          <SettingsSelect

            id="settings-time-zone"

            value={
              preferences.timeZone
            }

            options={
              TIME_ZONE_OPTIONS
            }

            disabled={disabled}

            describedBy={
              "settings-time-zone-description"
            }

            onChange={(value) => {

              updatePreference(

                "timeZone",

                value,
              );
            }}

          />

        </SettingsRow>


        {/* ----------------------------------------------------
            Number Format
            ---------------------------------------------------- */}

        <SettingsRow

          label="Number format"

          htmlFor="settings-number-format"

        >

          <SettingsSelect

            id="settings-number-format"

            value={
              preferences.numberLocale
            }

            options={
              NUMBER_FORMAT_OPTIONS
            }

            disabled={disabled}

            onChange={(value) => {

              updatePreference(

                "numberLocale",

                value,
              );
            }}

          />

        </SettingsRow>


        {/* ----------------------------------------------------
            Dynamic Formatting Preview
            ---------------------------------------------------- */}

        <RegionalPreview

          preview={regionalPreview}

        />

      </SettingsSection>

    </div>
  );
}


/* ============================================================
   IMPLEMENTATION NOTES

   - General settings use shared SettingsControls.

   - Preference changes update the parent draft.

   - Persistence is handled by the parent component.

   - Reporting periods remain subject to dataset support.

   - Time zone formatting applies to timestamps.

   - Calendar-only reporting dates must retain their
     original reporting date during dashboard integration.

   - Regional preview uses example values.

   - No employee information is displayed.

   - No backend modification is performed.

   - No additional API requests are performed.

   - No additional dependencies are required.
   ============================================================ */
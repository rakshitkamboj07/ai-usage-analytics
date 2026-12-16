import {
  useEffect,
  useState,
} from "react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  Sun,
  Moon,
  Monitor,
  Check,
  LayoutGrid,
  Rows3,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

import type {
  DashboardPreferences,
} from "../settings.preferences";

import {
  SettingsPageHeader,
  SettingsSection,
  SettingsRow,
  SettingsDivider,
  SettingsToggle,
  SettingsBadge,
} from "./SettingsControls";


/* ============================================================
   INFOCEPTS AI USAGE PULSE
   Professional Settings - Appearance

   Responsibilities

   - Light theme selection
   - Dark theme selection
   - System theme selection
   - Miniature dashboard previews
   - Display density
   - Sidebar preferences
   - Accessibility preferences
   ============================================================ */


/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

interface AppearanceSettingsProps {

  readonly preferences: DashboardPreferences;

  readonly onChange: (
    preferences: DashboardPreferences,
  ) => void;

  readonly disabled?: boolean;
}


/* ============================================================
   SECTION 02 - Appearance Types
   ============================================================ */

type ThemeMode =
  DashboardPreferences["theme"];


type DisplayDensity =
  DashboardPreferences["density"];


interface ThemeOption {

  readonly value: ThemeMode;

  readonly label: string;

  readonly description: string;

  readonly icon: LucideIcon;
}


interface DensityOption {

  readonly value: DisplayDensity;

  readonly label: string;

  readonly description: string;

  readonly icon: LucideIcon;
}


/* ============================================================
   SECTION 03 - Theme Options
   ============================================================ */

const THEME_OPTIONS:
  readonly ThemeOption[] = [

    {
      value: "light",

      label: "Light",

      description:
        "Use a bright, clean interface.",

      icon: Sun,
    },

    {
      value: "dark",

      label: "Dark",

      description:
        "Use a darker interface for low-light environments.",

      icon: Moon,
    },

    {
      value: "system",

      label: "System",

      description:
        "Match your device appearance.",

      icon: Monitor,
    },
  ];


/* ============================================================
   SECTION 04 - Display Density Options
   ============================================================ */

const DENSITY_OPTIONS:
  readonly DensityOption[] = [

    {
      value: "comfortable",

      label: "Comfortable",

      description:
        "More spacing between elements for easier reading.",

      icon: LayoutGrid,
    },

    {
      value: "compact",

      label: "Compact",

      description:
        "Reduced spacing to display more information.",

      icon: Rows3,
    },
  ];


/* ============================================================
   SECTION 05 - System Theme Detection
   ============================================================ */

function useSystemDarkMode(): boolean {

  const [dark, setDark] = useState(

    () => {

      if (

        typeof window === "undefined" ||

        typeof window.matchMedia !== "function"

      ) {

        return false;
      }

      return window.matchMedia(

        "(prefers-color-scheme: dark)",

      ).matches;
    },
  );


  useEffect(() => {

    if (

      typeof window === "undefined" ||

      typeof window.matchMedia !== "function"

    ) {

      return;
    }


    const query = window.matchMedia(

      "(prefers-color-scheme: dark)",
    );


    function handleChange(

      event: MediaQueryListEvent,

    ): void {

      setDark(event.matches);
    }


    setDark(query.matches);


    query.addEventListener(
      "change",
      handleChange,
    );


    return () => {

      query.removeEventListener(
        "change",
        handleChange,
      );
    };

  }, []);


  return dark;
}


/* ============================================================
   SECTION 06 - Dashboard Theme Preview
   ============================================================ */

interface DashboardPreviewProps {

  readonly dark: boolean;

  readonly compact: boolean;

  readonly collapsed: boolean;
}


function DashboardPreview({

  dark,

  compact,

  collapsed,

}: DashboardPreviewProps) {

  return (

    <div

      aria-hidden="true"

      className={`
        flex
        h-[126px]
        w-full
        overflow-hidden
        rounded-lg
        border

        ${
          dark

            ? "border-slate-600 bg-slate-950"

            : "border-slate-200 bg-slate-100"
        }
      `}

    >

      {/* ------------------------------------------------------
          Miniature Sidebar
          ------------------------------------------------------ */}

      <div
        className={`
          flex
          shrink-0
          flex-col

          ${
            collapsed

              ? "w-[12%] items-center px-1"

              : "w-[24%] px-2"
          }

          bg-slate-900
          py-2
        `}
      >

        <div
          className={`
            mb-3
            rounded-sm
            bg-teal-400

            ${
              collapsed

                ? "h-2 w-2"

                : "h-2 w-4/5"
            }
          `}
        />


        <div
          className={`
            flex
            w-full
            flex-col

            ${compact ? "gap-1" : "gap-2"}
          `}
        >

          {Array.from({

            length: compact ? 7 : 5,

          }).map((_, index) => (

            <div

              key={index}

              className={`
                h-1.5
                rounded-sm

                ${
                  index === 1

                    ? "bg-teal-500"

                    : "bg-slate-600"
                }

                ${
                  collapsed

                    ? "mx-auto w-1.5"

                    : "w-full"
                }
              `}

            />

          ))}

        </div>

      </div>


      {/* ------------------------------------------------------
          Miniature Dashboard Body
          ------------------------------------------------------ */}

      <div
        className="
          flex
          min-w-0
          flex-1
          flex-col
        "
      >

        {/* Header */}

        <div
          className={`
            flex
            h-5
            shrink-0
            items-center
            justify-between
            border-b
            px-2

            ${
              dark

                ? "border-slate-700 bg-slate-800"

                : "border-slate-200 bg-white"
            }
          `}
        >

          <div
            className={`
              h-1.5
              w-1/3
              rounded-full

              ${
                dark

                  ? "bg-slate-500"

                  : "bg-slate-300"
              }
            `}
          />


          <div
            className="
              h-2.5
              w-2.5
              rounded-full
              bg-teal-500
            "
          />

        </div>


        {/* Content */}

        <div
          className={`
            flex
            min-h-0
            flex-1
            flex-col

            ${
              compact

                ? "gap-1 p-1.5"

                : "gap-2 p-2"
            }
          `}
        >

          {/* Miniature KPI Cards */}

          <div
            className="
              grid
              grid-cols-3
              gap-1
            "
          >

            {[0, 1, 2].map((index) => (

              <div

                key={index}

                className={`
                  rounded
                  border
                  p-1

                  ${
                    dark

                      ? "border-slate-700 bg-slate-800"

                      : "border-slate-200 bg-white"
                  }
                `}

              >

                <div
                  className={`
                    mb-1
                    h-1
                    w-3/4
                    rounded-full

                    ${
                      dark

                        ? "bg-slate-500"

                        : "bg-slate-200"
                    }
                  `}
                />


                <div
                  className="
                    h-1.5
                    w-1/2
                    rounded-full
                    bg-teal-500
                  "
                />

              </div>

            ))}

          </div>


          {/* Miniature Chart */}

          <div
            className={`
              flex
              min-h-0
              flex-1
              items-end
              justify-between
              gap-1
              rounded
              border
              px-2
              py-1.5

              ${
                dark

                  ? "border-slate-700 bg-slate-800"

                  : "border-slate-200 bg-white"
              }
            `}
          >

            {[

              32,
              48,
              42,
              68,
              54,
              76,
              62,
              88,
              72,

            ].map((height, index) => (

              <div

                key={index}

                style={{
                  height: `${height}%`,
                }}

                className={`
                  min-w-0
                  flex-1
                  rounded-t-sm

                  ${
                    index % 3 === 0

                      ? "bg-teal-600"

                      : "bg-teal-400"
                  }
                `}

              />

            ))}

          </div>

        </div>

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 07 - Theme Selection Card
   ============================================================ */

interface ThemeCardProps {

  readonly option: ThemeOption;

  readonly selected: boolean;

  readonly systemDark: boolean;

  readonly compact: boolean;

  readonly collapsed: boolean;

  readonly disabled: boolean;

  readonly onSelect: (
    theme: ThemeMode,
  ) => void;
}


function ThemeCard({

  option,

  selected,

  systemDark,

  compact,

  collapsed,

  disabled,

  onSelect,

}: ThemeCardProps) {

  const Icon = option.icon;


  const dark =

    option.value === "dark" ||

    (

      option.value === "system" &&

      systemDark
    );


  return (

    <label
      className={`
        relative
        flex
        min-w-0
        flex-col
        rounded-xl
        border
        p-3

        transition-colors
        duration-150

        motion-reduce:transition-none

        focus-within:ring-2
        focus-within:ring-teal-600
        focus-within:ring-offset-2

        ${
          disabled

            ? "cursor-not-allowed opacity-50"

            : "cursor-pointer"
        }

        ${
          selected

            ? `
              border-teal-600
              bg-teal-50/50
              ring-1
              ring-teal-600
            `

            : `
              border-slate-200
              bg-white
              hover:border-teal-400
            `
        }
      `}
    >

      <input

        type="radio"

        name="settings-theme"

        value={option.value}

        checked={selected}

        disabled={disabled}

        onChange={() => {

          onSelect(option.value);
        }}

        className="sr-only"

      />


      {/* ------------------------------------------------------
          Theme Thumbnail
          ------------------------------------------------------ */}

      <DashboardPreview

        dark={dark}

        compact={compact}

        collapsed={collapsed}

      />


      {/* ------------------------------------------------------
          Theme Name
          ------------------------------------------------------ */}

      <div
        className="
          mt-4
          flex
          items-center
          justify-between
          gap-2
        "
      >

        <span
          className="
            flex
            items-center
            gap-2
          "
        >

          <Icon

            size={17}

            strokeWidth={1.8}

            aria-hidden="true"

            className={

              selected

                ? "text-teal-700"

                : "text-slate-500"
            }

          />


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

        </span>


        {/* Selection Indicator */}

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


      <span
        className="
          mt-1.5
          block
          text-xs
          leading-5
          text-slate-500
        "
      >

        {option.description}

      </span>

    </label>
  );
}


/* ============================================================
   SECTION 08 - Display Density Card
   ============================================================ */

interface DensityCardProps {

  readonly option: DensityOption;

  readonly selected: boolean;

  readonly disabled: boolean;

  readonly onSelect: (
    density: DisplayDensity,
  ) => void;
}


function DensityCard({

  option,

  selected,

  disabled,

  onSelect,

}: DensityCardProps) {

  const Icon = option.icon;


  return (

    <label
      className={`
        relative
        flex
        min-w-0
        items-start
        gap-3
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
          disabled

            ? "cursor-not-allowed opacity-50"

            : "cursor-pointer"
        }

        ${
          selected

            ? "border-teal-600 bg-teal-50/50"

            : "border-slate-200 bg-white hover:border-teal-400"
        }
      `}
    >

      <input

        type="radio"

        name="settings-density"

        value={option.value}

        checked={selected}

        disabled={disabled}

        onChange={() => {

          onSelect(option.value);
        }}

        className="sr-only"

      />


      <span
        className={`
          flex
          h-10
          w-10
          shrink-0
          items-center
          justify-center
          rounded-lg

          ${
            selected

              ? "bg-teal-100 text-teal-700"

              : "bg-slate-100 text-slate-600"
          }
        `}
      >

        <Icon

          size={19}

          strokeWidth={1.8}

          aria-hidden="true"

        />

      </span>


      <span className="min-w-0 flex-1">

        <span
          className={`
            block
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
            mt-1
            block
            text-xs
            leading-5
            text-slate-500
          "
        >

          {option.description}

        </span>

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

    </label>
  );
}


/* ============================================================
   SECTION 09 - Main Appearance Settings Component
   ============================================================ */

export default function AppearanceSettings({

  preferences,

  onChange,

  disabled = false,

}: AppearanceSettingsProps) {


  const systemDark =
    useSystemDarkMode();


  /* ----------------------------------------------------------
     Current Selected Theme
     ---------------------------------------------------------- */

  const resolvedTheme =

    preferences.theme === "system"

      ? systemDark

        ? "Dark"

        : "Light"

      : preferences.theme === "dark"

        ? "Dark"

        : "Light";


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
     Sidebar Display Icon
     ---------------------------------------------------------- */

  const SidebarIcon =

    preferences.sidebarCollapsed

      ? PanelLeftClose

      : PanelLeftOpen;


  /* ==========================================================
     SECTION 10 - Appearance Layout
     ========================================================== */

  return (

    <div className="min-w-0">

      {/* ------------------------------------------------------
          Appearance Header
          ------------------------------------------------------ */}

      <SettingsPageHeader

        title="Appearance"

        description={
          "Personalize the look and feel of your dashboard."
        }

        action={

          <SettingsBadge

            tone="neutral"

            showDot={false}

          >

            {resolvedTheme} preview

          </SettingsBadge>
        }

      />


      {/* ======================================================
          SECTION 11 - Theme Selection
          ====================================================== */}

      <SettingsSection

        title="Theme"

        description={
          "Choose your preferred dashboard appearance."
        }

      >

        <fieldset
          className="
            mt-5
            min-w-0
          "
        >

          <legend className="sr-only">

            Dashboard theme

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

            {THEME_OPTIONS.map(

              (option) => (

                <ThemeCard

                  key={option.value}

                  option={option}

                  selected={

                    preferences.theme ===
                    option.value
                  }

                  systemDark={systemDark}

                  compact={

                    preferences.density ===
                    "compact"
                  }

                  collapsed={
                    preferences.sidebarCollapsed
                  }

                  disabled={disabled}

                  onSelect={(value) => {

                    updatePreference(

                      "theme",

                      value,
                    );
                  }}

                />

              ),
            )}

          </div>

        </fieldset>

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 12 - Display Density
          ====================================================== */}

      <SettingsSection

        title="Display density"

        description={
          "Choose how much space appears between dashboard elements."
        }

      >

        <fieldset
          className="
            mt-5
            min-w-0
          "
        >

          <legend className="sr-only">

            Dashboard display density

          </legend>


          <div
            className="
              grid
              grid-cols-1
              gap-4

              sm:grid-cols-2
            "
          >

            {DENSITY_OPTIONS.map(

              (option) => (

                <DensityCard

                  key={option.value}

                  option={option}

                  selected={

                    preferences.density ===
                    option.value
                  }

                  disabled={disabled}

                  onSelect={(value) => {

                    updatePreference(

                      "density",

                      value,
                    );
                  }}

                />

              ),
            )}

          </div>

        </fieldset>

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 13 - Navigation Preferences
          ====================================================== */}

      <SettingsSection

        title="Navigation"

      >

        <SettingsRow

          label="Collapse sidebar by default"

          htmlFor="settings-sidebar-collapsed"

          description={
            "Start with a compact navigation sidebar to provide more dashboard space."
          }

        >

          <div
            className="
              flex
              items-center
              justify-start
              gap-3

              lg:justify-end
            "
          >

            <SidebarIcon

              size={18}

              strokeWidth={1.8}

              aria-hidden="true"

              className="text-slate-500"

            />


            <span
              className="
                text-sm
                text-slate-600
              "
            >

              {preferences.sidebarCollapsed

                ? "Collapsed"

                : "Expanded"}

            </span>


            <SettingsToggle

              id="settings-sidebar-collapsed"

              checked={
                preferences.sidebarCollapsed
              }

              disabled={disabled}

              describedBy={
                "settings-sidebar-collapsed-description"
              }

              onChange={(value) => {

                updatePreference(

                  "sidebarCollapsed",

                  value,
                );
              }}

            />

          </div>

        </SettingsRow>

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 14 - Accessibility Preferences
          ====================================================== */}

      <SettingsSection

        title="Accessibility"

      >

        <SettingsRow

          label="Reduce motion"

          htmlFor="settings-reduce-motion"

          description={
            "Minimize interface animations and transitions for a more comfortable viewing experience."
          }

        >

          <SettingsToggle

            id="settings-reduce-motion"

            checked={
              preferences.reduceMotion
            }

            disabled={disabled}

            showStatus={true}

            describedBy={
              "settings-reduce-motion-description"
            }

            onChange={(value) => {

              updatePreference(

                "reduceMotion",

                value,
              );
            }}

          />

        </SettingsRow>

      </SettingsSection>

    </div>
  );
}


/* ============================================================
   IMPLEMENTATION NOTES

   - Theme previews are created using Tailwind CSS.

   - No external image requests are required.

   - Preview charts contain illustrative shapes only.

   - No analytics data is retrieved by this component.

   - System theme changes are detected automatically.

   - Preference changes update the parent draft.

   - Saving is handled by the parent Settings component.

   - Application-wide themes require shared stylesheet
     integration.

   - Sidebar behavior requires integration with the
     existing dashboard layout.

   - Display density requires shared component styling.

   - Existing application authorization remains unchanged.

   ============================================================ */
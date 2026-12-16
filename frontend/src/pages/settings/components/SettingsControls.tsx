import {
  useId,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Info,
  LoaderCircle,
  RotateCcw,
  Save,
  TriangleAlert,
} from "lucide-react";


/* ============================================================
   INFOCEPTS AI USAGE PULSE
   Professional Settings - Shared UI Components

   Design Guidelines

   - Consistent enterprise styling
   - Teal accent colors
   - Accessible form controls
   - Responsive settings rows
   - Consistent spacing
   - Keyboard navigation support
   - Reusable presentation components
   ============================================================ */


/* ============================================================
   SECTION 01 - Shared Types
   ============================================================ */

export type SettingsTone =

  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info";


export interface SettingsOption<
  T extends string = string,
> {

  readonly value: T;

  readonly label: string;

  readonly disabled?: boolean;
}


/* ============================================================
   SECTION 02 - Shared Styling
   ============================================================ */

const CONTROL_FOCUS = `

  focus-visible:outline-none

  focus-visible:ring-2

  focus-visible:ring-teal-600

  focus-visible:ring-offset-2

`;


const CONTROL_TRANSITION = `

  transition-colors

  duration-150

  motion-reduce:transition-none

`;


/* ============================================================
   SECTION 03 - Settings Page Header
   ============================================================ */

interface SettingsPageHeaderProps {

  readonly title: string;

  readonly description: string;

  readonly action?: ReactNode;
}


export function SettingsPageHeader({

  title,

  description,

  action,

}: SettingsPageHeaderProps) {

  return (

    <div
      className="
        flex
        flex-col
        gap-4
        border-b
        border-slate-200
        pb-6
        sm:flex-row
        sm:items-start
        sm:justify-between
      "
    >

      <div className="min-w-0">

        <h2
          className="
            text-xl
            font-semibold
            tracking-tight
            text-slate-950
            sm:text-2xl
          "
        >

          {title}

        </h2>


        <p
          className="
            mt-1.5
            text-sm
            leading-6
            text-slate-600
          "
        >

          {description}

        </p>

      </div>


      {action && (

        <div className="shrink-0">

          {action}

        </div>

      )}

    </div>
  );
}


/* ============================================================
   SECTION 04 - Settings Section
   ============================================================ */

interface SettingsSectionProps {

  readonly title: string;

  readonly description?: string;

  readonly children: ReactNode;

  readonly className?: string;
}


export function SettingsSection({

  title,

  description,

  children,

  className = "",

}: SettingsSectionProps) {

  const headingId = useId();


  return (

    <section

      aria-labelledby={headingId}

      className={`
        py-6
        ${className}
      `}

    >

      <div className="mb-3">

        <h3

          id={headingId}

          className="
            text-xs
            font-bold
            uppercase
            tracking-[0.12em]
            text-teal-700
          "

        >

          {title}

        </h3>


        {description && (

          <p
            className="
              mt-1.5
              text-sm
              leading-5
              text-slate-500
            "
          >

            {description}

          </p>

        )}

      </div>


      <div>

        {children}

      </div>

    </section>
  );
}


/* ============================================================
   SECTION 05 - Settings Divider
   ============================================================ */

export function SettingsDivider() {

  return (

    <div

      role="separator"

      className="
        h-px
        w-full
        bg-slate-200
      "

    />
  );
}


/* ============================================================
   SECTION 06 - Settings Row
   ============================================================ */

interface SettingsRowProps {

  readonly label: string;

  readonly description?: string;

  readonly htmlFor?: string;

  readonly children: ReactNode;

  readonly className?: string;

  readonly alignTop?: boolean;
}


export function SettingsRow({

  label,

  description,

  htmlFor,

  children,

  className = "",

  alignTop = false,

}: SettingsRowProps) {

  const descriptionId =

    htmlFor && description

      ? `${htmlFor}-description`

      : undefined;


  return (

    <div
      className={`
        grid
        grid-cols-1
        gap-3
        py-3.5

        lg:grid-cols-[minmax(0,1fr)_minmax(240px,46%)]
        lg:gap-8

        ${
          alignTop

            ? "lg:items-start"

            : "lg:items-center"
        }

        ${className}
      `}
    >

      {/* ------------------------------------------------------
          Setting Label
          ------------------------------------------------------ */}

      <div className="min-w-0">

        {htmlFor ? (

          <label

            htmlFor={htmlFor}

            className="
              block
              text-sm
              font-semibold
              text-slate-900
            "

          >

            {label}

          </label>

        ) : (

          <div
            className="
              text-sm
              font-semibold
              text-slate-900
            "
          >

            {label}

          </div>

        )}


        {description && (

          <p

            id={descriptionId}

            className="
              mt-1
              text-sm
              leading-5
              text-slate-500
            "

          >

            {description}

          </p>

        )}

      </div>


      {/* ------------------------------------------------------
          Setting Control
          ------------------------------------------------------ */}

      <div className="min-w-0">

        {children}

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 07 - Professional Dropdown
   ============================================================ */

interface SettingsSelectProps<
  T extends string,
> {

  readonly id: string;

  readonly value: T;

  readonly options:
    readonly SettingsOption<T>[];

  readonly onChange: (
    value: T,
  ) => void;

  readonly disabled?: boolean;

  readonly describedBy?: string;

  readonly ariaLabel?: string;

  readonly className?: string;
}


export function SettingsSelect<
  T extends string,
>({

  id,

  value,

  options,

  onChange,

  disabled = false,

  describedBy,

  ariaLabel,

  className = "",

}: SettingsSelectProps<T>) {

  return (

    <div
      className={`
        relative
        w-full

        ${className}
      `}
    >

      <select

        id={id}

        value={value}

        disabled={disabled}

        aria-label={ariaLabel}

        aria-describedby={describedBy}

        onChange={(event) => {

          const selected =

            options.find(

              (option) =>

                option.value ===
                event.target.value,
            );


          if (

            selected &&

            !selected.disabled

          ) {

            onChange(
              selected.value,
            );
          }
        }}

        className={`
          h-11
          w-full
          appearance-none
          rounded-lg
          border
          border-slate-300
          bg-white

          py-2
          pl-3.5
          pr-10

          text-sm
          font-normal
          text-slate-800

          shadow-sm
          shadow-slate-100/50

          enabled:cursor-pointer

          enabled:hover:border-teal-500

          focus:border-teal-600

          disabled:cursor-not-allowed
          disabled:border-slate-200
          disabled:bg-slate-50
          disabled:text-slate-400

          ${CONTROL_FOCUS}

          ${CONTROL_TRANSITION}
        `}

      >

        {options.map(

          (option) => (

            <option

              key={option.value}

              value={option.value}

              disabled={option.disabled}

            >

              {option.label}

            </option>
          ),
        )}

      </select>


      <ChevronDown

        size={17}

        strokeWidth={1.8}

        aria-hidden="true"

        className={`
          pointer-events-none
          absolute
          right-3.5
          top-1/2
          -translate-y-1/2

          ${
            disabled

              ? "text-slate-300"

              : "text-slate-600"
          }
        `}

      />

    </div>
  );
}


/* ============================================================
   SECTION 08 - Toggle Switch
   ============================================================ */

interface SettingsToggleProps {

  readonly id: string;

  readonly checked: boolean;

  readonly onChange: (
    checked: boolean,
  ) => void;

  readonly disabled?: boolean;

  readonly ariaLabel?: string;

  readonly describedBy?: string;

  readonly showStatus?: boolean;
}


export function SettingsToggle({

  id,

  checked,

  onChange,

  disabled = false,

  ariaLabel,

  describedBy,

  showStatus = false,

}: SettingsToggleProps) {

  return (

    <div
      className="
        flex
        items-center
        justify-start
        gap-3
        lg:justify-end
      "
    >

      {showStatus && (

        <span
          className={`
            text-sm
            font-medium

            ${
              checked

                ? "text-teal-700"

                : "text-slate-500"
            }
          `}
        >

          {checked ? "On" : "Off"}

        </span>

      )}


      <button

        id={id}

        type="button"

        role="switch"

        aria-checked={checked}

        aria-label={ariaLabel}

        aria-describedby={describedBy}

        disabled={disabled}

        onClick={() => {

          onChange(!checked);
        }}

        className={`
          relative
          inline-flex
          h-6
          w-11
          shrink-0
          items-center
          rounded-full

          enabled:cursor-pointer

          disabled:cursor-not-allowed
          disabled:opacity-50

          ${
            checked

              ? "bg-teal-700 enabled:hover:bg-teal-800"

              : "bg-slate-300 enabled:hover:bg-slate-400"
          }

          ${CONTROL_FOCUS}

          ${CONTROL_TRANSITION}
        `}

      >

        <span

          aria-hidden="true"

          className={`
            inline-flex
            h-5
            w-5
            items-center
            justify-center
            rounded-full
            bg-white
            shadow-sm

            transition-transform
            duration-200

            motion-reduce:transition-none

            ${
              checked

                ? "translate-x-[22px]"

                : "translate-x-0.5"
            }
          `}

        >

          {checked && (

            <Check

              size={12}

              strokeWidth={2.5}

              className="text-teal-700"

            />

          )}

        </span>

      </button>

    </div>
  );
}


/* ============================================================
   SECTION 09 - Read-Only Settings Value
   ============================================================ */

interface SettingsReadOnlyProps {

  readonly value:
    string | number | null | undefined;

  readonly fallback?: string;

  readonly className?: string;
}


export function SettingsReadOnly({

  value,

  fallback = "Unavailable",

  className = "",

}: SettingsReadOnlyProps) {

  const available =

    value !== undefined &&

    value !== null &&

    value !== "";


  return (

    <div
      className={`
        flex
        min-h-11
        w-full
        items-center
        rounded-lg
        border
        border-slate-200
        bg-slate-50
        px-3.5
        py-2.5

        text-sm

        ${
          available

            ? "text-slate-700"

            : "text-slate-400"
        }

        ${className}
      `}
    >

      <span
        className="
          min-w-0
          break-words
          [overflow-wrap:anywhere]
        "
      >

        {available

          ? value

          : fallback}

      </span>

    </div>
  );
}


/* ============================================================
   SECTION 10 - Status Badge
   ============================================================ */

interface SettingsBadgeProps {

  readonly children: ReactNode;

  readonly tone?: SettingsTone;

  readonly showDot?: boolean;
}


const BADGE_STYLES:
  Record<SettingsTone, string> = {

    neutral: `
      border-slate-200
      bg-slate-50
      text-slate-600
    `,

    success: `
      border-emerald-200
      bg-emerald-50
      text-emerald-700
    `,

    warning: `
      border-amber-200
      bg-amber-50
      text-amber-700
    `,

    danger: `
      border-red-200
      bg-red-50
      text-red-700
    `,

    info: `
      border-sky-200
      bg-sky-50
      text-sky-700
    `,
  };


const DOT_STYLES:
  Record<SettingsTone, string> = {

    neutral: "bg-slate-400",

    success: "bg-emerald-500",

    warning: "bg-amber-500",

    danger: "bg-red-500",

    info: "bg-sky-500",
  };


export function SettingsBadge({

  children,

  tone = "neutral",

  showDot = true,

}: SettingsBadgeProps) {

  return (

    <span
      className={`
        inline-flex
        w-fit
        max-w-full
        items-center
        gap-2
        rounded-full
        border
        px-3
        py-1

        text-xs
        font-medium

        ${BADGE_STYLES[tone]}
      `}
    >

      {showDot && (

        <span

          aria-hidden="true"

          className={`
            h-1.5
            w-1.5
            shrink-0
            rounded-full

            ${DOT_STYLES[tone]}
          `}

        />

      )}


      {children}

    </span>
  );
}


/* ============================================================
   SECTION 11 - Information and Feedback Notice
   ============================================================ */

interface SettingsNoticeProps {

  readonly title?: string;

  readonly children: ReactNode;

  readonly tone?: SettingsTone;

  readonly className?: string;
}


const NOTICE_STYLES:
  Record<SettingsTone, string> = {

    neutral: `
      border-slate-200
      bg-slate-50
      text-slate-600
    `,

    info: `
      border-sky-200
      bg-sky-50
      text-sky-800
    `,

    success: `
      border-emerald-200
      bg-emerald-50
      text-emerald-800
    `,

    warning: `
      border-amber-200
      bg-amber-50
      text-amber-800
    `,

    danger: `
      border-red-200
      bg-red-50
      text-red-800
    `,
  };


export function SettingsNotice({

  title,

  children,

  tone = "info",

  className = "",

}: SettingsNoticeProps) {

  const Icon =

    tone === "success"

      ? CheckCircle2

      : tone === "warning"

        ? TriangleAlert

        : tone === "danger"

          ? AlertCircle

          : Info;


  return (

    <div

      role={
        tone === "danger"

          ? "alert"

          : "status"
      }

      className={`
        flex
        items-start
        gap-3
        rounded-xl
        border
        p-4

        ${NOTICE_STYLES[tone]}

        ${className}
      `}

    >

      <Icon

        size={18}

        strokeWidth={1.8}

        aria-hidden="true"

        className="
          mt-0.5
          shrink-0
        "

      />


      <div className="min-w-0">

        {title && (

          <p
            className="
              mb-1
              text-sm
              font-semibold
            "
          >

            {title}

          </p>

        )}


        <div
          className="
            text-sm
            leading-6
          "
        >

          {children}

        </div>

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 12 - Settings Action Bar
   ============================================================ */

interface SettingsActionBarProps {

  readonly dirty: boolean;

  readonly saving?: boolean;

  readonly disabled?: boolean;

  readonly onSave: () => void;

  readonly onCancel: () => void;

  readonly onReset: () => void;

  readonly saveLabel?: string;

  readonly resetLabel?: string;
}


export function SettingsActionBar({

  dirty,

  saving = false,

  disabled = false,

  onSave,

  onCancel,

  onReset,

  saveLabel = "Save changes",

  resetLabel = "Restore defaults",

}: SettingsActionBarProps) {

  return (

    <div
      className="
        mt-6
        flex
        flex-col
        gap-4
        border-t
        border-slate-200
        pt-5

        sm:flex-row
        sm:items-center
        sm:justify-between
      "
    >

      {/* ------------------------------------------------------
          Restore Defaults
          ------------------------------------------------------ */}

      <button

        type="button"

        onClick={onReset}

        disabled={
          disabled || saving
        }

        className={`
          inline-flex
          w-fit
          items-center
          justify-center
          gap-2
          rounded-lg
          px-2
          py-2.5

          text-sm
          font-medium
          text-slate-600

          enabled:cursor-pointer
          enabled:hover:bg-slate-50
          enabled:hover:text-teal-700

          disabled:cursor-not-allowed
          disabled:opacity-50

          ${CONTROL_FOCUS}

          ${CONTROL_TRANSITION}
        `}

      >

        <RotateCcw

          size={17}

          strokeWidth={1.8}

          aria-hidden="true"

        />

        {resetLabel}

      </button>


      {/* ------------------------------------------------------
          Cancel and Save
          ------------------------------------------------------ */}

      <div
        className="
          flex
          items-center
          justify-end
          gap-3
        "
      >

        <button

          type="button"

          onClick={onCancel}

          disabled={

            !dirty ||

            disabled ||

            saving
          }

          className={`
            inline-flex
            min-h-11
            flex-1
            items-center
            justify-center
            rounded-lg
            border
            border-slate-300
            bg-white
            px-5
            py-2.5

            text-sm
            font-medium
            text-slate-700

            sm:flex-none

            enabled:cursor-pointer
            enabled:hover:bg-slate-50

            disabled:cursor-not-allowed
            disabled:opacity-50

            ${CONTROL_FOCUS}

            ${CONTROL_TRANSITION}
          `}

        >

          Cancel

        </button>


        <button

          type="button"

          onClick={onSave}

          disabled={

            !dirty ||

            disabled ||

            saving
          }

          aria-busy={saving}

          className={`
            inline-flex
            min-h-11
            flex-1
            items-center
            justify-center
            gap-2
            rounded-lg
            border
            border-transparent

            bg-teal-700

            px-5
            py-2.5

            text-sm
            font-semibold
            text-white

            shadow-sm

            sm:flex-none

            enabled:cursor-pointer
            enabled:hover:bg-teal-800

            disabled:cursor-not-allowed
            disabled:opacity-50

            ${CONTROL_FOCUS}

            ${CONTROL_TRANSITION}
          `}

        >

          {saving ? (

            <LoaderCircle

              size={17}

              aria-hidden="true"

              className="
                animate-spin
                motion-reduce:animate-none
              "

            />

          ) : (

            <Save

              size={16}

              strokeWidth={1.8}

              aria-hidden="true"

            />

          )}


          {saving

            ? "Saving..."

            : saveLabel}

        </button>

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 13 - Settings Value Display
   ============================================================ */

interface SettingsValueProps {

  readonly children: ReactNode;
}


export function SettingsValue({

  children,

}: SettingsValueProps) {

  return (

    <div
      className="
        flex
        min-h-10
        items-center
        justify-start
        gap-2

        text-sm
        font-medium
        text-slate-800

        lg:justify-end
      "
    >

      {children}

    </div>
  );
}


/* ============================================================
   SECTION 14 - Settings Empty State
   ============================================================ */

interface SettingsEmptyStateProps {

  readonly title: string;

  readonly description: string;
}


export function SettingsEmptyState({

  title,

  description,

}: SettingsEmptyStateProps) {

  return (

    <div
      className="
        flex
        flex-col
        items-center
        justify-center
        rounded-xl
        border
        border-dashed
        border-slate-300
        bg-slate-50
        px-5
        py-10
        text-center
      "
    >

      <Info

        size={25}

        strokeWidth={1.6}

        aria-hidden="true"

        className="
          mb-3
          text-slate-400
        "

      />


      <h3
        className="
          text-sm
          font-semibold
          text-slate-900
        "
      >

        {title}

      </h3>


      <p
        className="
          mt-1.5
          max-w-md
          text-sm
          leading-6
          text-slate-500
        "
      >

        {description}

      </p>

    </div>
  );
}


/* ============================================================
   IMPLEMENTATION NOTES

   - All controls use the existing Tailwind CSS setup.

   - All icons use the existing Lucide React dependency.

   - No additional third-party libraries are required.

   - Dropdowns retain native keyboard navigation.

   - Toggle switches expose accessible checked states.

   - Setting labels support associated form controls.

   - Disabled controls cannot trigger normal user actions.

   - Save actions support loading and disabled states.

   - Components contain no authentication logic.

   - Components contain no hardcoded employee information.

   - Backend permissions remain independently enforced.

   - All preference state is managed by parent components.

   ============================================================ */
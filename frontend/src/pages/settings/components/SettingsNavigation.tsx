import type {
  LucideIcon,
} from "lucide-react";

import {
  UserRound,
  SlidersHorizontal,
  Monitor,
  FileText,
  ShieldCheck,
  Info,
  ChevronRight,
} from "lucide-react";


/* ============================================================
   INFOCEPTS AI USAGE PULSE
   Professional Settings - Internal Navigation

   - Category-based settings navigation
   - Active selection indicator
   - Responsive desktop and mobile layout
   - Keyboard-accessible navigation
   - Unsaved preference indicators
   - Existing dashboard branding
   ============================================================ */


/* ============================================================
   SECTION 01 - Supported Settings Categories
   ============================================================ */

export type SettingsCategory =

  | "profile"

  | "general"

  | "appearance"

  | "reports"

  | "privacy"

  | "about";


/* ============================================================
   SECTION 02 - Navigation Item Interface
   ============================================================ */

export interface SettingsNavigationItem {

  readonly id: SettingsCategory;

  readonly label: string;

  readonly description: string;

  readonly icon: LucideIcon;
}


/* ============================================================
   SECTION 03 - Navigation Configuration
   ============================================================ */

export const SETTINGS_NAVIGATION:
  readonly SettingsNavigationItem[] = [

    {
      id: "profile",

      label: "My Profile",

      description:
        "View your account and organization information.",

      icon: UserRound,
    },

    {
      id: "general",

      label: "General",

      description:
        "Choose how your dashboard opens and displays information.",

      icon: SlidersHorizontal,
    },

    {
      id: "appearance",

      label: "Appearance",

      description:
        "Personalize your dashboard appearance and accessibility.",

      icon: Monitor,
    },

    {
      id: "reports",

      label: "Report Preferences",

      description:
        "Manage default report formats and reporting options.",

      icon: FileText,
    },

    {
      id: "privacy",

      label: "Privacy & Security",

      description:
        "Review your session, access and privacy information.",

      icon: ShieldCheck,
    },

    {
      id: "about",

      label: "About",

      description:
        "View application and platform information.",

      icon: Info,
    },
  ];


/* ============================================================
   SECTION 04 - Default Settings Category
   ============================================================ */

export const DEFAULT_SETTINGS_CATEGORY:
  SettingsCategory = "general";


/* ============================================================
   SECTION 05 - Category Validation
   ============================================================ */

export function isSettingsCategory(

  value: unknown,

): value is SettingsCategory {

  return (

    typeof value === "string" &&

    SETTINGS_NAVIGATION.some(

      (item) => item.id === value,
    )
  );
}


/* ============================================================
   SECTION 06 - Navigation Item Lookup
   ============================================================ */

export function getSettingsNavigationItem(

  category: SettingsCategory,

): SettingsNavigationItem | undefined {

  return SETTINGS_NAVIGATION.find(

    (item) => item.id === category,
  );
}


/* ============================================================
   SECTION 07 - Navigation Properties
   ============================================================ */

interface SettingsNavigationProps {

  readonly activeCategory: SettingsCategory;

  readonly onCategoryChange: (
    category: SettingsCategory,
  ) => void;

  readonly dirtyCategories?:
    readonly SettingsCategory[];

  readonly disabled?: boolean;

  readonly className?: string;
}


/* ============================================================
   SECTION 08 - Navigation Button Properties
   ============================================================ */

interface SettingsNavigationButtonProps {

  readonly item: SettingsNavigationItem;

  readonly active: boolean;

  readonly dirty: boolean;

  readonly disabled: boolean;

  readonly onSelect: (
    category: SettingsCategory,
  ) => void;
}


/* ============================================================
   SECTION 09 - Individual Navigation Button
   ============================================================ */

function SettingsNavigationButton({

  item,

  active,

  dirty,

  disabled,

  onSelect,

}: SettingsNavigationButtonProps) {

  const Icon = item.icon;


  return (

    <button

      id={`settings-navigation-${item.id}`}

      type="button"

      aria-current={

        active

          ? "page"

          : undefined
      }

      aria-label={

        dirty

          ? `${item.label}, unsaved changes`

          : item.label
      }

      title={item.description}

      disabled={disabled}

      onClick={() => {

        if (

          !disabled &&

          !active

        ) {

          onSelect(item.id);
        }
      }}

      className={`
        group

        relative

        flex

        min-h-[50px]

        w-full

        items-center

        gap-3.5

        rounded-xl

        px-4

        py-3

        text-left

        text-sm

        transition-colors

        duration-150

        motion-reduce:transition-none

        focus-visible:outline-none

        focus-visible:ring-2

        focus-visible:ring-teal-600

        focus-visible:ring-offset-2

        disabled:cursor-not-allowed

        disabled:opacity-50

        ${
          active

            ? `
              bg-teal-50
              font-semibold
              text-teal-800
            `

            : `
              bg-transparent
              font-medium
              text-slate-700

              enabled:cursor-pointer

              enabled:hover:bg-slate-100

              enabled:hover:text-slate-950
            `
        }
      `}

    >

      {/* ------------------------------------------------------
          Navigation Icon
          ------------------------------------------------------ */}

      <Icon

        size={20}

        strokeWidth={

          active

            ? 2

            : 1.7
        }

        aria-hidden="true"

        className={`
          shrink-0

          transition-colors

          duration-150

          motion-reduce:transition-none

          ${
            active

              ? "text-teal-700"

              : `
                text-slate-600

                group-hover:text-slate-900
              `
          }
        `}

      />


      {/* ------------------------------------------------------
          Navigation Label
          ------------------------------------------------------ */}

      <span
        className="
          min-w-0
          flex-1
          leading-5
        "
      >

        {item.label}

      </span>


      {/* ------------------------------------------------------
          Unsaved Changes Indicator
          ------------------------------------------------------ */}

      {dirty && (

        <span

          aria-hidden="true"

          title="Unsaved changes"

          className="
            h-2
            w-2
            shrink-0
            rounded-full
            bg-amber-500
          "

        />

      )}


      {/* ------------------------------------------------------
          Active Category Indicator
          ------------------------------------------------------ */}

      {active && !dirty && (

        <ChevronRight

          size={15}

          strokeWidth={2}

          aria-hidden="true"

          className="
            shrink-0
            text-teal-700
          "

        />

      )}

    </button>
  );
}


/* ============================================================
   SECTION 10 - Mobile Navigation Properties
   ============================================================ */

interface MobileNavigationProps {

  readonly activeCategory: SettingsCategory;

  readonly onCategoryChange: (
    category: SettingsCategory,
  ) => void;

  readonly dirtyCategories:
    readonly SettingsCategory[];

  readonly disabled: boolean;
}


/* ============================================================
   SECTION 11 - Mobile Settings Navigation
   ============================================================ */

function MobileSettingsNavigation({

  activeCategory,

  onCategoryChange,

  dirtyCategories,

  disabled,

}: MobileNavigationProps) {

  const selectedItem =
    getSettingsNavigationItem(
      activeCategory,
    );

  const ActiveIcon =
    selectedItem?.icon ?? SlidersHorizontal;


  return (

    <div
      className="
        border-b
        border-slate-200
        bg-white
        p-4

        lg:hidden
      "
    >

      <label

        htmlFor="settings-category-select"

        className="
          mb-2
          block
          text-xs
          font-semibold
          uppercase
          tracking-wider
          text-slate-500
        "

      >

        Settings category

      </label>


      <div className="relative">

        {/* ----------------------------------------------------
            Selected Category Icon
            ---------------------------------------------------- */}

        <ActiveIcon

          size={19}

          strokeWidth={1.8}

          aria-hidden="true"

          className="
            pointer-events-none
            absolute
            left-3.5
            top-1/2
            -translate-y-1/2
            text-teal-700
          "

        />


        {/* ----------------------------------------------------
            Category Dropdown
            ---------------------------------------------------- */}

        <select

          id="settings-category-select"

          value={activeCategory}

          disabled={disabled}

          onChange={(event) => {

            const next =
              event.target.value;

            if (

              isSettingsCategory(next) &&

              next !== activeCategory

            ) {

              onCategoryChange(next);
            }
          }}

          className="
            h-12
            w-full
            rounded-xl
            border
            border-slate-300
            bg-white

            py-2
            pl-11
            pr-4

            text-sm
            font-medium
            text-slate-900

            enabled:cursor-pointer

            disabled:cursor-not-allowed
            disabled:opacity-50

            focus-visible:border-teal-600
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-teal-600
            focus-visible:ring-offset-2
          "

        >

          {SETTINGS_NAVIGATION.map(

            (item) => (

              <option

                key={item.id}

                value={item.id}

              >

                {item.label}

                {dirtyCategories.includes(item.id)

                  ? " • Unsaved"

                  : ""}

              </option>
            ),
          )}

        </select>

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 12 - Main Settings Navigation
   ============================================================ */

export default function SettingsNavigation({

  activeCategory,

  onCategoryChange,

  dirtyCategories = [],

  disabled = false,

  className = "",

}: SettingsNavigationProps) {

  return (

    <nav

      aria-label="Settings navigation"

      className={`
        min-w-0

        bg-white

        lg:w-[260px]

        lg:shrink-0

        lg:border-r

        lg:border-slate-200

        xl:w-[280px]

        ${className}
      `}

    >

      {/* ======================================================
          SECTION 13 - Desktop Navigation
          ====================================================== */}

      <div
        className="
          hidden

          lg:block

          lg:px-4

          lg:py-6

          xl:px-5

          xl:py-7
        "
      >

        <div
          className="
            flex
            flex-col
            gap-1.5
          "
        >

          {SETTINGS_NAVIGATION.map(

            (item) => (

              <SettingsNavigationButton

                key={item.id}

                item={item}

                active={
                  item.id === activeCategory
                }

                dirty={
                  dirtyCategories.includes(
                    item.id,
                  )
                }

                disabled={disabled}

                onSelect={onCategoryChange}

              />

            ),
          )}

        </div>


        {/* ====================================================
            SECTION 14 - Unsaved Preference Notice
            ==================================================== */}

        {dirtyCategories.length > 0 && (

          <div

            role="status"

            aria-live="polite"

            className="
              mt-6
              border-t
              border-slate-100
              px-3
              pt-5
            "

          >

            <div
              className="
                flex
                items-center
                gap-2
              "
            >

              <span

                aria-hidden="true"

                className="
                  h-2
                  w-2
                  shrink-0
                  rounded-full
                  bg-amber-500
                "

              />


              <span
                className="
                  text-xs
                  font-medium
                  text-slate-600
                "
              >

                Unsaved changes

              </span>

            </div>


            <p
              className="
                mt-1.5
                pl-4
                text-xs
                leading-5
                text-slate-500
              "
            >

              Save your changes before
              leaving Settings.

            </p>

          </div>

        )}

      </div>


      {/* ======================================================
          SECTION 15 - Mobile Navigation
          ====================================================== */}

      <MobileSettingsNavigation

        activeCategory={activeCategory}

        onCategoryChange={onCategoryChange}

        dirtyCategories={dirtyCategories}

        disabled={disabled}

      />

    </nav>
  );
}


/* ============================================================
   IMPLEMENTATION NOTES

   - Existing application sidebar remains independent.

   - All six settings categories are supported.

   - General is the default settings category.

   - Active categories use the application teal accent.

   - Desktop navigation uses vertical category buttons.

   - Mobile navigation uses a native category selector.

   - Unsaved changes use an amber indicator.

   - Category switching is controlled by the parent.

   - No authentication information is persisted.

   - No additional API requests are performed.

   - No additional dependencies are required.

   ============================================================ */
import {
  useEffect,
  useState,
} from "react";

import {
  ShieldCheck,
  LockKeyhole,
  Monitor,
  Database,
  Trash2,
  LogOut,
  AlertTriangle,
  Clock3,
  Eye,
  FileDown,
  LayoutDashboard,
  Lightbulb,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  hasSavedPreferences,
  subscribeToPreferenceChanges,
} from "../settings.preferences";

import {
  SettingsPageHeader,
  SettingsSection,
  SettingsRow,
  SettingsDivider,
  SettingsBadge,
  SettingsNotice,
  SettingsValue,
} from "./SettingsControls";


/* ============================================================
   INFOCEPTS AI USAGE PULSE
   Professional Settings - Privacy & Security

   Responsibilities

   - Session information
   - Authentication visibility
   - Application access indicators
   - Privacy information
   - Browser preference management
   - Session termination

   Organization security policies remain
   independently enforced by the backend.
   ============================================================ */


/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

interface PrivacySecurityProps {

  readonly preview: boolean;

  readonly active: boolean;

  readonly reports: boolean;

  readonly generation: boolean;

  readonly recommendations?: boolean;

  readonly authenticationMethod?: string;

  readonly sessionDurationMinutes?: number;

  readonly onEndSession?:
    (() => void) | undefined;

  readonly onResetPreferences: () => boolean;

  readonly disabled?: boolean;
}


/* ============================================================
   SECTION 02 - Shared Types
   ============================================================ */

type AccessStatus =

  | "enabled"

  | "disabled"

  | "unverified";


type ConfirmationAction =

  | "reset"

  | "signout"

  | null;


interface AccessItem {

  readonly id: string;

  readonly label: string;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly status: AccessStatus;
}


/* ============================================================
   SECTION 03 - Access Status Helper
   ============================================================ */

function resolveAccessStatus(

  preview: boolean,

  active: boolean,

  enabled: boolean,

): AccessStatus {

  if (!preview) {

    return "unverified";
  }


  if (!active) {

    return "disabled";
  }


  return enabled

    ? "enabled"

    : "disabled";
}


/* ============================================================
   SECTION 04 - Access Status Badge
   ============================================================ */

interface AccessBadgeProps {

  readonly status: AccessStatus;
}


function AccessBadge({

  status,

}: AccessBadgeProps) {

  if (status === "enabled") {

    return (

      <SettingsBadge
        tone="success"
      >

        Enabled in app

      </SettingsBadge>
    );
  }


  if (status === "disabled") {

    return (

      <SettingsBadge
        tone="neutral"
      >

        Disabled

      </SettingsBadge>
    );
  }


  return (

    <SettingsBadge
      tone="neutral"
    >

      Unverified

    </SettingsBadge>
  );
}


/* ============================================================
   SECTION 05 - Access Information Row
   ============================================================ */

interface AccessInformationRowProps {

  readonly item: AccessItem;
}


function AccessInformationRow({

  item,

}: AccessInformationRowProps) {

  const Icon = item.icon;


  return (

    <div
      className="
        flex
        flex-col
        gap-3

        py-4

        sm:flex-row
        sm:items-center
        sm:justify-between
      "
    >

      <div
        className="
          flex
          min-w-0
          items-start
          gap-3
        "
      >

        {/* ----------------------------------------------------
            Access Icon
            ---------------------------------------------------- */}

        <span
          className="
            flex
            h-10
            w-10
            shrink-0
            items-center
            justify-center

            rounded-lg

            bg-slate-100
            text-slate-600
          "
        >

          <Icon

            size={18}

            strokeWidth={1.8}

            aria-hidden="true"

          />

        </span>


        {/* ----------------------------------------------------
            Access Details
            ---------------------------------------------------- */}

        <div className="min-w-0">

          <h4
            className="
              text-sm
              font-semibold
              text-slate-900
            "
          >

            {item.label}

          </h4>


          <p
            className="
              mt-1
              text-xs
              leading-5
              text-slate-500
            "
          >

            {item.description}

          </p>

        </div>

      </div>


      {/* ------------------------------------------------------
          Access Badge
          ------------------------------------------------------ */}

      <div
        className="
          shrink-0
          pl-[52px]

          sm:pl-0
        "
      >

        <AccessBadge
          status={item.status}
        />

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 06 - Confirmation Panel
   ============================================================ */

interface ConfirmationPanelProps {

  readonly title: string;

  readonly description: string;

  readonly confirmLabel: string;

  readonly onConfirm: () => void;

  readonly onCancel: () => void;

  readonly disabled?: boolean;
}


function ConfirmationPanel({

  title,

  description,

  confirmLabel,

  onConfirm,

  onCancel,

  disabled = false,

}: ConfirmationPanelProps) {

  return (

    <div

      role="group"

      aria-label={title}

      className="
        mt-4
        rounded-xl
        border
        border-amber-200
        bg-amber-50
        p-4
      "

      onKeyDown={(event) => {

        if (

          event.key === "Escape" &&

          !disabled

        ) {

          onCancel();
        }
      }}

    >

      <div
        className="
          flex
          items-start
          gap-3
        "
      >

        <AlertTriangle

          size={19}

          strokeWidth={1.8}

          aria-hidden="true"

          className="
            mt-0.5
            shrink-0
            text-amber-700
          "

        />


        <div className="min-w-0">

          <h4
            className="
              text-sm
              font-semibold
              text-amber-900
            "
          >

            {title}

          </h4>


          <p
            className="
              mt-1.5
              text-sm
              leading-6
              text-amber-800
            "
          >

            {description}

          </p>

        </div>

      </div>


      {/* ------------------------------------------------------
          Confirmation Actions
          ------------------------------------------------------ */}

      <div
        className="
          mt-4
          flex
          flex-wrap
          justify-end
          gap-3
        "
      >

        <button

          type="button"

          autoFocus

          disabled={disabled}

          onClick={onCancel}

          className="
            inline-flex
            min-h-10
            items-center
            justify-center

            rounded-lg
            border
            border-slate-300

            bg-white

            px-4
            py-2

            text-sm
            font-medium
            text-slate-700

            transition-colors

            hover:bg-slate-50

            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-teal-600
            focus-visible:ring-offset-2

            disabled:cursor-not-allowed
            disabled:opacity-50
          "

        >

          Cancel

        </button>


        <button

          type="button"

          disabled={disabled}

          onClick={onConfirm}

          className="
            inline-flex
            min-h-10
            items-center
            justify-center

            rounded-lg

            bg-red-600

            px-4
            py-2

            text-sm
            font-semibold
            text-white

            transition-colors

            hover:bg-red-700

            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-red-600
            focus-visible:ring-offset-2

            disabled:cursor-not-allowed
            disabled:opacity-50
          "

        >

          {confirmLabel}

        </button>

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 07 - Main Privacy and Security Component
   ============================================================ */

export default function PrivacySecurity({

  preview,

  active,

  reports,

  generation,

  recommendations = false,

  authenticationMethod,

  sessionDurationMinutes,

  onEndSession,

  onResetPreferences,

  disabled = false,

}: PrivacySecurityProps) {


  /* ----------------------------------------------------------
     Component State
     ---------------------------------------------------------- */

  const [

    confirmation,

    setConfirmation,

  ] = useState<ConfirmationAction>(null);


  const [

    preferencesSaved,

    setPreferencesSaved,

  ] = useState(hasSavedPreferences);


  const [

    feedback,

    setFeedback,

  ] = useState<{

    success: boolean;

    message: string;

  } | null>(null);


  /* ----------------------------------------------------------
     Synchronize Browser Preference Information
     ---------------------------------------------------------- */

  useEffect(() => {

    return subscribeToPreferenceChanges(

      () => {

        setPreferencesSaved(

          hasSavedPreferences(),
        );
      },
    );

  }, []);


  /* ----------------------------------------------------------
     Authentication Information
     ---------------------------------------------------------- */

  const authentication =

    preview

      ? "Preview Session"

      : authenticationMethod?.trim() ||

        "Unverified";


  const accountType =

    preview

      ? "Local Preview"

      : active

        ? "Organization Account"

        : "Unverified";


  const sessionDuration =

    typeof sessionDurationMinutes === "number" &&

    Number.isFinite(sessionDurationMinutes) &&

    sessionDurationMinutes > 0

      ? `${sessionDurationMinutes} minutes`

      : "Unavailable";


  /* ----------------------------------------------------------
     Application Access Information
     ---------------------------------------------------------- */

  const accessItems:
    readonly AccessItem[] = [

      {
        id: "dashboard",

        label: "Dashboard access",

        description:
          "View available AI usage and adoption analytics.",

        icon: LayoutDashboard,

        status: resolveAccessStatus(

          preview,

          active,

          active,
        ),
      },

      {
        id: "report-preview",

        label: "Report preview",

        description:
          "Preview available analytics reports before generation.",

        icon: Eye,

        status: resolveAccessStatus(

          preview,

          active,

          reports,
        ),
      },

      {
        id: "report-generation",

        label: "Report generation",

        description:
          "Generate and download supported analytics reports.",

        icon: FileDown,

        status: resolveAccessStatus(

          preview,

          active,

          generation,
        ),
      },

      {
        id: "recommendations",

        label: "Recommendation exports",

        description:
          "Include authorized recommendations in reports.",

        icon: Lightbulb,

        status: resolveAccessStatus(

          preview,

          active,

          recommendations,
        ),
      },
    ];


  /* ----------------------------------------------------------
     Reset Saved Preferences
     ---------------------------------------------------------- */

  function handleReset(): void {

    if (

      disabled ||

      confirmation !== "reset"

    ) {

      return;
    }


    try {

      const success =
        onResetPreferences();


      setPreferencesSaved(

        hasSavedPreferences(),
      );


      setFeedback({

        success,

        message:

          success

            ? "Your saved preferences have been cleared."

            : "Unable to clear your saved preferences.",
      });

    } catch {

      setFeedback({

        success: false,

        message:
          "Unable to clear your saved preferences.",
      });
    }


    setConfirmation(null);
  }


  /* ----------------------------------------------------------
     End Current Session
     ---------------------------------------------------------- */

  function handleSignOut(): void {

    if (

      disabled ||

      !active ||

      !onEndSession ||

      confirmation !== "signout"

    ) {

      return;
    }


    setConfirmation(null);


    try {

      onEndSession();

    } catch {

      setFeedback({

        success: false,

        message:
          "Unable to end the current session.",
      });
    }
  }


  /* ==========================================================
     SECTION 08 - Privacy and Security Layout
     ========================================================== */

  return (

    <div className="min-w-0">

      {/* ------------------------------------------------------
          Page Header
          ------------------------------------------------------ */}

      <SettingsPageHeader

        title="Privacy & Security"

        description={
          "Review your session, application access and privacy preferences."
        }

        action={

          <SettingsBadge

            tone={

              active

                ? "success"

                : "neutral"
            }

          >

            {active

              ? "Active session"

              : "Inactive session"}

          </SettingsBadge>
        }

      />


      {/* ======================================================
          SECTION 09 - Session Information
          ====================================================== */}

      <SettingsSection

        title="Session information"

        description={
          "Details about your current application session."
        }

      >

        {/* Authentication */}

        <SettingsRow

          label="Authentication method"

        >

          <SettingsValue>

            <LockKeyhole

              size={16}

              strokeWidth={1.8}

              aria-hidden="true"

              className="text-slate-500"

            />

            {authentication}

          </SettingsValue>

        </SettingsRow>


        {/* Session Type */}

        <SettingsRow

          label="Session type"

        >

          <SettingsValue>

            <Monitor

              size={17}

              strokeWidth={1.8}

              aria-hidden="true"

              className="text-slate-500"

            />

            {accountType}

          </SettingsValue>

        </SettingsRow>


        {/* Session Duration */}

        <SettingsRow

          label="Session duration"

          description={
            "Configured maximum session duration."
          }

        >

          <SettingsValue>

            <Clock3

              size={16}

              strokeWidth={1.8}

              aria-hidden="true"

              className="text-slate-500"

            />

            {sessionDuration}

          </SettingsValue>

        </SettingsRow>


        {/* Session Status */}

        <SettingsRow

          label="Current status"

        >

          <SettingsValue>

            <SettingsBadge

              tone={

                active

                  ? "success"

                  : "neutral"
              }

            >

              {active

                ? "Active"

                : "Inactive"}

            </SettingsBadge>

          </SettingsValue>

        </SettingsRow>

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 10 - Application Access
          ====================================================== */}

      <SettingsSection

        title="Application access"

        description={
          "Review the features enabled in your current application session."
        }

      >

        <div
          className="
            mt-2
            divide-y
            divide-slate-100
          "
        >

          {accessItems.map(

            (item) => (

              <AccessInformationRow

                key={item.id}

                item={item}

              />

            ),
          )}

        </div>


        <SettingsNotice

          tone="neutral"

          className="mt-4"

        >

          Access indicators reflect the current
          application configuration. The server
          independently verifies permissions for
          each protected request.

        </SettingsNotice>

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 11 - Data Privacy
          ====================================================== */}

      <SettingsSection

        title="Data privacy"

        description={
          "Understand how information is handled in AI Usage Pulse."
        }

      >

        <div
          className="
            mt-4
            space-y-5
          "
        >

          {/* --------------------------------------------------
              Organizational Analytics
              -------------------------------------------------- */}

          <div
            className="
              flex
              items-start
              gap-3
            "
          >

            <span
              className="
                flex
                h-10
                w-10
                shrink-0
                items-center
                justify-center

                rounded-lg

                bg-teal-50
                text-teal-700
              "
            >

              <ShieldCheck

                size={19}

                strokeWidth={1.8}

                aria-hidden="true"

              />

            </span>


            <div>

              <h4
                className="
                  text-sm
                  font-semibold
                  text-slate-900
                "
              >

                Organization-managed privacy

              </h4>


              <p
                className="
                  mt-1
                  text-sm
                  leading-6
                  text-slate-500
                "
              >

                Analytics availability is subject to
                organizational access controls and
                privacy policies. Certain metrics may
                be unavailable or suppressed.

              </p>

            </div>

          </div>


          {/* --------------------------------------------------
              Browser Preferences
              -------------------------------------------------- */}

          <div
            className="
              flex
              items-start
              gap-3
            "
          >

            <span
              className="
                flex
                h-10
                w-10
                shrink-0
                items-center
                justify-center

                rounded-lg

                bg-blue-50
                text-blue-700
              "
            >

              <Database

                size={19}

                strokeWidth={1.8}

                aria-hidden="true"

              />

            </span>


            <div>

              <h4
                className="
                  text-sm
                  font-semibold
                  text-slate-900
                "
              >

                Browser preferences

              </h4>


              <p
                className="
                  mt-1
                  text-sm
                  leading-6
                  text-slate-500
                "
              >

                Dashboard, appearance and report
                preferences are saved in this browser
                profile. These preferences do not
                contain authentication tokens,
                employee records or analytics reports.

              </p>

            </div>

          </div>

        </div>

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 12 - Browser Data Management
          ====================================================== */}

      <SettingsSection

        title="Browser data"

      >

        <SettingsRow

          label="Saved preferences"

          description={
            "Preferences stored in your current browser profile."
          }

        >

          <SettingsValue>

            <SettingsBadge

              tone={

                preferencesSaved

                  ? "success"

                  : "neutral"
              }

            >

              {preferencesSaved

                ? "Saved"

                : "Using defaults"}

            </SettingsBadge>

          </SettingsValue>

        </SettingsRow>


        {/* Clear Preferences */}

        <SettingsRow

          label="Clear saved preferences"

          description={
            "Restore dashboard, appearance and report preferences to their defaults."
          }

        >

          <div
            className="
              flex
              justify-start

              lg:justify-end
            "
          >

            <button

              type="button"

              disabled={

                disabled ||

                !preferencesSaved ||

                confirmation !== null
              }

              onClick={() => {

                setFeedback(null);

                setConfirmation("reset");
              }}

              className="
                inline-flex
                min-h-10
                items-center
                justify-center
                gap-2

                rounded-lg
                border
                border-slate-300

                bg-white

                px-4
                py-2.5

                text-sm
                font-medium
                text-slate-700

                transition-colors

                enabled:cursor-pointer

                enabled:hover:border-red-300
                enabled:hover:bg-red-50
                enabled:hover:text-red-700

                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-teal-600
                focus-visible:ring-offset-2

                disabled:cursor-not-allowed
                disabled:opacity-50
              "

            >

              <Trash2

                size={16}

                strokeWidth={1.8}

                aria-hidden="true"

              />

              Clear preferences

            </button>

          </div>

        </SettingsRow>


        {/* Reset Confirmation */}

        {confirmation === "reset" && (

          <ConfirmationPanel

            title="Clear saved preferences?"

            description={
              "Your saved preferences and unsaved changes will be removed. This action does not delete analytics data or report history."
            }

            confirmLabel="Clear preferences"

            disabled={disabled}

            onConfirm={handleReset}

            onCancel={() => {

              setConfirmation(null);
            }}

          />

        )}


        {/* Feedback */}

        {feedback && (

          <SettingsNotice

            tone={

              feedback.success

                ? "success"

                : "danger"
            }

            className="mt-4"

          >

            {feedback.message}

          </SettingsNotice>

        )}

      </SettingsSection>


      <SettingsDivider />


      {/* ======================================================
          SECTION 13 - Session Management
          ====================================================== */}

      <SettingsSection

        title="Session management"

      >

        <SettingsRow

          label={

            preview

              ? "End preview session"

              : "Sign out"
          }

          description={

            preview

              ? "Disconnect this browser from the current local preview session."

              : "Sign out of the current application session."
          }

        >

          <div
            className="
              flex
              justify-start

              lg:justify-end
            "
          >

            <button

              type="button"

              disabled={

                disabled ||

                !active ||

                !onEndSession ||

                confirmation !== null
              }

              onClick={() => {

                setFeedback(null);

                setConfirmation("signout");
              }}

              className="
                inline-flex
                min-h-10
                items-center
                justify-center
                gap-2

                rounded-lg
                border
                border-red-200

                bg-white

                px-5
                py-2.5

                text-sm
                font-medium
                text-red-700

                transition-colors

                enabled:cursor-pointer

                enabled:hover:border-red-300
                enabled:hover:bg-red-50

                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-red-600
                focus-visible:ring-offset-2

                disabled:cursor-not-allowed
                disabled:opacity-50
              "

            >

              <LogOut

                size={17}

                strokeWidth={1.8}

                aria-hidden="true"

              />

              {preview

                ? "End session"

                : "Sign out"}

            </button>

          </div>

        </SettingsRow>


        {/* Session Confirmation */}

        {confirmation === "signout" && (

          <ConfirmationPanel

            title={

              preview

                ? "End your preview session?"

                : "Sign out of AI Usage Pulse?"
            }

            description={
              "Any unsaved settings changes will be lost. Your previously saved preferences will remain available in this browser."
            }

            confirmLabel={

              preview

                ? "End session"

                : "Sign out"
            }

            disabled={disabled}

            onConfirm={handleSignOut}

            onCancel={() => {

              setConfirmation(null);
            }}

          />

        )}

      </SettingsSection>

    </div>
  );
}


/* ============================================================
   SECURITY AND PRIVACY NOTES

   - No authentication tokens are displayed.

   - No encryption keys are displayed.

   - No backend environment configuration is exposed.

   - No administrator privileges are assigned.

   - No organization privacy controls are editable.

   - Browser preference removal is delegated to the
     existing application preference service.

   - Browser storage is never cleared globally.

   - Reset and sign-out actions require confirmation.

   - Production access indicators require integration
     with verified backend permissions.

   - Session termination uses the existing
     application session handler.

   - Backend authorization remains authoritative.

   ============================================================ */
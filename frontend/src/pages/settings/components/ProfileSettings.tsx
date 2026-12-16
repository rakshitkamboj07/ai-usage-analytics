import {
  Building2,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import {
  SettingsPageHeader,
  SettingsSection,
  SettingsRow,
  SettingsReadOnly,
  SettingsDivider,
  SettingsBadge,
  SettingsNotice,
  SettingsValue,
} from "./SettingsControls";


/* ============================================================
   INFOCEPTS AI USAGE PULSE
   Professional Settings - My Profile

   Responsibilities

   - Display authenticated account information
   - Support local preview sessions
   - Display employee profile information
   - Display organization information
   - Display application access role
   - Provide read-only profile details
   - Support future SSO integration

   No authentication credentials are stored
   or managed by this component.
   ============================================================ */


/* ============================================================
   SECTION 01 - Authenticated Profile Interface

   These values should be supplied by the
   authenticated application identity during
   production integration.
   ============================================================ */

export interface SettingsUserProfile {

  readonly displayName:
    string | null;

  readonly email:
    string | null;

  readonly department:
    string | null;

  readonly organization:
    string | null;

  readonly role:
    string | null;

  readonly authenticationMethod:
    string | null;
}


/* ============================================================
   SECTION 02 - Component Properties
   ============================================================ */

interface ProfileSettingsProps {

  readonly preview: boolean;

  readonly active: boolean;

  readonly profile?:
    SettingsUserProfile | null;
}


/* ============================================================
   SECTION 03 - Profile Display Model
   ============================================================ */

interface ProfileDisplay {

  readonly displayName: string;

  readonly email: string | null;

  readonly organization: string;

  readonly department: string | null;

  readonly role: string;

  readonly accountType: string;

  readonly authenticationMethod: string;

  readonly initials: string;

  readonly sessionActive: boolean;

  readonly isPreview: boolean;

  readonly identityAvailable: boolean;
}


/* ============================================================
   SECTION 04 - Safe Text Formatting
   ============================================================ */

function normalizeText(

  value: string | null | undefined,

): string | null {

  if (
    typeof value !== "string"
  ) {

    return null;
  }


  const normalized =
    value.trim();


  if (!normalized) {

    return null;
  }


  return normalized;
}


/* ============================================================
   SECTION 05 - Generate Profile Initials
   ============================================================ */

function getInitials(

  displayName: string,

): string {

  const words =

    displayName

      .trim()

      .split(/\s+/)

      .filter(Boolean);


  if (words.length === 0) {

    return "U";
  }


  const firstName =
    words[0] ?? "";


  if (words.length === 1) {

    return (

      Array.from(firstName)

        .slice(0, 2)

        .join("")

        .toUpperCase()

      || "U"
    );
  }


  const lastName =

    words[words.length - 1] ?? "";


  const firstInitial =

    Array.from(firstName)[0] ?? "";


  const lastInitial =

    Array.from(lastName)[0] ?? "";


  return (

    `${firstInitial}${lastInitial}`

      .toUpperCase()

    || "U"
  );
}


/* ============================================================
   SECTION 06 - Build Profile Display

   Preview sessions never inherit production
   identity or administrator privileges.
   ============================================================ */

function buildProfileDisplay({

  preview,

  active,

  profile,

}: ProfileSettingsProps): ProfileDisplay {


  /* ----------------------------------------------------------
     Local Preview Session
     ---------------------------------------------------------- */

  if (preview) {

    return {

      displayName:
        "Preview User",

      email:
        null,

      organization:
        "Infocepts",

      department:
        null,

      role:
        "Unverified",

      accountType:
        "Local Preview",

      authenticationMethod:
        "Preview Session",

      initials:
        "PU",

      sessionActive:
        active,

      isPreview:
        true,

      identityAvailable:
        false,
    };
  }


  /* ----------------------------------------------------------
     Unavailable or Inactive Production Identity
     ---------------------------------------------------------- */

  if (!active || !profile) {

    return {

      displayName:
        "Account information unavailable",

      email:
        null,

      organization:
        "Infocepts",

      department:
        null,

      role:
        "Unverified",

      accountType:
        "Unavailable",

      authenticationMethod:
        "Unavailable",

      initials:
        "U",

      sessionActive:
        active,

      isPreview:
        false,

      identityAvailable:
        false,
    };
  }


  /* ----------------------------------------------------------
     Authenticated Organization Identity
     ---------------------------------------------------------- */

  const displayName =

    normalizeText(
      profile.displayName,
    );


  const email =

    normalizeText(
      profile.email,
    );


  const department =

    normalizeText(
      profile.department,
    );


  const organization =

    normalizeText(
      profile.organization,
    );


  const role =

    normalizeText(
      profile.role,
    );


  const authenticationMethod =

    normalizeText(
      profile.authenticationMethod,
    );


  return {

    displayName:

      displayName ??
      "Organization User",

    email,

    organization:

      organization ??
      "Infocepts",

    department,

    role:

      role ??
      "Unverified",

    accountType:
      "Organization Account",

    authenticationMethod:

      authenticationMethod ??
      "Unavailable",

    initials:

      displayName

        ? getInitials(displayName)

        : "U",

    sessionActive:
      active,

    isPreview:
      false,

    identityAvailable:
      true,
  };
}


/* ============================================================
   SECTION 07 - Profile Avatar
   ============================================================ */

interface ProfileAvatarProps {

  readonly initials: string;

  readonly active: boolean;
}


function ProfileAvatar({

  initials,

  active,

}: ProfileAvatarProps) {

  return (

    <div
      className="
        relative
        shrink-0
      "
    >

      {/* ------------------------------------------------------
          Avatar Container
          ------------------------------------------------------ */}

      <div

        aria-hidden="true"

        className="
          flex
          h-20
          w-20
          items-center
          justify-center

          rounded-full

          border
          border-teal-200

          bg-teal-50

          text-2xl
          font-semibold
          tracking-tight
          text-teal-800

          sm:h-24
          sm:w-24
          sm:text-3xl
        "

      >

        {initials}

      </div>


      {/* ------------------------------------------------------
          Session Status Indicator
          ------------------------------------------------------ */}

      <span

        aria-hidden="true"

        className={`
          absolute

          bottom-1
          right-1

          h-5
          w-5

          rounded-full

          border-[3px]
          border-white

          ${
            active

              ? "bg-emerald-500"

              : "bg-slate-400"
          }
        `}

      />

    </div>
  );
}


/* ============================================================
   SECTION 08 - Profile Summary
   ============================================================ */

interface ProfileSummaryProps {

  readonly user: ProfileDisplay;
}


function ProfileSummary({

  user,

}: ProfileSummaryProps) {

  return (

    <div
      className="
        flex
        flex-col
        gap-5

        py-7

        sm:flex-row
        sm:items-center
        sm:justify-between
      "
    >

      {/* ------------------------------------------------------
          Profile Identity
          ------------------------------------------------------ */}

      <div
        className="
          flex
          min-w-0
          items-center
          gap-5
        "
      >

        <ProfileAvatar

          initials={
            user.initials
          }

          active={
            user.sessionActive
          }

        />


        {/* ----------------------------------------------------
            Name and Organization
            ---------------------------------------------------- */}

        <div className="min-w-0">

          <h3
            className="
              break-words

              text-xl
              font-semibold

              tracking-tight

              text-slate-950

              sm:text-2xl
            "
          >

            {user.displayName}

          </h3>


          {user.email && (

            <p
              className="
                mt-1

                break-words

                text-sm
                text-slate-500

                [overflow-wrap:anywhere]
              "
            >

              {user.email}

            </p>

          )}


          <div
            className="
              mt-2

              flex
              items-center
              gap-2

              text-sm
              text-slate-600
            "
          >

            <Building2

              size={15}

              strokeWidth={1.7}

              aria-hidden="true"

              className="
                shrink-0
                text-slate-400
              "

            />


            <span>

              {user.organization}

            </span>

          </div>


          {/* --------------------------------------------------
              Account Type Badge
              -------------------------------------------------- */}

          <div
            className="
              mt-3

              flex
              flex-wrap
              items-center
              gap-2
            "
          >

            <SettingsBadge

              tone={

                user.isPreview

                  ? "info"

                  : "neutral"
              }

              showDot={false}

            >

              {user.accountType}

            </SettingsBadge>

          </div>

        </div>

      </div>


      {/* ------------------------------------------------------
          Session Status
          ------------------------------------------------------ */}

      <div
        className="
          flex
          shrink-0
          items-center
          gap-2

          sm:self-start
          sm:pt-1
        "
      >

        <SettingsBadge

          tone={

            user.sessionActive

              ? "success"

              : "neutral"
          }

        >

          {user.sessionActive

            ? "Active session"

            : "Inactive session"}

        </SettingsBadge>

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 09 - Personal Information
   ============================================================ */

interface PersonalInformationProps {

  readonly user: ProfileDisplay;
}


function PersonalInformation({

  user,

}: PersonalInformationProps) {

  return (

    <SettingsSection

      title="Personal information"

      description={
        "View the information associated with your account."
      }

    >

      {/* ------------------------------------------------------
          Full Name
          ------------------------------------------------------ */}

      <SettingsRow

        label="Full name"

      >

        <SettingsReadOnly

          value={

            user.isPreview ||
            user.identityAvailable

              ? user.displayName

              : null
          }

        />

      </SettingsRow>


      {/* ------------------------------------------------------
          Corporate Email
          ------------------------------------------------------ */}

      <SettingsRow

        label="Email address"

      >

        <SettingsReadOnly

          value={
            user.email
          }

          fallback={

            user.isPreview

              ? "Unavailable in local preview"

              : "Unavailable"
          }

        />

      </SettingsRow>


      {/* ------------------------------------------------------
          Department
          ------------------------------------------------------ */}

      <SettingsRow

        label="Department"

      >

        <SettingsReadOnly

          value={
            user.department
          }

          fallback={

            user.isPreview

              ? "Unavailable in local preview"

              : "Unavailable"
          }

        />

      </SettingsRow>


      {/* ------------------------------------------------------
          Organization
          ------------------------------------------------------ */}

      <SettingsRow

        label="Organization"

      >

        <SettingsReadOnly

          value={
            user.organization
          }

        />

      </SettingsRow>

    </SettingsSection>
  );
}


/* ============================================================
   SECTION 10 - Account Information
   ============================================================ */

interface AccountInformationProps {

  readonly user: ProfileDisplay;
}


function AccountInformation({

  user,

}: AccountInformationProps) {

  return (

    <SettingsSection

      title="Account information"

      description={
        "Review your account type and authentication details."
      }

    >

      {/* ------------------------------------------------------
          Account Type
          ------------------------------------------------------ */}

      <SettingsRow

        label="Account type"

      >

        <SettingsValue>

          <div
            className="
              flex
              items-center
              gap-2
            "
          >

            <UserRound

              size={16}

              strokeWidth={1.7}

              aria-hidden="true"

              className="
                shrink-0
                text-slate-500
              "

            />


            <span>

              {user.accountType}

            </span>

          </div>

        </SettingsValue>

      </SettingsRow>


      {/* ------------------------------------------------------
          Application Role
          ------------------------------------------------------ */}

      <SettingsRow

        label="Application role"

        description={
          "Determines the features available to your account."
        }

      >

        <SettingsValue>

          <SettingsBadge

            tone={

              user.role === "Unverified"

                ? "neutral"

                : "info"
            }

            showDot={false}

          >

            {user.role}

          </SettingsBadge>

        </SettingsValue>

      </SettingsRow>


      {/* ------------------------------------------------------
          Authentication Method
          ------------------------------------------------------ */}

      <SettingsRow

        label="Authentication"

      >

        <SettingsValue>

          <div
            className="
              flex
              items-center
              gap-2
            "
          >

            <LockKeyhole

              size={16}

              strokeWidth={1.7}

              aria-hidden="true"

              className="
                shrink-0
                text-slate-500
              "

            />


            <span>

              {user.authenticationMethod}

            </span>

          </div>

        </SettingsValue>

      </SettingsRow>


      {/* ------------------------------------------------------
          Session Status
          ------------------------------------------------------ */}

      <SettingsRow

        label="Session status"

      >

        <SettingsValue>

          <SettingsBadge

            tone={

              user.sessionActive

                ? "success"

                : "neutral"
            }

          >

            {user.sessionActive

              ? "Active"

              : "Inactive"}

          </SettingsBadge>

        </SettingsValue>

      </SettingsRow>

    </SettingsSection>
  );
}


/* ============================================================
   SECTION 11 - Organization Management Notice
   ============================================================ */

interface ProfileNoticeProps {

  readonly user: ProfileDisplay;
}


function ProfileNotice({

  user,

}: ProfileNoticeProps) {

  if (user.isPreview) {

    return (

      <SettingsNotice

        tone="info"

        title="Local preview session"

      >

        Employee profile information is unavailable
        during local preview. Organization account
        details will be displayed after authenticated
        sign-in is configured.

      </SettingsNotice>
    );
  }


  if (!user.identityAvailable) {

    return (

      <SettingsNotice

        tone="warning"

        title="Account information unavailable"

      >

        Your organization account information could
        not be retrieved. Check your current session
        or contact your IT administrator.

      </SettingsNotice>
    );
  }


  return (

    <SettingsNotice

      tone="neutral"

      title="Organization-managed account"

    >

      Your profile information is managed by your
      organization. Contact your IT administrator
      to update your account details.

    </SettingsNotice>
  );
}


/* ============================================================
   SECTION 12 - Main Profile Settings Component
   ============================================================ */

export default function ProfileSettings({

  preview,

  active,

  profile = null,

}: ProfileSettingsProps) {


  const user =

    buildProfileDisplay({

      preview,

      active,

      profile,
    });


  return (

    <div className="min-w-0">

      {/* ======================================================
          Page Header
          ====================================================== */}

      <SettingsPageHeader

        title="My Profile"

        description={
          "View your personal information and organization account details."
        }

        action={

          <div
            className="
              inline-flex
              items-center
              gap-1.5

              rounded-lg

              border
              border-slate-200

              bg-slate-50

              px-3
              py-2

              text-xs
              font-medium
              text-slate-600
            "
          >

            <ShieldCheck

              size={15}

              strokeWidth={1.8}

              aria-hidden="true"

            />


            Read only

          </div>
        }

      />


      {/* ======================================================
          Profile Identity
          ====================================================== */}

      <ProfileSummary

        user={user}

      />


      <SettingsDivider />


      {/* ======================================================
          Personal Information
          ====================================================== */}

      <PersonalInformation

        user={user}

      />


      <SettingsDivider />


      {/* ======================================================
          Account Information
          ====================================================== */}

      <AccountInformation

        user={user}

      />


      {/* ======================================================
          Profile Information Notice
          ====================================================== */}

      <div className="pb-2">

        <ProfileNotice

          user={user}

        />

      </div>

    </div>
  );
}


/* ============================================================
   SECURITY AND PRIVACY NOTES

   - Profile information is read-only.

   - Employee identifiers are not stored in localStorage.

   - Authentication tokens are never displayed.

   - Tokens are not decoded by this component.

   - Local preview cannot supply production privileges.

   - Missing identity fields remain unavailable.

   - Application roles are supplied by the authenticated
     application identity.

   - Avatar initials are derived from the display name.

   - No external avatar service is contacted.

   - No employee profile modification requests are made.

   - Backend authorization remains independently enforced.

   - Production SSO integration is supported through props.

   ============================================================ */
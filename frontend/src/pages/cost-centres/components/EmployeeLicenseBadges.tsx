import {
  Check,
  CircleHelp,
  Minus,
  Sparkles,
  Video,
} from "lucide-react";

import type {
  LicenseStatus,
} from "../costCentres.types";

import {
  getLicenseBadgeDisplay,
} from "../costCentres.utils";

/* =========================================
   AI Usage Pulse
   Employee License Badges
   ========================================= */

interface EmployeeLicenseBadgesProps {
  readonly copilotPaid: LicenseStatus;

  readonly teamsPremium: LicenseStatus;

  readonly compact?: boolean;
}

interface EmployeeLicenseBadgeProps {
  readonly product:
    | "copilot_paid"
    | "teams_premium";

  readonly status: LicenseStatus;

  readonly compact?: boolean;
}

/* =========================================
   Product Configuration
   ========================================= */

const PRODUCT_CONFIG = {
  copilot_paid: {
    label: "Copilot Paid",

    icon: Sparkles,

    assignedBackground:
      "bg-violet-50",

    assignedBorder:
      "border-violet-200",

    assignedText:
      "text-violet-700",

    assignedIndicator:
      "bg-violet-500",
  },

  teams_premium: {
    label: "Teams Premium",

    icon: Video,

    assignedBackground:
      "bg-indigo-50",

    assignedBorder:
      "border-indigo-200",

    assignedText:
      "text-indigo-700",

    assignedIndicator:
      "bg-indigo-500",
  },
} as const;

/* =========================================
   Individual License Badge
   ========================================= */

export function EmployeeLicenseBadge({
  product,
  status,
  compact = false,
}: EmployeeLicenseBadgeProps) {
  const config = PRODUCT_CONFIG[product];

  const display =
    getLicenseBadgeDisplay(status);

  const ProductIcon = config.icon;

  const assigned = status === "assigned";

  const unavailable =
    status === "unavailable";

  const StatusIcon = assigned
    ? Check
    : unavailable
      ? CircleHelp
      : Minus;

  const background = assigned
    ? config.assignedBackground
    : display.backgroundClass;

  const border = assigned
    ? config.assignedBorder
    : display.borderClass;

  const text = assigned
    ? config.assignedText
    : display.textClass;

  const accessibleLabel =
    `${config.label} — ${display.label}`;

  if (compact) {
    return (
      <span
        title={accessibleLabel}
        aria-label={accessibleLabel}
        className={`
          inline-flex
          items-center
          gap-1.5
          whitespace-nowrap
          rounded-full
          border
          px-2.5
          py-1
          text-[11px]
          font-medium
          ${background}
          ${border}
          ${text}
        `}
      >
        <StatusIcon
          size={13}
          strokeWidth={2.2}
          aria-hidden="true"
        />

        {display.label}
      </span>
    );
  }

  return (
    <div
      className={`
        flex
        min-w-0
        items-center
        gap-3
        rounded-xl
        border
        px-4
        py-3
        ${background}
        ${border}
      `}
    >
      <div
        className={`
          flex
          h-9
          w-9
          shrink-0
          items-center
          justify-center
          rounded-lg
          bg-white
          shadow-sm
          ${text}
        `}
      >
        <ProductIcon
          size={18}
          strokeWidth={1.9}
          aria-hidden="true"
        />
      </div>

      <div className="min-w-0 flex-1">
        <p
          className="
            text-xs
            font-semibold
            text-slate-800
          "
        >
          {config.label}
        </p>

        <div
          className={`
            mt-1
            flex
            items-center
            gap-1.5
            text-[11px]
            font-medium
            ${text}
          `}
        >
          <span
            aria-hidden="true"
            className={`
              h-1.5
              w-1.5
              shrink-0
              rounded-full
              ${
                assigned
                  ? config.assignedIndicator
                  : unavailable
                    ? "bg-amber-400"
                    : "bg-slate-400"
              }
            `}
          />

          {display.label}
        </div>
      </div>

      <StatusIcon
        size={17}
        aria-hidden="true"
        className={`shrink-0 ${text}`}
      />
    </div>
  );
}

/* =========================================
   Combined Employee License Badges
   ========================================= */

export default function EmployeeLicenseBadges({
  copilotPaid,
  teamsPremium,
  compact = false,
}: EmployeeLicenseBadgesProps) {
  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles
            size={15}
            aria-hidden="true"
            className="text-violet-600"
          />

          <EmployeeLicenseBadge
            product="copilot_paid"
            status={copilotPaid}
            compact
          />
        </div>

        <div className="flex items-center gap-1.5">
          <Video
            size={15}
            aria-hidden="true"
            className="text-indigo-600"
          />

          <EmployeeLicenseBadge
            product="teams_premium"
            status={teamsPremium}
            compact
          />
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Employee premium licenses"
      className="
        grid
        grid-cols-1
        gap-3
        sm:grid-cols-2
      "
    >
      <EmployeeLicenseBadge
        product="copilot_paid"
        status={copilotPaid}
      />

      <EmployeeLicenseBadge
        product="teams_premium"
        status={teamsPremium}
      />
    </section>
  );
}
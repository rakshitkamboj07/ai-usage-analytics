
import {
  Info,
  ChevronDown,
  ChartColumn,
  ChartNoAxesCombined,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

/* =========================================
   SECTION 01 - Reporting Card Configuration
   ========================================= */

interface ReportingCard {
  readonly id: string;
  readonly title: string;
  readonly icon: LucideIcon;
  readonly cardStyle: string;
  readonly iconStyle: string;
  readonly items: readonly string[];
}

/* =========================================
   SECTION 02 - Reporting Information

   Executive Summary-specific content.
   Consistent with the existing product
   dashboard reporting disclosure design.
   ========================================= */

const REPORTING_CARDS:
  readonly ReportingCard[] = [
    {
      id: "data-sources",

      title: "Data Sources",

      icon: ChartColumn,

      cardStyle:
        "border-blue-100 bg-blue-50/30",

      iconStyle:
        "text-blue-600",

      items: [
        "Microsoft Graph D90 Copilot usage reports.",

        "Microsoft Graph historical Copilot trend observations.",

        "Microsoft Graph license inventory and directory assignments.",

        "Validated aggregate analytics and historical inventory records.",
      ],
    },

    {
      id: "reporting-methodology",

      title: "Reporting Methodology",

      icon: ChartNoAxesCombined,

      cardStyle:
        "border-teal-100 bg-teal-50/30",

      iconStyle:
        "text-teal-600",

      items: [
        "D90 usage summaries represent period-level aggregates.",

        "Historical comparisons use compatible reporting observations.",

        "License inventory represents a point-in-time snapshot.",

        "Copilot adoption uses the reported user population, not current assigned licenses.",

        "Executive insights and management alerts use predefined evidence-based business rules.",
      ],
    },

    {
      id: "data-limitations",

      title: "Data Limitations",

      icon: AlertCircle,

      cardStyle:
        "border-amber-100 bg-amber-50/30",

      iconStyle:
        "text-amber-600",

      items: [
        "Unavailable or privacy-suppressed metrics are not treated as zero.",

        "Microsoft reporting latency and synchronization timing may affect data freshness.",

        "Application-level user counts may overlap.",

        "Teams Premium license allocation does not represent active employee usage.",

        "Copilot activity and prompt metrics do not establish employee productivity or realized business value.",
      ],
    },

    {
      id: "privacy-security",

      title: "Privacy and Security",

      icon: ShieldCheck,

      cardStyle:
        "border-violet-100 bg-violet-50/30",

      iconStyle:
        "text-violet-600",

      items: [
        "Executive analytics are presented using aggregate reporting data.",

        "Missing or privacy-suppressed values are not reconstructed.",

        "Restricted analytics require appropriate authorization and privacy approval.",

        "Small department counts may carry indirect identification risks.",

        "Backend authorization and privacy release controls remain authoritative.",
      ],
    },
  ];

/* =========================================
   SECTION 03 - Individual Reporting Card
   ========================================= */

function ReportingInformationCard({
  card,
}: {
  readonly card: ReportingCard;
}) {

  const Icon = card.icon;

  return (
    <article className={`
      h-full min-w-0 rounded-lg
      border p-3.5
      ${card.cardStyle}
    `}>

      {/* Card Header */}

      <div className="
        flex items-center gap-2
      ">

        <Icon
          size={17}
          strokeWidth={1.9}
          className={`
            shrink-0 ${card.iconStyle}
          `}
          aria-hidden="true"
        />

        <h3 className="
          text-xs font-semibold
          text-slate-800
        ">
          {card.title}
        </h3>

      </div>

      {/* Reporting Information */}

      <ul className="
        mt-3 list-disc space-y-2
        pl-4 text-[11px]
        leading-relaxed text-slate-600
      ">

        {card.items.map((item) => (

          <li key={item}>
            {item}
          </li>

        ))}

      </ul>

    </article>
  );
}

/* =========================================
   SECTION 04 - Additional Reporting Notes
   ========================================= */

function AdditionalReportingNotes() {

  return (
    <details className="
      mt-3 border-t
      border-slate-100 pt-3
    ">

      <summary className="
        cursor-pointer rounded
        text-[11px] font-medium
        text-slate-600
        transition-colors
        hover:text-blue-700
        focus-visible:outline-2
        focus-visible:outline-offset-4
        focus-visible:outline-blue-600
      ">
        View additional reporting notes
      </summary>

      <ul className="
        mt-3 list-disc space-y-2
        pl-4 text-[11px]
        leading-relaxed text-slate-600
      ">

        <li>
          The dashboard retrieves available
          synchronized analytics from the
          application backend rather than
          querying Microsoft Graph directly
          from the browser.
        </li>

        <li>
          Copilot historical observations
          may represent different reporting
          populations. Historical movement
          does not establish changes within
          a fixed employee cohort.
        </li>

        <li>
          Available license capacity is
          product-specific and should not
          be assumed to be interchangeable
          across license products.
        </li>

        <li>
          Management Attention evaluates
          configured business rules using
          available validated evidence.
          Alert priorities represent suggested
          management review urgency.
        </li>

        <li>
          Missing reporting evidence must
          not be interpreted as absence
          of business risk.
        </li>

        <li>
          Recommended actions require
          appropriate management review
          before license, procurement or
          enablement decisions are made.
        </li>

      </ul>

    </details>
  );
}

/* =========================================
   SECTION 05 - Main Reporting Disclosure

   Collapsed by default.
   Native accessible disclosure element.
   ========================================= */

export default function ExecutiveReportingLimitations() {

  return (
    <details className="
      group @container
      w-full min-w-0
      rounded-xl border border-[#D7E0ED]
      bg-white
      shadow-[0_2px_5px_rgba(15,23,42,0.05)]
    ">

      {/* ===================================
          SECTION 06 - Collapsible Header
          =================================== */}

      <summary className="
        flex cursor-pointer list-none
        items-center justify-between
        gap-4 rounded-xl px-4 py-3.5
        transition-colors
        hover:bg-slate-50
        focus-visible:outline-2
        focus-visible:outline-blue-600
        [&::-webkit-details-marker]:hidden
      ">

        <div className="
          flex min-w-0 items-center
          gap-3
        ">

          <div className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-lg bg-blue-50
            text-blue-600
          ">

            <Info
              size={21}
              strokeWidth={1.9}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0">

            <h2 className="
              text-sm font-semibold
              tracking-tight text-slate-900
            ">
              Data Sources and Limitations
            </h2>

            <p className="
              mt-1 text-[11px]
              leading-relaxed text-slate-500
            ">
              Reporting methodology,
              data availability and
              privacy controls
            </p>

          </div>

        </div>

        <ChevronDown
          size={18}
          className="
            shrink-0 text-slate-500
            transition-transform
            group-open:rotate-180
            motion-reduce:transition-none
          "
          aria-hidden="true"
        />

      </summary>

      {/* ===================================
          SECTION 07 - Expanded Content
          =================================== */}

      <div className="
        border-t border-slate-100
        p-4
      ">

        {/* Four Reporting Cards */}

        <div className="
          grid grid-cols-1
          items-stretch gap-3
          @min-[650px]:grid-cols-2
        ">

          {REPORTING_CARDS.map((card) => (

            <ReportingInformationCard
              key={card.id}
              card={card}
            />

          ))}

        </div>

        {/* Additional Reporting Notes */}

        <AdditionalReportingNotes />

      </div>

    </details>
  );
}

/* =========================================
   Architecture and Data Integrity Notes

   - Consistent product dashboard styling.
   - Executive Summary-specific content.
   - Collapsed by default.
   - Four responsive reporting cards.
   - Additional expandable reporting notes.
   - Native keyboard-accessible disclosure.
   - No repeated KPIs or reporting dates.
   - No hardcoded organizational metrics.
   - No arbitrary confidence scores.
   - No additional API requests.
   - No additional dependencies.
   - Existing privacy controls retained.

   ========================================= */

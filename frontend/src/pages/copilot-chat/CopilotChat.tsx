
import {
  MessagesSquare,
} from "lucide-react";

/* =========================================
   Chart Components
   ========================================= */

import CopilotEngagementChart from "../../components/charts/CopilotEngagementChart";

import CopilotSurfaceUsageChart from "../../components/charts/CopilotSurfaceUsageChart";

import SurfaceActivityChart from "../../components/charts/SurfaceActivityChart";

import Top15UsersChart from "../../components/charts/Top15UsersChart";

/* =========================================
   Data Types and Mock Data
   ========================================= */

import type {
  CopilotChatData,
} from "../../types/copilotChat.types";

import {
  copilotChatMockData,
} from "../../mocks/copilotChat.mock";

/* =========================================
   Page Component Props
   ========================================= */

interface CopilotChatProps {
  data?: CopilotChatData;
  isLoading?: boolean;
  error?: string | null;
}

/* =========================================
   AI Usage Pulse - Copilot Chat Free Page
   ========================================= */

export default function CopilotChat({
  data = copilotChatMockData,
  isLoading = false,
  error = null,
}: CopilotChatProps) {

  /* =================================
     Loading State
     ================================= */

  if (isLoading) {
    return (
      <div
        role="status"
        className="
          flex min-h-[400px] items-center
          justify-center text-sm text-slate-500
        "
      >
        Loading Copilot Chat analytics...
      </div>
    );
  }

  /* =================================
     Error State
     ================================= */

  if (error) {
    return (
      <div
        role="alert"
        className="
          rounded-xl border border-red-200
          bg-red-50 p-5 text-sm text-red-700
        "
      >
        Unable to load Copilot Chat analytics.
        <p className="mt-1">{error}</p>
      </div>
    );
  }

  return (
    <div
      className="
        @container mx-auto w-full min-w-0
        max-w-[1920px] space-y-6 pb-6
      "
    >

      {/* =================================
          SECTION 01 - Page Heading
          ================================= */}

      <section
        className="
          flex flex-wrap items-center
          justify-between gap-4
        "
      >

        <div className="flex min-w-0
          items-center gap-3">

          {/* Page Icon */}

          <div className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-lg bg-blue-100
            text-blue-600
          ">

            <MessagesSquare
              size={23}
              strokeWidth={2}
            />

          </div>

          {/* Page Title */}

          <div className="min-w-0">

            <h1 className="
              text-2xl font-bold
              leading-tight tracking-tight
              text-[#0F172A]
              sm:text-[28px]
            ">
              Microsoft 365 Copilot Chat (Free)
            </h1>

            <p className="
              mt-1 text-[13px]
              leading-relaxed text-slate-500
            ">
              Insights into free Copilot adoption,
              user engagement and surface activity.
            </p>

          </div>

        </div>

      </section>

      {/* =================================
          Reporting Information
          ================================= */}

      <div className="
        flex flex-wrap items-center
        justify-between gap-2
        text-[11px] text-slate-500
      ">

        <div className="flex items-center gap-2">

          <span
            className={`
              h-1.5 w-1.5 rounded-full
              ${
                data.isIllustrative
                  ? "bg-amber-500"
                  : "bg-emerald-500"
              }
            `}
          />

          <span>
            {
              data.isIllustrative
                ? "Illustrative data"
                : "Reported analytics"
            }
            {" · "}
            {data.reportingPeriod.label}
          </span>

        </div>

        {data.lastUpdated && (
          <span>
            Last updated:{" "}
            {new Date(
              data.lastUpdated
            ).toLocaleString()}
          </span>
        )}

      </div>

      {/* =================================
          SECTION 02 - Engagement Analytics

          Left Chart: 50%
          Right Chart: 50%
          ================================= */}

      <section
        aria-label="Copilot engagement analytics"
        className="
          grid grid-cols-1
          items-stretch gap-5
          @min-[850px]:grid-cols-2
        "
      >

        {/* Engagement Segments */}

        <div className="min-w-0">

          <CopilotEngagementChart
            data={data.engagementSegments}
            periodLabel={
              data.engagementPeriodLabel
            }
            isIllustrative={
              data.isIllustrative
            }
          />

        </div>

        {/* Where People Use Copilot */}

        <div className="min-w-0">

          <CopilotSurfaceUsageChart
            data={data.surfaceUsage}
            annualPeriodLabel={
              data.annualPeriodLabel
            }
            recentPeriodLabel={
              data.recentPeriodLabel
            }
            isIllustrative={
              data.isIllustrative
            }
          />

        </div>

      </section>

      {/* =================================
          SECTION 03 - Surface Analytics

          Left Chart: 65%
          Right Chart: 35%

          Reusing existing dashboard
          chart components.
          ================================= */}

      <section
        aria-label="Surface and prompt analytics"
        className="
          grid grid-cols-1
          items-stretch gap-5
          @min-[1000px]:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]
        "
      >

        {/* Surface Activity Across Year */}

        <div className="min-w-0">

          <SurfaceActivityChart
            data={
              data.surfaceAnalytics.monthlyActivity
            }
            surfaces={
              data.surfaceAnalytics.surfaces
            }
            year={
              data.surfaceAnalytics.reportYear
            }
            isIllustrative={
              data.surfaceAnalytics.isIllustrative
            }
          />

        </div>

        {/* Top 15 Users by Prompts */}

        <div className="min-w-0">

          <Top15UsersChart
            data={
              data.surfaceAnalytics.topUsersByPrompts
            }
            periodLabel={
              data.surfaceAnalytics.reportingPeriod.label
            }
            isIllustrative={
              data.surfaceAnalytics.isIllustrative
            }
          />

        </div>

      </section>

    </div>
  );
}

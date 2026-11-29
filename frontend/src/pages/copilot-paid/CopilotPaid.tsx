import {
  ChartColumn,
  CalendarDays,
  AlertCircle,
} from "lucide-react";

import PaidAppAdoptionChart from
  "../../components/charts/PaidAppAdoptionChart";

import CostCentrePromptsChart from
  "../../components/charts/CostCentrePromptsChart";

import SeatUsageTable from
  "../../components/tables/SeatUsageTable";

import type {
  CopilotPaidData,
} from "./copilotPaid.types";

import {
  mockCopilotPaidData,
} from "./copilotPaid.mock";

/* =========================================
   Paid Copilot Page Properties
   ========================================= */

interface CopilotPaidProps {
  data?: CopilotPaidData;
  isLoading?: boolean;
  error?: string | null;
}

/* =========================================
   Microsoft 365 Copilot Paid Analytics
   ========================================= */

export default function CopilotPaid({
  data = mockCopilotPaidData,
  isLoading = false,
  error = null,
}: CopilotPaidProps) {

  return (
    <section className="
      @container mx-auto w-full min-w-0
      max-w-[1920px] space-y-6 pb-6
    ">

      {/* =================================
          Page Heading
          ================================= */}

      <div className="
        flex flex-wrap items-center
        justify-between gap-4
      ">

        <div className="flex items-start gap-4">

          {/* Page Icon */}

          <div className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl bg-blue-100
            text-blue-700
          ">
            <ChartColumn size={23} />
          </div>

          {/* Page Title */}

          <div>

            <p className="
              mb-1 text-[10px] font-semibold
              uppercase tracking-wider
              text-slate-600
            ">
              INFOCEPTS AI USAGE ANALYTICS
            </p>

            <h1 className="
              text-xl font-bold tracking-tight
              text-slate-900 sm:text-2xl
            ">
              Microsoft 365 Copilot (Paid)
            </h1>

            <p className="
              mt-2 text-xs leading-relaxed
              text-slate-500 sm:text-sm
            ">
              Monitor paid Copilot adoption,
              license performance and employee usage.
            </p>

            {!isLoading && !error && (
              <p className="
                mt-2 text-xs font-medium
                text-slate-600
              ">
                {data.licensedUsers.toLocaleString("en-US")}
                {" "}licensed users across Copilot,
                Copilot for Sales and Copilot for Service.
              </p>
            )}

          </div>
        </div>

        {/* Reporting Period */}

        {!isLoading && !error && (
          <div className="
            flex h-10 items-center gap-2
            rounded-lg border border-[#D7E0ED]
            bg-white px-4 text-xs
            font-medium text-slate-700 shadow-sm
          ">
            <CalendarDays
              size={16}
              className="text-slate-500"
            />

            {data.reportingPeriod}
          </div>
        )}

      </div>

      {/* Loading State */}

      {isLoading && (
        <div
          role="status"
          className="
            grid grid-cols-1 gap-5
            @min-[900px]:grid-cols-2
          "
        >
          {[1, 2].map((item) => (
            <div
              key={item}
              className="
                h-[340px] animate-pulse
                rounded-xl border border-slate-200
                bg-slate-100
              "
            />
          ))}

          <div className="
            h-[400px] animate-pulse rounded-xl
            border border-slate-200 bg-slate-100
            @min-[900px]:col-span-2
          "/>

          <span className="sr-only">
            Loading Copilot usage analytics.
          </span>
        </div>
      )}

      {/* Error State */}

      {!isLoading && error && (
        <div
          role="alert"
          className="
            flex items-start gap-3
            rounded-xl border border-red-200
            bg-red-50 p-5 text-red-700
          "
        >
          <AlertCircle size={20} />

          <div>
            <h2 className="text-sm font-semibold">
              Unable to load Copilot analytics
            </h2>

            <p className="mt-1 text-xs">
              {error}
            </p>
          </div>
        </div>
      )}

      {/* Analytics Content */}

      {!isLoading && !error && (
        <>

          {/* =================================
              Row 1 - Paid Copilot Charts
              ================================= */}

          <div className="
            grid grid-cols-1 items-stretch
            gap-5
            @min-[900px]:grid-cols-2
          ">

            <div className="min-w-0">
              <PaidAppAdoptionChart
                data={data.appAdoption}
                reportingPeriod={data.reportingPeriod}
                isIllustrative={data.isIllustrative}
              />
            </div>

            <div className="min-w-0">
              <CostCentrePromptsChart
                data={data.costCentrePrompts}
                isIllustrative={data.isIllustrative}
              />
            </div>

          </div>

          {/* =================================
              Row 2 - Seat-by-Seat Usage
              ================================= */}

          <div className="w-full min-w-0">

            <SeatUsageTable
              data={data.seatUsage}
              isIllustrative={data.isIllustrative}
            />

          </div>

        </>
      )}

    </section>
  );
}
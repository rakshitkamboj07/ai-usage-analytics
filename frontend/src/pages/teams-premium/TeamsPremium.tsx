
import {
  Users,
  CalendarDays,
  AlertTriangle,
  AlertCircle,
  Armchair,
  UserCheck,
  UserMinus,
} from "lucide-react";

/* Chart Components */

import PremiumFeaturesChart from
  "../../components/charts/PremiumFeaturesChart";

import MeetingsPerUserChart from
  "../../components/charts/MeetingsPerUserChart";

/* Data Models */

import type {
  TeamsPremiumData,
} from "./teamsPremium.types";

/* Temporary Development Data */

import {
  mockTeamsPremiumData,
} from "./teamsPremium.mock";

/* =========================================
   Teams Premium Page Properties
   ========================================= */

interface TeamsPremiumProps {
  data?: TeamsPremiumData;
  isLoading?: boolean;
  error?: string | null;
}

/* =========================================
   Microsoft Teams Premium Analytics Page
   ========================================= */

export default function TeamsPremium({
  data = mockTeamsPremiumData,
  isLoading = false,
  error = null,
}: TeamsPremiumProps) {

  /* Dynamic License Calculations */

  const unassignedSeats = Math.max(
    0,
    data.procuredSeats - data.assignedSeats
  );

  const idleUsers = data.meetingsPerUser.filter(
    (item) => item.meetings === 0
  );

  const allocationRate =
    data.procuredSeats > 0
      ? Math.round(
          (data.assignedSeats /
            data.procuredSeats) * 100
        )
      : null;

  /* Dynamic KPI Cards */

  const kpiCards = [
    {
      id: "procured-seats",
      title: "Procured Seats",
      value: data.procuredSeats,
      description: "Total purchased licenses",
      icon: Armchair,
      iconColor: "#2563EB",
      iconBackground: "#DBEAFE",
    },
    {
      id: "assigned-seats",
      title: "Assigned Seats",
      value: data.assignedSeats,
      description:
        allocationRate === null
          ? "Allocation rate unavailable"
          : `${allocationRate}% license allocation`,
      icon: UserCheck,
      iconColor: "#059669",
      iconBackground: "#D1FAE5",
    },
    {
      id: "unassigned-seats",
      title: "Unassigned Seats",
      value: unassignedSeats,
      description: "Available for allocation",
      icon: UserMinus,
      iconColor: "#D97706",
      iconBackground: "#FEF3C7",
    },
  ];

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

          {/* Teams Premium Icon */}

          <div className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl bg-violet-100
            text-violet-700
          ">
            <Users size={23} />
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
              Microsoft Teams Premium
            </h1>

            <p className="
              mt-2 text-xs leading-relaxed
              text-slate-500 sm:text-sm
            ">
              Monitor premium feature adoption,
              meeting engagement and license utilization.
            </p>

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

      {/* =================================
          Loading State
          ================================= */}

      {isLoading && (
        <div
          role="status"
          className="space-y-5"
        >

          <div className="
            grid grid-cols-1 gap-4
            @min-[650px]:grid-cols-3
          ">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="
                  h-[90px] animate-pulse
                  rounded-xl bg-slate-200
                "
              />
            ))}
          </div>

          <div className="
            grid grid-cols-1 gap-5
            @min-[900px]:grid-cols-2
          ">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="
                  h-[340px] animate-pulse
                  rounded-xl bg-slate-200
                "
              />
            ))}
          </div>

          <span className="sr-only">
            Loading Teams Premium analytics.
          </span>

        </div>
      )}

      {/* =================================
          Error State
          ================================= */}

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
              Unable to load Teams Premium analytics
            </h2>

            <p className="mt-1 text-xs">
              {error}
            </p>
          </div>

        </div>
      )}

      {/* =================================
          Main Analytics Content
          ================================= */}

      {!isLoading && !error && (
        <>

          {/* Illustrative Data Notice */}

          {data.isIllustrative && (
            <p className="text-xs text-amber-700">
              Illustrative development data — not live usage.
            </p>
          )}

          {/* =================================
              Row 1 - License KPI Cards
              ================================= */}

          <div className="
            grid grid-cols-1 gap-4
            @min-[650px]:grid-cols-3
          ">

            {kpiCards.map((card) => {

              const Icon = card.icon;

              return (
                <div
                  key={card.id}
                  className="
                    flex min-w-0 items-center
                    gap-3 rounded-xl
                    border border-[#D7E0ED]
                    bg-white p-4 shadow-sm
                  "
                >

                  <div
                    className="
                      flex h-10 w-10 shrink-0
                      items-center justify-center
                      rounded-lg
                    "
                    style={{
                      backgroundColor:
                        card.iconBackground,

                      color: card.iconColor,
                    }}
                  >
                    <Icon size={21} />
                  </div>

                  <div className="min-w-0">

                    <p className="
                      text-xl font-bold
                      text-slate-900 tabular-nums
                    ">
                      {card.value.toLocaleString("en-US")}
                    </p>

                    <p className="
                      text-xs font-semibold
                      text-slate-800
                    ">
                      {card.title}
                    </p>

                    <p className="
                      mt-0.5 text-[10px]
                      text-slate-500
                    ">
                      {card.description}
                    </p>

                  </div>

                </div>
              );
            })}

          </div>

          {/* =================================
              Row 2 - Teams Premium Charts

              Left: Premium Features Used
              Right: Meetings Per User
              ================================= */}

          <div className="
            grid grid-cols-1 items-stretch
            gap-5
            @min-[900px]:grid-cols-2
          ">

            <div className="min-w-0">
              <PremiumFeaturesChart
                data={data.premiumFeatures}
                isIllustrative={data.isIllustrative}
              />
            </div>

            <div className="min-w-0">
              <MeetingsPerUserChart
                data={data.meetingsPerUser}
                isIllustrative={data.isIllustrative}
              />
            </div>

          </div>

          {/* =================================
              Row 3 - Idle License Information
              ================================= */}

          {(idleUsers.length > 0 ||
            unassignedSeats > 0) && (

            <div className="
              flex items-start gap-3
              rounded-lg border border-amber-200
              bg-amber-50 p-4
            ">

              <AlertTriangle
                size={20}
                className="
                  mt-0.5 shrink-0
                  text-amber-600
                "
              />

              <div className="min-w-0">

                <h2 className="
                  text-sm font-bold
                  text-amber-900
                ">
                  Idle Teams Premium Seats
                </h2>

                <p className="
                  mt-1 text-xs leading-relaxed
                  text-amber-800
                ">
                  {idleUsers.length} users recorded
                  no meetings during {data.reportingPeriod}.
                  {" "}
                  {unassignedSeats} of{" "}
                  {data.procuredSeats} procured seats
                  remain unassigned.
                </p>

                {idleUsers.length > 0 && (
                  <p className="
                    mt-2 break-words text-xs
                    leading-relaxed text-amber-800
                  ">
                    <span className="font-semibold">
                      Users with no meetings:{" "}
                    </span>

                    {idleUsers
                      .map((item) => item.userName)
                      .join(", ")}
                  </p>
                )}

              </div>

            </div>
          )}

        </>
      )}

    </section>
  );
}

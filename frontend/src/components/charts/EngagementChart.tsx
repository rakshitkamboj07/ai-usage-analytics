
export interface EngagementSegment {
  id: string;
  label: string;
  percentage: number;
  color: string;
}

interface EngagementChartProps {
  data: EngagementSegment[];
  isIllustrative?: boolean;
}

export default function EngagementChart({
  data,
  isIllustrative = true,
}: EngagementChartProps) {
  return (
    <section
      className="
        h-full min-w-0 rounded-xl
        border border-[#D7E0ED]
        bg-white p-5 shadow-sm
      "
    >
      {/* Section Heading */}

      <div className="mb-6 flex flex-wrap items-start
        justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-bold text-slate-900">
            Engagement Segments
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            All Copilot Users
          </p>
        </div>

        {isIllustrative && (
          <span className="rounded-md border border-amber-200
            bg-amber-50 px-2 py-1 text-[10px]
            font-medium text-amber-700">
            Illustrative
          </span>
        )}
      </div>

      {/* Dynamic Engagement Progress Bars */}

      <div className="space-y-5">
        {data.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-500">
            No engagement data available.
          </p>
        )}

        {data.map((segment) => {
          const percentage = Math.min(
            100,
            Math.max(0, segment.percentage)
          );

          return (
            <div key={segment.id} className="space-y-2">

              <div className="flex items-center
                justify-between gap-3">

                <span className="text-xs font-medium
                  text-slate-700">
                  {segment.label}
                </span>

                <span className="text-xs font-bold
                  text-slate-900 tabular-nums">
                  {percentage.toFixed(0)}%
                </span>

              </div>

              <div
                role="progressbar"
                aria-label={segment.label}
                aria-valuenow={percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-3 overflow-hidden
                  rounded-md bg-slate-100"
              >
                <div
                  className="h-full rounded-md
                    transition-all duration-700 ease-out"
                  style={{
                    width: `${percentage}%`,
                    backgroundColor: segment.color,
                  }}
                />
              </div>

            </div>
          );
        })}
      </div>
    </section>
  );
}

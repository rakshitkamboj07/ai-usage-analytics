import {
  AlertCircle,
  ChartColumn,
  BarChart3,
  AlertTriangle,
  ShieldCheck,
  ChevronDown,
} from "lucide-react";

const sections = [
  {
    title: "Data Sources",
    icon: ChartColumn,
    style: "border-blue-100 bg-blue-50/40",
    color: "text-blue-600",
    items: [
      "Microsoft Graph subscribed SKU license inventory.",
      "Microsoft Graph directory license assignments.",
      "Historical inventory snapshots stored by the analytics backend.",
      "Authorized department-level license assignment records.",
    ],
  },
  {
    title: "Reporting Methodology",
    icon: BarChart3,
    style: "border-teal-100 bg-teal-50/40",
    color: "text-teal-600",
    items: [
      "Allocation rate represents assigned seats divided by enabled seats.",
      "Available and overallocated seats are calculated separately for each SKU.",
      "Historical trends represent recorded inventory snapshots.",
      "Department assignment rates are calculated separately for each SKU.",
      "Combined license assignments do not represent unique employees.",
    ],
  },
  {
    title: "Data Limitations",
    icon: AlertTriangle,
    style: "border-amber-100 bg-amber-50/40",
    color: "text-amber-600",
    items: [
      "License assignment does not represent active Teams Premium usage.",
      "Premium feature adoption and meeting engagement metrics are currently unavailable.",
      "Historical coverage depends on collected inventory snapshots.",
      "Missing historical observations are not estimated or treated as zero.",
      "Verified license pricing and financial savings are currently unavailable.",
      "Available seats in one SKU do not automatically offset overallocation in another.",
    ],
  },
  {
    title: "Privacy and Security",
    icon: ShieldCheck,
    style: "border-violet-100 bg-violet-50/40",
    color: "text-violet-600",
    items: [
      "Analytics access requires an authorized session.",
      "Department inventory is subject to backend privacy release controls.",
      "Detailed inventory requires appropriate authorization and explicit approval.",
      "Privacy-suppressed records must not be interpreted as zero.",
      "Small department populations may carry indirect identification risks.",
      "Individual employee activity is not displayed.",
    ],
  },
];

export default function TeamsPremiumDataLimitations() {
  return (
    <details className="
      @container group w-full min-w-0
      rounded-xl border border-[#D7E0ED]
      bg-white
      shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      transition-[border-color,box-shadow]
      duration-300
      hover:border-violet-200
      hover:shadow-[0_4px_20px_rgba(124,58,237,0.08)]
      motion-reduce:transition-none
    ">
      <summary className="
        flex min-h-[68px] w-full
        cursor-pointer list-none
        items-center gap-3
        rounded-xl px-4 py-3
        outline-none
        [&::-webkit-details-marker]:hidden
        focus-visible:ring-2
        focus-visible:ring-violet-500
      ">
        <span className="
          flex h-10 w-10 shrink-0
          items-center justify-center
          rounded-lg bg-violet-50
          text-violet-600
        ">
          <AlertCircle size={21} aria-hidden="true" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="
            block text-sm font-semibold text-slate-900
          ">
            Data Sources and Limitations
          </span>

          <span className="
            mt-1 block text-[11px] text-slate-500
          ">
            Reporting methodology, data availability
            and privacy controls
          </span>
        </span>

        <ChevronDown
          size={18}
          aria-hidden="true"
          className="
            shrink-0 text-slate-500
            transition-transform duration-300
            group-open:rotate-180
            motion-reduce:transition-none
          "
        />
      </summary>

      <div className="
        border-t border-slate-100 p-4
      ">
        <div className="
          grid grid-cols-1 gap-3
          @min-[650px]:grid-cols-2
        ">
          {sections.map((section) => {
            const Icon = section.icon;

            return (
              <section
                key={section.title}
                className={`
                  min-w-0 rounded-lg border p-3
                  ${section.style}
                `}
              >
                <div className="mb-2 flex items-center gap-2">
                  <Icon
                    size={16}
                    className={section.color}
                    aria-hidden="true"
                  />

                  <h3 className="
                    text-xs font-semibold text-slate-800
                  ">
                    {section.title}
                  </h3>
                </div>

                <ul className="
                  list-disc space-y-1.5 pl-4
                  text-[11px] leading-relaxed
                  text-slate-600
                ">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <p className="
          mt-3 border-t border-slate-100
          pt-3 text-[11px] leading-relaxed
          text-slate-500
        ">
          Teams Premium analytics support license
          inventory monitoring and allocation decisions,
          not employee productivity, actual feature
          adoption or verified financial savings.
        </p>
      </div>
    </details>
  );
}

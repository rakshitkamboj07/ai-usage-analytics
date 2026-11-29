
import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  value: number | string;
  title: string;
  description: string;
  icon: LucideIcon;
  variant: "green" | "purple" | "blue" | "indigo";
}

const variantStyles = {
  green: "bg-[#E0F2EE] text-[#087F6D]",
  purple: "bg-[#EDE9FE] text-[#7C3AED]",
  blue: "bg-[#DBEAFE] text-[#2563EB]",
  indigo: "bg-[#E0E7FF] text-[#4F46E5]",
};

export default function StatCard({
  value,
  title,
  description,
  icon: Icon,
  variant,
}: StatCardProps) {
  return (
    <article
      className="
        flex min-h-[66px] min-w-0
        items-center gap-3
        rounded-lg border border-[#D7E0ED]
        bg-white px-3 py-2
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        transition-all duration-200
        hover:border-blue-200
        hover:shadow-md
      "
    >
      {/* KPI Icon */}
      <div
        className={`
          flex h-9 w-9 shrink-0
          items-center justify-center
          rounded-lg
          ${variantStyles[variant]}
        `}
      >
        <Icon size={20} strokeWidth={2.2} />
      </div>

      {/* KPI Information */}
      <div className="min-w-0 flex-1">
        <p
          className="
            text-[20px] font-bold
            leading-none tracking-tight
            text-[#0F172A] tabular-nums
          "
        >
          {typeof value === "number"
            ? value.toLocaleString("en-US")
            : value}
        </p>

        <h2
          className="
            mt-1 text-[12px] font-semibold
            leading-tight text-[#0F172A]
          "
        >
          {title}
        </h2>

        <p
          className="
            mt-0.5 text-[10px]
            leading-tight text-[#475569]
          "
        >
          {description}
        </p>
      </div>
    </article>
  );
}

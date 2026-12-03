
import { Menu, LogOut } from "lucide-react";
import { useLocation } from "react-router-dom";

import {
  getNavigationItemByPath,
} from "../../config/navigation";

export type DateRange =
  | "7d"
  | "30d"
  | "90d"
  | "12m";

interface HeaderProps {
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  onExport?: () => void;
  onMenuToggle?: () => void;
  onNotificationsClick?: () => void;
  onProfileClick?: () => void;
  onEndSession?: () => void;
}

export default function Header({
  onMenuToggle,
  onProfileClick,
  onEndSession,
}: HeaderProps) {
  const location = useLocation();

  const currentPage = getNavigationItemByPath(
    location.pathname,
  );

  const pageTitle =
    currentPage?.label ?? "Dashboard";

  return (
    <header
      className="
        sticky top-0 z-30
        flex h-12 w-full shrink-0
        items-center justify-between gap-3
        border-b border-[#E2E8F0]
        bg-white px-4 sm:px-5
      "
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onMenuToggle}
          disabled={!onMenuToggle}
          aria-label="Toggle navigation"
          className="
            flex h-7 w-7 shrink-0
            items-center justify-center
            rounded-md text-slate-600
            hover:bg-slate-100
            disabled:opacity-50 lg:hidden
          "
        >
          <Menu size={17} />
        </button>

        <span
          className="
            shrink-0 text-sm font-bold
            italic tracking-wide text-[#0F172A]
          "
        >
          INFOCEPTS
        </span>

        <div
          className="h-5 w-px shrink-0 bg-slate-200"
          aria-hidden="true"
        />

        <h1
          className="
            truncate text-[13px]
            font-medium text-[#334155]
          "
        >
          {pageTitle}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={onProfileClick}
          disabled={!onProfileClick}
          aria-label="User profile"
          className="
            flex items-center gap-2
            rounded-md px-1.5 py-1
            enabled:hover:bg-slate-50
            focus-visible:outline-2
            focus-visible:outline-teal-600
          "
        >
          <div
            className="
              flex h-7 w-7 shrink-0
              items-center justify-center
              rounded-full bg-[#DCEFEB]
              text-[10px] font-semibold
              text-[#397C70]
            "
          >
            U
          </div>

          <span className="hidden text-xs font-medium text-[#334155] sm:inline">
            {onEndSession ? "Preview user" : "User"}
          </span>
        </button>

        {onEndSession && (
          <button
            type="button"
            onClick={onEndSession}
            aria-label="End local preview session"
            title="End local preview session"
            className="
              flex items-center gap-2
              rounded-md border border-slate-200
              px-2 py-1.5 text-xs
              font-medium text-slate-600
              hover:bg-slate-100
              focus-visible:outline-2
              focus-visible:outline-teal-600
            "
          >
            <LogOut size={15} />

            <span className="hidden sm:inline">
              End Session
            </span>
          </button>
        )}
      </div>
    </header>
  );
}

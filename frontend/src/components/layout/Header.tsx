
import { Menu } from "lucide-react";

import { useLocation } from "react-router-dom";

import {
  getNavigationItemByPath,
} from "../../config/navigation";

/* =========================================
   AI Usage Pulse - Header Component
   Infocepts Standard Dashboard Layout
   ========================================= */

export type DateRange =
  | "7d"
  | "30d"
  | "90d"
  | "12m";

/* =========================================
   Header Props

   Existing interfaces are preserved for
   DashboardLayout and future integration.
   ========================================= */

interface HeaderProps {
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  onExport?: () => void;
  onMenuToggle?: () => void;
  onNotificationsClick?: () => void;
  onProfileClick?: () => void;
}

/* =========================================
   Header Component
   ========================================= */

export default function Header({
  onMenuToggle,
  onProfileClick,
}: HeaderProps) {
  const location = useLocation();

  /* Dynamic page title based on current route */

  const currentPage = getNavigationItemByPath(
    location.pathname
  );

  const pageTitle =
    currentPage?.label ?? "Dashboard";

  return (
    <header
      className="
        sticky top-0 z-30
        flex h-[40px] w-full shrink-0
        items-center justify-between
        gap-3
        border-b border-[#E2E8F0]
        bg-white
        px-4 sm:px-5
      "
    >
      {/* =================================
          Left Section
          ================================= */}

      <div
        className="
          flex min-w-0 flex-1
          items-center gap-2
        "
      >
        {/* Mobile Navigation Toggle */}

        <button
          type="button"
          onClick={onMenuToggle}
          disabled={!onMenuToggle}
          aria-label="Toggle navigation"
          className="
            flex h-7 w-7 shrink-0
            items-center justify-center
            rounded-md
            text-slate-600
            transition-colors
            hover:bg-slate-100
            disabled:opacity-50
            lg:hidden
          "
        >
          <Menu size={17} />
        </button>

        {/* Dynamic Page Title */}

        <h1
          className="
            truncate
            text-[13px]
            font-medium
            leading-none
            text-[#334155]
          "
        >
          {pageTitle}
        </h1>
      </div>

      {/* =================================
          Right Section
          ================================= */}

      <div
        className="
          flex shrink-0
          items-center
        "
      >
        {/* User Profile */}

        <button
          type="button"
          onClick={onProfileClick}
          disabled={!onProfileClick}
          aria-label="User profile"
          className="
            flex items-center gap-2
            rounded-md
            px-1.5 py-1
            transition-colors
            enabled:hover:bg-slate-50
            focus-visible:outline
            focus-visible:outline-2
            focus-visible:outline-teal-600
          "
        >
          {/* User Avatar */}

          <div
            className="
              flex h-6 w-6 shrink-0
              items-center justify-center
              rounded-full
              bg-[#DCEFEB]
              text-[10px]
              font-semibold
              text-[#397C70]
            "
          >
            AD
          </div>

          {/* Username */}

          <span
            className="
              text-xs
              font-medium
              leading-none
              text-[#334155]
            "
          >
            admin
          </span>
        </button>
      </div>
    </header>
  );
}

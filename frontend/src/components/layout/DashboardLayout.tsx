
import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { X } from "lucide-react";

import Sidebar from "./Sidebar";
import Header from "./Header";

import type { DateRange } from "./Header";

/* =========================================
   AI Usage Pulse - Dashboard Layout
   ========================================= */

export interface DashboardOutletContext {
  dateRange: DateRange;
}

interface MobileSidebarState {
  pathname: string;
  isOpen: boolean;
}

interface DashboardLayoutProps {
  readonly onEndSession?: () => void;
}

export default function DashboardLayout({
  onEndSession,
}: DashboardLayoutProps) {
  const location = useLocation();

  /* =========================================
     Layout State
     ========================================= */

  // Desktop sidebar state
  const [sidebarCollapsed, setSidebarCollapsed] =
    useState(false);

  // Route-aware mobile sidebar state
  const [mobileSidebar, setMobileSidebar] =
    useState<MobileSidebarState>(() => ({
      pathname: location.pathname,
      isOpen: false,
    }));

  // Reset mobile navigation when the route changes.
  // Updating the current component during render
  // avoids a cascading effect-driven render.
  if (mobileSidebar.pathname !== location.pathname) {
    setMobileSidebar({
      pathname: location.pathname,
      isOpen: false,
    });
  }

  const mobileSidebarOpen =
    mobileSidebar.pathname === location.pathname &&
    mobileSidebar.isOpen;

  // Global date range filter
  const [dateRange, setDateRange] =
    useState<DateRange>("30d");

  /* =========================================
     Sidebar Event Handlers
     ========================================= */

  // Toggle desktop sidebar
  const handleSidebarToggle = () => {
    setSidebarCollapsed((previous) => !previous);
  };

  // Toggle mobile sidebar
  const handleMobileSidebarToggle = () => {
    setMobileSidebar((previous) => ({
      pathname: location.pathname,
      isOpen:
        previous.pathname === location.pathname
          ? !previous.isOpen
          : true,
    }));
  };

  // Close mobile sidebar
  const handleMobileSidebarClose = () => {
    setMobileSidebar((previous) => {
      if (!previous.isOpen) {
        return previous;
      }

      return {
        ...previous,
        isOpen: false,
      };
    });
  };

  /* =========================================
     Layout Effects
     ========================================= */

  // Close mobile sidebar using Escape.
  // This effect synchronizes with a browser event.
  useEffect(() => {
    if (!mobileSidebarOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileSidebar((previous) => ({
          ...previous,
          isOpen: false,
        }));
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [mobileSidebarOpen]);

  /* =========================================
     Main Dashboard Layout
     ========================================= */

  return (
    <div
      className="
        relative
        flex h-full min-h-0 w-full flex-1
        overflow-hidden
        bg-[#F4F7FB]
      "
    >
      {/* =================================
          SECTION 01 - Desktop Sidebar
          ================================= */}

      <div
        className="
          hidden h-full min-h-0
          shrink-0 lg:block
        "
      >
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={handleSidebarToggle}
        />
      </div>

      {/* =================================
          SECTION 02 - Mobile Sidebar
          ================================= */}

      {mobileSidebarOpen && (
        <div
          className="
            fixed inset-0 z-50
            h-dvh overflow-hidden
            lg:hidden
          "
        >
          {/* Mobile Sidebar Backdrop */}

          <button
            type="button"
            aria-label="Close navigation"
            onClick={handleMobileSidebarClose}
            className="
              absolute inset-0
              bg-slate-950/60
              backdrop-blur-sm
            "
          />

          {/* Mobile Sidebar Container */}

          <div
            className="
              relative z-10
              h-full min-h-0 w-fit
              shadow-2xl
            "
          >
            <Sidebar
              collapsed={false}
              onToggle={handleMobileSidebarClose}
            />

            {/* Mobile Close Button */}

            <button
              type="button"
              aria-label="Close sidebar"
              onClick={handleMobileSidebarClose}
              className="
                absolute right-3 top-3 z-[60]
                flex h-8 w-8 items-center
                justify-center rounded-md
                bg-slate-800 text-white
                transition-colors duration-200
                hover:bg-slate-700
                focus-visible:outline-2
                focus-visible:outline-blue-400
              "
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}

      {/* =================================
          SECTION 03 - Main Application Area
          ================================= */}

      <div
        className="
          relative flex
          h-full min-h-0 min-w-0 flex-1
          flex-col overflow-hidden
        "
      >
        {/* Persistent Top Header */}

        <div className="relative z-20 shrink-0">
          <Header
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
            onMenuToggle={handleMobileSidebarToggle}
            {...(onEndSession ? { onEndSession } : {})}
          />
        </div>

        {/* =================================
            SECTION 04 - Dashboard Content
            ================================= */}

        <main
          id="main-content"
          className="
            min-h-0 min-w-0 flex-1
            overflow-x-hidden
            overflow-y-auto
            overscroll-contain
            bg-[#F4F7FB]
            [scrollbar-width:thin]
            [scrollbar-color:#CBD5E1_transparent]
          "
        >
          {/* Responsive Page Container */}

          <div
            className="
              mx-auto min-h-full
              w-full min-w-0
              max-w-[1920px]
              p-4 sm:p-6 xl:p-8
            "
          >
            {/* Dynamic Page Rendering */}

            <Outlet
              context={
                {
                  dateRange,
                } satisfies DashboardOutletContext
              }
            />
          </div>
        </main>
      </div>
    </div>
  );
}

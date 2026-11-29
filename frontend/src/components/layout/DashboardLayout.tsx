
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

export default function DashboardLayout() {
  /* =========================================
     Layout State
     ========================================= */

  // Desktop sidebar state
  const [sidebarCollapsed, setSidebarCollapsed] =
    useState(false);

  // Mobile sidebar state
  const [mobileSidebarOpen, setMobileSidebarOpen] =
    useState(false);

  // Global date range filter
  const [dateRange, setDateRange] =
    useState<DateRange>("30d");

  const location = useLocation();

  /* =========================================
     Sidebar Event Handlers
     ========================================= */

  // Toggle desktop sidebar
  const handleSidebarToggle = () => {
    setSidebarCollapsed((previous) => !previous);
  };

  // Toggle mobile sidebar
  const handleMobileSidebarToggle = () => {
    setMobileSidebarOpen((previous) => !previous);
  };

  // Close mobile sidebar
  const handleMobileSidebarClose = () => {
    setMobileSidebarOpen(false);
  };

  /* =========================================
     Layout Effects
     ========================================= */

  // Close mobile sidebar after navigation
  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname]);

  // Close mobile sidebar using Escape
  useEffect(() => {
    if (!mobileSidebarOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileSidebarOpen(false);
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
        flex h-dvh min-h-0 w-full
        overflow-hidden
        bg-[#F4F7FB]
      "
    >
      {/* =================================
          SECTION 01 - Desktop Sidebar

          Remains full-height regardless
          of dashboard content length.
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
        {/* =================================
            Persistent Top Header

            Header remains visible while
            dashboard content is scrolling.
            ================================= */}

        <div className="relative z-20 shrink-0">
          <Header
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
            onMenuToggle={handleMobileSidebarToggle}
          />
        </div>

        {/* =================================
            SECTION 04 - Dashboard Content

            Independently scrollable area.
            Supports unlimited dashboard
            sections and analytics charts.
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
            {/* =================================
                Dynamic Page Rendering

                Global filters are passed to
                child pages using Outlet context.

                Future API requests can use
                the selected date range.
                ================================= */}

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

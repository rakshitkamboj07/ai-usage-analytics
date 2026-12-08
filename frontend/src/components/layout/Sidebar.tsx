
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from "lucide-react";

import { NavLink } from "react-router-dom";

import {
  navigationSections,
  APP_CONFIG,
} from "../../config/navigation";

/* =========================================
   AI Usage Pulse - Sidebar Component
   ========================================= */

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const logoUrl =
  `${import.meta.env.BASE_URL}images/infocepts-logo.png`;

/* =========================================
   Infocepts Branding
   ========================================= */

function CompanyLogo({
  collapsed,
}: {
  collapsed: boolean;
}) {
  return (
    <div
      className="
        flex h-20 shrink-0
        items-center justify-center
        border-b border-[#293241]
        bg-[#0d1522]
        px-3
      "
    >
      <div
        role="img"
        aria-label="Infocepts Data & AI"
        title="Infocepts Data & AI"
        className={`
          relative overflow-hidden
          ${
            collapsed
              ? "h-10 w-10"
              : "h-[52px] w-[210px]"
          }
        `}
        style={{
          backgroundColor: "#0d1522",
        }}
      >
        {/* ================================
            Colourful Infocepts Symbol
            ================================ */}

        <div
          className={`
            absolute inset-y-0 left-0
            overflow-hidden
            ${
              collapsed
                ? "w-full"
                : "w-[25%]"
            }
          `}
          style={{
            mixBlendMode: "screen",
          }}
        >
          <img
            src={logoUrl}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="
              absolute left-0 top-1/2
              h-auto max-w-none
              -translate-y-1/2
              select-none
            "
            style={{
              width: collapsed
                ? "184px"
                : "210px",
              filter:
                "invert(1) hue-rotate(180deg)",
            }}
          />
        </div>

        {/* ================================
            White Infocepts Company Name
            ================================ */}

        {!collapsed && (
          <div
            className="
              absolute inset-y-0
              left-[25%] right-0
              overflow-hidden
            "
            style={{
              mixBlendMode: "screen",
            }}
          >
            <img
              src={logoUrl}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="
                absolute top-1/2
                h-auto max-w-none
                -translate-y-1/2
                select-none
              "
              style={{
                width: "210px",
                left: "-52.5px",
                filter:
                  "grayscale(1) invert(1) brightness(1.3)",
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================
   Main Sidebar
   ========================================= */

export default function Sidebar({
  collapsed,
  onToggle,
}: SidebarProps) {
  return (
    <aside
      className="
        relative
        flex
        h-full
        min-h-0
        shrink-0
        flex-col
        border-r
        border-[#293241]
        bg-[#0d1522]
        text-white
        transition-[width]
        duration-300
        ease-in-out
      "
      style={{
        width: collapsed
          ? "var(--sidebar-collapsed-width)"
          : "var(--sidebar-width)",
      }}
    >
      {/* ================================
          Company Branding
          ================================ */}

      <CompanyLogo collapsed={collapsed} />

      {/* ================================
          Collapse / Expand Button
          ================================ */}

      <button
        type="button"
        onClick={onToggle}
        aria-label={
          collapsed
            ? "Expand sidebar"
            : "Collapse sidebar"
        }
        aria-expanded={!collapsed}
        aria-controls="sidebar-navigation"
        title={
          collapsed
            ? "Expand sidebar"
            : "Collapse sidebar"
        }
        className="
          absolute -right-3 top-[68px]
          z-50 flex h-7 w-7
          items-center justify-center
          rounded-full border
          border-slate-600
          bg-[#19212e]
          text-slate-200 shadow-md
          transition-colors
          hover:bg-blue-600
          hover:text-white
          focus-visible:outline-2
          focus-visible:outline-blue-400
        "
      >
        {collapsed ? (
          <ChevronRight size={17} />
        ) : (
          <ChevronLeft size={17} />
        )}
      </button>

      {/* ================================
          Application Name
          ================================ */}

      <div
        className="
          shrink-0 border-b
          border-[#293241] px-3 py-4
        "
      >
        {collapsed ? (
          <p
            className="
              text-center text-xs
              font-semibold text-blue-400
            "
            title={APP_CONFIG.name}
          >
            {APP_CONFIG.shortName}
          </p>
        ) : (
          <>
            <p className="text-sm font-semibold">
              {APP_CONFIG.name}
            </p>

            <p className="mt-1 text-[10px] text-slate-400">
              Enterprise AI Analytics
            </p>
          </>
        )}
      </div>

      {/* ================================
          Scrollable Navigation Sections
          ================================ */}

      <nav
        id="sidebar-navigation"
        aria-label="Main navigation"
        className="
          min-h-0 flex-1
          overflow-x-hidden
          overflow-y-auto
          overscroll-contain
          px-2 py-4
          [scrollbar-width:thin]
          [scrollbar-color:#334155_transparent]
        "
      >
        {navigationSections.map((section) => (
          <div
            key={section.id}
            className="mb-5 last:mb-0"
          >
            {/* Section Heading */}

            {!collapsed && (
              <h2
                className="
                  mb-2 px-2 text-[10px]
                  font-semibold tracking-wider
                  text-slate-400
                "
              >
                {section.title}
              </h2>
            )}

            {/* Navigation Items */}

            <div className="space-y-1.5">
              {section.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    end
                    title={item.label}
                    aria-label={item.label}
                    className={({ isActive }) =>
                      `
                        group flex min-h-10
                        items-center rounded-md
                        px-2 py-2
                        transition-colors
                        duration-200
                        focus-visible:outline-2
                        focus-visible:outline-blue-400
                        focus-visible:-outline-offset-2

                        ${
                          collapsed
                            ? "justify-center"
                            : "gap-3"
                        }

                        ${
                          isActive
                            ? "bg-[#24364e] text-white"
                            : "bg-[#19212e] text-slate-300 hover:bg-[#24364e] hover:text-white"
                        }
                      `
                    }
                  >
                    {/* Navigation Icon */}

                    <span
                      className="
                        flex h-7 w-7 shrink-0
                        items-center justify-center
                        rounded-md
                      "
                      style={{
                        backgroundColor:
                          item.iconBackground,
                        color: item.iconColor,
                      }}
                    >
                      <Icon
                        size={16}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </span>

                    {/* Navigation Label */}

                    {!collapsed && (
                      <span
                        className="
                          min-w-0 truncate
                          text-xs font-medium
                        "
                      >
                        {item.label}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* ================================
          User Profile Section

          Always stays at the bottom
          of the sidebar.
          ================================ */}

      <div
        className="
          mt-auto shrink-0
          border-t border-[#293241]
          bg-[#0d1522] p-3
        "
      >
        <div
          className={`
            flex items-center rounded-lg
            bg-[#19212e] p-2

            ${
              collapsed
                ? "justify-center"
                : "gap-3"
            }
          `}
        >
          {/* User Avatar */}

          <div
            className="
              flex h-8 w-8 shrink-0
              items-center justify-center
              rounded-full bg-blue-600
              text-xs font-semibold
              text-white
            "
          >
            AD
          </div>

          {/* User Details */}

          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <p
                  className="
                    truncate text-xs
                    font-semibold text-white
                  "
                >
                  Admin
                </p>

                <p className="text-[10px] text-slate-400">
                  Administrator
                </p>
              </div>

              <ChevronDown
                size={14}
                className="shrink-0 text-slate-400"
                aria-hidden="true"
              />
            </>
          )}
        </div>
      </div>
    </aside>
  );
}

import {
  useEffect,
  useId,
  useState,
} from "react";

import {
  Link,
  useLocation,
} from "react-router-dom";

import {
  Activity,
  Armchair,
  Coins,
  Bot,
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  Users,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  COPILOT_STUDIO_SECTIONS,
  getCopilotStudioSectionPath,
  resolveCopilotStudioSection,
} from "../../pages/copilot-studio/copilotStudioNavigation";

import type {
  CopilotStudioSection,
} from "../../pages/copilot-studio/copilotStudioNavigation";

export interface CopilotStudioSidebarGroupProps {
  readonly collapsed: boolean;
  readonly basePath: string;
  readonly onNavigate?: () => void;
}

interface SectionMetadata {
  readonly icon: LucideIcon;
  readonly background: string;
}

const SECTION_METADATA: Record<
  CopilotStudioSection,
  SectionMetadata
> = {
  overview: {
    icon: LayoutDashboard,
    background: "#2563eb",
  },

  agents: {
    icon: Bot,
    background: "#0d9488",
  },

  engagement: {
    icon: Activity,
    background: "#9333ea",
  },

  users: {
    icon: Users,
    background: "#0891b2",
  },

  "seat-optimization": {
    icon: Armchair,
    background: "#d97706",
  },

  "token-cost-centre": {
    icon: Coins,
    background: "#059669",
  },
};

function StudioNavigationIcon({
  icon: Icon,
  background,
  small = false,
}: {
  readonly icon: LucideIcon;
  readonly background: string;
  readonly small?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={[
        "flex shrink-0 items-center justify-center text-white",
        small
          ? "h-5 w-5 rounded-[5px]"
          : "h-7 w-7 rounded-md",
      ].join(" ")}
      style={{
        backgroundColor: background,
      }}
    >
      <Icon
        size={small ? 13 : 16}
        strokeWidth={2}
      />
    </span>
  );
}

export function CopilotStudioSidebarGroup({
  collapsed,
  basePath,
  onNavigate,
}: CopilotStudioSidebarGroupProps) {
  const location = useLocation();

  const navigationId = useId();

  const normalizedBasePath =
    basePath.replace(/\/+$/, "");

  const normalizedPath =
    location.pathname.replace(/\/+$/, "");

  const isActive =
    normalizedPath === normalizedBasePath ||
    normalizedPath.startsWith(
      `${normalizedBasePath}/`,
    );

  const activeSection =
    resolveCopilotStudioSection(
      location.search,
    );

  const [expanded, setExpanded] =
    useState(isActive);

  useEffect(() => {
    if (isActive) {
      setExpanded(true);
    }
  }, [isActive]);

  const rootClass = [
    "group flex min-h-10 w-full items-center rounded-md px-2 py-2",
    "transition-colors duration-200",
    isActive
      ? "bg-[#24364e] text-white"
      : "bg-[#19212e] text-[#cbd5e1] hover:bg-[#24364e] hover:text-white",
  ].join(" ");

  if (collapsed) {
    return (
      <Link
        to={getCopilotStudioSectionPath(
          basePath,
          "overview",
        )}
        title="Copilot Studio"
        aria-label="Copilot Studio"
        aria-current={
          isActive ? "page" : undefined
        }
        onClick={onNavigate}
        className={`${rootClass} justify-center`}
      >
        <StudioNavigationIcon
          icon={Bot}
          background="#0d9488"
        />
      </Link>
    );
  }

  return (
    <div className="min-w-0 space-y-1">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={navigationId}
        onClick={() =>
          setExpanded(
            (current) => !current,
          )
        }
        className={`${rootClass} gap-3 text-left`}
      >
        <StudioNavigationIcon
          icon={Bot}
          background="#0d9488"
        />

        <span className="min-w-0 flex-1 text-xs font-semibold">
          Copilot Studio
        </span>

        {expanded ? (
          <ChevronDown className="h-4 w-4 shrink-0 opacity-70" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 opacity-70" />
        )}
      </button>

      {expanded && (
        <nav
          id={navigationId}
          aria-label="Copilot Studio sections"
          className="ml-4 space-y-1 border-l border-[#29394b] pl-2"
        >
          {COPILOT_STUDIO_SECTIONS.map(
            (section) => {
              const metadata =
                SECTION_METADATA[section.id];

              const selected =
                isActive &&
                activeSection === section.id;

              return (
                <Link
                  key={section.id}
                  to={getCopilotStudioSectionPath(
                    basePath,
                    section.id,
                  )}
                  title={section.label}
                  aria-current={
                    selected
                      ? "page"
                      : undefined
                  }
                  onClick={onNavigate}
                  className={[
                    "flex min-h-9 min-w-0 items-center gap-2.5 rounded-md px-2 py-2",
                    "transition-colors duration-200",
                    selected
                      ? "bg-[#243f5c] text-white"
                      : "bg-[#141e2b] text-[#cbd5e1] hover:bg-[#24364e] hover:text-white",
                  ].join(" ")}
                >
                  <StudioNavigationIcon
                    icon={metadata.icon}
                    background={
                      metadata.background
                    }
                    small
                  />

                  <span
                    className={[
                      "min-w-0 flex-1 text-[11px] leading-relaxed",
                      selected
                        ? "font-semibold"
                        : "font-medium",
                    ].join(" ")}
                  >
                    {section.label}
                  </span>
                </Link>
              );
            },
          )}
        </nav>
      )}
    </div>
  );
}

export default CopilotStudioSidebarGroup;


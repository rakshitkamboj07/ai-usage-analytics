import {
  GH_ROUTE,
  useGitHubScope,
} from "../../pages/admin/AdminIntegration";

import { Bot as StudioBot } from "lucide-react";
import { isPreviewEnabled } from "../../services/previewSession";
import {
  AdminSidebarLink,
  useAdminReportExportEnabled,
  AdminAccountRoleBadge,
} from "../../pages/admin/AdminIntegration";

import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import {
  NavLink,
  useLocation,
} from "react-router-dom";

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Construction,
  X,
  type LucideIcon,
} from "lucide-react";

import {
  APP_CONFIG,
  APP_ROUTES,
  getNavigationItemByPath,
  type NavigationItem,
} from "../../config/navigation";

import {
  AI_PLATFORMS,
  getAIPlatform,
  resolvePlatformPage,
  type AIPlatformId,
  type PlatformNavigationItem,
} from "../../config/platformNavigation";

/* ============================================================
   SECTION 01 - Sidebar Properties
   ============================================================ */

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

/* ============================================================
   SECTION 02 - Existing Navigation Groups
   ============================================================ */

function getNavigationItems(
  paths: readonly string[],
): NavigationItem[] {
  return paths
    .map((path) =>
      getNavigationItemByPath(path),
    )
    .filter(
      (item): item is NavigationItem =>
        item !== undefined,
    );
}

const OVERVIEW_ITEMS = getNavigationItems([
  APP_ROUTES.DASHBOARD,
  APP_ROUTES.EXECUTIVE_SUMMARY,
  APP_ROUTES.RECOMMENDATIONS,
]);

const ADMINISTRATION_ITEMS =
  getNavigationItems([
    APP_ROUTES.DATA_SOURCES,
    APP_ROUTES.REPORT_EXPORTS,
    APP_ROUTES.SETTINGS,
  ]);

/* ============================================================
   SECTION 03 - Existing Shared Analytics Routes
   ============================================================ */

const SHARED_ANALYTICS_ROUTES =
  new Set<string>([
    APP_ROUTES.USERS_DEPARTMENTS,
    APP_ROUTES.LICENSE_UTILIZATION,
    APP_ROUTES.SEAT_OPTIMIZATION,
  ]);

/* ============================================================
   SECTION 04 - Infocepts Brand Logo
   ============================================================ */

function InfoceptsLogo({
  className = "",
}: {
  className?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 12 L4 19"
        stroke="#22C55E"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M22 4 L22 19"
        stroke="#2589FF"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M15 22 L28 30"
        stroke="#EF4444"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ============================================================
   SECTION 05 - Navigation Icon
   ============================================================ */

interface NavigationIconProps {
  icon: LucideIcon;
  background: string;
  color: string;
  small?: boolean;
}

function NavigationIcon({
  icon: Icon,
  background,
  color,
  small = false,
}: NavigationIconProps) {
  return (
    <span
      className={`
        flex shrink-0
        items-center justify-center

        ${
          small
            ? "h-5 w-5 rounded-[5px]"
            : "h-7 w-7 rounded-md"
        }
      `}
      style={{
        backgroundColor: background,
        color,
      }}
    >
      <Icon
        size={small ? 12 : 16}
        strokeWidth={2}
        aria-hidden="true"
      />
    </span>
  );
}

/* ============================================================
   SECTION 06 - Navigation Section Heading
   ============================================================ */

interface SectionHeadingProps {
  title: string;
  collapsed: boolean;
}

function SectionHeading({
  title,
  collapsed,
}: SectionHeadingProps) {
  if (collapsed) {
    return (
      <div
        aria-hidden="true"
        className="
          mx-2 mb-3
          border-t border-[#293241]
        "
      />
    );
  }

  return (
    <h2
      className="
        mb-2 px-2
        text-[10px] font-semibold
        tracking-[1px]
        text-[#94a3b8]
      "
    >
      {title}
    </h2>
  );
}

/* ============================================================
   SECTION 07 - Standard Navigation Link
   ============================================================ */

interface StandardNavigationLinkProps {
  item: NavigationItem;
  collapsed: boolean;
}

function StandardNavigationLink({
  item,
  collapsed,
}: StandardNavigationLinkProps) {
  return (
    <NavLink
      to={item.path}
      end
      title={item.label}
      aria-label={item.label}
      className={({ isActive }) =>
        `
          group flex min-h-10
          w-full items-center
          rounded-md px-2 py-2
          transition-colors duration-200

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
              : "bg-[#19212e] text-[#cbd5e1] hover:bg-[#24364e] hover:text-white"
          }
        `
      }
    >
      <NavigationIcon
        icon={item.icon}
        background={item.iconBackground}
        color={item.iconColor}
      />

      {!collapsed && (
        <span
          className="
            min-w-0 flex-1 truncate
            text-xs font-medium
          "
        >
          {item.label}
        </span>
      )}
    </NavLink>
  );
}

/* ============================================================
   SECTION 08 - Navigation Group
   ============================================================ */

interface StandardNavigationGroupProps {
  title: string;
  items: readonly NavigationItem[];
  collapsed: boolean;
}

function StandardNavigationGroup({
  title,
  items,
  collapsed,
}: StandardNavigationGroupProps) {
  return (
    <section
      aria-label={title}
      className="mb-5 last:mb-0"
    >
      <SectionHeading
        title={title}
        collapsed={collapsed}
      />

      <div className="space-y-1.5">
        {items.map((item) => (
          <StandardNavigationLink
            key={item.id}
            item={item}
            collapsed={collapsed}
          />
        ))}
      </div>
    </section>
  );
}

/* ============================================================
   SECTION 09 - Under Development Preview

   Temporary presentation until dedicated platform
   routes are registered in App.tsx.
   ============================================================ */

interface DevelopmentPreviewProps {
  page: PlatformNavigationItem;
  onClose: () => void;
}

function DevelopmentPreview({
  page,
  onClose,
}: DevelopmentPreviewProps) {
  const dialogRef =
    useRef<HTMLDialogElement | null>(null);

  const titleId = useId();

  const platform =
    getAIPlatform(page.platformId);

  const PlatformIcon =
    platform?.icon ?? Construction;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    const previousFocus =
      document.activeElement;

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }

      if (
        previousFocus instanceof HTMLElement
      ) {
        previousFocus.focus();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (
          event.target === event.currentTarget
        ) {
          onClose();
        }
      }}
      className="
        fixed inset-0 m-auto
        w-[calc(100%-2rem)]
        max-w-lg
        rounded-2xl border
        border-slate-200
        bg-white p-0
        text-slate-900
        shadow-2xl
        backdrop:bg-black/45
      "
    >
      <div className="relative p-7 sm:p-9">
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="
            absolute right-4 top-4
            flex h-8 w-8
            items-center justify-center
            rounded-lg
            text-slate-500
            transition-colors
            hover:bg-slate-100
            hover:text-slate-900
          "
        >
          <X
            size={18}
            aria-hidden="true"
          />
        </button>

        <div
          className="
            flex flex-col
            items-center text-center
          "
        >
          <span
            className="
              flex h-14 w-14
              items-center justify-center
              rounded-2xl text-white
              shadow-sm
            "
            style={{
              backgroundColor:
                platform?.iconBackground ??
                "#0F766E",
            }}
          >
            <PlatformIcon
              size={27}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </span>

          <p
            className="
              mt-5 text-sm
              font-semibold text-teal-700
            "
          >
            {platform?.label}
          </p>

          <h2
            id={titleId}
            className="
              mt-2 text-xl
              font-semibold text-slate-900
            "
          >
            {page.label}
          </h2>

          <span
            className="
              mt-4 inline-flex
              items-center gap-2
              rounded-full border
              border-amber-200
              bg-amber-50
              px-3 py-1.5
              text-xs font-medium
              text-amber-800
            "
          >
            <Construction
              size={14}
              aria-hidden="true"
            />

            Under development
          </span>

          <p
            className="
              mt-5 max-w-sm
              text-sm leading-6
              text-slate-500
            "
          >
            {page.description}
          </p>

          <p
            className="
              mt-3 max-w-sm
              text-sm leading-6
              text-slate-500
            "
          >
            This section will become available
            once the required analytics integration
            and data access are configured.
          </p>

          <button
            type="button"
            onClick={onClose}
            className="
              mt-7 inline-flex
              items-center justify-center
              rounded-lg bg-[#0f766e]
              px-6 py-2.5
              text-sm font-medium
              text-white
              transition-colors
              hover:bg-[#115e59]
              focus-visible:outline-2
              focus-visible:outline-teal-500
            "
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}

/* ============================================================
   SECTION 10 - Platform Submenu Item
   ============================================================ */

interface PlatformSubmenuItemProps {
  item: PlatformNavigationItem;

  active: boolean;

  onDevelopmentClick: (
    item: PlatformNavigationItem,
  ) => void;
}

function PlatformSubmenuItem({
  item,
  active,
  onDevelopmentClick,
}: PlatformSubmenuItemProps) {
  const available =
    item.status === "available";

  const existingRoute =
    item.existingRoute;

  const sharedRoute =
    existingRoute !== undefined &&
    SHARED_ANALYTICS_ROUTES.has(
      existingRoute,
    );

  const className = `
    group relative flex
    min-h-9 w-full
    items-center gap-2.5
    rounded-md
    px-2 py-2
    text-left
    transition-colors
    duration-200

    focus-visible:outline-2
    focus-visible:outline-blue-400
    focus-visible:-outline-offset-2

    ${
      active
        ? "bg-[#123d43] text-white"
        : "bg-[#141e2b] text-[#cbd5e1] hover:bg-[#203348] hover:text-white"
    }
  `;

  const content = (
    <>
      {active && (
        <span
          aria-hidden="true"
          className="
            absolute -left-[13px]
            top-1 bottom-1
            w-[2px] rounded-full
            bg-[#2dd4bf]
          "
        />
      )}

      <NavigationIcon
        icon={item.icon}
        background={item.iconBackground}
        color={item.iconColor}
        small
      />

      <span
        className="
          min-w-0 flex-1
          text-[11px] font-medium
          leading-[17px]
        "
      >
        {item.label}
      </span>
    </>
  );

  if (
    !available ||
    !existingRoute
  ) {
    return (
      <button
        type="button"
        className={className}
        title={`${item.label} — Under development`}
        aria-label={`${item.label}, under development`}
        onClick={() =>
          onDevelopmentClick(item)
        }
      >
        {content}
      </button>
    );
  }

  return (
    <NavLink
      to={
        sharedRoute
          ? {
              pathname: existingRoute,

              search:
                `?product=${encodeURIComponent(
                  item.dataProduct ?? "",
                )}`,
            }
          : existingRoute
      }
      end
      title={
        sharedRoute
          ? `${item.label} — Shared analytics view`
          : item.label
      }
      aria-label={item.label}
      aria-current={
        active ? "page" : false
      }
      className={className}
    >
      {content}
    </NavLink>
  );
}

/* ============================================================
   SECTION 11 - Active Platform Resolution
   ============================================================ */

function resolveCurrentPlatformPage(
  pathname: string,
  search: string,
): PlatformNavigationItem | undefined {
  const normalizedPath =
    pathname.replace(/\/+$/, "") || "/";

  const directPage =
    resolvePlatformPage(normalizedPath);

  if (directPage) {
    return directPage;
  }

  if (
    !SHARED_ANALYTICS_ROUTES.has(
      normalizedPath,
    )
  ) {
    return undefined;
  }

  const parameters =
    new URLSearchParams(search);

  const product =
    parameters.get("product");

  if (
    product !== "paid_copilot" &&
    product !== "teams_premium"
  ) {
    return undefined;
  }

  for (const platform of AI_PLATFORMS) {
    const matchingPage =
      platform.children.find(
        (page) =>
          page.existingRoute ===
            normalizedPath &&
          page.dataProduct === product,
      );

    if (matchingPage) {
      return matchingPage;
    }
  }

  return undefined;
}

/* ============================================================
   SECTION 12 - Main Sidebar Component
   ============================================================ */

export default function Sidebar({
  collapsed,
  onToggle,
}: SidebarProps) {
  const location = useLocation();

  const githubScope = useGitHubScope();

  const navigationId = useId();

  const preview = isPreviewEnabled();

  const canExport = useAdminReportExportEnabled();

  const visibleItems = preview && !canExport
    ? ADMINISTRATION_ITEMS.filter(
        (item) => item.path !== APP_ROUTES.REPORT_EXPORTS,
      )
    : ADMINISTRATION_ITEMS;

  const activePage =
    resolveCurrentPlatformPage(
      location.pathname,
      location.search,
    );

  const githubAdoptionRoute =
    "/github-copilot/adoption-engagement";

  const githubUsersRoute =
    "/github-copilot/users-activity";

  const githubSurfacesRoute =
    "/github-copilot/app-surface-usage";

  const githubLicenseUtilizationRoute =
    "/github-copilot/license-utilization";

  const activePlatformId =
    location.pathname === GH_ROUTE ||
    location.pathname === githubAdoptionRoute ||
    location.pathname === githubUsersRoute ||
    location.pathname === githubSurfacesRoute ||
    location.pathname === githubLicenseUtilizationRoute
      ? "github-copilot"
      : activePage?.platformId ?? null;

  const [
    expandedPlatform,
    setExpandedPlatform,
  ] = useState<AIPlatformId | null>(
    activePlatformId,
  );

  const [
    developmentPage,
    setDevelopmentPage,
  ] = useState<PlatformNavigationItem | null>(
    null,
  );

  /* ==========================================================
     SECTION 13 - Route Synchronization
     ========================================================== */

  useEffect(() => {
    setExpandedPlatform(
      activePlatformId,
    );

    setDevelopmentPage(null);
  }, [
    location.pathname,
    location.search,
    activePlatformId,
  ]);

  /* ==========================================================
     SECTION 14 - Expand and Collapse Platforms
     ========================================================== */

  function handlePlatformToggle(
    platformId: AIPlatformId,
  ) {
    if (collapsed) {
      setExpandedPlatform(platformId);

      onToggle();

      return;
    }

    setExpandedPlatform(
      (current) =>
        current === platformId
          ? null
          : platformId,
    );
  }

  /* ==========================================================
     SECTION 15 - Sidebar Layout
     ========================================================== */

  return (
    <>
      <aside
        className="
          relative flex
          h-full min-h-0
          shrink-0 flex-col
          border-r border-[#293241]
          bg-[#0d1522]
          text-white
          transition-[width]
          duration-300 ease-in-out
        "
        style={{
          width: collapsed
            ? "var(--sidebar-collapsed-width)"
            : "var(--sidebar-width)",
        }}
      >
        {/* ====================================================
            SECTION 16 - Company Branding
            ==================================================== */}

        <div
          className="
            flex h-20 shrink-0
            items-center justify-center
            border-b border-[#293241]
            px-3
          "
        >
          {collapsed ? (
            <div
              className="
                flex items-center
                justify-center
              "
              title="Infocepts - Data & AI"
              aria-label="Infocepts - Data & AI"
            >
              <InfoceptsLogo
                className="h-9 w-9 shrink-0"
              />
            </div>
          ) : (
            <div
              className="
                flex select-none
                items-center justify-center
                gap-2
              "
              title="Infocepts - Data & AI"
            >
              <InfoceptsLogo
                className="h-9 w-9 shrink-0"
              />

              <div
                className="
                  flex flex-col
                  items-center justify-center
                "
              >
                <p
                  className="
                    whitespace-nowrap
                    text-[19px]
                    font-extrabold italic
                    leading-none
                    tracking-[1.8px]
                    text-white
                  "
                >
                  INFOCEPTS
                </p>

                <p
                  className="
                    mt-1 whitespace-nowrap
                    text-[11px] font-bold
                    italic leading-none
                    tracking-[1.2px]
                    text-[#e2e8f0]
                  "
                >
                  Data &amp; AI
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ====================================================
            SECTION 17 - Main Collapse Button
            ==================================================== */}

        <button
          type="button"
          onClick={onToggle}
          aria-label={
            collapsed
              ? "Expand sidebar"
              : "Collapse sidebar"
          }
          aria-expanded={!collapsed}
          aria-controls={navigationId}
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
            border-[#475569]
            bg-[#19212e]
            text-[#e2e8f0]
            shadow-md
            transition-colors
            hover:bg-blue-600
            hover:text-white
            focus-visible:outline-2
            focus-visible:outline-blue-400
          "
        >
          {collapsed ? (
            <ChevronRight
              size={17}
              aria-hidden="true"
            />
          ) : (
            <ChevronLeft
              size={17}
              aria-hidden="true"
            />
          )}
        </button>

        {/* ====================================================
            SECTION 18 - Application Identity
            ==================================================== */}

        <div
          className="
            shrink-0 border-b
            border-[#293241]
            px-3 py-4
          "
        >
          {collapsed ? (
            <p
              className="
                text-center text-xs
                font-semibold
                text-[#60a5fa]
              "
              title={APP_CONFIG.name}
            >
              {APP_CONFIG.shortName}
            </p>
          ) : (
            <>
              <p
                className="
                  text-sm font-semibold
                  text-white
                "
              >
                {APP_CONFIG.name}
              </p>

              <p
                className="
                  mt-1 text-[10px]
                  text-[#94a3b8]
                "
              >
                Enterprise AI Analytics
              </p>
            </>
          )}
        </div>

        {/* ====================================================
            SECTION 19 - Scrollable Navigation
            ==================================================== */}

        <nav
          id={navigationId}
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
          {/* ==================================================
              OVERVIEW
              ================================================== */}

          <StandardNavigationGroup
            title="OVERVIEW"
            items={OVERVIEW_ITEMS}
            collapsed={collapsed}
          />

          {/* ==================================================
              ANALYTICS
              ================================================== */}

          <section
            aria-label="Analytics"
            className="mb-5"
          >
            <SectionHeading
              title="ANALYTICS"
              collapsed={collapsed}
            />

            <div className="space-y-1.5">
              {/* Microsoft Copilot Studio */}

              <NavLink
                to={APP_ROUTES.COPILOT_STUDIO}
                end
                title="Copilot Studio"
                aria-label="Copilot Studio"
                className={({ isActive }) =>
                  `
                    group flex min-h-10
                    w-full items-center
                    rounded-md px-2 py-2
                    transition-colors duration-200

                    focus-visible:outline-2
                    focus-visible:outline-blue-400

                    ${
                      collapsed
                        ? "justify-center"
                        : "gap-3"
                    }

                    ${
                      isActive
                        ? "bg-[#24364e] text-white"
                        : "bg-[#19212e] text-[#cbd5e1] hover:bg-[#24364e] hover:text-white"
                    }
                  `
                }
              >
                <div
                  className="
                    flex h-7 w-7 shrink-0
                    items-center justify-center
                    rounded-md bg-[#0D9488]
                    text-white
                  "
                >
                  <StudioBot
                    size={17}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </div>

                {!collapsed && (
                  <span
                    className="
                      min-w-0 flex-1 truncate
                      text-xs font-medium
                    "
                  >
                    Copilot Studio
                  </span>
                )}
              </NavLink>

              {AI_PLATFORMS.map((platform) => {

                  if (
                    platform.id === "github-copilot" &&
                    !githubScope
                  ) {
                    return null;
                  }

                  const expanded =
                    !collapsed &&
                    expandedPlatform ===
                      platform.id;

                  const active =
                    activePlatformId ===
                    platform.id;

                  const submenuId =
                    `${navigationId}-${platform.id}`;

                  return (
                    <div
                      key={platform.id}
                      className="min-w-0"
                    >
                      {/* ==============================
                          AI Platform Parent Button
                          ============================== */}

                      <button
                        type="button"
                        onClick={() =>
                          handlePlatformToggle(
                            platform.id,
                          )
                        }
                        title={platform.fullName}
                        aria-label={
                          platform.fullName
                        }
                        aria-expanded={expanded}
                        aria-controls={submenuId}
                        className={`
                          group flex min-h-10
                          w-full items-center
                          rounded-md
                          px-2 py-2
                          text-left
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
                            expanded
                              ? "bg-[#243f5c] text-white"
                              : active
                                ? "bg-[#24364e] text-white"
                                : "bg-[#19212e] text-[#cbd5e1] hover:bg-[#24364e] hover:text-white"
                          }
                        `}
                      >
                        <NavigationIcon
                          icon={platform.icon}
                          background={
                            platform.iconBackground
                          }
                          color={
                            platform.iconColor
                          }
                        />

                        {!collapsed && (
                          <>
                            <span
                              className="
                                min-w-0 flex-1
                                truncate text-xs
                                font-medium
                              "
                            >
                              {platform.label}
                            </span>

                            <ChevronRight
                              size={15}
                              strokeWidth={1.8}
                              aria-hidden="true"
                              className={`
                                shrink-0
                                transition-transform
                                duration-200

                                ${
                                  expanded
                                    ? "rotate-90 text-[#e2e8f0]"
                                    : "text-[#94a3b8]"
                                }
                              `}
                            />
                          </>
                        )}
                      </button>

                      {/* ==============================
                          Expandable Child Navigation
                          ============================== */}

                      <div
                        id={submenuId}
                        hidden={!expanded}
                        className="
                          ml-5 mt-1.5
                          border-l
                          border-[#34445a]
                          pl-3
                        "
                      >
                        <div
                          className="
                            space-y-1
                            pb-1
                          "
                        >
                          {platform.children.map(
                            (item) =>
                              platform.id === "github-copilot" &&
                              (
                                item.sectionId === "overview" ||
                                item.sectionId === "adoption-engagement" ||
                  item.sectionId === "users-departments" ||
                  item.sectionId === "application-surface-usage" ||
                  item.sectionId === "license-utilization"
                              ) ? (
                                <NavLink
                                  key={item.id}
                                  to={
                                    item.sectionId === "overview"
                    ? GH_ROUTE
                    : item.sectionId === "users-departments"
                      ? githubUsersRoute
                      : item.sectionId === "application-surface-usage"
                        ? githubSurfacesRoute
                        : item.sectionId === "license-utilization"
                          ? githubLicenseUtilizationRoute
                          : githubAdoptionRoute
                                  }
                                  end
                                  title={item.label}
                                  aria-label={
                                    `GitHub Copilot ${item.label}`
                                  }
                                  className={({ isActive }) =>
                                    `
                                      group relative flex
                                      min-h-9 w-full
                                      items-center gap-2.5
                                      rounded-md
                                      px-2 py-2
                                      text-left
                                      transition-colors
                                      duration-200
                                      focus-visible:outline-2
                                      focus-visible:outline-blue-400
                                      ${
                                        isActive
                                          ? "bg-[#123d43] text-white"
                                          : "bg-[#141e2b] text-[#cbd5e1] hover:bg-[#203348] hover:text-white"
                                      }
                                    `
                                  }
                                >
                                  {location.pathname === (
                                    item.sectionId === "overview"
                    ? GH_ROUTE
                    : item.sectionId === "users-departments"
                      ? githubUsersRoute
                      : item.sectionId === "application-surface-usage"
                        ? githubSurfacesRoute
                        : item.sectionId === "license-utilization"
                          ? githubLicenseUtilizationRoute
                          : githubAdoptionRoute
                                  ) && (
                                    <span
                                      aria-hidden="true"
                                      className="
                                        absolute -left-[13px]
                                        top-1 bottom-1
                                        w-[2px] rounded-full
                                        bg-[#2dd4bf]
                                      "
                                    />
                                  )}

                                  <NavigationIcon
                                    icon={item.icon}
                                    background={item.iconBackground}
                                    color={item.iconColor}
                                    small
                                  />

                                  <span
                                    className="
                                      min-w-0 flex-1
                                      text-[11px] font-medium
                                      leading-[17px]
                                    "
                                  >
                                    {item.label}
                                  </span>
                                </NavLink>
                              ) : (
                              <PlatformSubmenuItem
                                key={item.id}
                                item={item}
                                active={
                                  activePage?.id ===
                                  item.id
                                }
                                onDevelopmentClick={
                                  setDevelopmentPage
                                }
                              />
                            ),
                          )}
                        </div>
                      </div>
                    </div>
                  );
                },
              )}
            </div>
          </section>

          {/* ==================================================
              ADMINISTRATION
              ================================================== */}

          <StandardNavigationGroup
            title={preview && !canExport ? "WORKSPACE" : "ADMINISTRATION"}
            items={visibleItems}
            collapsed={collapsed}
          />
        

          {/* Administration */}

          <AdminSidebarLink
            collapsed={collapsed}
          />

        </nav>

        {/* ====================================================
            SECTION 20 - Existing Profile Area
            ==================================================== */}

        <div
          className="
            mt-auto shrink-0
            border-t border-[#293241]
            bg-[#0d1522] p-3
          "
        >
          <NavLink
            to={APP_ROUTES.SETTINGS}
            title="Account settings"
            aria-label="Account settings"
            className={`
              flex items-center
              rounded-lg
              bg-[#19212e] p-2
              transition-colors
              hover:bg-[#24364e]

              focus-visible:outline-2
              focus-visible:outline-blue-400

              ${
                collapsed
                  ? "justify-center"
                  : "gap-3"
              }
            `}
          >
            <div
              className="
                flex h-8 w-8 shrink-0
                items-center justify-center
                rounded-full bg-blue-600
                text-xs font-semibold
                text-white
              "
            >
              U
            </div>

            {!collapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <p
                    className="
                      truncate text-xs
                      font-semibold text-white
                    "
                  >
                    My account
                  </p>

                  <p
                    className="
                      mt-0.5 text-[10px]
                      text-[#94a3b8]
                    "
                  >
                    <AdminAccountRoleBadge />
                  </p>
                </div>

                <ChevronDown
                  size={14}
                  className="
                    shrink-0 text-[#94a3b8]
                  "
                  aria-hidden="true"
                />
              </>
            )}
          </NavLink>
        </div>
      </aside>

      {/* ======================================================
          SECTION 21 - Unavailable Analytics Preview
          ====================================================== */}

      {developmentPage && (
        <DevelopmentPreview
          page={developmentPage}
          onClose={() =>
            setDevelopmentPage(null)
          }
        />
      )}
    </>
  );
}

/* ============================================================
   IMPLEMENTATION NOTES

   - Existing Infocepts branding is preserved.
   - Existing sidebar dimensions are preserved.
   - Seven AI platforms are available.
   - One platform can be expanded at a time.
   - Platform submenus support keyboard navigation.
   - Existing dashboard routes remain accessible.
   - Shared analytics routes carry a product parameter.
   - Product filtering is implemented separately.
   - Unavailable analytics do not request backend data.
   - No fabricated analytics or employee identity.
   - Backend authorization remains authoritative.
   ============================================================ */
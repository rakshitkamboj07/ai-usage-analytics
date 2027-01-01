import { GH_ROUTE } from "../../pages/admin/AdminIntegration";
import GlobalSearch from "./GlobalSearch";
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  loginPreviewAdmin,
} from "../../services/previewSession";

import {
  createContext,
  useContext,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Menu,
  LogOut,
  ShieldCheck,
  UserRound,
  ChevronDown,
} from "lucide-react";

import {
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  useQueryClient,
} from "@tanstack/react-query";

import {
  APP_ROUTES,
  getNavigationItemByPath,
} from "../../config/navigation";

import {
  canUseAdminPreview,
  usePreviewMode,
  setPreviewMode,
  resetPreviewMode,
} from "../../services/previewMode";

/* ============================================================
   SECTION 01 - Header Types
   ============================================================ */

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

/* ============================================================
   SECTION 02 - Preview Session Context
   ============================================================ */

const HeaderPreviewContext =
  createContext<string | null>(null);

interface HeaderPreviewProviderProps {
  readonly cacheScope: string | null;
  readonly children: ReactNode;
}

export function HeaderPreviewProvider({
  cacheScope,
  children,
}: HeaderPreviewProviderProps) {
  return (
    <HeaderPreviewContext.Provider value={cacheScope}>
      {children}
    </HeaderPreviewContext.Provider>
  );
}

/* ============================================================
   SECTION 03 - Application Header
   ============================================================ */

export default function Header({
  onMenuToggle,
  onProfileClick,
  onEndSession,
}: HeaderProps) {

  const location = useLocation();

  const navigate = useNavigate();

  const queryClient = useQueryClient();

  const cacheScope = useContext(
    HeaderPreviewContext,
  );

  const previewMode = usePreviewMode(
    cacheScope,
  );

  const adminPreviewAvailable =
    canUseAdminPreview(cacheScope);

  const isAdminPreview =
    previewMode === "admin" &&
    adminPreviewAvailable;

  // Hide the preview mode selector in the header.
  const displayPreviewSelector = false;

  const showPreviewSwitch =
    import.meta.env.DEV &&
    Boolean(onEndSession) &&
    cacheScope !== null;

  const currentPage = getNavigationItemByPath(
    location.pathname,
  );

  const pageTitle =
    location.pathname === "/github-copilot/license-utilization"
      ? "License Utilization"
      : location.pathname === "/github-copilot/app-surface-usage"
      ? "App & Surface Usage"
      : location.pathname === "/github-copilot/users-activity"
      ? "Users & Activity"
      : location.pathname ===
      "/github-copilot/adoption-engagement"
      ? "Adoption & Engagement"
      : location.pathname === GH_ROUTE
        ? "GitHub Copilot"
        : (currentPage?.label ?? "Dashboard");

  /* ==========================================================
     SECTION 04 - Preview Mode Switching
     ========================================================== */

  const dialog =
    useRef<HTMLDialogElement>(null);

  const pending =
    useRef<AbortController | null>(null);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  useEffect(() => {

    return () => {

      pending.current?.abort();
    };

  }, [cacheScope]);


  function closePrompt() {

    pending.current?.abort();

    pending.current = null;

    dialog.current
      ?.querySelector("form")
      ?.reset();

    dialog.current?.close();

    setBusy(false);

    setError("");
  }


  async function verify(
    form: HTMLFormElement,
  ) {

    if (

      !cacheScope ||

      pending.current ||

      !adminPreviewAvailable

    ) {
      return;
    }

    const controller =
      new AbortController();

    pending.current = controller;

    setBusy(true);

    setError("");

    const field =
      form.elements.namedItem(
        "password",
      ) as HTMLInputElement;

    try {

      const result = loginPreviewAdmin(

        cacheScope,

        field.value,

        controller.signal,

        () => {

          resetPreviewMode();

          queryClient.clear();

          navigate(
            APP_ROUTES.DASHBOARD,
            { replace: true },
          );
        },
      );

      field.value = "";

      await result;

      if (

        controller.signal.aborted ||

        !setPreviewMode("admin", cacheScope)

      ) {

        resetPreviewMode();

        return;
      }

      queryClient.clear();

      navigate(
        APP_ROUTES.DASHBOARD,
        { replace: true },
      );

      closePrompt();

    } catch (e) {

      if (!controller.signal.aborted) {

        setError(

          e instanceof Error &&
          !(e instanceof TypeError)

            ? e.message

            : "Cannot reach the preview server.",
        );
      }

    } finally {

      if (pending.current === controller) {

        pending.current = null;

        setBusy(false);
      }
    }
  }


  function handlePreviewChange(value: string) {

    if (value === "admin") {

      if (
        adminPreviewAvailable &&
        !isAdminPreview
      ) {

        dialog.current?.showModal();
      }

      return;
    }

    if (
      value !== "admin" &&
      value !== "user"
    ) {
      return;
    }

    if (value === previewMode) {
      return;
    }

    const changed = setPreviewMode(
      value,
      cacheScope,
    );

    if (!changed) {
      return;
    }

    void queryClient.cancelQueries();

    queryClient.clear();

    navigate(
      APP_ROUTES.DASHBOARD,
      { replace: true },
    );
  }

  /* ==========================================================
     SECTION 05 - End Preview Session
     ========================================================== */

  function handleEndSession() {

    resetPreviewMode();

    onEndSession?.();
  }

  /* ==========================================================
     SECTION 06 - Header Layout
     ========================================================== */

  return (
    <header
      className="
        sticky top-0 z-30
        flex h-14 w-full shrink-0
        items-center gap-2
        border-b border-slate-200
        bg-white px-3
        sm:gap-4 sm:px-5
        xl:grid
        xl:grid-cols-[minmax(0,1fr)_minmax(260px,32%)_minmax(0,1fr)]
        xl:gap-5 xl:px-6
      "
    >

      {/* Left Navigation */}

      <div className="flex min-w-0 flex-1 items-center gap-3">

        <button
          type="button"
          onClick={onMenuToggle}
          disabled={!onMenuToggle}
          aria-label="Toggle navigation"
          className="
            flex h-8 w-8 shrink-0
            items-center justify-center
            rounded-lg text-slate-600
            transition-colors
            hover:bg-slate-100
            disabled:opacity-50
            lg:hidden
          "
        >
          <Menu size={18} />
        </button>

        <span
          className="
            hidden shrink-0
            text-sm font-bold italic
            tracking-wide text-[#0F172A]
            md:inline
          "
        >
          INFOCEPTS
        </span>

        <div
          className="
            hidden h-4 w-px shrink-0
            bg-slate-200 md:block
          "
          aria-hidden="true"
        />

        <h1
          title={pageTitle}
          className="
            min-w-0 truncate
            text-[13px] font-medium
            text-slate-600
          "
        >
          {pageTitle}
        </h1>

      </div>

      {/* Global Search */}

      <div
        className="
          flex shrink-0 items-center
          justify-center
          xl:min-w-0 xl:w-full
        "
      >
        <HeaderPreviewContext.Consumer>
          {(scope) => (
            <GlobalSearch scope={scope} />
          )}
        </HeaderPreviewContext.Consumer>
      </div>

      {/* Right Navigation */}

      <div className="
        flex shrink-0 items-center
        justify-end gap-2
        sm:gap-3
        xl:justify-self-end
      ">

        {/* Preview Mode Selector */}

        {showPreviewSwitch ? (
          displayPreviewSelector ? (

          <div
            className={`
              relative flex h-8
              shrink-0 items-center
              rounded-lg border
              transition-colors
              ${
                isAdminPreview
                  ? "border-blue-200 bg-blue-50 text-blue-700"
                  : "border-teal-200 bg-teal-50 text-teal-700"
              }
            `}
          >

            <span
              className="
                pointer-events-none
                absolute left-2.5
                flex items-center
              "
              aria-hidden="true"
            >

              {isAdminPreview ? (
                <ShieldCheck size={15} />
              ) : (
                <UserRound size={15} />
              )}

            </span>

            <select
              value={previewMode}
              onChange={(event) =>
                handlePreviewChange(
                  event.target.value,
                )
              }
              aria-label="Switch local preview mode"
              title={
                adminPreviewAvailable
                  ? "Switch between Admin and User Preview"
                  : "Admin Preview is unavailable for this session"
              }
              className="
                h-full cursor-pointer
                appearance-none rounded-lg
                bg-transparent
                pl-8 pr-8
                text-xs font-semibold
                outline-none
                focus-visible:ring-2
                focus-visible:ring-teal-500
              "
            >

              <option
                value="user"
                className="bg-white text-slate-800"
              >
                User Preview
              </option>

              <option
                value="admin"
                disabled={!adminPreviewAvailable}
                className="bg-white text-slate-800"
              >
                Admin Preview
              </option>

            </select>

            <ChevronDown
              size={14}
              aria-hidden="true"
              className="
                pointer-events-none
                absolute right-2.5
              "
            />

          </div>

                  ) : null
        ) : (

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

            <span
              className="
                hidden text-xs font-medium
                text-[#334155] sm:inline
              "
            >
              {onEndSession ? "Preview user" : "User"}
            </span>

          </button>

        )}

        {/* End Session */}

        {onEndSession && (

          <button
            type="button"
            onClick={handleEndSession}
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

      {/* Administrator Authentication Popup */}

      {showPreviewSwitch && (

        <dialog
          ref={dialog}
          aria-labelledby="admin-title"
          onCancel={(event) => {

            event.preventDefault();

            closePrompt();
          }}
          className="
            m-auto
            w-[min(90vw,390px)]
            rounded-xl
            bg-white
            p-6
            shadow-xl
            backdrop:bg-slate-900/50
          "
        >

          <form
            onSubmit={(event) => {

              event.preventDefault();

              void verify(event.currentTarget);
            }}
          >

            <div
              className="
                mb-4 flex h-11 w-11
                items-center justify-center
                rounded-xl
                bg-blue-50 text-blue-600
              "
            >
              <ShieldCheck size={24} />
            </div>

            <h2
              id="admin-title"
              className="
                text-lg font-semibold
                text-slate-900
              "
            >
              Administrator Authentication
            </h2>

            <p
              className="
                my-3 text-sm
                leading-5 text-slate-600
              "
            >
              Verify your administrator password
              to access Admin Preview.
            </p>

            <div className="mb-4">

              <label
                htmlFor="admin-username"
                className="
                  mb-2 block text-sm
                  font-medium text-slate-700
                "
              >
                Username
              </label>

              <input
                id="admin-username"
                type="text"
                value="admin"
                readOnly
                autoComplete="username"
                className="
                  block w-full rounded-lg
                  border border-slate-200
                  bg-slate-50
                  px-3 py-2
                  text-sm text-slate-600
                "
              />

            </div>

            <div>

              <label
                htmlFor="admin-password"
                className="
                  mb-2 block text-sm
                  font-medium text-slate-700
                "
              >
                Password
              </label>

              <input
                id="admin-password"
                name="password"
                type="password"
                placeholder="Enter administrator password"
                autoComplete="off"
                required
                maxLength={128}
                readOnly={busy}
                className="
                  block w-full
                  rounded-lg border
                  border-slate-300
                  px-3 py-2 text-sm
                  outline-none
                  focus:border-blue-500
                  focus:ring-2
                  focus:ring-blue-100
                "
              />

            </div>

            {error && (

              <div
                role="alert"
                className="
                  mt-3 rounded-lg
                  border border-red-200
                  bg-red-50
                  px-3 py-2
                  text-sm text-red-700
                "
              >
                {error}
              </div>

            )}

            <p
              className="
                mt-3 text-xs
                text-slate-500
              "
            >
              Administrator access expires
              automatically after up to 30 minutes.
            </p>

            <div
              className="
                mt-5 flex items-center
                justify-end gap-3
                text-sm
              "
            >

              <button
                type="button"
                onClick={closePrompt}
                className="
                  rounded-lg
                  border border-slate-200
                  px-4 py-2
                  font-medium text-slate-600
                  hover:bg-slate-50
                "
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={busy}
                className="
                  rounded-lg
                  bg-blue-600
                  px-4 py-2
                  font-medium text-white
                  hover:bg-blue-700
                  disabled:cursor-not-allowed
                  disabled:opacity-60
                "
              >
                {busy
                  ? "Verifying..."
                  : "Verify & Continue"}
              </button>

            </div>

          </form>

        </dialog>

      )}

    </header>
  );
}
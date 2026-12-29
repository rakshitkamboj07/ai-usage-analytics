import {
  searchEmployees,
} from "../../services/costCentresApi";

import type {
  EmployeeSearchResult,
} from "../../schemas/costCentres.schema";

import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDown,
  ArrowUp,
  Building2,
  CornerDownLeft,
  LayoutDashboard,
  Loader2,
  Search,
  SearchX,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { APP_ROUTES as R } from "../../config/navigation";
import { ADMIN_ROUTE, useAdminReportExportEnabled, useSearchAdminAccess } from "../../pages/admin/AdminIntegration";
import { usePreviewMode } from "../../services/previewMode";
import { hasActivePreviewSession, hasAdminGrant, isCostCentresPreviewEnabled,
  isCostCentreEmployeePreviewEnabled, subscribePreviewSession } from "../../services/previewSession";
import { useCostCentresAccess, useCostCentresOverview, useDepartmentEmployees } from "../../pages/cost-centres/hooks/useCostCentres";

const Details = lazy(() => import("../../pages/cost-centres/components/EmployeeDetailsPanel"));
type Group = "AI tools" | "Pages" | "Departments" | "Employees";
type Item = { group: Group; label: string; run: () => void; hint?: string };
type Props = { scope: string | null };
function nameOf(value: object, employee = false) {
  const fields = employee
    ? ["displayName","employeeName","fullName","name","display_name","employee_name","userDisplayName"]
    : ["name","departmentName","department","displayName","department_name","label"];
  for (const field of fields) {
    const text: unknown = Reflect.get(value, field);
    if (typeof text === "string" && text.trim()) return text.trim();
  }
  return "";
}
function matches(label: string, query: string) {
  const norm = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
  return query.trim().split(/\s+/).every(word => norm(label).includes(norm(word)));
}

export default function GlobalSearch({scope}: Props) {
  const [open,setOpen] = useState(false);
  const mode = usePreviewMode(scope);
  const location = useLocation();
  const admin = useSearchAdminAccess();
  const reports = useAdminReportExportEnabled();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((!e.ctrlKey && !e.metaKey) || e.key.toLowerCase() !== "k" || e.altKey || e.isComposing) return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return <>
    <button
      type="button"
      aria-label="Search dashboard"
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+k Meta+k"
      title="Search across AI Usage Pulse (Ctrl+K)"
      onClick={() => setOpen(true)}
      className="
        group flex h-9 w-9
        items-center justify-center
        rounded-xl
        border border-slate-200
        bg-slate-50
        text-slate-500
        transition-all duration-200
        hover:border-teal-300
        hover:bg-white
        hover:shadow-sm
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-teal-500/30
        focus-visible:border-teal-500
        xl:w-full xl:justify-start
        xl:gap-3 xl:px-3.5
      "
    >

      <Search
        size={16}
        strokeWidth={1.8}
        aria-hidden="true"
        className="
          shrink-0 text-slate-400
          transition-colors
          group-hover:text-teal-600
        "
      />

      <span
        className="
          hidden min-w-0 flex-1
          truncate text-left
          text-[13px] font-normal
          text-slate-500
          xl:block
        "
      >
        Search across AI Usage Pulse...
      </span>

      <kbd
        aria-hidden="true"
        className="
          hidden shrink-0
          items-center gap-1
          rounded-md
          border border-slate-200
          bg-white px-2 py-0.5
          font-sans text-[10px]
          font-medium text-slate-400
          shadow-sm
          2xl:inline-flex
        "
      >
        Ctrl K
      </kbd>

    </button>
    {open && <Palette key={location.key + mode + String(admin)} scope={scope}
      admin={admin && mode === "admin"} reports={reports} close={() => setOpen(false)}/>}
  </>;
}


/* ============================================================
   Global Employee Search
   ============================================================ */

interface GlobalEmployeeSearchState {

  readonly query: string;

  readonly scope: string | null;

  readonly employees: EmployeeSearchResult[];

  readonly failed: boolean;

}

function useGlobalEmployeeSearch(
  query: string,
  enabled: boolean,
  scope: string | null,
) {

  const normalizedQuery = query
    .trim()
    .replace(/\s+/g, " ");

  const [result, setResult] =
    useState<GlobalEmployeeSearchState | null>(null);

  const canSearch =
    enabled &&
    !!scope &&
    hasActivePreviewSession(scope) &&
    hasAdminGrant(scope) &&
    normalizedQuery.length >= 2 &&
    normalizedQuery.length <= 100;

  useEffect(() => {

    if (!canSearch || !scope) {
      return;
    }

    const controller = new AbortController();

    let disposed = false;

    const timer = window.setTimeout(() => {

      async function executeSearch() {

        if (
          disposed ||
          !scope ||
          !hasActivePreviewSession(scope) ||
          !hasAdminGrant(scope)
        ) {
          return;
        }

        try {

          const response = await searchEmployees(
            normalizedQuery,
            {
              signal: controller.signal,
            },
          );

          if (
            disposed ||
            controller.signal.aborted ||
            !hasActivePreviewSession(scope) ||
            !hasAdminGrant(scope)
          ) {
            return;
          }

          setResult({
            query: normalizedQuery,
            scope,
            employees: response.results,
            failed: false,
          });

        } catch {

          if (
            disposed ||
            controller.signal.aborted ||
            !hasActivePreviewSession(scope) ||
            !hasAdminGrant(scope)
          ) {
            return;
          }

          setResult({
            query: normalizedQuery,
            scope,
            employees: [],
            failed: true,
          });

        }

      }

      void executeSearch();

    }, 350);

    return () => {

      disposed = true;

      window.clearTimeout(timer);

      controller.abort();

    };

  }, [
    normalizedQuery,
    canSearch,
    scope,
  ]);

  const currentResult =
    canSearch &&
    result?.query === normalizedQuery &&
    result.scope === scope
      ? result
      : null;

  return {

    employees:
      currentResult?.employees ?? [],

    loading:
      canSearch && currentResult === null,

    failed:
      currentResult?.failed ?? false,

    enabled: canSearch,

  };

}

function Palette({scope,admin,reports,close}: Props & {admin:boolean; reports:boolean; close:()=>void}) {
  const navigate = useNavigate();
  const modal = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useId();
  const [query,setQuery] = useState("");
  const [dept,setDept] = useState<number|null>(null);
  const [index,setIndex] = useState(0);
  const [profile,setProfile] = useState<object|null>(null);

  // Stable identity selected from global search.

  const [directProfileId, setDirectProfileId] =
    useState<string | null>(null);

  const live = !!scope && hasActivePreviewSession(scope);
  const elevated = live && admin && hasAdminGrant(scope);
  const options = { enabled: live && isCostCentresPreviewEnabled(), allowLocalPreview:live, cacheScope:scope ?? "disabled", isAdmin:false };
  const access = useCostCentresAccess(options);
  const allowed = options.enabled && access.canViewOverview;
  const employeesAllowed = allowed && elevated && access.canViewEmployees && isCostCentreEmployeePreviewEnabled();
  const overview = useCostCentresOverview("D90", {...options,enabled:allowed});
  const departments = allowed ? overview.data?.departments ?? [] : [];
  const department = employeesAllowed ? departments.find(d => d.id === dept) : undefined;
  const directory = useDepartmentEmployees(
    department?.id ?? null,
    "D90",
    {
      ...options,
      enabled:
        employeesAllowed &&
        !!department,
    },
    directProfileId,
  );
  const data = department && directory.data?.departmentId === department.id &&
    directory.data.reportingPeriod === "D90" ? directory.data : undefined;
  
  // Match the selected employee using Microsoft Graph identity.

  const directMatches =
    directProfileId &&
    employeesAllowed &&
    data
      ? data.employees.filter((person) =>

          person.employeeId === directProfileId

        )
      : [];

  const employee =
    directProfileId

      ? (
          directMatches.length === 1 &&
          !directory.isFetching &&
          !directory.isError

            ? directMatches[0]
            : undefined
        )

      : profile

        ? data?.employees.find(
            (person) => person === profile,
          )

        : undefined;

  const showingProfile = !!employee;
  useEffect(() => {
    if (!scope) return;
    if (admin && !hasAdminGrant(scope)) { close(); return; }
    const check = () => {
      if (!hasActivePreviewSession(scope) || (admin && !hasAdminGrant(scope))) close();
    };
    const unsubscribe = subscribePreviewSession(check);
    const timer = window.setInterval(check,500);
    check();
    return () => { unsubscribe(); window.clearInterval(timer); };
  }, [scope,admin,close]);
  useEffect(() => {
    const el = modal.current;
    if (!el || showingProfile) return;
    el.showModal();
    input.current?.focus();
    return () => el.close();
  }, [showingProfile]);
  
  const globalEmployeeSearch =
    useGlobalEmployeeSearch(
      query,
      employeesAllowed && !department,
      scope,
    );

  const directEmployees =
    globalEmployeeSearch.employees.filter(
      (person) =>
        employeesAllowed &&
        departments.some(
          (entry) =>
            entry.id === person.department_id,
        ),
    );

  const items: Item[] = [];
  function go(path:string,id?:number) {
    close();
    navigate(path, id === undefined ? {} : {state:{searchDepartmentId:id}});
  }
  function page(label:string,path:string,keywords="",group:Group="Pages") {
    if (matches(label+" "+keywords,query)) items.push({group,label,run:()=>go(path)});
  }
  function choose(id:number|null) {
    setDept(id); setIndex(0); setQuery(""); input.current?.focus();
  }
  if (!department) {
    page("M365 Copilot",R.COPILOT_PAID,"Microsoft 365 paid","AI tools");
    page("Copilot Studio",R.COPILOT_STUDIO,"agents","AI tools");
    page("Teams Premium",R.TEAMS_PREMIUM,"Microsoft","AI tools");
    page("Dashboard",R.DASHBOARD,"home");
    page("Executive Summary",R.EXECUTIVE_SUMMARY);
    page("Recommendations",R.RECOMMENDATIONS);
    page("Users and Departments",R.USERS_DEPARTMENTS);
    page("App Surface Usage",R.APP_SURFACE_USAGE);
    page("Adoption and Engagement",R.ADOPTION_ENGAGEMENT);
    page("License Utilization",R.LICENSE_UTILIZATION,"licence");
    page("Seat Optimization",R.SEAT_OPTIMIZATION,"inactive licences licenses");
    if (allowed) page("Cost Centers",R.COST_CENTRES,"cost centres");
    page("Data Sources",R.DATA_SOURCES);
    page("Settings",R.SETTINGS);
    if (elevated) page("Admin Overview",ADMIN_ROUTE,"administrator");
    if (elevated && reports) page("Report Exports",R.REPORT_EXPORTS,"reports pdf excel");
    for (const d of departments) {
      const label = nameOf(d);
      if (!label || !matches(label,query)) continue;
      items.push({group:"Departments",label,hint: employeesAllowed ? "Search employees" : "View department",
        run:()=>employeesAllowed ? choose(d.id) : go(R.COST_CENTRES,d.id)});
    }
  } else {
    if (!query.trim()) items.push({group:"Departments",label:"Open department in Cost Centers",run:()=>go(R.COST_CENTRES,department.id)});
    data?.employees.forEach((person) => {
      const label = nameOf(person,true);
      if (label && matches(label,query)) items.push({group:"Employees",label,run:()=>{
        if (hasAdminGrant(scope)) setProfile(person);
      }});
    });
  }
  
  /* ==========================================================
     Direct Employee Search Results
     ========================================================== */

  if (
    !department &&
    employeesAllowed &&
    scope &&
    hasAdminGrant(scope)
  ) {

    const employeeItems: Item[] =
      directEmployees.map((person) => ({

        group: "Employees",

        label: person.display_name,

        hint: person.department_name,

        run: () => {

          if (
            !hasActivePreviewSession(scope) ||
            !hasAdminGrant(scope)
          ) {
            close();
            return;
          }

          const targetDepartment =
            departments.find(
              (entry) =>
                entry.id === person.department_id,
            );

          if (!targetDepartment) {
            return;
          }

          // Resolve the selected employee directly.
          

          
          // Load the authorized directory in the background.
          // Open the selected profile without showing the list.

          setProfile(null);

          setDirectProfileId(
            person.employee_id,
          );

          setDept(
            targetDepartment.id,
          );

          setIndex(0);


        },

      }));

    items.unshift(...employeeItems);

  }

  const active = Math.min(index,Math.max(0,items.length-1));
  useEffect(() => {
    document.getElementById(list+"-"+active)?.scrollIntoView?.({block:"nearest"});
  },[list,active,query,dept]);
  if (employee && department && data && elevated) return <Suspense fallback={<span role="status">Loading profile…</span>}>
    <Details department={department} employee={employee} reportRefreshDate={data.reportRefreshDate} onClose={close}/>
  </Suspense>;
  
  /* ==========================================================
     Direct Employee Profile Loading
     ========================================================== */

  if (directProfileId) {

    const profileLoading =
      employeesAllowed &&
      !!department &&
      (
        directory.isLoading ||
        directory.isFetching
      );

    return (

      <dialog
        ref={modal}
        aria-label="Employee profile"
        onCancel={close}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            close();
          }
        }}
        className="
          fixed inset-0 m-auto
          w-[min(420px,92vw)]
          max-w-none
          rounded-2xl
          border border-slate-200
          bg-white p-0
          text-slate-800
          shadow-2xl
          backdrop:bg-slate-950/40
          backdrop:backdrop-blur-sm
        "
      >

        <div className="relative px-6 py-8">

          <button
            type="button"
            aria-label="Close employee profile"
            onClick={close}
            className="
              absolute right-4 top-4
              flex h-8 w-8 items-center
              justify-center rounded-lg
              text-slate-400
              transition-colors
              hover:bg-slate-100
              hover:text-slate-700
            "
          >
            <X size={17} />
          </button>

          {profileLoading ? (

            <div
              role="status"
              className="
                flex flex-col items-center
                justify-center text-center
              "
            >

              <div
                className="
                  mb-4 flex h-14 w-14
                  items-center justify-center
                  rounded-2xl bg-teal-50
                  text-teal-600
                "
              >

                <Loader2
                  size={26}
                  className="animate-spin"
                />

              </div>

              <h2
                className="
                  text-base font-semibold
                  text-slate-900
                "
              >
                Loading employee profile
              </h2>

              <p
                className="
                  mt-2 text-xs leading-5
                  text-slate-500
                "
              >
                Retrieving license and usage information...
              </p>

            </div>

          ) : (

            <div
              role="alert"
              className="
                flex flex-col items-center
                justify-center text-center
              "
            >

              <div
                className="
                  mb-4 flex h-14 w-14
                  items-center justify-center
                  rounded-2xl
                  bg-amber-50 text-amber-600
                "
              >

                <UserRound size={26} />

              </div>

              <h2
                className="
                  text-base font-semibold
                  text-slate-900
                "
              >
                Employee profile unavailable
              </h2>

              <p
                className="
                  mt-2 max-w-xs
                  text-xs leading-5
                  text-slate-500
                "
              >
                The employee could not be verified or
                the directory is temporarily unavailable.
              </p>

              <div className="mt-5 flex items-center gap-3">

                <button
                  type="button"
                  onClick={() => {

                    setDirectProfileId(null);

                    setProfile(null);

                    setDept(null);

                    setIndex(0);

                    window.requestAnimationFrame(() => {
                      input.current?.focus();
                    });

                  }}
                  className="
                    rounded-lg border border-slate-200
                    bg-white px-4 py-2
                    text-xs font-medium text-slate-600
                    hover:bg-slate-50
                  "
                >
                  Back to search
                </button>

                {employeesAllowed && department && (

                  <button
                    type="button"
                    onClick={() => {

                      if (
                        scope &&
                        hasActivePreviewSession(scope) &&
                        hasAdminGrant(scope)
                      ) {
                        void directory.refetch();
                      }

                    }}
                    className="
                      rounded-lg bg-teal-600
                      px-4 py-2
                      text-xs font-medium text-white
                      hover:bg-teal-700
                    "
                  >
                    Try again
                  </button>

                )}

              </div>

            </div>

          )}

        </div>

      </dialog>

    );

  }

  const current = department ? directory : overview;
  const missing = department ? data?.employees.some(p=>!nameOf(p,true)) : departments.some(d=>!nameOf(d));
  
  const loading =
    (allowed && current.isFetching) ||
    globalEmployeeSearch.loading;

  const directoryError =
    (allowed && (current.isError || missing)) ||
    globalEmployeeSearch.failed;

  const emptyResults =
    !loading &&
    !directoryError &&
    (
      items.length === 0 ||
      (
        department &&
        !query.trim() &&
        items.length === 1
      )
    );

  function getResultStyle(group: Group) {

    switch (group) {

      case "AI tools":
        return {
          Icon: Sparkles,
          className: "bg-violet-50 text-violet-600",
        };

      case "Departments":
        return {
          Icon: Building2,
          className: "bg-teal-50 text-teal-600",
        };

      case "Employees":
        return {
          Icon: UserRound,
          className: "bg-amber-50 text-amber-600",
        };

      default:
        return {
          Icon: LayoutDashboard,
          className: "bg-blue-50 text-blue-600",
        };
    }
  }

  return (
    <dialog
      ref={modal}
      aria-label="Global search"
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
      className="
        fixed inset-x-0
        top-[6dvh] sm:top-[10dvh]
        bottom-auto
        mx-auto my-0
        w-[min(640px,94vw)]
        max-w-none
        max-h-[86dvh]
        overflow-hidden
        rounded-2xl
        border border-slate-200
        bg-white p-0
        text-slate-800
        shadow-2xl
        backdrop:bg-slate-950/40
        backdrop:backdrop-blur-sm
      "
    >

      <div className="flex max-h-[86dvh] flex-col">

        {/* =====================================
            SECTION 01 - Search Input
            ===================================== */}

        <div
          className="
            flex shrink-0 items-center
            gap-3 border-b border-slate-200
            px-4 py-4 sm:px-5
          "
        >

          {department ? (

            <button
              type="button"
              aria-label="Back to all results"
              onClick={() => choose(null)}
              className="
                flex h-9 w-9 shrink-0
                items-center justify-center
                rounded-lg bg-slate-100
                text-slate-600
                transition-colors
                hover:bg-slate-200
                focus-visible:ring-2
                focus-visible:ring-teal-500
              "
            >
              <ArrowLeft size={18} />
            </button>

          ) : (

            <div
              className="
                flex h-10 w-10 shrink-0
                items-center justify-center
                rounded-xl
                bg-teal-50 text-teal-600
              "
            >
              <Search size={20} strokeWidth={2} />
            </div>

          )}

          <input
            ref={input}
            role="combobox"
            aria-label={
              department
                ? "Search employees"
                : "Search dashboard"
            }
            aria-controls={list}
            aria-expanded="true"
            aria-autocomplete="list"
            aria-activedescendant={
              items.length
                ? list + "-" + active
                : undefined
            }
            className="
              h-10 min-w-0 flex-1
              border-0 bg-transparent
              text-sm font-normal
              text-slate-900
              outline-none
              placeholder:text-slate-400
              focus:ring-0
              sm:text-[15px]
            "
            placeholder={
              department
                ? "Search employees by name..."
                : employeesAllowed
                  ? "Search employees, tools or departments..."
                  : "Search tools, pages or departments..."
            }
            autoComplete="off"
            spellCheck={false}
            maxLength={120}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setIndex(0);
            }}
            onKeyDown={(event) => {

              if (
                event.nativeEvent.isComposing ||
                !items.length
              ) {
                return;
              }

              if (event.key === "Enter") {
                event.preventDefault();
                items[active]?.run();
              }

              if (
                event.key === "ArrowDown" ||
                event.key === "ArrowUp"
              ) {
                event.preventDefault();

                setIndex(
                  (
                    active +
                    (event.key === "ArrowDown" ? 1 : -1) +
                    items.length
                  ) % items.length,
                );
              }

            }}
          />

          {query && (
            <button
              type="button"
              aria-label="Clear search"
              title="Clear search"
              onClick={() => {
                setQuery("");
                setIndex(0);
                input.current?.focus();
              }}
              className="
                flex h-7 w-7 shrink-0
                items-center justify-center
                rounded-full bg-slate-100
                text-slate-500
                hover:bg-slate-200
              "
            >
              <X size={14} />
            </button>
          )}

          <button
            type="button"
            aria-label="Close search"
            title="Close search"
            onClick={close}
            className="
              flex h-8 shrink-0
              items-center justify-center
              rounded-lg border border-slate-200
              bg-white px-2
              text-xs font-medium
              text-slate-500
              transition-colors
              hover:bg-slate-100
              focus-visible:ring-2
              focus-visible:ring-teal-500
            "
          >
            <span className="hidden sm:inline">
              Esc
            </span>

            <X size={16} className="sm:hidden" />
          </button>

        </div>

        {/* =====================================
            SECTION 02 - Search Context
            ===================================== */}

        {department ? (

          <div
            className="
              flex shrink-0 items-center
              justify-between gap-3
              border-b border-teal-100
              bg-teal-50/60
              px-5 py-3
            "
          >

            <div className="flex min-w-0 items-center gap-2">

              <Building2
                size={16}
                className="shrink-0 text-teal-600"
              />

              <span
                className="
                  truncate text-xs
                  font-semibold text-teal-800
                "
              >
                {nameOf(department)}
              </span>

            </div>

            <span className="shrink-0 text-xs text-slate-500">
              Last 90 days
            </span>

          </div>

        ) : employeesAllowed ? (

          <div
            className="
              flex shrink-0 items-center
              gap-2 border-b border-slate-100
              bg-slate-50/70
              px-5 py-2.5
              text-xs text-slate-500
            "
          >

            <UserRound
              size={14}
              className="shrink-0 text-teal-600"
            />

            Search employees directly by name or browse a department.

          </div>

        ) : null}

        {/* =====================================
            SECTION 03 - Search Results
            ===================================== */}

        <div
          className="
            min-h-0 flex-1
            overflow-y-auto
            overscroll-contain
            px-3 pb-3
            [scrollbar-width:thin]
            [scrollbar-color:#CBD5E1_transparent]
          "
          style={{ maxHeight: "52dvh" }}
        >

          <div
            id={list}
            role="listbox"
            aria-label="Results"
          >

            {items.map((item, i) => {

              const selected = i === active;

              const showGroup =
                items[i - 1]?.group !== item.group;

              const { Icon, className: iconStyle } =
                getResultStyle(item.group);

              return (

                <div
                  key={`${item.group}-${i}`}
                  role="presentation"
                >

                  {/* Category Heading */}

                  {showGroup && (

                    <div
                      role="presentation"
                      className="
                        flex items-center gap-3
                        px-2 pb-2 pt-4
                      "
                    >

                      <span
                        className="
                          shrink-0 text-[10px]
                          font-semibold uppercase
                          tracking-[0.12em]
                          text-slate-500
                        "
                      >
                        {item.group}
                      </span>

                      <div
                        aria-hidden="true"
                        className="h-px flex-1 bg-slate-100"
                      />

                    </div>

                  )}

                  {/* Individual Result */}

                  <div
                    id={list + "-" + i}
                    role="option"
                    aria-selected={selected}
                    onClick={item.run}
                    className={`
                      group mb-1
                      flex min-h-12
                      cursor-pointer items-center
                      gap-3 rounded-xl
                      border px-3 py-2
                      transition-colors duration-150
                      ${
                        selected
                          ? "border-teal-200 bg-teal-50/80"
                          : "border-transparent hover:bg-slate-50"
                      }
                    `}
                  >

                    {/* Result Icon */}

                    <div
                      className={`
                        flex h-8 w-8 shrink-0
                        items-center justify-center
                        rounded-lg
                        ${iconStyle}
                      `}
                    >

                      <Icon
                        size={17}
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />

                    </div>

                    {/* Result Title */}

                    <span
                      title={item.label}
                      className={`
                        min-w-0 flex-1 truncate
                        text-[13px] font-medium
                        ${
                          selected
                            ? "text-teal-800"
                            : "text-slate-700"
                        }
                      `}
                    >
                      {item.label}
                    </span>

                    {/* Contextual Action */}

                    {item.hint && (

                      <span
                        className="
                          hidden shrink-0
                          text-[11px]
                          font-normal
                          text-slate-500
                          sm:inline
                        "
                      >
                        {item.hint}
                      </span>

                    )}

                    {/* Navigation Indicator */}

                    {selected ? (

                      <CornerDownLeft
                        size={15}
                        aria-hidden="true"
                        className="shrink-0 text-teal-600"
                      />

                    ) : (

                      <ArrowUpRight
                        size={15}
                        aria-hidden="true"
                        className="
                          shrink-0 text-slate-300
                          transition-colors
                          group-hover:text-slate-500
                        "
                      />

                    )}

                  </div>

                </div>

              );

            })}

          </div>

          {/* ===================================
              SECTION 04 - Loading and Empty State
              =================================== */}

          <div role="status" aria-live="polite">

            {loading && (

              <div
                className="
                  flex items-center justify-center
                  gap-2 py-5 text-xs text-slate-500
                "
              >

                <Loader2
                  size={16}
                  className="animate-spin text-teal-600"
                />

                {globalEmployeeSearch.loading
                  ? "Searching employees..."
                  : "Loading directory..."}

              </div>

            )}

            {!loading && directoryError && (

              <div
                className="
                  mx-2 mt-3 rounded-xl
                  border border-amber-200
                  bg-amber-50 px-4 py-3
                  text-xs text-amber-800
                "
              >
                {globalEmployeeSearch.failed
                  ? "Employee search is temporarily unavailable."
                  : "Some directory results are unavailable."}
              </div>

            )}

            {emptyResults && (

              <div
                className="
                  flex flex-col items-center
                  justify-center px-5 py-12
                  text-center
                "
              >

                <div
                  className="
                    mb-4 flex h-14 w-14
                    items-center justify-center
                    rounded-2xl bg-slate-100
                    text-slate-400
                  "
                >
                  <SearchX size={26} />
                </div>

                <p
                  className="
                    text-sm font-semibold
                    text-slate-800
                  "
                >
                  {department
                    ? "No matching employees"
                    : "No results found"}
                </p>

                <p
                  className="
                    mt-1.5 max-w-xs
                    text-xs leading-5
                    text-slate-500
                  "
                >
                  {query.trim()
                    ? "Check the spelling or try another search term."
                    : "There are no available results to display."}
                </p>

                {query && (

                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setIndex(0);
                      input.current?.focus();
                    }}
                    className="
                      mt-4 rounded-lg
                      bg-teal-50 px-4 py-2
                      text-xs font-semibold
                      text-teal-700
                      hover:bg-teal-100
                    "
                  >
                    Clear search
                  </button>

                )}

              </div>

            )}

          </div>

        </div>

        {/* =====================================
            SECTION 05 - Keyboard Shortcuts
            ===================================== */}

        <div
          className="
            flex shrink-0 items-center
            justify-between gap-3
            border-t border-slate-200
            bg-slate-50/80
            px-5 py-3
          "
        >

          <div
            className="
              hidden items-center gap-5
              text-[11px] text-slate-500
              sm:flex
            "
          >

            <div className="flex items-center gap-1.5">

              <kbd
                className="
                  flex h-5 w-5 items-center
                  justify-center rounded
                  border border-slate-200
                  bg-white shadow-sm
                "
              >
                <ArrowUp size={11} />
              </kbd>

              <kbd
                className="
                  flex h-5 w-5 items-center
                  justify-center rounded
                  border border-slate-200
                  bg-white shadow-sm
                "
              >
                <ArrowDown size={11} />
              </kbd>

              Navigate

            </div>

            <div className="flex items-center gap-1.5">

              <kbd
                className="
                  flex h-5 items-center
                  justify-center rounded
                  border border-slate-200
                  bg-white px-1.5 shadow-sm
                "
              >
                <CornerDownLeft size={11} />
              </kbd>

              Open

            </div>

            <div className="flex items-center gap-1.5">

              <kbd
                className="
                  rounded border border-slate-200
                  bg-white px-1.5 py-0.5
                  font-sans text-[10px]
                  shadow-sm
                "
              >
                Esc
              </kbd>

              Close

            </div>

          </div>

          <div
            className="
              ml-auto flex items-center gap-1.5
              text-[11px] font-medium
              text-slate-500
            "
          >

            <Search size={12} />

            {items.length} {items.length === 1
              ? "result"
              : "results"}

          </div>

        </div>

      </div>

    </dialog>
  );
}

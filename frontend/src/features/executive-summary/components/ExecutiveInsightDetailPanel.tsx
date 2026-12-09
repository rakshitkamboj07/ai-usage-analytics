
import {
  useEffect,
  useId,
  useRef,
} from "react";

import {
  X,
  Lightbulb,
  ChartColumn,
  Database,
  Target,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  Info,
} from "lucide-react";

import ExecutiveProductLogo from "./ExecutiveProductLogo";

import type {
  ExecutiveInsight,
  ExecutiveDetailTable,
} from "../executive.types";

import {
  formatExecutiveValue,
} from "../executive.mapper";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface ExecutiveInsightDetailPanelProps {
  readonly insight: ExecutiveInsight | null;
  readonly onClose: () => void;
}

/* =========================================
   SECTION 02 - Visual Configuration
   ========================================= */

const PRODUCT_STYLES = {
  paid_copilot: {
    accent: "text-blue-700",
    icon: "text-blue-600",
    background: "bg-blue-50",
    border: "border-blue-100",
  },

  teams_premium: {
    accent: "text-violet-700",
    icon: "text-violet-600",
    background: "bg-violet-50",
    border: "border-violet-100",
  },
} as const;

/* =========================================
   SECTION 03 - Supporting Evidence Table
   ========================================= */

function EvidenceTable({
  table,
}: {
  readonly table: ExecutiveDetailTable;
}) {

  return (
    <section className="min-w-0">

      <h4 className="
        mb-3 text-xs font-semibold
        text-slate-700
      ">
        {table.title}
      </h4>

      {table.unavailableReason !== null ||
      table.rows.length === 0 ? (

        <p className="
          rounded-lg border border-slate-200
          bg-slate-50 p-3 text-xs
          leading-relaxed text-slate-500
        ">
          {table.unavailableReason ??
            "No released records are available."}
        </p>

      ) : (

        <div
          tabIndex={0}
          role="region"
          aria-label={table.title}
          className="
            max-h-[320px] overflow-auto
            rounded-lg border border-slate-200
            focus-visible:outline-2
            focus-visible:outline-blue-500
            [scrollbar-width:thin]
          "
        >

          <table className="
            w-full border-collapse
            text-xs
          ">

            <thead className="
              sticky top-0 z-10
              bg-slate-50
            ">

              <tr>

                {table.columns.map((column) => (

                  <th
                    key={column.id}
                    scope="col"
                    className={`
                      whitespace-nowrap
                      border-b border-slate-200
                      px-3 py-3 font-semibold
                      text-slate-600
                      ${
                        column.alignment === "right"
                          ? "text-right"
                          : "text-left"
                      }
                    `}
                  >
                    {column.label}
                  </th>

                ))}

              </tr>

            </thead>

            <tbody className="
              divide-y divide-slate-100
            ">

              {table.rows.map((row) => (

                <tr
                  key={row.id}
                  className="
                    transition-colors
                    hover:bg-slate-50
                  "
                >

                  {table.columns.map((column) => {

                    const value =
                      row.values[column.id];

                    return (
                      <td
                        key={column.id}
                        className={`
                          px-3 py-3
                          leading-relaxed
                          text-slate-700
                          ${
                            column.alignment === "right"
                              ? "text-right tabular-nums"
                              : "text-left"
                          }
                        `}
                      >

                        {value === null ||
                        value === undefined
                          ? "Unavailable"
                          : typeof value === "number"
                            ? value.toLocaleString("en-US", {
                                maximumFractionDigits: 2,
                              })
                            : value}

                      </td>
                    );

                  })}

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      )}

    </section>
  );
}

/* =========================================
   SECTION 04 - Main Detail Panel

   Native modal dialog provides:
   - Keyboard focus containment.
   - Escape key handling.
   - Background interaction blocking.
   - Accessible dialog semantics.
   ========================================= */

export default function ExecutiveInsightDetailPanel({
  insight,
  onClose,
}: ExecutiveInsightDetailPanelProps) {

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const closeButtonRef =
    useRef<HTMLButtonElement>(null);

  const titleId = useId();

  const isOpen = insight !== null;

  /* =======================================
     SECTION 05 - Dialog Lifecycle
     ======================================= */

  useEffect(() => {

    const dialog = dialogRef.current;

    if (!dialog || !isOpen) {
      return;
    }

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    if (!dialog.open) {
      dialog.showModal();
    }

    closeButtonRef.current?.focus();

    return () => {

      if (dialog.open) {
        dialog.close();
      }

      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }

    };

  }, [isOpen]);

  /* =======================================
     SECTION 06 - Closed State
     ======================================= */

  if (insight === null) {
    return null;
  }

  const styles =
    PRODUCT_STYLES[insight.product];

  const detail = insight.detail;

  const productName =
    insight.product === "paid_copilot"
      ? "Microsoft 365 Copilot"
      : "Microsoft Teams Premium";

  const headlineColor =
    insight.status === "unavailable"
      ? "text-slate-500"
      : insight.tone === "warning"
        ? "text-amber-700"
        : insight.tone === "success"
          ? "text-emerald-700"
          : styles.accent;

  /* =======================================
     SECTION 07 - Render Detail Panel
     ======================================= */

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="
        fixed inset-y-0 right-0 left-auto
        m-0 h-dvh max-h-none
        w-full max-w-[560px]
        overflow-hidden border-0
        bg-white p-0
        text-slate-900
        shadow-2xl
        backdrop:bg-slate-900/40
        backdrop:backdrop-blur-[2px]
      "
    >

      <div className="
        flex h-full min-h-0
        flex-col bg-white
      ">

        {/* ===============================
            SECTION 08 - Fixed Panel Header
            =============================== */}

        <header className="
          shrink-0 border-b
          border-slate-200
          bg-white px-5 py-5
        ">

          <div className="
            flex items-center
            justify-between gap-3
          ">

            <div className="
              flex min-w-0 items-center
              gap-2.5
            ">

              <ExecutiveProductLogo
                product={insight.product}
                size={28}
              />

              <span className="
                text-xs font-semibold
                text-slate-600
              ">
                {productName}
              </span>

            </div>

            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close insight details"
              onClick={onClose}
              className="
                flex h-9 w-9 shrink-0
                items-center justify-center
                rounded-lg text-slate-500
                transition-colors
                hover:bg-slate-100
                hover:text-slate-900
                focus-visible:outline-2
                focus-visible:outline-blue-600
              "
            >
              <X size={21} aria-hidden="true" />
            </button>

          </div>

          <h2
            id={titleId}
            className="
              mt-4 text-xl font-bold
              tracking-tight text-slate-900
            "
          >
            {insight.title}
          </h2>

          <p className="
            mt-1.5 text-xs
            leading-relaxed text-slate-500
          ">
            {insight.description}
          </p>

        </header>

        {/* ===============================
            SECTION 09 - Scrollable Content
            =============================== */}

        <main
          key={insight.id}
          className="
            min-h-0 flex-1 space-y-6
            overflow-y-auto px-5 py-5
            overscroll-contain
            [scrollbar-width:thin]
          "
        >

          {/* Executive Finding */}

          <section className={`
            rounded-xl border p-4
            ${styles.background}
            ${styles.border}
          `}>

            <div className="
              flex items-center gap-2
            ">

              <Lightbulb
                size={17}
                className={styles.icon}
                aria-hidden="true"
              />

              <h3 className="
                text-xs font-semibold
                text-slate-700
              ">
                Executive Finding
              </h3>

            </div>

            <p className={`
              mt-3 break-words
              text-xl font-bold
              leading-snug tracking-tight
              ${headlineColor}
            `}>
              {insight.headline}
            </p>

            <p className="
              mt-2 text-sm leading-relaxed
              text-slate-700
            ">
              {detail.summary}
            </p>

          </section>

          {/* Data Availability Notice */}

          {insight.unavailableReason !== null && (

            <div
              role="status"
              className="
                flex items-start gap-2.5
                rounded-lg border
                border-slate-200
                bg-slate-50 p-3
              "
            >

              <AlertCircle
                size={17}
                className="
                  mt-0.5 shrink-0
                  text-slate-500
                "
                aria-hidden="true"
              />

              <div>

                <p className="
                  text-xs font-semibold
                  text-slate-700
                ">
                  {insight.status === "partial"
                    ? "Partial reporting coverage"
                    : "Data availability"}
                </p>

                <p className="
                  mt-1 text-xs leading-relaxed
                  text-slate-500
                ">
                  {insight.unavailableReason}
                </p>

              </div>

            </div>

          )}

          {/* =============================
              SECTION 10 - Supporting Metrics
              ============================= */}

          {detail.metrics.length > 0 && (

            <section>

              <div className="
                mb-3 flex items-center gap-2
              ">

                <ChartColumn
                  size={18}
                  className={styles.icon}
                  aria-hidden="true"
                />

                <h3 className="
                  text-sm font-semibold
                  text-slate-900
                ">
                  Supporting Metrics
                </h3>

              </div>

              <div className="
                grid grid-cols-1 gap-3
                min-[400px]:grid-cols-2
              ">

                {detail.metrics.map((metric) => (

                  <article
                    key={metric.id}
                    className="
                      min-w-0 rounded-lg
                      border border-slate-200
                      bg-slate-50/60 p-3
                    "
                  >

                    <p className="
                      text-[11px] font-medium
                      leading-relaxed text-slate-600
                    ">
                      {metric.label}
                    </p>

                    <p className={`
                      mt-2 break-words
                      text-xl font-bold
                      tracking-tight tabular-nums
                      ${
                        metric.value === null
                          ? "text-slate-500"
                          : "text-slate-900"
                      }
                    `}>

                      {metric.value === null
                        ? "—"
                        : formatExecutiveValue(
                            metric.value,
                            metric.unit,
                          )}

                    </p>

                    <p className="
                      mt-1.5 text-[10px]
                      leading-relaxed text-slate-500
                    ">
                      {metric.value === null
                        ? metric.unavailableReason ??
                          "Verified metric unavailable."
                        : metric.description}
                    </p>

                  </article>

                ))}

              </div>

            </section>

          )}

          {/* =============================
              SECTION 11 - Business Interpretation
              ============================= */}

          <section>

            <div className="
              mb-3 flex items-center gap-2
            ">

              <Info
                size={18}
                className={styles.icon}
                aria-hidden="true"
              />

              <h3 className="
                text-sm font-semibold
                text-slate-900
              ">
                Business Interpretation
              </h3>

            </div>

            <p className="
              text-sm leading-relaxed
              text-slate-600
            ">
              {detail.businessInterpretation}
            </p>

          </section>

          {/* =============================
              SECTION 12 - Recommended Actions
              ============================= */}

          {detail.recommendedActions.length > 0 && (

            <section>

              <div className="
                mb-3 flex items-center gap-2
              ">

                <Target
                  size={18}
                  className={styles.icon}
                  aria-hidden="true"
                />

                <h3 className="
                  text-sm font-semibold
                  text-slate-900
                ">
                  Recommended Actions
                </h3>

              </div>

              <ul className="space-y-3">

                {detail.recommendedActions.map(
                  (action, index) => (

                    <li
                      key={`${index}-${action}`}
                      className="
                        flex items-start gap-2.5
                      "
                    >

                      <CheckCircle2
                        size={16}
                        className={`
                          mt-0.5 shrink-0
                          ${styles.icon}
                        `}
                        aria-hidden="true"
                      />

                      <span className="
                        text-xs leading-relaxed
                        text-slate-600
                      ">
                        {action}
                      </span>

                    </li>

                  ),
                )}

              </ul>

            </section>

          )}

          {/* =============================
              SECTION 13 - Supporting Evidence
              ============================= */}

          {detail.evidence.length > 0 && (

            <section>

              <div className="
                mb-3 flex items-center gap-2
              ">

                <Database
                  size={18}
                  className={styles.icon}
                  aria-hidden="true"
                />

                <h3 className="
                  text-sm font-semibold
                  text-slate-900
                ">
                  Supporting Evidence
                </h3>

              </div>

              <dl className="
                divide-y divide-slate-100
                rounded-lg border
                border-slate-200
              ">

                {detail.evidence.map((item) => (

                  <div
                    key={item.id}
                    className="px-3 py-3"
                  >

                    <div className="
                      flex flex-wrap
                      items-start justify-between
                      gap-x-3 gap-y-1
                    ">

                      <dt className="
                        text-xs text-slate-500
                      ">
                        {item.label}
                      </dt>

                      <dd className="
                        break-words text-xs
                        font-semibold
                        tabular-nums text-slate-800
                      ">

                        {item.value === null
                          ? "Unavailable"
                          : typeof item.value === "number"
                            ? formatExecutiveValue(
                                item.value,
                                item.unit ?? "count",
                              )
                            : item.value}

                      </dd>

                    </div>

                    {item.description !== null && (

                      <p className="
                        mt-1 text-[10px]
                        leading-relaxed
                        text-slate-500
                      ">
                        {item.description}
                      </p>

                    )}

                  </div>

                ))}

              </dl>

            </section>

          )}

          {/* =============================
              SECTION 14 - Detailed Tables
              ============================= */}

          {detail.tables.length > 0 && (

            <section className="space-y-4">

              <h3 className="
                text-sm font-semibold
                text-slate-900
              ">
                Detailed Analysis
              </h3>

              {detail.tables.map((table, index) => (

                <EvidenceTable
                  key={`${index}-${table.title}`}
                  table={table}
                />

              ))}

            </section>

          )}

          {/* =============================
              SECTION 15 - Methodology
              ============================= */}

          {(detail.methodology.length > 0 ||
            detail.limitations.length > 0) && (

            <details className="
              group rounded-xl
              border border-slate-200
              bg-slate-50/50
            ">

              <summary className="
                flex cursor-pointer list-none
                items-center justify-between
                gap-3 rounded-xl p-4
                text-xs font-semibold
                text-slate-700
                [&::-webkit-details-marker]:hidden
                focus-visible:outline-2
                focus-visible:outline-blue-600
              ">

                Methodology &amp; Data Limitations

                <ChevronDown
                  size={16}
                  className="
                    shrink-0 text-slate-500
                    transition-transform
                    group-open:rotate-180
                    motion-reduce:transition-none
                  "
                  aria-hidden="true"
                />

              </summary>

              <div className="
                space-y-4 border-t
                border-slate-200 p-4
              ">

                {detail.methodology.length > 0 && (

                  <div>

                    <h4 className="
                      mb-2 text-xs font-semibold
                      text-slate-700
                    ">
                      Calculation Methodology
                    </h4>

                    <ul className="
                      list-disc space-y-2 pl-4
                      text-[11px] leading-relaxed
                      text-slate-600
                    ">

                      {detail.methodology.map(
                        (item, index) => (

                          <li key={`${index}-${item}`}>
                            {item}
                          </li>

                        ),
                      )}

                    </ul>

                  </div>

                )}

                {detail.limitations.length > 0 && (

                  <div>

                    <h4 className="
                      mb-2 text-xs font-semibold
                      text-slate-700
                    ">
                      Reporting Limitations
                    </h4>

                    <ul className="
                      list-disc space-y-2 pl-4
                      text-[11px] leading-relaxed
                      text-slate-600
                    ">

                      {detail.limitations.map(
                        (item, index) => (

                          <li key={`${index}-${item}`}>
                            {item}
                          </li>

                        ),
                      )}

                    </ul>

                  </div>

                )}

              </div>

            </details>

          )}

        </main>

        {/* ===============================
            SECTION 16 - Fixed Panel Footer
            =============================== */}

        <footer className="
          shrink-0 border-t
          border-slate-200
          bg-white px-5 py-4
        ">

          <button
            type="button"
            onClick={onClose}
            className="
              flex min-h-[42px] w-full
              items-center justify-center
              rounded-lg border
              border-slate-200 bg-white
              px-4 py-2 text-xs
              font-semibold text-slate-700
              transition-colors
              hover:bg-slate-50
              focus-visible:outline-2
              focus-visible:outline-blue-600
            "
          >
            Close Details
          </button>

        </footer>

      </div>

    </dialog>
  );
}

/* =========================================
   Architecture and Data Integrity Notes

   - One reusable panel for eight insights.
   - Existing validated intelligence data.
   - Official locally stored product logos.
   - Native accessible modal dialog.
   - Escape and backdrop dismissal.
   - Keyboard focus restoration.
   - Independently scrollable content.
   - Fixed header and footer.
   - Responsive mobile layout.
   - Collapsible reporting methodology.
   - No additional API requests.
   - No hardcoded organizational metrics.
   - No reconstruction of suppressed data.
   - Existing privacy controls retained.

   ========================================= */

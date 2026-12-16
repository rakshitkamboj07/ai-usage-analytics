import { Check } from "lucide-react";

import {
  REPORT_CARDS,
} from "../reportExports.config";

import type {
  ReportTemplate,
} from "../reportExports.types";

/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

interface ReportTemplatesProps {
  selectedTemplate: ReportTemplate;
  onTemplateChange: (template: ReportTemplate) => void;
  disabled?: boolean;
}

/* ============================================================
   SECTION 02 - Report Templates Component
   ============================================================ */

export default function ReportTemplates({
  selectedTemplate,
  onTemplateChange,
  disabled = false,
}: ReportTemplatesProps) {
  return (
    <section
      aria-labelledby="report-templates-heading"
      className="h-full min-w-0 rounded-xl border
                 border-slate-200 bg-white p-4 shadow-sm"
    >
      {/* ------------------------------------------------------
          SECTION 03 - Panel Heading
          ------------------------------------------------------ */}

      <h2
        id="report-templates-heading"
        className="mb-4 text-base font-semibold text-slate-900"
      >
        Report templates
      </h2>

      {/* ------------------------------------------------------
          SECTION 04 - Two Column Template Grid
          ------------------------------------------------------ */}

      <div
        role="group"
        aria-labelledby="report-templates-heading"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {REPORT_CARDS.map((template) => {
          const Icon = template.icon;

          const isSelected =
            selectedTemplate === template.id;

          return (
            <button
              key={template.id}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => {
                if (!disabled && !isSelected) {
                  onTemplateChange(template.id);
                }
              }}
              className={[
                "relative flex min-h-[112px] min-w-0",
                "flex-col items-start rounded-lg",
                "border p-3 text-left",
                "transition-all duration-150",
                "focus-visible:outline-none",
                "focus-visible:ring-2",
                "focus-visible:ring-teal-600",
                "focus-visible:ring-offset-2",
                "disabled:cursor-not-allowed",
                "disabled:opacity-60",

                isSelected
                  ? [
                      "border-teal-600",
                      "bg-teal-50",
                      "ring-1 ring-teal-600/20",
                    ].join(" ")
                  : [
                      "border-slate-200",
                      "bg-white",
                      "hover:border-teal-400",
                      "hover:bg-slate-50",
                    ].join(" "),
              ].join(" ")}
            >
              {/* ----------------------------------------------
                  SECTION 05 - Template Icon
                  ---------------------------------------------- */}

              <div className="mb-2 flex w-full items-start justify-between">
                <div
                  className={[
                    "flex h-8 w-8 items-center",
                    "justify-center rounded-md",
                    template.iconClass,
                  ].join(" ")}
                >
                  <Icon
                    size={21}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                </div>

                {/* --------------------------------------------
                    SECTION 06 - Selected Indicator
                    -------------------------------------------- */}

                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="flex h-5 w-5 items-center
                               justify-center rounded-full
                               bg-teal-600 text-white"
                  >
                    <Check
                      size={13}
                      strokeWidth={2.5}
                    />
                  </span>
                )}
              </div>

              {/* ----------------------------------------------
                  SECTION 07 - Template Title
                  ---------------------------------------------- */}

              <h3
                className="text-sm font-semibold
                           leading-tight text-slate-900"
              >
                {template.title}
              </h3>

              {/* ----------------------------------------------
                  SECTION 08 - Template Description
                  ---------------------------------------------- */}

              <p
                className="mt-1 text-xs leading-relaxed
                           text-slate-600"
              >
                {template.description}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ============================================================
   IMPLEMENTATION NOTES

   - Six report templates from the configuration registry.
   - Two-column layout on supported screen sizes.
   - Three rows on desktop.
   - Single-column layout on smaller screens.
   - Teal selected-template styling.
   - Accessible keyboard interaction.
   - Selected template indicator.
   - Parent-controlled template selection.
   - Supports disabling during report operations.
   - No duplicated report configuration.
   - No fabricated analytics data.
   - No unnecessary export format badges.
   - No direct API calls.
   - Backend authorization remains authoritative.

   ============================================================ */
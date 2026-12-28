/* =========================================================
   AI Usage Pulse
   Recommendations Dashboard - Data Mapper
   ========================================================= */

import type {
  Recommendation,
  RecommendationReport,
} from "../../types/analytics";

/* =========================================================
   SECTION 01 - Calculate Affected Counts

   Missing or suppressed values remain unavailable.
   Counts from different recommendation types are kept
   separate because they may represent different units.
   ========================================================= */

function totalFor(
  items: readonly Recommendation[],
  code: string,
): number | null {

  const matches = items.filter(
    item => item.code === code,
  );

  if (!matches.length) {
    return null;
  }

  let total = 0;

  for (const item of matches) {

    const count = item.affected_count;

    if (
      count == null ||
      !Number.isSafeInteger(count) ||
      count < 0
    ) {
      return null;
    }

    total += count;
  }

  return total;
}

/* =========================================================
   SECTION 02 - Recommendation Dashboard Mapper
   ========================================================= */

export function mapRecommendationReport(
  report: RecommendationReport,
) {

  /* -------------------------------------------------------
     Format recommendations for dashboard presentation
     ------------------------------------------------------- */

  const items = report.recommendations.map(
    item => ({

      ...item,

      /* Unique selection key for the review queue */

      key: JSON.stringify([
        item.code,
        item.tool_id,
        item.tool_name,
      ]),

      /* Clean backend-generated titles */

      title: item.title.replace(/_/g, " "),

      /* Human-readable product names */

      productLabel:
        item.tool_name?.replace(/_/g, " ") || null,

    }),
  );

  /* -------------------------------------------------------
     Return dashboard-ready data
     ------------------------------------------------------- */

  return {

    /* Preserve original report metadata */

    ...report,

    /* Formatted recommendations */

    recommendations: items,

    /* =====================================================
       Dashboard KPI Metrics
       ===================================================== */

    metrics: {

      /* Total recommendations */

      total: items.length,

      /* High priority recommendations */

      high: items.filter(
        item => item.priority === "high",
      ).length,

      /* Medium priority recommendations */

      medium: items.filter(
        item => item.priority === "medium",
      ).length,

      /* Excess license assignments */

      excessSeats: totalFor(
        items,
        "license_overallocation",
      ),

      /* Available licenses identified for review */

      availableSeats: totalFor(
        items,
        "review_available_licenses",
      ),

      /* Reported users without recorded activity */

      inactiveReportedUsers: totalFor(
        items,
        "improve_copilot_adoption",
      ),

    },

  };
}

/* =========================================================
   SECTION 03 - Dashboard View Types

   Infer types directly from the mapper to avoid
   duplicating backend response definitions.
   ========================================================= */

export type RecommendationDashboard =
  ReturnType<typeof mapRecommendationReport>;

export type RecommendationRow =
  RecommendationDashboard["recommendations"][number];
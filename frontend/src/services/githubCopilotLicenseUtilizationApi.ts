import { apiClient } from "./apiClient";

import {
  parseGitHubCopilotLicenseUtilizationResponse,
} from "../schemas/githubCopilotLicenseUtilization.schema";

import type {
  GitHubCopilotLicenseUtilizationResponse,
} from "../schemas/githubCopilotLicenseUtilization.schema";


// ============================================================
// SECTION 01 - API Endpoint
// ============================================================

const GITHUB_COPILOT_LICENSE_UTILIZATION_ENDPOINT =
  "/github-copilot/license-utilization";


// ============================================================
// SECTION 02 - Request Options
// ============================================================

export interface GitHubCopilotLicenseUtilizationRequestOptions {

  /**
   * Allows React Query to cancel pending requests when
   * the dashboard is closed, refreshed or the session changes.
   */
  signal?: AbortSignal;

}


// ============================================================
// SECTION 03 - License Utilization Dashboard
// ============================================================

/**
 * Retrieves the latest synchronized GitHub Copilot
 * license utilization dashboard.
 *
 * Includes:
 * - Assigned and active license KPIs
 * - Observed license utilization
 * - Developer usage frequency
 * - License inactivity distribution
 * - License age distribution
 * - License age vs activity analysis
 * - License plan distribution
 * - Pending license cancellations
 * - Developer license inventory
 * - Utilization insights
 * - Reporting data quality
 *
 * Authentication and administrator session handling
 * are delegated to the existing centralized API client.
 *
 * All server responses are validated against the
 * GitHub Copilot License Utilization Zod schema.
 */

export async function getGitHubCopilotLicenseUtilizationDashboard(
  options: GitHubCopilotLicenseUtilizationRequestOptions = {},
): Promise<GitHubCopilotLicenseUtilizationResponse> {

  const response = await apiClient.get(
    GITHUB_COPILOT_LICENSE_UTILIZATION_ENDPOINT,
    {
      ...(options.signal
        ? { signal: options.signal }
        : {}),
    },
  );

  return parseGitHubCopilotLicenseUtilizationResponse(
    response.data,
  );

}


// ============================================================
// SECTION 04 - Consolidated API Service
// ============================================================

/**
 * Centralized GitHub Copilot license utilization API.
 *
 * Authentication, cancellation and response validation
 * errors are propagated to the consuming query hook.
 */

export const githubCopilotLicenseUtilizationApi =
  Object.freeze({

    getDashboard:
      getGitHubCopilotLicenseUtilizationDashboard,

  });
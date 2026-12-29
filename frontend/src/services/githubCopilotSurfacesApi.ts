import { apiClient } from "./apiClient";

import {
  parseGitHubCopilotSurfacesResponse,
} from "../schemas/githubCopilotSurfaces.schema";

import type {
  GitHubCopilotSurfacesResponse,
} from "../schemas/githubCopilotSurfaces.schema";

// ============================================================
// SECTION 01 - API Endpoint
// ============================================================

const GITHUB_COPILOT_SURFACES_ENDPOINT =
  "/github-copilot/surfaces";

// ============================================================
// SECTION 02 - Request Options
// ============================================================

export interface GitHubCopilotSurfacesRequestOptions {
  signal?: AbortSignal;
}

// ============================================================
// SECTION 03 - Surface and Token Dashboard
// ============================================================

export async function getGitHubCopilotSurfacesDashboard(
  options: GitHubCopilotSurfacesRequestOptions = {},
): Promise<GitHubCopilotSurfacesResponse> {
  const response = await apiClient.get(
    GITHUB_COPILOT_SURFACES_ENDPOINT,
    {
      ...(options.signal
        ? { signal: options.signal }
        : {}),
    },
  );

  return parseGitHubCopilotSurfacesResponse(
    response.data,
  );
}

// ============================================================
// SECTION 04 - Consolidated API Service
// ============================================================

export const githubCopilotSurfacesApi = Object.freeze({
  getDashboard: getGitHubCopilotSurfacesDashboard,
});

// ============================================================
// SECTION 05 - Implementation Notes
// ============================================================
//
// Authentication is handled by the shared API client.
//
// Administrator authorization is enforced by the backend.
//
// Responses are validated against the surface analytics schema.
//
// Request cancellation is supported through AbortSignal.
//
// No GitHub credentials are handled by this service.
//
// No analytics data is written to local storage.
//
// ============================================================
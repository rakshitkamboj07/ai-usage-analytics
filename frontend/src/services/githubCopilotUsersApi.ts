import { apiClient } from "./apiClient";

import {
  parseGitHubCopilotUsersDashboard,
  parseGitHubCopilotDeveloperProfile,
  parseGitHubCopilotUsersQuery,
  parseGitHubDeveloperId,
} from "../schemas/githubCopilotUsers.schema";

import type {
  GitHubCopilotUsersDashboardResponse,
  GitHubCopilotDeveloperProfileResponse,
  GitHubCopilotUsersQuery,
} from "../schemas/githubCopilotUsers.schema";

// ============================================================
// SECTION 01 - API Endpoints
// ============================================================

const GITHUB_COPILOT_USERS_ENDPOINT =
  "/github-copilot/users";

// ============================================================
// SECTION 02 - Request Options
// ============================================================

export interface GitHubCopilotUsersRequestOptions {
  signal?: AbortSignal;
}

// ============================================================
// SECTION 03 - Dashboard Query Parameters
// ============================================================

export type GitHubCopilotUsersParameters =
  Partial<GitHubCopilotUsersQuery>;

// ============================================================
// SECTION 04 - Query Parameter Preparation
// ============================================================

function buildUsersQueryParameters(
  parameters: GitHubCopilotUsersParameters = {},
): Record<string, string | number> {
  const validated =
    parseGitHubCopilotUsersQuery(parameters);

  const params: Record<string, string | number> = {};

  if (validated.search) {
    params.search = validated.search;
  }

  if (validated.activity_status !== undefined) {
    params.activity_status = validated.activity_status;
  }

  if (validated.license_status !== undefined) {
    params.license_status = validated.license_status;
  }

  if (validated.sort_by !== undefined) {
    params.sort_by = validated.sort_by;
  }

  if (validated.sort_direction !== undefined) {
    params.sort_direction = validated.sort_direction;
  }

  if (validated.page !== undefined) {
    params.page = validated.page;
  }

  if (validated.page_size !== undefined) {
    params.page_size = validated.page_size;
  }

  return params;
}

// ============================================================
// SECTION 05 - Developer Dashboard
// ============================================================

export async function getGitHubCopilotUsersDashboard(
  parameters: GitHubCopilotUsersParameters = {},
  options: GitHubCopilotUsersRequestOptions = {},
): Promise<GitHubCopilotUsersDashboardResponse> {
  const params =
    buildUsersQueryParameters(parameters);

  const response = await apiClient.get(
    GITHUB_COPILOT_USERS_ENDPOINT,
    {
      params,

      ...(options.signal
        ? { signal: options.signal }
        : {}),
    },
  );

  return parseGitHubCopilotUsersDashboard(
    response.data,
  );
}

// ============================================================
// SECTION 06 - Developer Profile Endpoint
// ============================================================

function buildDeveloperProfileEndpoint(
  githubUserId: number,
): string {
  const validatedId =
    parseGitHubDeveloperId(githubUserId);

  return `${GITHUB_COPILOT_USERS_ENDPOINT}/${validatedId}`;
}

// ============================================================
// SECTION 07 - Individual Developer Profile
// ============================================================

export async function getGitHubCopilotDeveloperProfile(
  githubUserId: number,
  options: GitHubCopilotUsersRequestOptions = {},
): Promise<GitHubCopilotDeveloperProfileResponse> {
  const endpoint =
    buildDeveloperProfileEndpoint(githubUserId);

  const response = await apiClient.get(
    endpoint,
    {
      ...(options.signal
        ? { signal: options.signal }
        : {}),
    },
  );

  const profile =
    parseGitHubCopilotDeveloperProfile(
      response.data,
    );

  if (
    profile.developer.github_user_id !==
    githubUserId
  ) {
    throw new Error(
      "Developer profile identity mismatch.",
    );
  }

  return profile;
}

// ============================================================
// SECTION 08 - Consolidated API Service
// ============================================================

export const githubCopilotUsersApi = Object.freeze({
  getDashboard: getGitHubCopilotUsersDashboard,

  getDeveloperProfile:
    getGitHubCopilotDeveloperProfile,
});

// ============================================================
// SECTION 09 - Security and Implementation Notes
// ============================================================
//
// Authentication is handled by the shared API client.
//
// Administrator preview authorization is enforced through
// the existing preview session and backend dependencies.
//
// Query parameters are validated before transmission.
//
// Responses are validated against the existing schemas.
//
// Developer profile identity is verified before returning.
//
// No GitHub credentials are handled by this service.
//
// No developer information is written to local storage.
//
// No additional Microsoft Graph requests are performed.
//
// ============================================================
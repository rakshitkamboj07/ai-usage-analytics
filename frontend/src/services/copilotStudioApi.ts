import {
  apiClient,
  ApiClientError,
} from "./apiClient"

import {
  isStudioOverview,
} from "../schemas/copilotStudio.schema"

import type {
  StudioOverview,
} from "../pages/copilot-studio/copilotStudio.types"

import type {
  ApiResponse,
} from "../types/api"


async function getOverview(
  options: { readonly signal?: AbortSignal } = {},
): Promise<ApiResponse<StudioOverview>> {

  const response = await apiClient.get(
    "/copilot-studio/overview",
    options,
  )

  if (!isStudioOverview(response.data)) {

    throw new ApiClientError({
      code: "INVALID_RESPONSE",

      message:
        "Copilot Studio returned an invalid license overview.",

      status: response.metadata.status,

      requestId: response.metadata.requestId,

      retryable: false,

      retryAfterSeconds: null,
    })
  }

  return {
    data: response.data,
    metadata: response.metadata,
  }
}


export const copilotStudioApi = Object.freeze({
  getOverview,
})

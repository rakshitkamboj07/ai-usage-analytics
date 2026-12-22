import { hasAccessTokenProvider } from "../../services/apiClient"
import { isPreviewEnabled } from "../../services/previewSession"
import { useQuery } from "@tanstack/react-query"

import {
  copilotStudioApi,
} from "../../services/copilotStudioApi"

import {
  hasActivePreviewSession,
} from "../../services/previewSession"

import {
  mapStudioOverview,
} from "./copilotStudio.mapper"


/* =========================================
   01. Dashboard Access Configuration
   ========================================= */

export interface StudioAccess {
  readonly enabled: boolean
  readonly cacheScope: string | null
}


/* =========================================
   02. Copilot Studio Dashboard Hook
   ========================================= */

export function useCopilotStudioData({
  enabled,
  cacheScope,
}: StudioAccess) {

  const scope = cacheScope?.trim() ?? ""


  /* =========================================
     03. Preview Session Authorization
     ========================================= */

  function canRead() {
    if (!isPreviewEnabled()) return hasAccessTokenProvider()
    return (
      enabled === true &&
      scope !== "" &&
      scope !== "disabled" &&
      hasActivePreviewSession(scope)
    )
  }

  const active = canRead()


  /* =========================================
     04. Microsoft Graph License Overview
     ========================================= */

  const query = useQuery({

    queryKey: [
      "copilot-studio",
      "overview",
      active ? scope : "disabled",
    ],

    enabled: active,

    gcTime: 0,

    retry: false,

    refetchOnWindowFocus: false,

    refetchOnReconnect: false,

    queryFn: async ({ signal }) => {

      if (!canRead()) {
        throw new Error(
          "Preview session unavailable.",
        )
      }

      const response =
        await copilotStudioApi.getOverview({
          signal,
        })

      if (!canRead()) {
        throw new Error(
          "Preview session expired.",
        )
      }

      return mapStudioOverview(
        response.data,
      )
    },
  })


  /* =========================================
     05. Manual Dashboard Refresh
     ========================================= */

  function refresh() {

    if (
      canRead() &&
      !query.isFetching
    ) {
      void query.refetch()
    }
  }


  /* =========================================
     06. Dashboard Display State
     ========================================= */

  return {

    active,

    data:
      active &&
      query.isSuccess &&
      !query.isPlaceholderData
        ? query.data
        : undefined,

    isLoading:
      active && query.isLoading,

    isFetching:
      active && query.isFetching,

    isError:
      active && query.isError,

    refresh,
  }
}
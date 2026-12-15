import { useSyncExternalStore } from "react";

import {
  skipToken,
  useQuery,
} from "@tanstack/react-query";

import {
  costCentresApi,
} from "../../../services/costCentresApi";

import {
  hasActivePreviewSession,
  isPreviewEnabled,
  isCostCentresPreviewEnabled,
  isCostCentreEmployeePreviewEnabled,
  subscribePreviewSession,
} from "../../../services/previewSession";

import {
  mapCostCentresOverview,
  mapDepartmentEmployees,
} from "../costCentres.mapper";

import type {
  ReportingPeriod,
} from "../costCentres.types";

/* =========================================
   01. Query Options
   ========================================= */

export interface CostCentresQueryOptions {
  readonly enabled?: boolean;

  readonly cacheScope?: string;

  readonly isAdmin?: boolean;

  readonly allowLocalPreview?: boolean;
}

/* =========================================
   02. Cache Scope
   ========================================= */

function resolveCacheScope(
  options: CostCentresQueryOptions,
): string {
  return (
    options.cacheScope?.trim() ||
    "disabled"
  );
}

/* =========================================
   03. Reporting Period Validation
   ========================================= */

function isValidPeriod(
  period: ReportingPeriod,
): boolean {
  return (
    period === "D7" ||
    period === "D28" ||
    period === "D90"
  );
}

/* =========================================
   04. Department Identifier Validation
   ========================================= */

function isValidDepartmentId(
  departmentId: number | null,
): departmentId is number {
  return (
    departmentId !== null &&
    Number.isSafeInteger(departmentId) &&
    departmentId > 0
  );
}

/* =========================================
   05. Access Validation
   ========================================= */

function canAccessCostCentres(
  options: CostCentresQueryOptions,
  employeeAccess: boolean,
): boolean {
  const scope = resolveCacheScope(options);

  if (
    options.enabled !== true ||
    scope === "disabled"
  ) {
    return false;
  }

  if (isPreviewEnabled()) {
    if (
      options.allowLocalPreview !== true ||
      !hasActivePreviewSession(scope)
    ) {
      return false;
    }

    return employeeAccess
      ? isCostCentreEmployeePreviewEnabled()
      : isCostCentresPreviewEnabled();
  }

  return options.isAdmin === true;
}

/* =========================================
   06. Reactive Preview Session Validation
   ========================================= */

function useCostCentreAccess(
  options: CostCentresQueryOptions,
  employeeAccess: boolean,
): boolean {
  return useSyncExternalStore(
    subscribePreviewSession,

    () =>
      canAccessCostCentres(
        options,
        employeeAccess,
      ),

    () => false,
  );
}

/* =========================================
   07. Session-Specific Query Keys
   ========================================= */

export const costCentreQueryKeys =
  Object.freeze({
    overview: (
      scope: string,
      period: ReportingPeriod,
    ) =>
      [
        "analytics",
        scope,
        "cost-centres",
        "overview",
        period,
      ] as const,

    employees: (
      scope: string,
      departmentId: number | null,
      period: ReportingPeriod,
    ) =>
      [
        "analytics",
        scope,
        "cost-centres",
        "employees",
        departmentId,
        period,
      ] as const,
  });

/* =========================================
   08. Cost Centres Overview Hook
   ========================================= */

export function useCostCentresOverview(
  period: ReportingPeriod = "D90",
  options: CostCentresQueryOptions = {},
) {
  const accessAllowed =
    useCostCentreAccess(
      options,
      false,
    );

  const enabled =
    accessAllowed &&
    isValidPeriod(period);

  const scope = enabled
    ? resolveCacheScope(options)
    : "disabled";

  return useQuery({
    queryKey:
      costCentreQueryKeys.overview(
        scope,
        period,
      ),

    queryFn: enabled
      ? async ({ signal }) => {
          if (
            !canAccessCostCentres(
              options,
              false,
            )
          ) {
            throw new Error(
              "Cost Centres access is unavailable.",
            );
          }

          const response =
            await costCentresApi.getCostCentresOverview(
              period,
              { signal },
            );

          if (
            !canAccessCostCentres(
              options,
              false,
            )
          ) {
            throw new Error(
              "The analytics session has expired.",
            );
          }

          return mapCostCentresOverview(
            response.data,
          );
        }
      : skipToken,

    enabled,

    staleTime: 0,

    gcTime: 0,

    retry: false,

    retryOnMount: false,

    placeholderData: undefined,

    initialData: undefined,

    refetchOnMount: "always",

    refetchOnWindowFocus: false,

    refetchOnReconnect: false,

    refetchInterval: false,

    refetchIntervalInBackground: false,
  });
}

/* =========================================
   09. Department Employee Directory Hook

   Executes only when an authorized user
   selects a valid department.
   ========================================= */

export function useDepartmentEmployees(
  departmentId: number | null,
  period: ReportingPeriod = "D90",
  options: CostCentresQueryOptions = {},
) {
  const accessAllowed =
    useCostCentreAccess(
      options,
      true,
    );

  const enabled =
    accessAllowed &&
    isValidPeriod(period) &&
    isValidDepartmentId(departmentId);

  const scope = enabled
    ? resolveCacheScope(options)
    : "disabled";

  return useQuery({
    queryKey:
      costCentreQueryKeys.employees(
        scope,
        enabled ? departmentId : null,
        period,
      ),

    queryFn:
      enabled &&
      isValidDepartmentId(departmentId)
        ? async ({ signal }) => {
            if (
              !canAccessCostCentres(
                options,
                true,
              )
            ) {
              throw new Error(
                "Employee directory access is unavailable.",
              );
            }

            const response =
              await costCentresApi.getDepartmentEmployees(
                departmentId,
                period,
                { signal },
              );

            if (
              !canAccessCostCentres(
                options,
                true,
              )
            ) {
              throw new Error(
                "The employee preview session has expired.",
              );
            }

            return mapDepartmentEmployees(
              response.data,
            );
          }
        : skipToken,

    enabled,

    staleTime: 0,

    gcTime: 0,

    retry: false,

    retryOnMount: false,

    placeholderData: undefined,

    initialData: undefined,

    refetchOnMount: "always",

    refetchOnWindowFocus: false,

    refetchOnReconnect: false,

    refetchInterval: false,

    refetchIntervalInBackground: false,
  });
}

/* =========================================
   10. Public Access Status Hook
   ========================================= */

export function useCostCentresAccess(
  options: CostCentresQueryOptions,
) {
  const canViewOverview =
    useCostCentreAccess(
      options,
      false,
    );

  const canViewEmployees =
    useCostCentreAccess(
      options,
      true,
    );

  return {
    canViewOverview,

    canViewEmployees,

    previewMode: isPreviewEnabled(),
  };
}
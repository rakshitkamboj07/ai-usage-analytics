
import { useState } from "react";

import type { ReactNode } from "react";

import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  ApiClientError,
} from "../../services/apiClient";

/* =========================================
   AI Usage Pulse - Query Provider

   Central configuration for server-state
   management using TanStack Query.
   ========================================= */

/* =========================================
   SECTION 01 - Query Configuration
   ========================================= */

const QUERY_STALE_TIME_MS = 5 * 60 * 1000;

const QUERY_GC_TIME_MS = 10 * 60 * 1000;

const MAX_QUERY_RETRIES = 2;

const MAX_RETRY_DELAY_MS = 300_000;

/* =========================================
   SECTION 02 - Retry Policy

   Retry only explicitly classified
   transient API failures.

   Authentication, authorization, invalid
   responses and unavailable analytics
   release must not trigger retries.
   ========================================= */

function shouldRetryQuery(
  failureCount: number,
  error: unknown,
): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) {
    return false;
  }

  if (!(error instanceof ApiClientError)) {
    return false;
  }

  return error.retryable;
}

/* =========================================
   SECTION 03 - Retry Delay

   Respect normalized Retry-After metadata
   when available.

   Otherwise use bounded exponential
   backoff with jitter.
   ========================================= */

function getRetryDelay(
  attemptIndex: number,
  error: unknown,
): number {
  if (
    error instanceof ApiClientError &&
    error.retryAfterSeconds !== null
  ) {
    return Math.min(
      Math.max(
        error.retryAfterSeconds * 1000,
        1000,
      ),
      MAX_RETRY_DELAY_MS,
    );
  }

  const exponentialDelay = Math.min(
    1000 * 2 ** attemptIndex,
    30_000,
  );

  const jitter = Math.floor(
    Math.random() * 250,
  );

  return exponentialDelay + jitter;
}

/* =========================================
   SECTION 04 - Query Client Factory

   Analytics data remains in memory.

   No localStorage, sessionStorage or
   persistent query cache is configured.
   ========================================= */

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: QUERY_STALE_TIME_MS,

        gcTime: QUERY_GC_TIME_MS,

        retry: shouldRetryQuery,

        retryDelay: getRetryDelay,

        refetchOnWindowFocus: false,

        refetchOnReconnect: false,

        refetchOnMount: true,

        refetchInterval: false,

        networkMode: "online",

        throwOnError: false,
      },

      mutations: {
        retry: false,

        networkMode: "online",

        throwOnError: false,
      },
    },
  });
}

/* =========================================
   SECTION 05 - Provider Properties
   ========================================= */

interface QueryProviderProps {
  readonly children: ReactNode;
}

/* =========================================
   SECTION 06 - React Query Provider

   Keep one stable QueryClient instance
   throughout the provider lifecycle.
   ========================================= */

export function QueryProvider({
  children,
}: QueryProviderProps) {
  const [queryClient] = useState(
    createQueryClient,
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}

/* =========================================
   Security and Privacy Notes

   - Analytics cache is memory-only.
   - No persistent browser cache.
   - No background polling.
   - No retries for unauthorized requests.
   - No retries for invalid API responses.
   - No retries for blocked analytics release.
   - Mutations are not automatically retried.
   - Backend security remains authoritative.

   Authentication integration must cancel
   outstanding queries and clear cached
   analytics during logout and account
   switching.

   Query keys must be scoped to the
   authenticated identity before live
   analytics access is enabled.
   ========================================= */

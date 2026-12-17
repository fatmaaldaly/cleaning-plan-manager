import { QueryClient } from "@tanstack/react-query";
import { isRetryable } from "@/api/errors";

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failureCount, error) => isRetryable(error) && failureCount < 2,
        refetchOnWindowFocus: true,
      },
      mutations: { retry: false },
    },
  });
}

/** Query keys in one place, so mutations invalidate exactly what they change. */
export const queryKeys = {
  today: ["reports", "today"] as const,
  overdue: (from: string | undefined, to: string | undefined) => ["reports", "overdue", from ?? "", to ?? ""] as const,
  rooms: ["rooms"] as const,
  room: (id: string) => ["rooms", id] as const,
  staff: ["staff"] as const,
  scans: (filters: object, page: number) => ["scans", filters, page] as const,
  audit: ["audit", "verify"] as const,
};

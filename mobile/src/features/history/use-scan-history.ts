import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/api/endpoints";
import { useCurrentUser } from "@/auth/auth-provider";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;

/** The signed-in user's synced scans, newest first, loaded page by page. */
export function useScanHistory() {
  const user = useCurrentUser();
  return useInfiniteQuery({
    queryKey: queryKeys.history(user.id),
    queryFn: ({ pageParam }) => api.scanHistory(pageParam, PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

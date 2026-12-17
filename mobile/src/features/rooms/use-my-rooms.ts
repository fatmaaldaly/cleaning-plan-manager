import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/api/endpoints";
import { useCurrentUser } from "@/auth/auth-provider";
import { queryKeys } from "@/lib/query-keys";
import { loadCachedRooms, saveRooms } from "./rooms-cache";

/** Today's assigned rooms. Starts from the cached list so it works offline. */
export function useMyRooms() {
  const user = useCurrentUser();
  const [cached] = useState(() => loadCachedRooms(user.id));

  return useQuery({
    queryKey: queryKeys.myRooms(user.id),
    queryFn: async () => {
      const data = await api.myRooms();
      saveRooms(user.id, data);
      return data;
    },
    ...(cached === null ? {} : { initialData: cached.data, initialDataUpdatedAt: cached.savedAt }),
    refetchInterval: 60_000, // statuses change as windows open and close
  });
}

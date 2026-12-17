import NetInfo from "@react-native-community/netinfo";
import { focusManager, onlineManager, QueryClient } from "@tanstack/react-query";
import { AppState, Platform } from "react-native";
import { isPermanentError } from "@/api/errors";
import { isOnlineState } from "@/offline/network";

/** React Query, wired to React Native's network and app-state events. */
export function createQueryClient(): QueryClient {
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => setOnline(isOnlineState(state))),
  );

  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Retry network and server errors a couple of times, never 4xx.
        retry: (failureCount, error) => !isPermanentError(error) && failureCount < 2,
        // Keep showing the last data while offline instead of an error screen.
        networkMode: "offlineFirst",
      },
    },
  });
}

/** Refetch stale queries when the app returns to the foreground. */
export function subscribeAppFocus(): () => void {
  const subscription = AppState.addEventListener("change", (status) => {
    if (Platform.OS !== "web") focusManager.setFocused(status === "active");
  });
  return () => subscription.remove();
}

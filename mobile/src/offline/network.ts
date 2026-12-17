import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { useEffect, useState } from "react";

/**
 * Online = connected to a network whose internet access isn't known to be broken.
 * isInternetReachable is null while still being checked; treat that as online so a
 * slow check doesn't block syncing (a failed request just leaves scans queued).
 */
export function isOnlineState(state: NetInfoState): boolean {
  return state.isConnected === true && state.isInternetReachable !== false;
}

export function useIsOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => setOnline(isOnlineState(state)));
    return unsubscribe;
  }, []);
  return online;
}

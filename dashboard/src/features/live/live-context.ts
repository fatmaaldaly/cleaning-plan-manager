import { createContext, use } from "react";

/** disabled: no Supabase config; connecting/live/offline: state of the Realtime channel. */
export type LiveStatus = "disabled" | "connecting" | "live" | "offline";

export interface LiveState {
  status: LiveStatus;
  /** Scans that arrived through the live feed in the last few seconds, to highlight their rows. */
  freshScanIds: ReadonlySet<string>;
}

export const LiveContext = createContext<LiveState>({ status: "disabled", freshScanIds: new Set() });

export function useLive(): LiveState {
  return use(LiveContext);
}

import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@supabase/supabase-js";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { api } from "@/api/endpoints";
import { env } from "@/config/env";
import { queryKeys } from "@/lib/query-client";
import { LiveContext, type LiveStatus } from "./live-context";
import { describeScan, scanInsertSchema } from "./scan-event";

/** How long a scan that just arrived stays highlighted. */
const FRESH_MS = 8_000;

/**
 * Live scan feed (Supabase Realtime). Subscribes to new rows in `scans` with the admin's own
 * token, so Realtime applies the same RLS as the API. Each new scan refreshes the overview and
 * proof trail queries and shows a toast; nothing is written from here.
 */
export function LiveScansProvider({ accessToken, children }: { accessToken: string; children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<LiveStatus>(env.supabase === null ? "disabled" : "connecting");
  const [freshScanIds, setFreshScanIds] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    const config = env.supabase;
    if (config === null) return;

    const supabase = createClient(config.url, config.anonKey, {
      accessToken: () => Promise.resolve(accessToken),
    });
    const timers = new Set<ReturnType<typeof setTimeout>>();
    let cancelled = false;

    const channel = supabase
      .channel("scans-feed")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "scans" }, (payload) => {
        const parsed = scanInsertSchema.safeParse(payload.new);
        if (!parsed.success) return;
        const scan = parsed.data;

        void queryClient.invalidateQueries({ queryKey: ["scans"] });
        void queryClient.invalidateQueries({ queryKey: ["reports"] });

        // Name the room and the cleaner: from the cache, or one fetch of each list (cached after).
        void Promise.all([
          queryClient.ensureQueryData({ queryKey: queryKeys.rooms, queryFn: api.rooms }).catch(() => undefined),
          queryClient.ensureQueryData({ queryKey: queryKeys.staff, queryFn: api.staff }).catch(() => undefined),
        ]).then(([rooms, staff]) => {
          const message = describeScan(scan, rooms, staff, env.timeZone);
          toast.success(message.title, { description: message.description });
        });

        setFreshScanIds((current) => new Set(current).add(scan.id));
        const timer = setTimeout(() => {
          timers.delete(timer);
          setFreshScanIds((current) => {
            const next = new Set(current);
            next.delete(scan.id);
            return next;
          });
        }, FRESH_MS);
        timers.add(timer);
      });

    // The token must be on the socket before joining: without it Realtime checks RLS as an
    // anonymous user and every change arrives as "401 Unauthorized".
    void supabase.realtime
      .setAuth(accessToken)
      .then(() => {
        if (cancelled) return;
        channel.subscribe((state) => {
          if (state === "SUBSCRIBED") setStatus("live");
          else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED") setStatus("offline");
        });
      })
      .catch(() => setStatus("offline"));

    return () => {
      cancelled = true;
      for (const timer of timers) clearTimeout(timer);
      void supabase.removeChannel(channel);
      setStatus("connecting");
    };
  }, [accessToken, queryClient]);

  return <LiveContext value={{ status, freshScanIds }}>{children}</LiveContext>;
}

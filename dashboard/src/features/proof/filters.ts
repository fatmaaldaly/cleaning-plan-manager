import { addDays } from "@/lib/format";

export type ProofTab = "scans" | "overdue";

export interface ProofFilters {
  tab: ProofTab;
  roomId: string;
  userId: string;
  from: string;
  to: string;
  page: number;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Reads the proof trail filters from the URL, with a default range of the last 7 days. */
export function readProofFilters(params: URLSearchParams, today: string): ProofFilters {
  const to = DATE.test(params.get("to") ?? "") ? (params.get("to") as string) : today;
  const fromParam = params.get("from") ?? "";
  const from = DATE.test(fromParam) && fromParam <= to ? fromParam : addDays(to, -6);
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  return {
    tab: params.get("tab") === "overdue" ? "overdue" : "scans",
    roomId: params.get("roomId") ?? "",
    userId: params.get("userId") ?? "",
    from,
    to,
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

/** URL params for a set of filters, leaving out defaults to keep links short. */
export function writeProofFilters(filters: ProofFilters, today: string): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.tab !== "scans") params.set("tab", filters.tab);
  if (filters.roomId !== "") params.set("roomId", filters.roomId);
  if (filters.userId !== "") params.set("userId", filters.userId);
  if (filters.to !== today) params.set("to", filters.to);
  if (filters.from !== addDays(filters.to, -6)) params.set("from", filters.from);
  if (filters.page > 1) params.set("page", String(filters.page));
  return params;
}

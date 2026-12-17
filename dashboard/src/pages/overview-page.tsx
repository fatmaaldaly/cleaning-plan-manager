import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CircleAlert, CircleCheck, ClipboardCheck, PartyPopper, RotateCw, Users, CalendarX } from "lucide-react";
import { Link } from "react-router";
import { api } from "@/api/endpoints";
import type { TodayReport } from "@/api/schemas";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { TableSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state-views";
import { env } from "@/config/env";
import { KpiCard, KpiCardSkeleton, ProgressBar } from "@/features/overview/kpi-card";
import { RecentScans } from "@/features/overview/recent-scans";
import { formatLongDay, formatTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-client";

export function OverviewPage() {
  const today = useQuery({ queryKey: queryKeys.today, queryFn: api.today, refetchInterval: 60_000 });

  return (
    <>
      <PageHeader
        eyebrow={today.data === undefined ? "Today" : formatLongDay(today.data.date)}
        title="Overview"
        description={
          today.data === undefined
            ? "Today's cleanings across all rooms"
            : `Today's cleanings across all rooms · updated ${formatTime(new Date(today.dataUpdatedAt).toISOString(), env.timeZone)}, refreshes every minute`
        }
        actions={
          <Button
            variant="secondary"
            icon={RotateCw}
            loading={today.isFetching && !today.isPending}
            onClick={() => void today.refetch()}
          >
            Refresh
          </Button>
        }
      />

      {today.isError && today.data === undefined ? (
        <Card>
          <ErrorState error={today.error} onRetry={() => void today.refetch()} />
        </Card>
      ) : (
        <div className="space-y-6">
          <Kpis report={today.data} />
          <div className="grid gap-6 xl:grid-cols-[1fr_1.2fr]">
            <OverdueNow report={today.data} />
            <StaffOnDuty report={today.data} />
          </div>
          <RecentScans />
        </div>
      )}
    </>
  );
}

function Kpis({ report }: { report: TodayReport | undefined }) {
  if (report === undefined) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <KpiCardSkeleton key={index} />
        ))}
      </div>
    );
  }
  const { cleanings } = report;
  const activeNow = report.staffOnDuty.filter((person) => person.activeNow).length;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="Cleanings today"
        value={cleanings.done}
        suffix={`/ ${cleanings.expected}`}
        icon={ClipboardCheck}
        detail={`${cleanings.due} due now · ${cleanings.upcoming} later · ${report.scansToday} scans`}
      >
        <ProgressBar value={cleanings.expected === 0 ? 0 : cleanings.done / cleanings.expected} label="Cleanings done today" />
      </KpiCard>
      <KpiCard
        label="Overdue rooms"
        value={cleanings.overdue}
        icon={CircleAlert}
        tone="overdue"
        detail={cleanings.overdue === 0 ? "Nothing overdue right now" : "Window closed without a scan"}
      />
      <KpiCard
        label="Missed cleanings"
        value={report.missedLast7Days}
        suffix="last 7 days"
        icon={CalendarX}
        tone="due"
        detail={
          <Link to="/proof?tab=overdue" className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
            View overdue report <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      />
      <KpiCard
        label="Staff on duty"
        value={report.staffOnDuty.length}
        icon={Users}
        tone="info"
        detail={`${activeNow} with a window open right now`}
      />
    </div>
  );
}

function OverdueNow({ report }: { report: TodayReport | undefined }) {
  return (
    <Card>
      <CardHeader
        title="Overdue right now"
        description="Rooms whose window closed today without a scan"
        actions={
          report === undefined || report.overdueNow.length === 0 ? undefined : (
            <Badge tone="overdue">{report.overdueNow.length}</Badge>
          )
        }
      />
      {report === undefined ? (
        <TableSkeleton rows={3} columns={3} />
      ) : report.overdueNow.length === 0 ? (
        <EmptyState icon={PartyPopper} title="All caught up" description="No room is overdue at the moment." />
      ) : (
        <ul className="divide-y divide-line">
          {report.overdueNow.map((item) => (
            <li key={item.scheduleId} className="flex items-center gap-3 px-5 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-overdue-soft text-sm font-bold text-overdue">
                {item.room.floor}
              </span>
              <div className="min-w-0 flex-1">
                <Link to={`/rooms/${item.room.id}`} className="block truncate text-sm font-medium text-fg hover:underline">
                  {item.room.name}
                </Link>
                <div className="truncate text-xs text-fg-muted">
                  {item.assignee.name} · window {item.window.start}–{item.window.end}
                </div>
              </div>
              <Badge tone="overdue" icon={CircleAlert}>
                Overdue
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function StaffOnDuty({ report }: { report: TodayReport | undefined }) {
  return (
    <Card>
      <CardHeader title="Staff on duty" description="Everyone with a cleaning scheduled today" />
      {report === undefined ? (
        <TableSkeleton rows={4} columns={4} />
      ) : report.staffOnDuty.length === 0 ? (
        <EmptyState icon={Users} title="No one scheduled today" description="Assign staff to rooms on the Rooms page." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs font-semibold tracking-wide text-fg-muted uppercase">
                <th scope="col" className="px-5 py-2.5">Staff</th>
                <th scope="col" className="px-3 py-2.5">Progress</th>
                <th scope="col" className="px-3 py-2.5 text-right">Due</th>
                <th scope="col" className="px-5 py-2.5 text-right">Overdue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {report.staffOnDuty.map((person) => (
                <tr key={person.id}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={person.name} />
                      <div>
                        <div className="font-medium text-fg">{person.name}</div>
                        {person.activeNow ? (
                          <div className="flex items-center gap-1 text-xs text-done">
                            <span className="size-1.5 rounded-full bg-done" aria-hidden /> Window open now
                          </div>
                        ) : (
                          <div className="text-xs text-fg-muted">No open window</div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full bg-done"
                          style={{ width: `${person.assigned === 0 ? 0 : (person.done / person.assigned) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs text-fg-muted tabular-nums">
                        {person.done}/{person.assigned}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{person.due}</td>
                  <td className="px-5 py-3 text-right">
                    {person.overdue > 0 ? (
                      <Badge tone="overdue">{person.overdue}</Badge>
                    ) : (
                      <CircleCheck className="ml-auto size-4 text-done" aria-label="None overdue" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="border-t border-line px-5 py-2.5 text-xs text-fg-muted">
        Times are in {env.timeZone.replace("_", " ")}
      </div>
    </Card>
  );
}

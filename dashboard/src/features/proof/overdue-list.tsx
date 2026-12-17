import { PartyPopper } from "lucide-react";
import { Link } from "react-router";
import type { OverdueReport } from "@/api/schemas";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/state-views";
import { formatDay, frequencyLabel } from "@/lib/format";

/** Overdue and missed cleanings, one row per schedule with the days it was not done. */
export function OverdueList({ report, roomId, userId }: { report: OverdueReport; roomId: string; userId: string }) {
  const schedules = report.schedules.filter(
    (schedule) => (roomId === "" || schedule.room.id === roomId) && (userId === "" || schedule.assignee.id === userId),
  );

  if (schedules.length === 0) {
    return (
      <EmptyState
        icon={PartyPopper}
        title="No missed cleanings"
        description={`Every scheduled cleaning between ${formatDay(report.from)} and ${formatDay(report.to)} was done or is still open.`}
      />
    );
  }

  return (
    <ul className="divide-y divide-line">
      {schedules.map((schedule) => (
        <li key={schedule.scheduleId} className="flex flex-wrap items-start gap-4 px-5 py-4">
          <div className="flex min-w-56 flex-1 items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-overdue-soft text-sm font-bold text-overdue">
              {schedule.room.floor}
            </span>
            <div className="min-w-0">
              <Link to={`/rooms/${schedule.room.id}`} className="font-medium text-fg hover:underline">
                {schedule.room.name}
              </Link>
              <div className="mt-0.5 flex items-center gap-1.5 text-sm text-fg-muted">
                <Avatar name={schedule.assignee.name} className="size-5 text-[10px]" />
                {schedule.assignee.name} · {frequencyLabel(schedule.frequency, null)} ·{" "}
                <span className="tabular-nums">
                  {schedule.window.start}–{schedule.window.end}
                </span>
              </div>
            </div>
          </div>
          <ul className="flex flex-wrap gap-2" aria-label="Missed days">
            {schedule.occurrences.map((occurrence) => (
              <li
                key={occurrence.date}
                className="flex items-center gap-2 rounded-lg border border-line bg-surface-muted/50 px-2.5 py-1.5 text-sm"
              >
                <span className="font-medium text-fg tabular-nums">{formatDay(occurrence.date)}</span>
                <StatusBadge status={occurrence.status} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

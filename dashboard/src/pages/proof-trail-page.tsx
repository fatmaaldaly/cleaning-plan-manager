import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CalendarX, ScanLine, X } from "lucide-react";
import { useSearchParams } from "react-router";
import { api } from "@/api/endpoints";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectField, TextField } from "@/components/ui/form-controls";
import { PageHeader } from "@/components/ui/page-header";
import { LiveIndicator } from "@/features/live/live-indicator";
import { Segmented } from "@/components/ui/segmented";
import { TableSkeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/state-views";
import { env } from "@/config/env";
import { AuditResult, VerifyAuditButton } from "@/features/proof/audit-check";
import { useVerifyAudit } from "@/features/proof/use-verify-audit";
import { ExportButtons } from "@/features/proof/export-menu";
import { readProofFilters, writeProofFilters, type ProofFilters, type ProofTab } from "@/features/proof/filters";
import { OverdueList } from "@/features/proof/overdue-list";
import { ScansTable } from "@/features/proof/scans-table";
import { useRooms, useStaff } from "@/features/rooms/use-rooms";
import { addDays, todayIn } from "@/lib/format";
import { queryKeys } from "@/lib/query-client";

export function ProofTrailPage() {
  const [params, setParams] = useSearchParams();
  const today = todayIn(env.timeZone);
  const filters = readProofFilters(params, today);
  const update = (patch: Partial<ProofFilters>) =>
    setParams(writeProofFilters({ ...filters, page: 1, ...patch }, today), { replace: true });

  const rooms = useRooms();
  const staff = useStaff();
  const verify = useVerifyAudit();

  const scanFilters = {
    roomId: filters.roomId || undefined,
    userId: filters.userId || undefined,
    from: filters.from,
    to: filters.to,
  };
  const scans = useQuery({
    queryKey: queryKeys.scans(scanFilters, filters.page),
    queryFn: () => api.scans(scanFilters, filters.page),
    placeholderData: keepPreviousData,
    enabled: filters.tab === "scans",
  });
  const overdue = useQuery({
    queryKey: queryKeys.overdue(filters.from, filters.to),
    queryFn: () => api.overdue({ from: filters.from, to: filters.to }),
    enabled: filters.tab === "overdue",
  });

  const roomOptions = (rooms.data ?? [])
    .slice()
    .sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name))
    .map((room) => ({ value: room.id, label: `${room.name} · Floor ${room.floor}${room.isActive ? "" : " (inactive)"}` }));
  const staffOptions = (staff.data ?? []).map((person) => ({ value: person.id, label: person.name }));
  const selectedRoom = rooms.data?.find((room) => room.id === filters.roomId) ?? null;

  const filtered = filters.roomId !== "" || filters.userId !== "" || filters.to !== today || filters.from !== addDays(today, -6);
  const resetFilters = () => setParams(writeProofFilters({ ...readProofFilters(new URLSearchParams(), today), tab: filters.tab }, today), { replace: true });

  return (
    <>
      <PageHeader
        title="Proof trail"
        description="Every cleaning recorded by a QR scan, sealed in a tamper-evident audit log."
        actions={
          <>
            <LiveIndicator />
            <VerifyAuditButton onVerify={() => verify.mutate()} loading={verify.isPending} />
          </>
        }
      />

      {verify.data === undefined ? null : (
        <div className="mb-6">
          <AuditResult result={verify.data} />
        </div>
      )}

      <Card>
        <div className="space-y-4 border-b border-line px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented<ProofTab>
              label="View"
              value={filters.tab}
              onChange={(tab) => update({ tab })}
              options={[
                { value: "scans", label: "Scans", icon: ScanLine },
                { value: "overdue", label: "Overdue & missed", icon: CalendarX },
              ]}
            />
            <ExportButtons roomId={filters.roomId} roomName={selectedRoom?.name ?? null} from={filters.from} to={filters.to} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_0.8fr_0.8fr_auto] xl:items-end">
            <SelectField
              label="Room"
              value={filters.roomId}
              onChange={(event) => update({ roomId: event.target.value })}
              options={roomOptions}
              placeholder={rooms.isPending ? "Loading rooms…" : "All rooms"}
            />
            <SelectField
              label="Staff"
              value={filters.userId}
              onChange={(event) => update({ userId: event.target.value })}
              options={staffOptions}
              placeholder={staff.isPending ? "Loading staff…" : "All staff"}
            />
            <TextField
              label="From"
              type="date"
              value={filters.from}
              max={filters.to}
              onChange={(event) => {
                if (event.target.value !== "") update({ from: event.target.value });
              }}
            />
            <TextField
              label="To"
              type="date"
              value={filters.to}
              min={filters.from}
              max={today}
              onChange={(event) => {
                if (event.target.value !== "") update({ to: event.target.value });
              }}
            />
            {filtered ? (
              <Button variant="ghost" icon={X} onClick={resetFilters} className="justify-self-start">
                Reset filters
              </Button>
            ) : null}
          </div>
        </div>

        {filters.tab === "scans" ? (
          scans.isPending ? (
            <TableSkeleton rows={8} columns={6} plate />
          ) : scans.isError ? (
            <ErrorState error={scans.error} onRetry={() => void scans.refetch()} />
          ) : (
            <div className={scans.isPlaceholderData ? "opacity-60 transition-opacity" : "transition-opacity"}>
              <ScansTable
                data={scans.data}
                onPage={(page) => update({ page })}
                filtered={filtered}
                onClearFilters={resetFilters}
              />
            </div>
          )
        ) : overdue.isPending ? (
          <TableSkeleton rows={5} columns={2} plate />
        ) : overdue.isError ? (
          <ErrorState error={overdue.error} onRetry={() => void overdue.refetch()} />
        ) : (
          <OverdueList report={overdue.data} roomId={filters.roomId} userId={filters.userId} />
        )}
      </Card>
    </>
  );
}

import {
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  Download,
  Pencil,
  Power,
  Printer,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { ApiError } from "@/api/errors";
import type { Room, Schedule } from "@/api/schemas";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/styles";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { PageHeader } from "@/components/ui/page-header";
import { FloorPlate } from "@/components/ui/room-plate";
import { Skeleton, TableSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state-views";
import { RoomDialog } from "@/features/rooms/room-dialog";
import { QrSign } from "@/features/rooms/qr-sign";
import { ScheduleDialog } from "@/features/rooms/schedule-dialog";
import { useRoom, useToggleSchedule, useUpdateRoom } from "@/features/rooms/use-rooms";
import { frequencyLabel } from "@/lib/format";
import { roomQrDataUrl } from "@/lib/qr";

export function RoomDetailPage() {
  const { id = "" } = useParams();
  const room = useRoom(id);

  const back = (
    <Link to="/rooms" className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-fg-muted hover:text-fg">
      <ArrowLeft className="size-4" aria-hidden /> All rooms
    </Link>
  );

  if (room.isPending) {
    return (
      <>
        {back}
        <div className="mb-2 flex items-center gap-3">
          <Skeleton className="size-10 rounded-plate" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="mb-6 h-4 w-40" />
        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <Card>
            <TableSkeleton rows={3} columns={4} />
          </Card>
          <Card className="p-5">
            <Skeleton className="aspect-square w-full rounded-lg" />
          </Card>
        </div>
      </>
    );
  }

  if (room.isError) {
    const notFound = room.error instanceof ApiError && room.error.statusCode === 404;
    return (
      <>
        {back}
        <Card>
          {notFound ? (
            <EmptyState icon={CalendarClock} title="Room not found" description="It may have been removed, or the link is wrong." />
          ) : (
            <ErrorState error={room.error} onRetry={() => void room.refetch()} />
          )}
        </Card>
      </>
    );
  }

  return (
    <>
      {back}
      <RoomDetail room={room.data} />
    </>
  );
}

function RoomDetail({ room }: { room: Room }) {
  const [editing, setEditing] = useState(false);
  const [confirmToggle, setConfirmToggle] = useState(false);
  const updateRoom = useUpdateRoom((updated) =>
    updated.isActive === room.isActive ? `${updated.name} saved` : updated.isActive ? `${updated.name} reactivated` : `${updated.name} deactivated`,
  );

  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <FloorPlate floor={room.floor} />
            {room.name}
            {room.isActive ? <Badge tone="done">Active</Badge> : <Badge tone="neutral">Inactive</Badge>}
          </span>
        }
        description="Schedules decide when this room must be scanned and by whom."
        actions={
          <>
            <Link to={`/proof?roomId=${room.id}`} className={buttonClasses("secondary")}>
              <ShieldCheck className="size-4" aria-hidden /> Proof trail
            </Link>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant={room.isActive ? "danger" : "secondary"} icon={Power} onClick={() => setConfirmToggle(true)}>
              {room.isActive ? "Deactivate" : "Reactivate"}
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
        <SchedulesCard room={room} />
        <QrCard room={room} />
      </div>

      {editing ? (
        <RoomDialog
          room={room}
          onClose={() => setEditing(false)}
          onSave={(values) => updateRoom.mutateAsync({ id: room.id, update: values })}
        />
      ) : null}

      <ConfirmDialog
        open={confirmToggle}
        onClose={() => setConfirmToggle(false)}
        title={room.isActive ? `Deactivate ${room.name}?` : `Reactivate ${room.name}?`}
        description={
          room.isActive
            ? "Its QR code stops being accepted and it disappears from staff lists. Past cleanings stay in the proof trail. You can reactivate it later."
            : "Its QR code is accepted again and its active schedules apply from now on."
        }
        confirmLabel={room.isActive ? "Deactivate room" : "Reactivate room"}
        variant={room.isActive ? "danger" : "primary"}
        loading={updateRoom.isPending}
        onConfirm={() =>
          updateRoom.mutate({ id: room.id, update: { isActive: !room.isActive } }, { onSettled: () => setConfirmToggle(false) })
        }
      />
    </>
  );
}

function SchedulesCard({ room }: { room: Room }) {
  const [dialog, setDialog] = useState<{ schedule?: Schedule } | null>(null);
  const [toggling, setToggling] = useState<Schedule | null>(null);
  const toggle = useToggleSchedule();

  const schedules = [...room.schedules].sort(
    (a, b) => Number(b.isActive) - Number(a.isActive) || a.windowStart.localeCompare(b.windowStart),
  );

  return (
    <Card>
      <CardHeader
        title="Cleaning schedules"
        description={`${room.schedules.filter((schedule) => schedule.isActive).length} active`}
        actions={
          <Button size="sm" icon={CalendarPlus} onClick={() => setDialog({})}>
            Add schedule
          </Button>
        }
      />
      {schedules.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No schedules yet"
          description="Add a schedule to assign this room to a staff member and set its cleaning window."
          action={
            <Button icon={CalendarPlus} onClick={() => setDialog({})}>
              Add schedule
            </Button>
          }
        />
      ) : (
        <ul className="list-enter divide-y divide-line">
          {schedules.map((schedule) => (
            <li key={schedule.id} className={schedule.isActive ? "px-5 py-4" : "px-5 py-4 opacity-60"}>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={schedule.assignee.name} className="size-9" />
                  <div className="min-w-0">
                    <div className="truncate font-bold text-fg">{schedule.assignee.name}</div>
                    <div className="text-sm text-fg-muted">
                      {frequencyLabel(schedule.frequency, schedule.weekday)},{" "}
                      <span className="tabular-nums">
                        {schedule.windowStart}–{schedule.windowEnd}
                      </span>
                    </div>
                  </div>
                </div>
                {schedule.isActive ? null : <Badge tone="neutral">Inactive</Badge>}
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setDialog({ schedule })}>
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" icon={Power} onClick={() => setToggling(schedule)}>
                    {schedule.isActive ? "Deactivate" : "Reactivate"}
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialog === null ? null : (
        <ScheduleDialog roomId={room.id} roomName={room.name} schedule={dialog.schedule} onClose={() => setDialog(null)} />
      )}

      <ConfirmDialog
        open={toggling !== null}
        onClose={() => setToggling(null)}
        title={toggling?.isActive === true ? "Deactivate this schedule?" : "Reactivate this schedule?"}
        description={
          toggling?.isActive === true
            ? `${toggling.assignee.name} will no longer be expected to clean ${room.name} at ${toggling.windowStart}. Past cleanings stay in the proof trail.`
            : "The schedule applies again from today."
        }
        confirmLabel={toggling?.isActive === true ? "Deactivate" : "Reactivate"}
        variant={toggling?.isActive === true ? "danger" : "primary"}
        loading={toggle.isPending}
        onConfirm={() => {
          if (toggling === null) return;
          toggle.mutate({ id: toggling.id, isActive: !toggling.isActive }, { onSettled: () => setToggling(null) });
        }}
      />
    </Card>
  );
}

function QrCard({ room }: { room: Room }) {
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const regenerate = useUpdateRoom((updated) => `New QR code issued for ${updated.name}`);

  const download = async () => {
    try {
      const url = await roomQrDataUrl(room.id, room.qrToken, 1024);
      const link = document.createElement("a");
      link.href = url;
      link.download = `qr-${room.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
      link.click();
      toast.success(`QR code for ${room.name} downloaded`);
    } catch {
      toast.error("Couldn't create the image");
    }
  };

  return (
    <Card>
      <CardHeader title="Room QR code" description="Staff scan it on entry to record a cleaning." />
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start xl:flex-col xl:items-stretch">
        <QrSign room={room} className="mx-auto w-full max-w-64 shrink-0 sm:mx-0 sm:w-56 xl:w-full xl:max-w-none" />
        <div className="min-w-0 flex-1">
          <p className="hidden text-sm text-fg-muted sm:block xl:hidden">
            Print the code and fix it at the room&apos;s entrance. Issuing a new code makes the printed one stop working.
          </p>
          {room.isActive ? null : (
            <p className="mt-3 rounded-lg bg-due-soft px-3 py-2 text-xs text-due xl:mt-0">
              This room is inactive, so its code isn&apos;t accepted right now.
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link to={`/rooms/print?ids=${room.id}`} className={buttonClasses("secondary", "sm")}>
              <Printer className="size-4" aria-hidden /> Print
            </Link>
            <Button size="sm" variant="secondary" icon={Download} onClick={() => void download()}>
              PNG
            </Button>
          </div>
          <Button size="sm" variant="ghost" icon={RefreshCw} className="mt-2 w-full" onClick={() => setConfirmRegenerate(true)}>
            Issue a new code
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmRegenerate}
        onClose={() => setConfirmRegenerate(false)}
        title="Issue a new QR code?"
        description="The printed code stops working immediately. Print and put up the new one before staff's next cleaning. Use this if a code was copied or photographed."
        confirmLabel="Issue new code"
        loading={regenerate.isPending}
        onConfirm={() =>
          regenerate.mutate(
            { id: room.id, update: { regenerateQrToken: true } },
            { onSettled: () => setConfirmRegenerate(false) },
          )
        }
      />
    </Card>
  );
}

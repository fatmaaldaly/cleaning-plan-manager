import { ChevronRight, DoorOpen, Plus, Printer, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Room } from "@/api/schemas";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/styles";
import { Card } from "@/components/ui/card";
import { controlClasses } from "@/components/ui/styles";
import { PageHeader } from "@/components/ui/page-header";
import { Segmented } from "@/components/ui/segmented";
import { TableSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state-views";
import { RoomDialog } from "@/features/rooms/room-dialog";
import { useCreateRoom, useRooms } from "@/features/rooms/use-rooms";
import { cn } from "@/lib/cn";

type StatusFilter = "active" | "inactive" | "all";

export function RoomsPage() {
  const rooms = useRooms();
  const createRoom = useCreateRoom();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [floor, setFloor] = useState("all");
  const [status, setStatus] = useState<StatusFilter>("active");
  const [creating, setCreating] = useState(false);

  const all = useMemo(() => rooms.data ?? [], [rooms.data]);
  const floors = useMemo(() => [...new Set(all.map((room) => room.floor))].sort((a, b) => a - b), [all]);
  const query = search.trim().toLowerCase();
  const visible = all
    .filter(
      (room) =>
        (floor === "all" || String(room.floor) === floor) &&
        (status === "all" || room.isActive === (status === "active")) &&
        (query === "" || room.name.toLowerCase().includes(query)),
    )
    .sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name));

  const activeCount = all.filter((room) => room.isActive).length;
  const filtersActive = query !== "" || floor !== "all" || status !== "active";
  const clearFilters = () => {
    setSearch("");
    setFloor("all");
    setStatus("active");
  };

  return (
    <>
      <PageHeader
        title="Rooms & schedules"
        description="Create rooms, print their QR codes and assign cleaning schedules to staff."
        actions={
          <>
            <Link to="/rooms/print" className={buttonClasses("secondary")}>
              <Printer className="size-4" aria-hidden /> Print QR codes
            </Link>
            <Button icon={Plus} onClick={() => setCreating(true)}>
              New room
            </Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
          <div className="relative order-1 w-full min-w-48 sm:w-auto sm:flex-1 xl:w-64 xl:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search rooms"
              aria-label="Search rooms"
              className={cn(controlClasses, "pl-9")}
            />
          </div>
          {floors.length > 1 ? (
            <Segmented
              label="Floor"
              className="order-3 xl:order-2"
              value={floor}
              onChange={setFloor}
              options={[
                { value: "all", label: "All floors" },
                ...floors.map((value) => ({ value: String(value), label: `Floor ${value}` })),
              ]}
            />
          ) : null}
          <Segmented
            label="Status"
            value={status}
            onChange={setStatus}
            className="order-2 xl:order-3 xl:ml-auto"
            options={[
              { value: "active", label: "Active", count: rooms.isSuccess ? activeCount : undefined },
              { value: "inactive", label: "Inactive", count: rooms.isSuccess ? all.length - activeCount : undefined },
              { value: "all", label: "All" },
            ]}
          />
        </div>

        {rooms.isPending ? (
          <TableSkeleton rows={8} columns={5} />
        ) : rooms.isError ? (
          <ErrorState error={rooms.error} onRetry={() => void rooms.refetch()} />
        ) : all.length === 0 ? (
          <EmptyState
            icon={DoorOpen}
            title="No rooms yet"
            description="Create your first room to generate its QR code and schedule cleanings."
            action={
              <Button icon={Plus} onClick={() => setCreating(true)}>
                New room
              </Button>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching rooms"
            description="Try a different search or filter."
            action={
              filtersActive ? (
                <Button variant="secondary" icon={X} onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <RoomsTable rooms={visible} />
        )}
      </Card>

      {creating ? (
        <RoomDialog
          onClose={() => setCreating(false)}
          onSave={async (values) => {
            const room = await createRoom.mutateAsync(values);
            void navigate(`/rooms/${room.id}`);
          }}
        />
      ) : null}
    </>
  );
}

function RoomsTable({ rooms }: { rooms: Room[] }) {
  const navigate = useNavigate();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs font-semibold tracking-wide text-fg-muted uppercase">
            <th scope="col" className="px-5 py-3">Room</th>
            <th scope="col" className="px-3 py-3">Floor</th>
            <th scope="col" className="px-3 py-3">Schedules</th>
            <th scope="col" className="px-3 py-3">Assigned staff</th>
            <th scope="col" className="px-3 py-3">Status</th>
            <th scope="col" className="w-10 px-5 py-3">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rooms.map((room) => {
            const active = room.schedules.filter((schedule) => schedule.isActive);
            const staff = [...new Map(active.map((schedule) => [schedule.assignee.id, schedule.assignee])).values()];
            return (
              <tr
                key={room.id}
                onClick={() => void navigate(`/rooms/${room.id}`)}
                className="cursor-pointer transition-colors hover:bg-surface-muted/60"
              >
                <td className="px-5 py-3">
                  <Link
                    to={`/rooms/${room.id}`}
                    onClick={(event) => event.stopPropagation()}
                    className="font-medium text-fg hover:underline"
                  >
                    {room.name}
                  </Link>
                </td>
                <td className="px-3 py-3 text-fg-muted tabular-nums">{room.floor}</td>
                <td className="px-3 py-3 text-fg-muted">
                  {active.length === 0 ? (
                    <Badge tone="due">No schedule</Badge>
                  ) : (
                    `${active.length} active`
                  )}
                </td>
                <td className="px-3 py-3">
                  {staff.length === 0 ? (
                    <span className="text-fg-muted">–</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-1.5">
                        {staff.slice(0, 3).map((person) => (
                          <Avatar key={person.id} name={person.name} className="size-7 text-[10px] ring-2 ring-surface" />
                        ))}
                      </div>
                      <span className="truncate text-fg-muted">{staff.map((person) => person.name).join(", ")}</span>
                    </div>
                  )}
                </td>
                <td className="px-3 py-3">
                  {room.isActive ? <Badge tone="done">Active</Badge> : <Badge tone="neutral">Inactive</Badge>}
                </td>
                <td className="px-5 py-3 text-fg-muted">
                  <ChevronRight className="size-4" aria-hidden />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

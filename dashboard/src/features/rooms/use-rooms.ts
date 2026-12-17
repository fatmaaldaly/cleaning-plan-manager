import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, type RoomInput, type RoomUpdate, type ScheduleInput, type ScheduleUpdate } from "@/api/endpoints";
import { errorMessage } from "@/api/errors";
import type { Room } from "@/api/schemas";
import { queryKeys } from "@/lib/query-client";

export function useRooms() {
  return useQuery({ queryKey: queryKeys.rooms, queryFn: api.rooms });
}

export function useRoom(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: queryKeys.room(id),
    queryFn: () => api.room(id),
    // Show the row from the rooms list instantly, then refresh it.
    initialData: () => queryClient.getQueryData<Room[]>(queryKeys.rooms)?.find((room) => room.id === id),
    initialDataUpdatedAt: () => queryClient.getQueryState(queryKeys.rooms)?.dataUpdatedAt,
  });
}

export function useStaff() {
  return useQuery({ queryKey: queryKeys.staff, queryFn: api.staff, staleTime: 5 * 60_000 });
}

/** After any room or schedule change: refresh rooms and today's numbers. */
function useInvalidateRooms() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.rooms }),
      queryClient.invalidateQueries({ queryKey: queryKeys.today }),
    ]);
}

export function useCreateRoom() {
  const invalidate = useInvalidateRooms();
  return useMutation({
    mutationFn: (input: RoomInput) => api.createRoom(input),
    onSuccess: async (room) => {
      await invalidate();
      toast.success(`${room.name} created`, { description: "Its QR code is ready to print." });
    },
  });
}

export function useUpdateRoom(successMessage: (room: Room) => string) {
  const invalidate = useInvalidateRooms();
  return useMutation({
    mutationFn: ({ id, update }: { id: string; update: RoomUpdate }) => api.updateRoom(id, update),
    onSuccess: async (room) => {
      await invalidate();
      toast.success(successMessage(room));
    },
    onError: (error) => toast.error("Couldn't update the room", { description: errorMessage(error) }),
  });
}

export function useSaveSchedule() {
  const invalidate = useInvalidateRooms();
  return useMutation({
    mutationFn: (
      args: { mode: "create"; roomId: string; input: ScheduleInput } | { mode: "update"; id: string; update: ScheduleUpdate },
    ) => (args.mode === "create" ? api.createSchedule(args.roomId, args.input) : api.updateSchedule(args.id, args.update)),
    onSuccess: async (_schedule, args) => {
      await invalidate();
      toast.success(args.mode === "create" ? "Schedule added" : "Schedule updated");
    },
  });
}

export function useToggleSchedule() {
  const invalidate = useInvalidateRooms();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.updateSchedule(id, { isActive }),
    onSuccess: async (schedule) => {
      await invalidate();
      toast.success(schedule.isActive ? "Schedule reactivated" : "Schedule deactivated", {
        description: schedule.isActive ? undefined : "Past cleanings stay in the proof trail.",
      });
    },
    onError: (error) => toast.error("Couldn't change the schedule", { description: errorMessage(error) }),
  });
}

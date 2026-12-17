import { useState } from "react";
import { errorMessage } from "@/api/errors";
import type { Frequency, Schedule } from "@/api/schemas";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SelectField, TextField } from "@/components/ui/form-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { FREQUENCY_LABELS, WEEKDAYS } from "@/lib/format";
import { scheduleFormErrors, scheduleFormSchema, type ScheduleFormErrors } from "./schedule-form";
import { useSaveSchedule, useStaff } from "./use-rooms";

const FREQUENCY_OPTIONS = (Object.keys(FREQUENCY_LABELS) as Frequency[]).map((value) => ({
  value,
  label: FREQUENCY_LABELS[value],
}));
const WEEKDAY_OPTIONS = WEEKDAYS.map((label, index) => ({ value: String(index + 1), label }));

/** Add a schedule to a room, or edit one. Mount it only while open. */
export function ScheduleDialog({
  roomId,
  roomName,
  schedule,
  onClose,
}: {
  roomId: string;
  roomName: string;
  schedule?: Schedule;
  onClose: () => void;
}) {
  const staff = useStaff();
  const save = useSaveSchedule();

  const [assignedTo, setAssignedTo] = useState(schedule?.assignee.id ?? "");
  const [frequency, setFrequency] = useState<Frequency>(schedule?.frequency ?? "daily");
  const [weekday, setWeekday] = useState(schedule?.weekday === null || schedule === undefined ? "" : String(schedule.weekday));
  const [windowStart, setWindowStart] = useState(schedule?.windowStart ?? "08:00");
  const [windowEnd, setWindowEnd] = useState(schedule?.windowEnd ?? "10:00");
  const [errors, setErrors] = useState<ScheduleFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    const parsed = scheduleFormSchema.safeParse({
      assignedTo,
      frequency,
      weekday: weekday === "" ? null : Number(weekday),
      windowStart,
      windowEnd,
    });
    if (!parsed.success) {
      setErrors(scheduleFormErrors(parsed.error));
      return;
    }
    setErrors({});
    setFormError(null);
    try {
      await save.mutateAsync(
        schedule === undefined
          ? { mode: "create", roomId, input: parsed.data }
          : { mode: "update", id: schedule.id, update: parsed.data },
      );
      onClose();
    } catch (error) {
      setFormError(errorMessage(error));
    }
  };

  // Keep a deactivated or re-roled assignee selectable when editing.
  const staffOptions = (staff.data ?? []).map((person) => ({ value: person.id, label: person.name }));
  if (schedule !== undefined && !staffOptions.some((option) => option.value === schedule.assignee.id)) {
    staffOptions.unshift({ value: schedule.assignee.id, label: schedule.assignee.name });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={schedule === undefined ? "Add schedule" : "Edit schedule"}
      description={`When ${roomName} must be cleaned, and by whom.`}
      onSubmit={() => void submit()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending} disabled={staff.isPending}>
            {schedule === undefined ? "Add schedule" : "Save changes"}
          </Button>
        </>
      }
    >
      {formError === null ? null : (
        <p role="alert" className="rounded-lg bg-overdue-soft px-3 py-2 text-sm text-overdue">
          {formError}
        </p>
      )}

      {staff.isPending ? (
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      ) : staff.isError ? (
        <p role="alert" className="rounded-lg bg-overdue-soft px-3 py-2 text-sm text-overdue">
          Couldn&apos;t load staff: {errorMessage(staff.error)}
        </p>
      ) : (
        <SelectField
          label="Assigned to"
          value={assignedTo}
          onChange={(event) => setAssignedTo(event.target.value)}
          options={staffOptions}
          placeholder="Choose a staff member"
          error={errors.assignedTo}
          hint={staffOptions.length === 0 ? "No staff accounts yet: staff register in the mobile app." : undefined}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Frequency"
          value={frequency}
          onChange={(event) => setFrequency(event.target.value as Frequency)}
          options={FREQUENCY_OPTIONS}
          error={errors.frequency}
        />
        {frequency === "weekly" ? (
          <SelectField
            label="Day of the week"
            value={weekday}
            onChange={(event) => setWeekday(event.target.value)}
            options={WEEKDAY_OPTIONS}
            placeholder="Choose a day"
            error={errors.weekday}
          />
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Window starts"
          type="time"
          value={windowStart}
          onChange={(event) => setWindowStart(event.target.value)}
          error={errors.windowStart}
        />
        <TextField
          label="Window ends"
          type="time"
          value={windowEnd}
          onChange={(event) => setWindowEnd(event.target.value)}
          error={errors.windowEnd}
        />
      </div>
      <p className="text-xs text-fg-muted">
        The room must be scanned inside this window. After it closes without a scan, the cleaning shows as overdue.
      </p>
    </Dialog>
  );
}

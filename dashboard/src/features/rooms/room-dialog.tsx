import { useState } from "react";
import { errorMessage } from "@/api/errors";
import type { Room } from "@/api/schemas";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/form-controls";
import { roomFormSchema, type RoomFormValues } from "./room-form";

/** Create or edit a room's name and floor. Mount it only while open. */
export function RoomDialog({
  room,
  onClose,
  onSave,
}: {
  room?: Room;
  onClose: () => void;
  onSave: (values: RoomFormValues) => Promise<unknown>;
}) {
  const [name, setName] = useState(room?.name ?? "");
  const [floor, setFloor] = useState(room === undefined ? "" : String(room.floor));
  const [errors, setErrors] = useState<{ name?: string; floor?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const parsed = roomFormSchema.safeParse({ name, floor: floor.trim() === "" ? undefined : floor });
    if (!parsed.success) {
      const fieldErrors: { name?: string; floor?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if ((key === "name" || key === "floor") && fieldErrors[key] === undefined) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setFormError(null);
    setSaving(true);
    try {
      await onSave(parsed.data);
      onClose();
    } catch (error) {
      setFormError(errorMessage(error));
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={room === undefined ? "New room" : "Edit room"}
      description={room === undefined ? "A unique QR code is generated for the room automatically." : undefined}
      size="sm"
      onSubmit={() => void save()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {room === undefined ? "Create room" : "Save changes"}
          </Button>
        </>
      }
    >
      {formError === null ? null : (
        <p role="alert" className="rounded-lg bg-overdue-soft px-3 py-2 text-sm text-overdue">
          {formError}
        </p>
      )}
      <TextField
        label="Room name"
        placeholder="e.g. Main Kitchen"
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={errors.name}
        autoFocus
      />
      <TextField
        label="Floor"
        type="number"
        inputMode="numeric"
        placeholder="e.g. 1"
        value={floor}
        onChange={(event) => setFloor(event.target.value)}
        error={errors.floor}
        hint="Use 0 for the ground floor and negative numbers for basements."
      />
    </Dialog>
  );
}

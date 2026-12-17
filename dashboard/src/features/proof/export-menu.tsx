import { FileDown, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/api/endpoints";
import { errorMessage } from "@/api/errors";
import { Button } from "@/components/ui/button";

/** Saves a downloaded file with its name, via a temporary object URL. */
function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** PDF / CSV proof export for one room and period (GET /reports/proof). */
export function ExportButtons({ roomId, roomName, from, to }: { roomId: string; roomName: string | null; from: string; to: string }) {
  const [busy, setBusy] = useState<"pdf" | "csv" | null>(null);
  const disabled = roomId === "";

  const run = async (format: "pdf" | "csv") => {
    setBusy(format);
    try {
      const { blob, fileName } = await api.exportProof(roomId, { from, to }, format);
      saveFile(blob, fileName);
      toast.success(`${format.toUpperCase()} exported`, { description: fileName });
    } catch (error) {
      toast.error("Export failed", { description: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className="inline-flex items-center gap-1.5 text-sm text-fg-muted"
        title={disabled ? "Choose a room in the filters to export its proof" : undefined}
      >
        <FileDown className="size-4" aria-hidden />
        {disabled ? "Choose a room to export" : `Export ${roomName ?? "room"}`}
      </span>
      <Button size="sm" variant="secondary" icon={FileText} loading={busy === "pdf"} disabled={disabled || busy !== null} onClick={() => void run("pdf")}>
        PDF
      </Button>
      <Button size="sm" variant="secondary" icon={FileSpreadsheet} loading={busy === "csv"} disabled={disabled || busy !== null} onClick={() => void run("csv")}>
        CSV
      </Button>
    </div>
  );
}

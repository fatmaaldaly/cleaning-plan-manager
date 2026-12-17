import { ShieldAlert, ShieldCheck } from "lucide-react";
import type { AuditVerification } from "@/api/schemas";
import { Button } from "@/components/ui/button";
import { env } from "@/config/env";
import { formatDateTime, shortHash } from "@/lib/format";

export function VerifyAuditButton({ onVerify, loading }: { onVerify: () => void; loading: boolean }) {
  return (
    <Button variant="secondary" icon={ShieldCheck} loading={loading} onClick={onVerify}>
      Verify audit chain
    </Button>
  );
}

export function AuditResult({ result }: { result: AuditVerification }) {
  if (result.valid) {
    return (
      <div role="status" className="flex flex-wrap items-start gap-3 rounded-xl border border-done/30 bg-done-soft px-4 py-3 text-sm">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-done" aria-hidden />
        <div className="min-w-0 flex-1 text-fg">
          <span className="font-semibold text-done">Audit chain intact.</span> All {result.totalEntries} log entries were
          recomputed and match: no scan has been changed, removed or reordered.
          <div className="mt-1 text-xs text-fg-muted">
            Verified {formatDateTime(result.verifiedAt, env.timeZone)}
            {result.lastHash === null ? "" : ` · latest hash `}
            {result.lastHash === null ? null : <code className="font-mono">{shortHash(result.lastHash)}</code>}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-overdue/30 bg-overdue-soft px-4 py-3 text-sm">
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-overdue" aria-hidden />
      <div className="text-fg">
        <span className="font-semibold text-overdue">Audit chain broken.</span>{" "}
        {result.firstInvalid === null ? "The log does not verify." : `Entry #${result.firstInvalid.id}: ${result.firstInvalid.message}`}
        <div className="mt-1 text-xs text-fg-muted">Records from this entry on may have been tampered with.</div>
      </div>
    </div>
  );
}

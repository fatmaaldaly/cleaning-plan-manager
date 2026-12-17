import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/api/endpoints";
import { errorMessage } from "@/api/errors";

/** Asks the API to recompute every hash in the append-only audit log. */
export function useVerifyAudit() {
  return useMutation({
    mutationFn: api.verifyAudit,
    onSuccess: (result) => {
      if (result.valid) toast.success("Audit chain verified", { description: `All ${result.totalEntries} entries are intact.` });
      else toast.error("Audit chain broken", { description: result.firstInvalid?.message });
    },
    onError: (error) => toast.error("Couldn't verify the audit chain", { description: errorMessage(error) }),
  });
}

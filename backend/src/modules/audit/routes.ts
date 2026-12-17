import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { getAuth } from "../../plugins/auth.js";
import { verifyAuditChain } from "./service.js";

const verifyResponseSchema = z.object({
  valid: z.boolean(),
  totalEntries: z.number().int(),
  lastHash: z.string().nullable(),
  verifiedAt: z.iso.datetime(),
  firstInvalid: z
    .object({
      id: z.number().int(),
      problem: z.enum(["prev_hash_mismatch", "hash_mismatch", "missing_scan"]),
      message: z.string(),
    })
    .nullable(),
});

export const auditRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/audit/verify",
    {
      onRequest: [app.authenticate, app.requireAdmin],
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
      schema: { response: { 200: verifyResponseSchema } },
    },
    async (request) => verifyAuditChain(getAuth(request).db),
  );
};

import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { fromDbError } from "../../lib/db-errors.js";
import { getAuth } from "../../plugins/auth.js";
import { personRefSchema } from "../../schemas/common.js";

/** GET /staff: cleaning staff that schedules can be assigned to (admin dashboard). */
export const staffRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/staff",
    {
      onRequest: [app.authenticate, app.requireAdmin],
      schema: { response: { 200: z.array(personRefSchema) } },
    },
    async (request) => {
      // Admin RLS allows reading all profiles, so the user's own client is enough.
      const { data, error } = await getAuth(request)
        .db.from("profiles")
        .select("id, name")
        .eq("role", "staff")
        .order("name");
      if (error !== null) throw fromDbError(error, "Could not load staff");
      return data;
    },
  );
};

import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { fromDbError } from "../../lib/db-errors.js";
import { getAuth } from "../../plugins/auth.js";
import { pushTokenResponseSchema, registerPushTokenSchema, removePushTokenSchema } from "./schemas.js";

/**
 * The phone's Expo push token, so the overdue job can notify the staff member it belongs to.
 * Any signed-in user (staff or admin); RLS and register_push_token() scope it to that user.
 */
export const notificationRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.post(
    "/me/push-token",
    { schema: { body: registerPushTokenSchema, response: { 200: pushTokenResponseSchema } } },
    async (request) => {
      const { error } = await getAuth(request).db.rpc("register_push_token", {
        p_token: request.body.token,
        p_platform: request.body.platform,
      });
      if (error !== null) throw fromDbError(error, "Could not register this device for notifications");
      return { registered: true };
    },
  );

  // Called on sign-out, so a shared phone stops receiving the previous user's alerts.
  app.delete(
    "/me/push-token",
    { schema: { body: removePushTokenSchema, response: { 200: pushTokenResponseSchema } } },
    async (request) => {
      const { error } = await getAuth(request).db.from("push_tokens").delete().eq("token", request.body.token);
      if (error !== null) throw fromDbError(error, "Could not unregister this device");
      return { registered: false };
    },
  );
};

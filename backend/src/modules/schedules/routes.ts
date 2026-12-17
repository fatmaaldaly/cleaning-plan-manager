import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { idParamsSchema } from "../../schemas/common.js";
import { scheduleSchema } from "../rooms/schemas.js";
import { createScheduleBodySchema, updateScheduleBodySchema } from "./schemas.js";
import * as schedulesService from "./service.js";

export const scheduleRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook("onRequest", app.authenticate);
  app.addHook("onRequest", app.requireAdmin);

  app.post(
    "/rooms/:id/schedules",
    {
      schema: { params: idParamsSchema, body: createScheduleBodySchema, response: { 201: scheduleSchema } },
    },
    async (request, reply) =>
      reply.status(201).send(await schedulesService.createSchedule(app.supabase, request.params.id, request.body)),
  );

  app.patch(
    "/schedules/:id",
    { schema: { params: idParamsSchema, body: updateScheduleBodySchema, response: { 200: scheduleSchema } } },
    async (request) => schedulesService.updateSchedule(app.supabase, request.params.id, request.body),
  );
};

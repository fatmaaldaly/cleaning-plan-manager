import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { todayInZone } from "../../lib/time.js";
import { getAuth } from "../../plugins/auth.js";
import { idParamsSchema } from "../../schemas/common.js";
import {
  adminRoomSchema,
  createRoomBodySchema,
  listRoomsQuerySchema,
  myRoomsQuerySchema,
  myRoomsResponseSchema,
  updateRoomBodySchema,
} from "./schemas.js";
import * as roomsService from "./service.js";

export const roomRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get(
    "/rooms/my",
    { schema: { querystring: myRoomsQuerySchema, response: { 200: myRoomsResponseSchema } } },
    async (request) => {
      const { user, db } = getAuth(request);
      const timeZone = app.env.APP_TIMEZONE;
      return roomsService.getMyRooms(db, user.id, request.query.date ?? todayInZone(timeZone), timeZone);
    },
  );

  app.get(
    "/rooms",
    {
      onRequest: app.requireAdmin,
      schema: { querystring: listRoomsQuerySchema, response: { 200: adminRoomSchema.array() } },
    },
    async (request) => roomsService.listRooms(app.supabase, request.query.includeInactive),
  );

  app.get(
    "/rooms/:id",
    { onRequest: app.requireAdmin, schema: { params: idParamsSchema, response: { 200: adminRoomSchema } } },
    async (request) => roomsService.getRoom(app.supabase, request.params.id),
  );

  app.post(
    "/rooms",
    { onRequest: app.requireAdmin, schema: { body: createRoomBodySchema, response: { 201: adminRoomSchema } } },
    async (request, reply) => reply.status(201).send(await roomsService.createRoom(app.supabase, request.body)),
  );

  app.patch(
    "/rooms/:id",
    {
      onRequest: app.requireAdmin,
      schema: { params: idParamsSchema, body: updateRoomBodySchema, response: { 200: adminRoomSchema } },
    },
    async (request) => roomsService.updateRoom(app.supabase, request.params.id, request.body),
  );
};

import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { badRequest } from "../../lib/errors.js";
import { getAuth } from "../../plugins/auth.js";
import { idParamsSchema } from "../../schemas/common.js";
import {
  listScansQuerySchema,
  listScansResponseSchema,
  myScansQuerySchema,
  myScansResponseSchema,
  photoResponseSchema,
  recordScanResponseSchema,
  scanInputSchema,
  syncBodySchema,
  syncResponseSchema,
} from "./schemas.js";
import * as scansService from "./service.js";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export const scanRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.post(
    "/scans",
    { schema: { body: scanInputSchema, response: { 200: recordScanResponseSchema, 201: recordScanResponseSchema } } },
    async (request, reply) => {
      const { db } = getAuth(request);
      const result = await scansService.recordScan(db, app.supabase, request.body);
      return reply.status(result.created ? 201 : 200).send(result);
    },
  );

  app.post(
    "/scans/sync",
    { schema: { body: syncBodySchema, response: { 200: syncResponseSchema } } },
    async (request) => scansService.syncScans(getAuth(request).db, app.supabase, request.body.scans),
  );

  app.post(
    "/scans/:id/photo",
    { schema: { params: idParamsSchema, response: { 200: photoResponseSchema } } },
    async (request) => {
      const { user, db } = getAuth(request);
      const file = await request.file({ limits: { fileSize: MAX_PHOTO_BYTES, files: 1 } });
      if (file === undefined || file.fieldname !== "photo") {
        throw badRequest("Send the image as multipart/form-data in a field named 'photo'");
      }
      // Throws 413 when the file is larger than MAX_PHOTO_BYTES.
      const buffer = await file.toBuffer();
      return scansService.attachPhoto(db, app.supabase, app.publicUrl, user.id, request.params.id, buffer);
    },
  );

  app.get(
    "/scans/my",
    { schema: { querystring: myScansQuerySchema, response: { 200: myScansResponseSchema } } },
    async (request) => {
      const { user, db } = getAuth(request);
      return scansService.listMyScans(db, app.supabase, app.publicUrl, user.id, request.query.page, request.query.pageSize);
    },
  );

  app.get(
    "/scans",
    {
      onRequest: app.requireAdmin,
      schema: { querystring: listScansQuerySchema, response: { 200: listScansResponseSchema } },
    },
    async (request) =>
      scansService.listScans(getAuth(request).db, app.supabase, app.publicUrl, request.query, app.env.APP_TIMEZONE),
  );
};

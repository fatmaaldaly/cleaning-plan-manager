import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import { serializerCompiler, validatorCompiler, type ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { Env } from "./config/env.js";
import { errorBody } from "./lib/errors.js";
import { auditRoutes } from "./modules/audit/routes.js";
import { authRoutes } from "./modules/auth/routes.js";
import { reportRoutes } from "./modules/reports/routes.js";
import { roomRoutes } from "./modules/rooms/routes.js";
import { notificationRoutes } from "./modules/notifications/routes.js";
import { MAX_PHOTO_BYTES, scanRoutes } from "./modules/scans/routes.js";
import { scheduleRoutes } from "./modules/schedules/routes.js";
import { staffRoutes } from "./modules/staff/routes.js";
import { authPlugin } from "./plugins/auth.js";
import { contextPlugin } from "./plugins/context.js";
import { errorHandlerPlugin } from "./plugins/error-handler.js";

export interface BuildAppOptions {
  logger?: FastifyServerOptions["logger"];
}

export async function buildApp(env: Env, options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 1024 * 1024, // JSON bodies; photos have their own limit below
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(errorHandlerPlugin);
  await app.register(helmet);
  await app.register(cors, {
    // The mobile app sends no Origin header; only the dashboard is a browser client.
    origin: env.CORS_ORIGINS,
    methods: ["GET", "POST", "PATCH", "OPTIONS"],
    allowedHeaders: ["authorization", "content-type"],
    exposedHeaders: ["content-disposition"],
    maxAge: 600,
  });
  await app.register(rateLimit, {
    global: false, // opt-in per route (auth endpoints, exports)
    errorResponseBuilder: (_request, context) =>
      errorBody(429, `Too many requests. Try again in ${context.after}.`),
  });
  await app.register(multipart, {
    limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 5, parts: 6 },
  });

  await app.register(contextPlugin, { env });
  await app.register(authPlugin);

  app.get(
    "/health",
    { schema: { response: { 200: z.object({ status: z.literal("ok") }) } } },
    async () => ({ status: "ok" as const }),
  );

  await app.register(authRoutes);
  await app.register(roomRoutes);
  await app.register(scheduleRoutes);
  await app.register(staffRoutes);
  await app.register(scanRoutes);
  await app.register(reportRoutes);
  await app.register(auditRoutes);
  await app.register(notificationRoutes);

  return app;
}

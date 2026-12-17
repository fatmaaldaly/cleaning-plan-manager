import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { getAuth } from "../../plugins/auth.js";
import { proofToCsv } from "./proof-csv.js";
import { proofToPdf } from "./proof-pdf.js";
import { overdueQuerySchema, overdueResponseSchema, proofQuerySchema, todayResponseSchema } from "./schemas.js";
import * as reportsService from "./service.js";

export const reportRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook("onRequest", app.authenticate);
  app.addHook("onRequest", app.requireAdmin);

  const timeZone = app.env.APP_TIMEZONE;

  app.get("/reports/today", { schema: { response: { 200: todayResponseSchema } } }, async (request) =>
    reportsService.todaySummary(getAuth(request).db, timeZone),
  );

  app.get(
    "/reports/overdue",
    { schema: { querystring: overdueQuerySchema, response: { 200: overdueResponseSchema } } },
    async (request) =>
      reportsService.overdueReport(getAuth(request).db, reportsService.resolveRange(request.query, timeZone), timeZone),
  );

  app.get(
    "/reports/proof",
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } }, schema: { querystring: proofQuerySchema } },
    async (request, reply) => {
      const { db, user } = getAuth(request);
      const report = await reportsService.buildProofReport(
        db,
        request.query.roomId,
        reportsService.resolveRange(request.query, timeZone),
        timeZone,
        user.email ?? user.id,
      );

      const { format } = request.query;
      const body = format === "csv" ? proofToCsv(report) : await proofToPdf(report);
      return reply
        .header("content-type", format === "csv" ? "text/csv; charset=utf-8" : "application/pdf")
        .header("content-disposition", `attachment; filename="${reportsService.proofFileName(report, format)}"`)
        .header("cache-control", "no-store")
        .send(body);
    },
  );
};

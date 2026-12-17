import { buildApp } from "./app.js";
import { loadEnv } from "./config/env.js";

const env = loadEnv();

const app = await buildApp(env, {
  logger: {
    level: env.LOG_LEVEL,
    // Keep tokens and passwords out of the logs.
    redact: ["req.headers.authorization", "req.body.password"],
    ...(env.NODE_ENV === "development" ? { transport: { target: "pino-pretty" } } : {}),
  },
});

const shutdown = async (signal: string): Promise<void> => {
  app.log.info({ signal }, "Shutting down");
  await app.close();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ host: env.HOST, port: env.PORT });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

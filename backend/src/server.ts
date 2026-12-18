import { buildApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { sendExpoPush } from "./modules/notifications/expo-push.js";
import { startOverdueNotifier } from "./modules/notifications/overdue-notifier.js";

const env = loadEnv();

const app = await buildApp(env, {
  logger: {
    level: env.LOG_LEVEL,
    // Keep tokens and passwords out of the logs.
    redact: ["req.headers.authorization", "req.body.password"],
    ...(env.NODE_ENV === "development" ? { transport: { target: "pino-pretty" } } : {}),
  },
});

let stopOverdueNotifier = (): void => {};

const shutdown = async (signal: string): Promise<void> => {
  app.log.info({ signal }, "Shutting down");
  stopOverdueNotifier();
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

// Overdue push notifications run beside the API (not inside buildApp, so tests stay timer-free).
if (env.OVERDUE_CHECK_SECONDS > 0) {
  stopOverdueNotifier = startOverdueNotifier(
    {
      db: app.supabase,
      timeZone: env.APP_TIMEZONE,
      send: (messages) =>
        sendExpoPush(messages, {
          fetch: (url, init) => fetch(url, init),
          ...(env.EXPO_ACCESS_TOKEN === undefined ? {} : { accessToken: env.EXPO_ACCESS_TOKEN }),
        }),
    },
    env.OVERDUE_CHECK_SECONDS * 1000,
    app.log,
  );
}

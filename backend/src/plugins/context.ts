import fp from "fastify-plugin";
import type { Env } from "../config/env.js";
import { createServiceClient, type Db } from "../lib/supabase.js";

declare module "fastify" {
  interface FastifyInstance {
    env: Env;
    /** Service-role client: bypasses RLS. See lib/supabase.ts for when it may be used. */
    supabase: Db;
  }
}

export interface ContextPluginOptions {
  env: Env;
}

export const contextPlugin = fp<ContextPluginOptions>(
  async (app, { env }) => {
    app.decorate("env", env);
    app.decorate("supabase", createServiceClient(env));
  },
  { name: "context" },
);

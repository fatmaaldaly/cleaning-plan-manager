import fp from "fastify-plugin";
import type { Env } from "../config/env.js";
import { createPublicUrl, type PublicUrl } from "../lib/photos.js";
import { createServiceClient, type Db } from "../lib/supabase.js";

declare module "fastify" {
  interface FastifyInstance {
    env: Env;
    /** Service-role client: bypasses RLS. See lib/supabase.ts for when it may be used. */
    supabase: Db;
    /** Rewrites Supabase URLs (signed photo links) to the address clients can reach. */
    publicUrl: PublicUrl;
  }
}

export interface ContextPluginOptions {
  env: Env;
}

export const contextPlugin = fp<ContextPluginOptions>(
  async (app, { env }) => {
    app.decorate("env", env);
    app.decorate("supabase", createServiceClient(env));
    app.decorate("publicUrl", createPublicUrl(env));
  },
  { name: "context" },
);

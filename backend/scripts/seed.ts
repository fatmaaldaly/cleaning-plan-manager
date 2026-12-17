/**
 * Seeds the demo data:
 *   1. creates the test accounts through the Supabase Auth admin API (skipping any that exist)
 *   2. runs supabase/seed.sql, which promotes the admin and adds rooms, schedules and scans
 *
 * Usage: npm run seed   (reads backend/.env)
 */
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";

interface SeedUser {
  email: string;
  name: string;
  password: string;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing ${name} in backend/.env (see .env.example)`);
  }
  return value;
}

// Emails and names must match supabase/seed.sql.
function seedUsers(): SeedUser[] {
  const adminPassword = requireEnv("SEED_ADMIN_PASSWORD");
  const staffPassword = requireEnv("SEED_STAFF_PASSWORD");
  return [
    { email: "admin@example.com", name: "Layla Hassan", password: adminPassword },
    { email: "staff@example.com", name: "Omar Farouk", password: staffPassword },
    { email: "mona@example.com", name: "Mona Adel", password: staffPassword },
    { email: "youssef@example.com", name: "Youssef Samir", password: staffPassword },
  ];
}

async function createAccounts(users: SeedUser[]): Promise<void> {
  const supabase = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  for (const user of users) {
    const { error } = await supabase.auth.admin.createUser({
      email: user.email,
      password: user.password,
      email_confirm: true,
      user_metadata: { name: user.name },
    });

    if (error === null) {
      console.log(`  created  ${user.email}`);
    } else if (error.code === "email_exists") {
      console.log(`  exists   ${user.email}`);
    } else {
      throw new Error(`Could not create ${user.email}: ${error.message}`);
    }
  }
}

async function runSeedSql(): Promise<void> {
  const sql = await readFile(new URL("../../supabase/seed.sql", import.meta.url), "utf8");
  const client = new pg.Client({ connectionString: requireEnv("DATABASE_URL") });

  client.on("notice", (notice) => console.log(`  ${notice.message ?? ""}`));
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

async function main(): Promise<void> {
  console.log("Creating test accounts…");
  await createAccounts(seedUsers());
  console.log("Running supabase/seed.sql…");
  await runSeedSql();
  console.log("Done.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

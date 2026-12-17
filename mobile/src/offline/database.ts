import type { SQLiteDatabase } from "expo-sqlite";

export const DATABASE_NAME = "cleaning-plan.db";
const DATABASE_VERSION = 1;

/**
 * Runs pending migrations, tracked with PRAGMA user_version (the expo-sqlite pattern).
 * Passed to <SQLiteProvider onInit>.
 */
export async function migrateDatabase(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  let version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;

  if (version === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = 'wal';
      CREATE TABLE IF NOT EXISTS pending_scans (
        id           TEXT PRIMARY KEY NOT NULL,
        user_id      TEXT NOT NULL,
        qr_token     TEXT NOT NULL,
        room_id      TEXT,
        room_name    TEXT,
        scanned_at   TEXT NOT NULL,
        checklist    TEXT NOT NULL DEFAULT '[]',
        photo_path   TEXT,
        state        TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'synced', 'rejected')),
        photo_state  TEXT NOT NULL DEFAULT 'none' CHECK (photo_state IN ('none', 'pending', 'uploaded', 'failed')),
        error        TEXT,
        attempts     INTEGER NOT NULL DEFAULT 0,
        created_at   TEXT NOT NULL,
        synced_at    TEXT
      );
      CREATE INDEX IF NOT EXISTS pending_scans_user_state ON pending_scans (user_id, state);
    `);
    version = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}

import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";
import { clearSession, isExpired, loadSession, saveSession, type StoredSession } from "./session";

class MemoryStorage implements Storage {
  private items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  clear() {
    this.items.clear();
  }
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
}

const session: StoredSession = {
  accessToken: "token",
  expiresAt: 2_000_000_000,
  user: { id: "a1", email: "admin@example.com", name: "Admin", role: "admin" },
};

describe("session storage", () => {
  it("saves, loads and clears a session", () => {
    const storage = new MemoryStorage();
    saveSession(session, storage);
    expect(loadSession(storage)).toEqual(session);
    clearSession(storage);
    expect(loadSession(storage)).toBeNull();
  });

  it("ignores corrupt or tampered entries", () => {
    const storage = new MemoryStorage();
    storage.setItem("cpm.session", "{not json");
    expect(loadSession(storage)).toBeNull();
    storage.setItem("cpm.session", JSON.stringify({ ...session, user: { ...session.user, role: "owner" } }));
    expect(loadSession(storage)).toBeNull();
  });

  it("treats a token as expired from its expiry second", () => {
    expect(isExpired(100, 99_999)).toBe(false);
    expect(isExpired(100, 100_000)).toBe(true);
  });
});

describe("safeNext", () => {
  it("allows only same-app paths", () => {
    expect(safeNext("/proof?roomId=r1")).toBe("/proof?roomId=r1");
    expect(safeNext(null)).toBe("/");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
  });
});

import { describe, expect, it } from "vitest";
import { auditCanonical, auditHash, GENESIS_HASH, type AuditEntryForHash } from "../../src/modules/audit/canonical.js";
import { verifyEntries } from "../../src/modules/audit/service.js";

// Real rows produced by Postgres (private.append_audit_entry). If these tests fail,
// the TypeScript and SQL canonical forms have drifted apart.
const createdEntry: AuditEntryForHash & { prevHash: string; hash: string } = {
  id: 3,
  scanId: "8cc94a76-2a25-4580-a207-db64c8c5a17e",
  actorId: "e92dcd56-1e68-42cd-abf3-cc5ec2d0915c",
  action: "scan.created",
  createdAt: "2026-12-17T13:33:17.979Z",
  roomId: "6510f2d3-1893-46ec-b399-cf46038e246b",
  scanUserId: "e92dcd56-1e68-42cd-abf3-cc5ec2d0915c",
  scannedAt: "2026-12-10T05:22:04.915Z",
  checklist: ["floors_mopped", "supplies_restocked"],
  photoUrl: null,
  prevHash: GENESIS_HASH,
  hash: "6e8cec61762110760615d2cf5b01e46cf2771a044d22b3f3cc1716a8bffa1372",
};

const photoEntry: AuditEntryForHash & { prevHash: string; hash: string } = {
  id: 106,
  scanId: "3a3a3a3a-0000-4000-8000-000000000001",
  actorId: "e92dcd56-1e68-42cd-abf3-cc5ec2d0915c",
  action: "scan.photo_attached",
  createdAt: "2026-12-17T13:46:19.888Z",
  roomId: "6510f2d3-1893-46ec-b399-cf46038e246b",
  scanUserId: "e92dcd56-1e68-42cd-abf3-cc5ec2d0915c",
  scannedAt: "2026-12-17T13:45:19.882Z",
  checklist: [],
  photoUrl: "e92dcd56-1e68-42cd-abf3-cc5ec2d0915c/3a3a3a3a-0000-4000-8000-000000000001.jpg",
  prevHash: "a3e3d8d45d367d8852f533cf23f12456d8f87021b195718ac26f0afdb950e7f1",
  hash: "9d37a749e7590ab6c692433fdb55297a0e88ffd479540a8fb0796e42a5b6156e",
};

describe("audit canonical form", () => {
  it("matches the string Postgres builds", () => {
    expect(auditCanonical(createdEntry)).toBe(
      "v1|3|8cc94a76-2a25-4580-a207-db64c8c5a17e|e92dcd56-1e68-42cd-abf3-cc5ec2d0915c|scan.created|1797514397979|" +
        "6510f2d3-1893-46ec-b399-cf46038e246b|e92dcd56-1e68-42cd-abf3-cc5ec2d0915c|1796880124915|floors_mopped,supplies_restocked|",
    );
  });

  it("reproduces the hash of a scan.created entry", () => {
    expect(auditHash(createdEntry.prevHash, createdEntry)).toBe(createdEntry.hash);
  });

  it("reproduces the hash of a scan.photo_attached entry", () => {
    expect(auditHash(photoEntry.prevHash, photoEntry)).toBe(photoEntry.hash);
  });

  it("changes the hash when any field changes", () => {
    const tampered = { ...createdEntry, checklist: ["floors_mopped"] };
    expect(auditHash(createdEntry.prevHash, tampered)).not.toBe(createdEntry.hash);
  });
});

describe("verifyEntries", () => {
  // A two-entry chain built with the same function the server uses.
  const scan = {
    room_id: "6510f2d3-1893-46ec-b399-cf46038e246b",
    user_id: "e92dcd56-1e68-42cd-abf3-cc5ec2d0915c",
    scanned_at: "2026-12-10T05:22:04.915Z",
    checklist: ["bins_emptied"],
    photo_url: null,
  };
  const row = (id: number, prevHash: string) => {
    const base = {
      id,
      scan_id: "8cc94a76-2a25-4580-a207-db64c8c5a17e",
      actor_id: scan.user_id,
      action: "scan.created" as const,
      created_at: `2026-12-10T05:22:0${id}.000Z`,
      prev_hash: prevHash,
      scan,
    };
    const hash = auditHash(prevHash, {
      id,
      scanId: base.scan_id,
      actorId: base.actor_id,
      action: base.action,
      createdAt: base.created_at,
      roomId: scan.room_id,
      scanUserId: scan.user_id,
      scannedAt: scan.scanned_at,
      checklist: scan.checklist,
      photoUrl: scan.photo_url,
    });
    return { ...base, hash };
  };
  const first = row(1, GENESIS_HASH);
  const second = row(2, first.hash);

  it("accepts an intact chain", () => {
    expect(verifyEntries([first, second])).toMatchObject({ valid: true, totalEntries: 2, lastHash: second.hash });
  });

  it("accepts an empty chain", () => {
    expect(verifyEntries([])).toMatchObject({ valid: true, totalEntries: 0, lastHash: null });
  });

  it("detects an edited scan", () => {
    const edited = { ...second, scan: { ...scan, checklist: ["bins_emptied", "floors_mopped"] } };
    expect(verifyEntries([first, edited]).firstInvalid).toMatchObject({ id: 2, problem: "hash_mismatch" });
  });

  it("detects a removed entry", () => {
    expect(verifyEntries([second]).firstInvalid).toMatchObject({ id: 2, problem: "prev_hash_mismatch" });
  });

  it("detects an entry whose scan is gone", () => {
    expect(verifyEntries([{ ...first, scan: null }]).firstInvalid).toMatchObject({ id: 1, problem: "missing_scan" });
  });
});

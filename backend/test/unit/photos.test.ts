import { describe, expect, it } from "vitest";
import { createPublicUrl } from "../../src/lib/photos.js";

const signed = "http://127.0.0.1:55321/storage/v1/object/sign/scan-photos/u/s.jpg?token=abc";

describe("createPublicUrl", () => {
  it("leaves URLs unchanged when no public URL is configured", () => {
    const publicUrl = createPublicUrl({ SUPABASE_URL: "http://127.0.0.1:55321", SUPABASE_PUBLIC_URL: undefined });
    expect(publicUrl(signed)).toBe(signed);
  });

  it("swaps the Supabase origin for the public one, keeping path and token", () => {
    const publicUrl = createPublicUrl({
      SUPABASE_URL: "http://127.0.0.1:55321/",
      SUPABASE_PUBLIC_URL: "http://192.168.1.20:55321/",
    });
    expect(publicUrl(signed)).toBe("http://192.168.1.20:55321/storage/v1/object/sign/scan-photos/u/s.jpg?token=abc");
  });

  it("does not touch URLs on other hosts", () => {
    const publicUrl = createPublicUrl({ SUPABASE_URL: "http://127.0.0.1:55321", SUPABASE_PUBLIC_URL: "http://192.168.1.20:55321" });
    expect(publicUrl("http://127.0.0.1:553210/x")).toBe("http://127.0.0.1:553210/x");
    expect(publicUrl("https://example.com/x")).toBe("https://example.com/x");
  });
});

import { describe, it, expect, afterEach } from "vitest";
import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  const originalVersion = process.env.APP_VERSION;

  afterEach(() => {
    if (originalVersion === undefined) {
      delete process.env.APP_VERSION;
    } else {
      process.env.APP_VERSION = originalVersion;
    }
  });

  it("returns 200 with status ok and APP_VERSION", async () => {
    process.env.APP_VERSION = "abc1234";

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      status: "ok",
      version: "abc1234",
    });
  });

  it("defaults version to dev when APP_VERSION is unset", async () => {
    delete process.env.APP_VERSION;

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      status: "ok",
      version: "dev",
    });
  });
});

import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { seedPromise } from "../src/lib/seed";
const directory = mkdtempSync(path.join(tmpdir(), "zubaan-api-test-"));
const port = 31000 + Math.floor(Math.random() * 1000),
  base = `http://127.0.0.1:${port}`;
let child: ChildProcess;
let receipt: { id: string; token: string; ownerToken: string };
beforeAll(async () => {
  child = spawn(
    process.execPath,
    ["node_modules/tsx/dist/cli.mjs", "server/index.ts"],
    {
      env: {
        ...process.env,
        PORT: String(port),
        DATA_DIR: directory,
        NODE_ENV: "test",
        // SQLite only: anonymous local receipts are disabled by design when
        // PostgreSQL is configured (see POST /api/receipts).
        DATABASE_URL: "",
        COOKIE_SECURE: "false",
        SARVAM_API_KEY: "",
        LLM_API_KEY: "",
        GROQ_API_KEY: "",
      },
      stdio: "pipe",
    },
  );
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(base + "/api/health");
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 50));
  }
  throw Error("API did not start");
}, 15000);
afterAll(async () => {
  if (child) {
    child.kill("SIGTERM");
    await new Promise((r) => child.once("exit", r));
  }
  rmSync(directory, { recursive: true, force: true });
});
describe("receipt API", () => {
  it("discloses fallback mode without exposing keys", async () => {
    const r = await fetch(base + "/api/health");
    expect(await r.json()).toMatchObject({
      ok: true,
      sarvam: false,
      extraction: "Conservative parser",
    });
  });
  it("rejects unapproved or invalid receipts", async () => {
    const p = seedPromise();
    p.versions[0].final.worker = "";
    const r = await fetch(base + "/api/receipts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        people: p.people,
        version: p.versions[0],
        isDemo: true,
      }),
    });
    expect(r.status).toBe(400);
  });
  it("creates a validated receipt with separate read and revoke keys", async () => {
    const p = seedPromise();
    const r = await fetch(base + "/api/receipts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        people: p.people,
        version: p.versions[0],
        isDemo: true,
      }),
    });
    expect(r.status).toBe(201);
    receipt = await r.json();
    expect(receipt.token).toHaveLength(64);
    expect(receipt.ownerToken).not.toBe(receipt.token);
  });
  it("requires the full bearer capability and never returns logs or audio", async () => {
    expect((await fetch(base + `/api/receipts/${receipt.id}`)).status).toBe(
      404,
    );
    expect(
      (
        await fetch(base + `/api/receipts/${receipt.id}`, {
          headers: { Authorization: "Bearer wrong" },
        })
      ).status,
    ).toBe(404);
    const r = await fetch(base + `/api/receipts/${receipt.id}`, {
      headers: { Authorization: `Bearer ${receipt.token}` },
    });
    const body = await r.json();
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(body.people.worker.name).toBe("Kamla");
    expect(body).not.toHaveProperty("entries");
    expect(body).not.toHaveProperty("audio");
  });
  it("allows revocation only with the owner key", async () => {
    expect(
      (
        await fetch(base + `/api/receipts/${receipt.id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${receipt.token}` },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await fetch(base + `/api/receipts/${receipt.id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${receipt.ownerToken}` },
        })
      ).status,
    ).toBe(204);
    expect(
      (
        await fetch(base + `/api/receipts/${receipt.id}`, {
          headers: { Authorization: `Bearer ${receipt.token}` },
        })
      ).status,
    ).toBe(404);
  });
  it("keeps missing terms null on extraction", async () => {
    const r = await fetch(base + "/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "salary 6000" }),
    });
    expect(await r.json()).toMatchObject({
      terms: { monthly_pay: 6000, pay_date: null, extra_work_rate: null },
    });
  });
});

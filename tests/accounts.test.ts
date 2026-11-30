import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
const directory = mkdtempSync(path.join(tmpdir(), "zubaan-auth-test-"));
const port = 33000 + Math.floor(Math.random() * 1000),
  base = `http://127.0.0.1:${port}`;
let child: ChildProcess;
type Session = { cookie: string; csrf: string; user: any };
let worker: Session, employer: Session, outsider: Session;
let row: any, invite: string;
async function call(
  path: string,
  body?: unknown,
  session?: Session,
  method = body ? "POST" : "GET",
) {
  const r = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(session
        ? { Cookie: session.cookie, "X-CSRF-Token": session.csrf }
        : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json();
  return { r, data };
}
async function signup(username: string, role = "worker"): Promise<Session> {
  const { r, data } = await call("/api/auth/signup", {
    username,
    password: "VeryGoodPass!2026",
    name: username,
    role,
    language: "en-IN",
  });
  expect(r.status).toBe(200);
  const cookie = r.headers.get("set-cookie")!.split(";")[0];
  return { cookie, csrf: data.csrfToken, user: data.user };
}
beforeAll(async () => {
  child = spawn(
    process.execPath,
    ["node_modules/tsx/dist/cli.mjs", "server/index.ts"],
    {
      env: {
        ...process.env,
        PORT: String(port),
        DATA_DIR: directory,
        // CI also runs these against PostgreSQL by setting TEST_DATABASE_URL.
        DATABASE_URL: process.env.TEST_DATABASE_URL ?? "",
        SARVAM_API_KEY: "",
        LLM_API_KEY: "",
        GROQ_API_KEY: "",
        NODE_ENV: "test",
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
describe("accounts, sessions and private records", () => {
  it("does not echo credentials from malformed JSON", async () => {
    const r = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"password":"secret-marker" broken',
    });
    expect(r.status).toBe(400);
    expect(await r.text()).not.toContain("secret-marker");
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
  it("denies anonymous cloud access", async () =>
    expect((await call("/api/cloud")).r.status).toBe(401));
  it("enforces strong passwords and reserved sandbox names", async () => {
    expect(
      (
        await call("/api/auth/signup", {
          username: "weakuser",
          password: "short",
          name: "Test",
          role: "worker",
          language: "en-IN",
        })
      ).r.status,
    ).toBe(400);
    expect(
      (
        await call("/api/auth/signup", {
          username: "kamla_demo",
          password: "VeryGoodPass!2026",
          name: "Test",
          role: "worker",
          language: "en-IN",
        })
      ).r.status,
    ).toBe(400);
  });
  it("creates independent accounts with HttpOnly session cookies and no password in responses", async () => {
    worker = await signup("test_worker");
    employer = await signup("test_employer", "employer");
    outsider = await signup("test_outsider");
    expect(worker.user.id).not.toBe(employer.user.id);
    expect(worker.user).not.toHaveProperty("password");
    const result = await call("/api/auth/login", {
      username: "test_worker",
      password: "VeryGoodPass!2026",
    });
    expect(result.r.headers.get("set-cookie")).toMatch(/HttpOnly/);
    expect(result.r.headers.get("set-cookie")).toMatch(/SameSite=Lax/);
  });
  it("rejects an incorrect password without leaking user existence", async () => {
    const a = await call("/api/auth/login", {
      username: "test_worker",
      password: "wrong",
    });
    const b = await call("/api/auth/login", {
      username: "not_a_user",
      password: "wrong",
    });
    expect(a.r.status).toBe(401);
    expect(a.data.error).toBe(b.data.error);
  });
  it("blocks mutations without CSRF and keeps session retrieval stable", async () => {
    expect(
      (
        await call(
          "/api/cloud",
          { role: "worker", name: "Test worker", language: "en-IN" },
          { ...worker, csrf: "wrong" },
        )
      ).r.status,
    ).toBe(403);
    const a = await call("/api/auth/session", undefined, worker);
    const b = await call("/api/auth/session", undefined, worker);
    expect(a.data.csrfToken).toBe(b.data.csrfToken);
    expect(a.data.csrfToken).toBe(worker.csrf);
  });
  it("creates a private draft for the signed-in participant only", async () => {
    const { r, data } = await call(
      "/api/cloud",
      { role: "worker", name: "Test worker", language: "en-IN" },
      worker,
    );
    expect(r.status).toBe(201);
    row = data;
    expect(row.actorRole).toBe("worker");
    expect((await call("/api/cloud", undefined, outsider)).data).toEqual([]);
  });
  it("rejects self-invites, then creates a username-bound invitation", async () => {
    expect(
      (
        await call(
          `/api/cloud/${row.id}/invite`,
          { username: "test_worker" },
          worker,
        )
      ).r.status,
    ).toBe(400);
    const result = await call(
      `/api/cloud/${row.id}/invite`,
      { username: "test_employer" },
      worker,
    );
    expect(result.r.status).toBe(200);
    invite = result.data.token;
    expect(invite).toHaveLength(64);
  });
  it("rejects a stolen invitation used by the wrong account", async () =>
    expect(
      (await call("/api/cloud/join", { token: invite }, outsider)).r.status,
    ).toBe(400));
  it("lets only the intended account join, and consumes the invitation", async () => {
    const { r, data } = await call(
      "/api/cloud/join",
      { token: invite },
      employer,
    );
    expect(r.status).toBe(200);
    row = data;
    expect(row.actorRole).toBe("employer");
    expect(row.worker_id).not.toBe(row.employer_id);
    expect(
      (await call("/api/cloud/join", { token: invite }, employer)).r.status,
    ).toBe(400);
  });
  it("denies forged cross-party consent and outsider writes", async () => {
    const draft = structuredClone(row.payload.draft);
    draft.consents.employer = new Date().toISOString();
    expect(
      (
        await call(
          `/api/cloud/${row.id}/command`,
          { revision: row.revision, command: { kind: "draft", draft } },
          worker,
        )
      ).r.status,
    ).toBe(400);
    expect(
      (
        await call(
          `/api/cloud/${row.id}/command`,
          { revision: row.revision, command: { kind: "seal" } },
          outsider,
        )
      ).r.status,
    ).toBe(403);
  });
  it("saves one party’s consent and rejects stale concurrent updates", async () => {
    const draft = structuredClone(row.payload.draft);
    draft.consents.worker = new Date().toISOString();
    const saved = await call(
      `/api/cloud/${row.id}/command`,
      { revision: row.revision, command: { kind: "draft", draft } },
      worker,
    );
    expect(saved.r.status).toBe(200);
    expect(saved.data.payload.draft.consents.employer).toBe("");
    const old = row.revision;
    row = saved.data;
    expect(
      (
        await call(
          `/api/cloud/${row.id}/command`,
          { revision: old, command: { kind: "draft", draft } },
          worker,
        )
      ).r.status,
    ).toBe(409);
  });
  it("requires the second person’s consent before terms are captured", async () => {
    const draft = structuredClone(row.payload.draft);
    draft.terms.monthly_pay = 6000;
    expect(
      (
        await call(
          `/api/cloud/${row.id}/command`,
          { revision: row.revision, command: { kind: "draft", draft } },
          worker,
        )
      ).r.status,
    ).toBe(400);
  });
  it("keeps demo headers outside the real account boundary", async () => {
    const r = await fetch(base + "/api/cloud", {
      headers: { Cookie: worker.cookie, "X-Zubaan-Demo": "1" },
    });
    expect(r.status).toBe(401);
  });
  it("seals only after two independent authenticated approvals and preserves the shared record", async () => {
    async function save(session: Session, edit: (draft: any) => void) {
      const draft = structuredClone(row.payload.draft);
      edit(draft);
      const result = await call(
        `/api/cloud/${row.id}/command`,
        { revision: row.revision, command: { kind: "draft", draft } },
        session,
      );
      expect(result.r.status, JSON.stringify(result.data)).toBe(200);
      row = result.data;
    }
    await save(employer, (d) => {
      d.consents.employer = new Date().toISOString();
    });
    await save(worker, (d) => {
      d.terms.monthly_pay = 6000;
    });
    await save(worker, (d) => {
      d.confirmations.worker.monthly_pay = {
        value: 6000,
        at: new Date().toISOString(),
      };
    });
    await save(employer, (d) => {
      d.confirmations.employer.monthly_pay = {
        value: 6000,
        at: new Date().toISOString(),
      };
    });
    await save(worker, (d) => {
      d.final.worker = new Date().toISOString();
    });
    expect(
      (
        await call(
          `/api/cloud/${row.id}/command`,
          { revision: row.revision, command: { kind: "seal" } },
          worker,
        )
      ).r.status,
    ).toBe(400);
    await save(employer, (d) => {
      d.final.employer = new Date().toISOString();
    });
    const sealed = await call(
      `/api/cloud/${row.id}/command`,
      { revision: row.revision, command: { kind: "seal" } },
      employer,
    );
    expect(sealed.r.status).toBe(200);
    row = sealed.data;
    expect(row.payload.record.versions[0].terms.monthly_pay).toBe(6000);
    expect(
      (await call(`/api/cloud/${row.id}`, undefined, worker, "DELETE")).r
        .status,
    ).toBe(404);
    expect(
      (await call(`/api/cloud/${row.id}/export`, undefined, employer)).data
        .promise.versions,
    ).toHaveLength(1);
    expect(
      (await call(`/api/cloud/${row.id}/export`, undefined, outsider)).r.status,
    ).toBe(403);
  });
  it("protects AI endpoints with auth, CSRF and explicit cloud consent", async () => {
    expect((await call("/api/ai/config")).r.status).toBe(401);
    expect(
      (await call("/api/ai/config", undefined, worker)).data,
    ).toMatchObject({ understanding: false, speech: false });
    expect((await call("/api/ai/understand", {}, worker)).r.status).toBe(400);
    expect(
      (
        await call(
          "/api/ai/understand",
          {
            text: "tomorrow off",
            today: "2026-11-30",
            language: "en-IN",
            aiConsent: true,
            context: { kind: "idle", prompt: "What task?" },
          },
          worker,
        )
      ).r.status,
    ).toBe(503);
    expect(
      (await call("/api/ai/understand", {}, { ...worker, csrf: "wrong" })).r
        .status,
    ).toBe(403);
    expect((await call("/api/stt", {}, worker)).r.status).toBe(400);
  });
  it("allows bounded demo AI configuration without granting private data access", async () => {
    const config = await fetch(base + "/api/ai/config", {
      headers: { "X-Zubaan-Demo": "1" },
    });
    expect(config.status).toBe(200);
    expect(await config.json()).toMatchObject({
      understanding: false,
      speech: false,
    });
    const denied = await fetch(base + "/api/cloud", {
      headers: { "X-Zubaan-Demo": "1", Cookie: employer.cookie },
    });
    expect(denied.status).toBe(401);
    const unconsented = await fetch(base + "/api/ai/understand", {
      method: "POST",
      headers: { "X-Zubaan-Demo": "1", "Content-Type": "application/json" },
      body: JSON.stringify({ text: "a day off" }),
    });
    expect(unconsented.status).toBe(400);
  });
  it("invalidates server-side sessions at logout", async () => {
    expect((await call("/api/auth/logout", {}, worker)).r.status).toBe(200);
    expect((await call("/api/cloud", undefined, worker)).r.status).toBe(401);
  });
});

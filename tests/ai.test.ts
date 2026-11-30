import { describe, it, expect, vi, afterEach } from "vitest";
import { understandingSchema, jsonCompletion } from "../server/ai";
import { proposalIntent, aiMayInterpret } from "../src/agent/ai-intent";
const plan = {
  action: "entry" as const,
  entryType: "leave" as const,
  date: "2026-12-01",
  amount: null,
  month: null,
  status: null,
  clarification: null,
};
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("AI proposals stay inside the confirmation boundary", () => {
  it("cannot supply an arbitrary tool, approval or partner identity", () => {
    for (const extra of [
      { action: "approve" },
      { command: { kind: "seal" } },
      { rowId: "someone-else" },
    ])
      expect(understandingSchema.safeParse({ ...plan, ...extra }).success).toBe(
        false,
      );
  });
  it("rejects invalid dates, unbounded amounts and missing entry types", () => {
    for (const extra of [
      { date: "2026-02-30" },
      { amount: -1 },
      { amount: 1000001 },
      { entryType: null },
    ])
      expect(understandingSchema.safeParse({ ...plan, ...extra }).success).toBe(
        false,
      );
  });
  it("discards inferred slots whenever the model says the request is unknown", () => {
    expect(
      understandingSchema.parse({ ...plan, action: "unknown", amount: 500 }),
    ).toMatchObject({ date: null, amount: null, entryType: null });
  });
  it("retains absent slots instead of silently choosing today or a default amount", () => {
    const parsed = understandingSchema.parse({ ...plan, date: null });
    expect(proposalIntent(parsed, "need a break")).toEqual({
      kind: "entry",
      type: "leave",
      words: "need a break",
    });
  });
  it("makes model actions proposals, with no executable server command", () => {
    expect(proposalIntent(plan, "tomorrow off")).toEqual({
      kind: "entry",
      type: "leave",
      words: "tomorrow off",
      date: "2026-12-01",
    });
    expect(
      proposalIntent({ ...plan, action: "approve" } as any, "yes"),
    ).toEqual({ kind: "unknown" });
  });
  it.each(["confirm", "review", "final", "invite", "deal", "change", "choose"])(
    "never uses AI to interpret a %s approval or identity reply",
    (kind) => {
      expect(aiMayInterpret(kind, { kind: "unknown" }, "unknown")).toBe(false);
    },
  );
  it("keeps raw yes/no, cancellation, response approvals and stop outside the model", () => {
    expect(aiMayInterpret("idle", { kind: "unknown" }, "yes")).toBe(false);
    for (const kind of [
      "cancel",
      "pause",
      "respond",
      "multiple",
      "signout",
    ] as const)
      expect(
        aiMayInterpret(
          "idle",
          {
            kind,
            ...(kind === "respond" ? { status: "confirmed" as const } : {}),
          } as any,
          "unknown",
        ),
      ).toBe(false);
    expect(aiMayInterpret("idle", { kind: "unknown" }, "unknown")).toBe(true);
  });
  it("uses one bounded provider request and parses only the message content", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-only");
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(plan) } }],
      }),
    });
    vi.stubGlobal("fetch", fetch);
    expect(await jsonCompletion("system rules", { text: "fictional" })).toEqual(
      plan,
    );
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    const body = JSON.parse(init.body);
    expect(body.model).toBe("openai/gpt-oss-120b");
    expect(body.max_completion_tokens).toBe(1500);
    expect(body.messages[1].content).toBe('{"text":"fictional"}');
  });
  it("does not expose provider response bodies on failure", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-only");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        text: async () => "private provider diagnostic",
      }),
    );
    await expect(jsonCompletion("rules", {})).rejects.toThrow(
      "provider unavailable",
    );
  });
});

describe("public demo AI scope", () => {
  it("never creates a private account identity", async () => {
    const { demoAiIdentity } = await import("../server/demo-ai");
    const res = { locals: {} };
    const next = vi.fn();
    expect(demoAiIdentity({ get: () => "1" } as any, res as any, next)).toBe(
      true,
    );
    expect(res.locals).toEqual({ demoAi: true });
    expect(next).toHaveBeenCalledOnce();
    expect(
      demoAiIdentity(
        { get: () => undefined } as any,
        { locals: {} } as any,
        next,
      ),
    ).toBe(false);
  });
  it("caps the total shared allowance before a provider call", async () => {
    const { demoAiBudget } = await import("../server/demo-ai");
    const next = vi.fn();
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    for (let n = 0; n < 121; n++) demoAiBudget({} as any, res as any, next);
    expect(next).toHaveBeenCalledTimes(120);
    expect(res.status).toHaveBeenCalledWith(429);
  });
});

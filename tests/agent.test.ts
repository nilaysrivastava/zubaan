import { recognitionText } from "../src/agent/useAgentSpeech";
import { describe, it, expect } from "vitest";
import {
  agentReply,
  parseIntent,
  spokenAmount,
  spokenDate,
  spokenMonth,
  matchChoice,
} from "../src/agent/intents";
import {
  dealProposal,
  demoRows,
  storeDemoRow,
  reportedIncome,
} from "../src/agent/model";
import { initialStore, newDraft } from "../src/lib/seed";
import { applyDraftPatch } from "../src/lib/cloud-domain";
const today = "2026-11-30";
describe("voice agent understanding and safety", () => {
  it("understands a day off without treating a question as a write", () => {
    expect(parseIntent("I am not coming tomorrow", today)).toMatchObject({
      kind: "entry",
      type: "leave",
      date: "2026-12-01",
    });
    expect(parseIntent("How much is my salary?", today)).toEqual({
      kind: "pay",
    });
  });
  it("requires missing dates instead of silently using today", () =>
    expect(parseIntent("Log a day off", today)).toMatchObject({
      kind: "entry",
      date: undefined,
    }));
  it("does not guess which of two requested changes should be saved", () =>
    expect(
      parseIntent("Take leave tomorrow and an advance 500", today),
    ).toEqual({ kind: "multiple" }));
  it.each([
    "no",
    "cancel",
    "do not record leave tomorrow",
    "don't share my receipt",
  ])("does not turn a negative request into a mutation: %s", (text) =>
    expect(parseIntent(text, today)).toEqual({ kind: "cancel" }),
  );
  it.each(["stop", "stop listening", "pause"])(
    "can stop a voice session: %s",
    (text) => expect(parseIntent(text, today)).toEqual({ kind: "pause" }),
  );
  it("accepts clear confirmations but never saves a qualified yes", () => {
    expect(agentReply("yes please")).toBe("yes");
    expect(agentReply("हाँ")).toBe("yes");
    expect(agentReply("ಹೌದು")).toBe("yes");
    expect(agentReply("yes but change the amount")).toBe("unknown");
    expect(agentReply("no, not 500")).toBe("unknown");
  });
  it("recognizes Hindi and Kannada leave requests", () => {
    expect(parseIntent("कल छुट्टी चाहिए", today)).toMatchObject({
      kind: "entry",
      date: "2026-12-01",
    });
    expect(parseIntent("ನಾಳೆ ರಜೆ ಬೇಕು", today)).toMatchObject({
      kind: "entry",
      date: "2026-12-01",
    });
  });
  it("does not interpret ambiguous kal or impossible dates", () => {
    expect(spokenDate("kal", today)).toBeUndefined();
    expect(spokenDate("2026-02-31", today)).toBeUndefined();
  });
  it("crosses month and year boundaries correctly", () => {
    expect(spokenDate("tomorrow", "2026-12-31")).toBe("2027-01-01");
    expect(spokenMonth("next month", "", "2026-12-31")).toBe("2027-01");
  });
  it("handles explicit weekday and month requests", () => {
    expect(spokenDate("Friday", today)).toBe("2026-12-04");
    expect(spokenMonth("Explain March pay", "2026-11", today)).toBe("2026-03");
  });
  it("does not infer an amount from multiple numbers or a date", () => {
    expect(spokenAmount("2026-12-01")).toBeUndefined();
    expect(spokenAmount("500 or 600")).toBeUndefined();
    expect(spokenAmount("advance ₹6,000")).toBe(6000);
  });
  it("distinguishes no payment from an unmentioned amount", () => {
    expect(parseIntent("I haven't been paid", today)).toMatchObject({
      kind: "payment",
      status: "none",
    });
    expect(parseIntent("I received my salary", today)).toMatchObject({
      kind: "payment",
      status: undefined,
    });
  });
  it("does not select a household from an ambiguous surname", () => {
    const choices = [
      { id: "1", label: "Mrs Sharma" },
      { id: "2", label: "Mr Sharma" },
    ];
    expect(matchChoice("Sharma", choices)).toBeUndefined();
    expect(matchChoice("second", choices)).toBe("2");
  });
  it("selects a unique named household without relying on list order", () =>
    expect(
      matchChoice("for Lakshmi", [
        { id: "1", label: "Mrs Sharma" },
        { id: "2", label: "Lakshmi" },
      ]),
    ).toBe("2"));
});
describe("voice deal proposals use the same independent approval rules", () => {
  function draft() {
    const d = newDraft();
    d.people.worker.name = "Kamla";
    d.people.employer.name = "Sharma";
    d.consents.worker = d.consents.employer = new Date().toISOString();
    return d;
  }
  it("cannot save speaking turns before both consents", () => {
    const d = draft();
    d.consents.employer = "";
    expect(() =>
      dealProposal(d, "worker", "salary 6000", { monthly_pay: 6000 }),
    ).toThrow(/Both/);
  });
  it("retains opposing interpretations without silently choosing the worker value", () => {
    const d = draft();
    d.terms.paid_leaves_per_month = 2;
    const next = dealProposal(d, "worker", "4 paid leaves", {
      paid_leaves_per_month: 4,
    });
    expect(next.terms.paid_leaves_per_month).toBe(2);
    expect(next.heard.worker.paid_leaves_per_month).toBe(4);
    expect(next.terms.monthly_pay).toBeNull();
    expect(() => applyDraftPatch(d, next, "worker")).not.toThrow();
  });
  it("revokes an old own approval when new words disagree with it", () => {
    const d = draft();
    d.terms.paid_leaves_per_month = 2;
    d.heard.worker.paid_leaves_per_month = 2;
    d.confirmations.worker.paid_leaves_per_month = {
      value: 2,
      at: new Date().toISOString(),
    };
    const next = dealProposal(d, "worker", "4 paid leaves", {
      paid_leaves_per_month: 4,
    });
    expect(next.confirmations.worker.paid_leaves_per_month).toBeUndefined();
  });
  it("requires both approvals again when a canonical term changes", () => {
    const d = draft();
    d.terms.monthly_pay = 6000;
    d.confirmations.worker.monthly_pay = d.confirmations.employer.monthly_pay =
      { value: 6000, at: new Date().toISOString() };
    d.final.worker = "yes";
    const next = dealProposal(d, "employer", "salary 6500", {
      monthly_pay: 6500,
    });
    expect(next.confirmations.worker.monthly_pay).toBeUndefined();
    expect(next.final.worker).toBe("");
    expect(() => applyDraftPatch(d, next, "employer")).not.toThrow();
  });
  it("preserves a partner approval when a repeated value is unchanged", () => {
    const d = draft();
    d.terms.monthly_pay = 6000;
    d.confirmations.worker.monthly_pay = {
      value: 6000,
      at: new Date().toISOString(),
    };
    const next = dealProposal(d, "employer", "salary 6000", {
      monthly_pay: 6000,
    });
    expect(next.confirmations.worker.monthly_pay).toEqual(
      d.confirmations.worker.monthly_pay,
    );
    expect(() => applyDraftPatch(d, next, "employer")).not.toThrow();
  });
  it("does not rewrite a final approved speaking turn", () => {
    const d = draft();
    d.final.worker = "yes";
    expect(() =>
      dealProposal(d, "worker", "salary 9000", { monthly_pay: 9000 }),
    ).toThrow(/locked/);
  });
  it("keeps unrelated local drafts when a demo log changes", () => {
    const store = initialStore();
    store.draft = draft();
    const rows = demoRows(store, "worker");
    const record = rows.find((r) => r.payload.record)!;
    const updated = storeDemoRow(store, record);
    expect(updated.draft?.id).toBe(store.draft.id);
    expect(updated.promises[0].isDemo).toBe(true);
  });
});

describe("speech result boundaries", () => {
  it("never treats an interim yes as a final answer", () => {
    expect(
      recognitionText([{ isFinal: false, 0: { transcript: "yes" } }]).final,
    ).toBe("");
  });
  it("keeps a qualification in the final transcript", () => {
    expect(
      recognitionText([
        { isFinal: true, 0: { transcript: "yes but change the amount" } },
      ]).final,
    ).toBe("yes but change the amount");
  });
});

describe("demo conversation revisions", () => {
  it("preserves the just-saved revision when rebuilding a draft for the next question", () => {
    const store = initialStore();
    store.draft = newDraft();
    const row = demoRows(store, "worker").find((r) => r.payload.draft)!;
    const updated = { ...row, revision: row.revision + 1 };
    const rebuilt = demoRows(storeDemoRow(store, updated), "worker", [updated]);
    expect(rebuilt.find((r) => r.id === row.id)!.revision).toBe(
      updated.revision,
    );
  });
});

describe("natural voice phrasing and ownership", () => {
  it("accepts an unqualified spoken confirmation label", () =>
    expect(agentReply("Yes, confirm")).toBe("yes"));
  it("recognizes an explicit absence request", () =>
    expect(parseIntent("I will be absent tomorrow", today)).toMatchObject({
      kind: "entry",
      date: "2026-12-01",
    }));
  it("does not count another worker’s receipts as the employer’s income", () => {
    const rows = demoRows(initialStore(), "employer");
    expect(reportedIncome(rows)).toHaveLength(0);
    expect(reportedIncome(rows, "worker")).toHaveLength(2);
  });
});

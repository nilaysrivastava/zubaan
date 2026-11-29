import { describe, it, expect } from "vitest";
import {
  applyDraftPatch,
  applyCommand,
  memberRole,
  sealDraft,
  type CloudRow,
} from "../src/lib/cloud-domain";
import { newDraft, seedPromise } from "../src/lib/seed";
import { parseLogSpeech, classifyReply } from "../src/lib/understand";
const worker = "11111111-1111-4111-8111-111111111111",
  employer = "22222222-2222-4222-8222-222222222222";
function row(): CloudRow {
  const d = newDraft();
  d.people = {
    worker: { name: "Kamla", language: "kn-IN" },
    employer: { name: "Sharma", language: "hi-IN" },
  };
  d.consents = {
    worker: new Date().toISOString(),
    employer: new Date().toISOString(),
  };
  d.terms.monthly_pay = 6000;
  return {
    id: d.id,
    created_by: worker,
    worker_id: worker,
    employer_id: employer,
    payload: { draft: d, record: null },
    revision: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}
describe("server-enforced independent identity", () => {
  it("rejects outsiders even if they know the record ID", () =>
    expect(() => memberRole(row(), "outsider")).toThrow());
  it("binds the role to the actual account ID", () => {
    expect(memberRole(row(), worker)).toBe("worker");
    expect(memberRole(row(), employer)).toBe("employer");
  });
  it("cannot confirm a term as the other person", () => {
    const r = row(),
      d = structuredClone(r.payload.draft!);
    d.confirmations.employer.monthly_pay = {
      value: 6000,
      at: new Date().toISOString(),
    };
    expect(() => applyDraftPatch(r.payload.draft!, d, "worker")).toThrow(
      /other participant/,
    );
  });
  it("cannot consent for the other person", () => {
    const r = row(),
      d = structuredClone(r.payload.draft!);
    d.consents.employer = "";
    expect(() => applyDraftPatch(r.payload.draft!, d, "worker")).toThrow();
  });
  it("cannot rewrite the other person’s words", () => {
    const r = row(),
      d = structuredClone(r.payload.draft!);
    d.transcripts.employer = "I agree";
    expect(() => applyDraftPatch(r.payload.draft!, d, "worker")).toThrow();
  });
  it("stamps own approval on the server and checks its value", () => {
    const r = row(),
      d = structuredClone(r.payload.draft!);
    d.confirmations.worker.monthly_pay = {
      value: 6000,
      at: "forged timestamp",
    };
    const saved = applyDraftPatch(r.payload.draft!, d, "worker");
    expect(saved.confirmations.worker.monthly_pay!.at).not.toBe(
      "forged timestamp",
    );
    d.confirmations.worker.monthly_pay!.value = 9000;
    expect(() => applyDraftPatch(r.payload.draft!, d, "worker")).toThrow(
      /exactly/,
    );
  });
  it("accepts untouched partner approvals after PostgreSQL JSONB reorders keys", () => {
    const r = row(),
      before = r.payload.draft!;
    before.confirmations.worker.monthly_pay = {
      at: new Date().toISOString(),
      value: 6000,
    };
    const incoming = structuredClone(before);
    incoming.confirmations.employer.monthly_pay = {
      value: 6000,
      at: new Date().toISOString(),
    };
    const saved = applyDraftPatch(before, incoming, "employer");
    expect(saved.confirmations.worker.monthly_pay).toEqual(
      before.confirmations.worker.monthly_pay,
    );
    expect(saved.confirmations.employer.monthly_pay!.value).toBe(6000);
  });
  it("will not seal with one account in both roles", () => {
    const r = row(),
      p = seedPromise();
    r.payload.draft = {
      ...r.payload.draft!,
      terms: p.versions[0].terms,
      confirmations: p.versions[0].confirmations,
      final: p.versions[0].final,
    };
    r.employer_id = r.worker_id;
    expect(() => sealDraft(r)).toThrow(/different/);
  });
  it("requires both final confirmations", () =>
    expect(() => sealDraft(row())).toThrow());
  it("cannot use a final yes to bypass term read-back", () => {
    const r = row(),
      d = structuredClone(r.payload.draft!);
    d.final.worker = new Date().toISOString();
    expect(() => applyDraftPatch(r.payload.draft!, d, "worker")).toThrow(
      /each term/,
    );
  });
  it("forbids employer payment reports", () => {
    const r = row();
    r.payload = { draft: null, record: seedPromise() };
    expect(() =>
      applyCommand(
        r,
        { kind: "payment", month: "2026-03", status: "full" },
        "employer",
      ),
    ).toThrow(/worker/);
  });
  it("forbids confirming your own log entry", () => {
    const r = row();
    r.payload = { draft: null, record: seedPromise() };
    const entry = r.payload.record!.entries.find(
      (e) => e.status === "pending",
    )!;
    expect(() =>
      applyCommand(
        r,
        { kind: "respond", entryId: entry.id, status: "confirmed" },
        "worker",
      ),
    ).toThrow(/other participant/);
  });
  it("computes the amount on the server, ignoring a supplied full-payment amount", () => {
    const r = row();
    r.payload = { draft: null, record: seedPromise() };
    const next = applyCommand(
      r,
      { kind: "payment", month: "2026-03", status: "full", amount: 999999 },
      "worker",
    );
    expect(next.record!.payments.at(-1)!.amount).toBe(5800);
  });
});
describe("voice intent fallbacks", () => {
  it("recognizes negative replies before positive words", () => {
    expect(classifyReply("nahi, I do not agree")).toBe("no");
    expect(classifyReply("illa")).toBe("no");
    expect(classifyReply("ಹೌದು")).toBe("yes");
    expect(classifyReply("maybe")).toBe("unknown");
  });
  it("understands relative dates without timezone drift", () => {
    expect(
      parseLogSpeech("tomorrow half day leave", "2026-11-30"),
    ).toMatchObject({ type: "half_day", date: "2026-12-01" });
    expect(parseLogSpeech("yesterday extra cooking", "2026-03-01").date).toBe(
      "2026-02-28",
    );
  });
  it("extracts advances without counting them as extra work", () =>
    expect(parseLogSpeech("advance 500 rupees", "2026-03-01")).toMatchObject({
      type: "advance",
      amount: 500,
    }));
});

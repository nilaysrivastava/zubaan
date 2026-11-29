import { describe, it, expect } from "vitest";
import {
  calculatePay,
  canSeal,
  changeTerm,
  versionForMonth,
  sameValue,
  validTerms,
} from "../src/lib/rules";
import { seedPromise, demoTerms, newDraft } from "../src/lib/seed";
import { extractConservative, normaliseNumbers } from "../src/lib/extract";
import { emptyTerms, emptyConfirmations, type Entry } from "../src/lib/types";
const entry = (patch: Partial<Entry> = {}): Entry => ({
  id: crypto.randomUUID(),
  date: "2026-03-13",
  type: "leave",
  amount: 0,
  note: "Test leave",
  createdBy: "worker",
  status: "confirmed",
  ...patch,
});
describe("payday makes no assumptions", () => {
  it("reproduces the plan: 6000 - 200 = 5800, excluding dispute", () => {
    const p = seedPromise(),
      r = calculatePay(p.versions[0].terms, p.entries, "2026-03");
    expect(r.due).toBe(5800);
    expect(r.excluded).toHaveLength(1);
    expect(r.bonus).toBe(0);
    expect(r.provisional).toBe(true);
  });
  it("never deducts without an agreed deduction rule", () => {
    const p = seedPromise();
    expect(
      calculatePay(
        { ...demoTerms, leave_deduction_per_day: null },
        p.entries,
        "2026-03",
      ).due,
    ).toBe(6000);
  });
  it("never assumes a paid-leave allowance of zero", () => {
    expect(
      calculatePay(
        { ...demoTerms, paid_leaves_per_month: null },
        [entry()],
        "2026-03",
      ).deduction,
    ).toBe(0);
  });
  it("does not add extra-work pay without a rate", () => {
    expect(
      calculatePay(
        { ...demoTerms, extra_work_rate: null },
        [entry({ type: "extra_work" })],
        "2026-03",
      ).bonus,
    ).toBe(0);
  });
  it("excludes pending advances and disputed leaves", () => {
    const r = calculatePay(
      demoTerms,
      [
        entry({ type: "advance", amount: 1000, status: "pending" }),
        entry({ status: "disputed" }),
      ],
      "2026-03",
    );
    expect(r.due).toBe(6000);
    expect(r.excluded).toHaveLength(2);
  });
  it("uses confirmed half days, not weekly offs, and ignores other months", () => {
    const r = calculatePay(
      { ...demoTerms, paid_leaves_per_month: 0 },
      [
        entry({ type: "half_day" }),
        entry({ date: "2026-03-15" }),
        entry({ date: "2026-04-01" }),
      ],
      "2026-03",
    );
    expect(r.leaves).toBe(0.5);
    expect(r.due).toBe(5900);
  });
  it("does not double-count duplicate leaves or extra-work days", () => {
    const r = calculatePay(
      { ...demoTerms, paid_leaves_per_month: 0 },
      [
        entry(),
        entry(),
        entry({ type: "extra_work" }),
        entry({ type: "extra_work" }),
      ],
      "2026-03",
    );
    expect(r.leaves).toBe(1);
    expect(r.extraDays).toBe(1);
    expect(r.due).toBe(5950);
  });
  it("subtracts confirmed advances to the paise", () => {
    expect(
      calculatePay(
        demoTerms,
        [entry({ type: "advance", amount: 125.35 })],
        "2026-03",
      ).due,
    ).toBe(5874.65);
  });
  it("does not invent monthly pay", () => {
    expect(calculatePay(emptyTerms(), [], "2026-03").due).toBeNull();
  });
});
describe("two people, same values", () => {
  it("requires matching term approval AND both final approvals", () => {
    const p = seedPromise(),
      v = p.versions[0];
    expect(canSeal(v.terms, v.confirmations, v.final)).toBe(true);
    expect(canSeal(v.terms, v.confirmations, { ...v.final, worker: "" })).toBe(
      false,
    );
    v.confirmations.worker.paid_leaves_per_month!.value = 4;
    expect(canSeal(v.terms, v.confirmations, v.final)).toBe(false);
  });
  it("never seals an empty promise", () =>
    expect(
      canSeal(emptyTerms(), emptyConfirmations(), {
        worker: "yes",
        employer: "yes",
      }),
    ).toBe(false));
  it("clears both approvals on a term change without mutating history", () => {
    const v = seedPromise().versions[0],
      old = JSON.stringify(v);
    const result = changeTerm(v.terms, v.confirmations, "monthly_pay", 6500);
    expect(result.confirmations.worker.monthly_pay).toBeUndefined();
    expect(result.confirmations.employer.monthly_pay).toBeUndefined();
    expect(result.final).toEqual({ worker: "", employer: "" });
    expect(JSON.stringify(v)).toBe(old);
  });
  it("selects the version effective for a historic month", () => {
    const v = seedPromise().versions[0];
    const v2 = {
      ...v,
      id: "second",
      number: 2,
      effectiveFrom: "2026-06-01",
      terms: { ...v.terms, monthly_pay: 6500 },
    };
    expect(versionForMonth([v, v2], "2026-03")?.terms.monthly_pay).toBe(6000);
    expect(versionForMonth([v, v2], "2026-06")?.terms.monthly_pay).toBe(6500);
    expect(versionForMonth([v, v2], "2026-02")).toBeUndefined();
  });
  it("rejects impossible dates and time values", () => {
    expect(validTerms({ ...emptyTerms(), start_date: "2026-02-31" })).toBe(
      false,
    );
    expect(validTerms({ ...emptyTerms(), start_time: "25:90" })).toBe(false);
  });
  it("compares task lists independently of word order", () =>
    expect(sameValue(["Cooking", "Cleaning"], ["cleaning", "cooking"])).toBe(
      true,
    ));
  it("starts revisions with no borrowed approvals", () => {
    const d = newDraft();
    expect(d.confirmations).toEqual(emptyConfirmations());
    expect(d.consents.worker).toBe("");
  });
  it("rejects invalid payday and negative pay values", () => {
    expect(validTerms({ ...emptyTerms(), pay_date: 32 })).toBe(false);
    expect(validTerms({ ...emptyTerms(), monthly_pay: -1 })).toBe(false);
  });
});
describe("conservative extraction", () => {
  it("keeps unsaid fields empty", () => {
    const { terms } = extractConservative("salary 6000 per month");
    expect(terms.monthly_pay).toBe(6000);
    expect(terms.paid_leaves_per_month).toBeNull();
    expect(terms.extra_work_rate).toBeNull();
  });
  it("normalises Indian digits and number words", () => {
    expect(normaliseNumbers("छह हजार")).toBe("6000");
    expect(normaliseNumbers("೬೦೦೦")).toBe("6000");
    expect(normaliseNumbers("six thousand five hundred")).toBe("6500");
  });
  it("extracts the explicit sample without adding start date", () => {
    const r = extractConservative(
      "Cooking and cleaning from 7 to 10, salary 6000, Sunday off, 2 paid leaves, deduct 200, extra work 150, payday 5",
    );
    expect(r.terms).toMatchObject({
      monthly_pay: 6000,
      paid_leaves_per_month: 2,
      weekly_off: "Sunday",
      start_time: "07:00",
      end_time: "10:00",
      extra_work_rate: 150,
      pay_date: 5,
      start_date: null,
    });
  });
  it("flags unclear terms without deciding", () =>
    expect(
      extractConservative("sometimes extra work").unclear.length,
    ).toBeGreaterThan(0));
});

import { describe, it, expect } from "vitest";
import { commandOutcome } from "../src/agent/outcome";
import { demoRows } from "../src/agent/model";
import { initialStore } from "../src/lib/seed";
const row = () => demoRows(initialStore(), "worker")[0];
describe("completed actions show the actual saved state", () => {
  it("keeps pending entries outside pay and links to that exact entry", () => {
    const r = row(),
      e = r.payload.record!.entries.find((e) => e.status === "pending")!;
    const result = commandOutcome(r, { kind: "entry", entryId: e.id })!;
    expect(result.status).toBe("Awaiting partner");
    expect(result.fields).toContainEqual({
      label: "Pay treatment",
      value: "Excluded from pay",
    });
    expect(result.target).toMatchObject({
      rowId: r.id,
      section: "activity",
      entryId: e.id,
    });
  });
  it("does not drift to a newer entry after another record is added", () => {
    const r = row(),
      e = r.payload.record!.entries[0];
    r.payload.record!.entries.push({ ...e, id: "newer" });
    expect(
      commandOutcome(r, { kind: "entry", entryId: e.id })!.target.entryId,
    ).toBe(e.id);
  });
  it("reflects a partner response in the result when records refresh", () => {
    const r = row(),
      e = r.payload.record!.entries[0];
    e.status = "confirmed";
    expect(commandOutcome(r, { kind: "respond", entryId: e.id })).toMatchObject(
      { status: "Confirmed", tone: "confirmed" },
    );
    e.status = "disputed";
    expect(commandOutcome(r, { kind: "respond", entryId: e.id })).toMatchObject(
      {
        status: "Disputed",
        explanation: expect.stringContaining("excluded from pay"),
      },
    );
  });
  it("shows persisted payment values, not the original spoken amount", () => {
    const r = row(),
      p = r.payload.record!.payments[0];
    p.amount = 4200;
    p.due = 5800;
    expect(
      commandOutcome(r, { kind: "payment", month: p.month })!.fields,
    ).toContainEqual({
      label: "Remaining against this report",
      value: "₹1,600",
    });
  });
  it("opens the independently approved receipt after sealing", () => {
    const r = row();
    expect(commandOutcome(r, { kind: "seal" })).toMatchObject({
      tone: "confirmed",
      target: { rowId: r.id, section: "receipt" },
    });
  });
  it("never invents a completed record for a missing entry or payment", () => {
    expect(
      commandOutcome(row(), { kind: "respond", entryId: "missing" }),
    ).toBeNull();
    expect(
      commandOutcome(row(), { kind: "payment", month: "2030-01" }),
    ).toBeNull();
  });
});

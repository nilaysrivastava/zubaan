import { describe, it, expect } from "vitest";
import { flushOutbox, isConnectionError, type Queued } from "../src/lib/outbox";
const item = (id: string): Queued => ({
  id,
  rowId: "r1",
  command: { kind: "entry", type: "leave", date: "2026-12-02" },
  label: "Day off",
  at: "2026-11-30T10:00:00Z",
});
describe("offline outbox", () => {
  it("tells connection failures from real refusals", () => {
    expect(isConnectionError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isConnectionError(new Error("The server is waking up"))).toBe(true);
    expect(
      isConnectionError(Object.assign(new Error("Conflict"), { status: 409 })),
    ).toBe(false);
  });
  it("sends in order, drops refused items and keeps the rest when still offline", async () => {
    const result = await flushOutbox(
      [item("a"), item("b"), item("c"), item("d")],
      async (q) => {
        if (q.id === "b")
          throw Object.assign(new Error("Invalid"), { status: 400 });
        if (q.id === "c") throw new TypeError("Failed to fetch");
      },
    );
    expect(result.sent.map((q) => q.id)).toEqual(["a"]);
    expect(result.failed.map((q) => q.id)).toEqual(["b"]);
    expect(result.left.map((q) => q.id)).toEqual(["c", "d"]);
  });
});

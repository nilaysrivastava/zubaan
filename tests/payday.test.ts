import { describe, it, expect } from "vitest";
import { nextPayday, paydayIcs } from "../src/lib/payday";

describe("payday reminders", () => {
  it("finds the next payday, rolling into next month and clamping short months", () => {
    expect(nextPayday(5, "2026-11-30")).toEqual({
      date: "2026-12-05",
      daysAway: 5,
    });
    expect(nextPayday(30, "2026-11-30")).toEqual({
      date: "2026-11-30",
      daysAway: 0,
    });
    expect(nextPayday(31, "2027-02-10")).toEqual({
      date: "2027-02-28",
      daysAway: 18,
    });
    expect(nextPayday(5, "2026-12-31")).toEqual({
      date: "2027-01-05",
      daysAway: 5,
    });
  });
  it("writes a monthly calendar event that repeats on payday", () => {
    const ics = paydayIcs({
      payDate: 5,
      firstDate: "2026-12-05",
      title: "Payday, Kamla & Mrs Sharma",
      description: "Check the breakdown in Zubaan",
      uid: "p1",
    });
    expect(ics).toContain("DTSTART;VALUE=DATE:20261205");
    expect(ics).toContain("RRULE:FREQ=MONTHLY;BYMONTHDAY=5");
    expect(ics).toContain("SUMMARY:Payday\\, Kamla & Mrs Sharma");
    expect(
      paydayIcs({
        payDate: 31,
        firstDate: "2026-12-31",
        title: "t",
        description: "d",
        uid: "x",
      }),
    ).toContain("BYMONTHDAY=-1");
  });
});

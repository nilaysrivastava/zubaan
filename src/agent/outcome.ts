import type { AgentRow } from "./model";
import type { RecordTarget } from "../lib/navigation";
import { currency, displayTerm, labels, termKeys } from "../lib/types";
export type Outcome = {
  title: string;
  status: string;
  tone: "pending" | "confirmed" | "disputed" | "reported";
  fields: { label: string; value: string }[];
  explanation: string;
  target: RecordTarget;
  actionLabel: string;
};
const typeLabels = {
  leave: "Day off",
  half_day: "Half-day leave",
  advance: "Advance",
  extra_work: "Extra work",
};
export function commandOutcome(
  row: AgentRow,
  command: { kind: string; entryId?: string; month?: string },
): Outcome | null {
  const p = row.payload.record;
  if (!p) return null;
  if (command.kind === "entry" || command.kind === "respond") {
    const e = command.entryId
      ? p.entries.find((e) => e.id === command.entryId)
      : p.entries.at(-1);
    if (!e) return null;
    const status =
      e.status === "pending"
        ? "Awaiting partner"
        : e.status === "disputed"
          ? "Disputed"
          : "Confirmed";
    return {
      title:
        command.kind === "entry"
          ? `${typeLabels[e.type]} recorded`
          : `${typeLabels[e.type]} ${e.status}`,
      status,
      tone: e.status,
      fields: [
        {
          label: "Date",
          value: new Date(e.date + "T12:00:00").toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
          }),
        },
        ...(e.type === "advance"
          ? [{ label: "Amount", value: currency(e.amount) }]
          : []),
        { label: "Added by", value: p.people[e.createdBy].name },
        {
          label: "Pay treatment",
          value:
            e.status === "confirmed"
              ? "Included only under agreed rules"
              : "Excluded from pay",
        },
      ],
      explanation:
        e.status === "pending"
          ? "Your request is saved. Your partner must confirm it before it can affect pay."
          : e.status === "disputed"
            ? "The disagreement stays visible in the shared record and is excluded from pay."
            : "Both sides can now see this answer in the shared record. Only the rules you agreed will apply.",
      target: {
        rowId: row.id,
        section: "activity",
        entryId: e.id,
        month: e.date.slice(0, 7),
      },
      actionLabel: "View this entry",
    };
  }
  if (command.kind === "payment") {
    const payment = p.payments.find((x) => x.month === command.month);
    if (!payment) return null;
    return {
      title: "Payment report saved",
      status: "Reported by worker",
      tone: "reported",
      fields: [
        {
          label: "Month",
          value: new Date(payment.month + "-02T12:00:00").toLocaleDateString(
            "en-IN",
            { month: "long", year: "numeric" },
          ),
        },
        { label: "Reported received", value: currency(payment.amount) },
        { label: "Recorded due", value: currency(payment.due) },
        {
          label: "Remaining against this report",
          value: currency(Math.max(0, payment.due - payment.amount)),
        },
      ],
      explanation:
        "This records what the worker reported receiving. It is not a bank confirmation, and no money was transferred.",
      target: { rowId: row.id, section: "payday", month: payment.month },
      actionLabel: "View payment record",
    };
  }
  if (command.kind === "seal") {
    const v = p.versions.at(-1);
    if (!v) return null;
    return {
      title: "A promise, kept",
      status: `Both approved · version ${v.number}`,
      tone: "confirmed",
      fields: termKeys
        .filter((k) => v.terms[k] !== null)
        .map((k) => ({ label: labels[k], value: displayTerm(k, v.terms[k]) })),
      explanation: `Your shared agreement is saved, effective ${v.effectiveFrom}. Each person approved their own side. Missing terms remain not agreed.`,
      target: { rowId: row.id, section: "receipt" },
      actionLabel: "Open shared promise",
    };
  }
  return null;
}

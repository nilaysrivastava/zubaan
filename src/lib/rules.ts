import {
  termKeys,
  type Terms,
  type TermValue,
  type Confirmations,
  type Version,
  type Entry,
  type Role,
} from "./types";
export function sameValue(a: TermValue, b: TermValue): boolean {
  const normal = (v: TermValue) =>
    Array.isArray(v)
      ? [...v].map((s) => s.trim().toLowerCase()).sort()
      : typeof v === "string"
        ? v.trim().toLowerCase()
        : v;
  return JSON.stringify(normal(a)) === JSON.stringify(normal(b));
}
export function allConfirmed(terms: Terms, c: Confirmations) {
  return termKeys.every(
    (k) =>
      terms[k] === null ||
      (c.worker[k] &&
        c.employer[k] &&
        sameValue(c.worker[k]!.value, terms[k]) &&
        sameValue(c.employer[k]!.value, terms[k])),
  );
}
export function canSeal(
  terms: Terms,
  c: Confirmations,
  final: Record<Role, string>,
) {
  return (
    termKeys.some((k) => terms[k] !== null) &&
    allConfirmed(terms, c) &&
    Boolean(final.worker && final.employer)
  );
}
export function validTerms(t: Terms): boolean {
  return termKeys.every((k) => {
    const v = t[k];
    if (v === null) return true;
    if (
      [
        "monthly_pay",
        "paid_leaves_per_month",
        "leave_deduction_per_day",
        "extra_work_rate",
        "pay_date",
      ].includes(k)
    ) {
      return (
        typeof v === "number" &&
        Number.isFinite(v) &&
        v >= 0 &&
        (k !== "pay_date" || (v >= 1 && v <= 31 && Number.isInteger(v))) &&
        (k !== "paid_leaves_per_month" || v <= 31)
      );
    }
    if (k === "start_date")
      return (
        typeof v === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(v) &&
        !Number.isNaN(Date.parse(v)) &&
        new Date(v).toISOString().slice(0, 10) === v
      );
    if (k === "start_time" || k === "end_time")
      return typeof v === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
    if (k === "tasks")
      return (
        Array.isArray(v) &&
        v.length > 0 &&
        v.every((x) => typeof x === "string" && x.length > 0 && x.length < 300)
      );
    if (k === "weekly_off")
      return (
        typeof v === "string" &&
        [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ].includes(v)
      );
    return typeof v === "string" && v.length > 0 && v.length < 300;
  });
}
export function changeTerm(
  terms: Terms,
  c: Confirmations,
  key: keyof Terms,
  value: TermValue,
) {
  const confirmations: Confirmations = {
    worker: { ...c.worker },
    employer: { ...c.employer },
  };
  delete confirmations.worker[key];
  delete confirmations.employer[key];
  return {
    terms: { ...terms, [key]: value },
    confirmations,
    final: { worker: "", employer: "" },
  };
}
export function versionForMonth(versions: Version[], month: string) {
  return [...versions]
    .filter((v) => v.effectiveFrom.slice(0, 7) <= month)
    .sort(
      (a, b) =>
        b.effectiveFrom.localeCompare(a.effectiveFrom) || b.number - a.number,
    )[0];
}
export function calculatePay(terms: Terms, entries: Entry[], month: string) {
  const period = entries.filter((e) => e.date.startsWith(month));
  const confirmed = period.filter((e) => e.status === "confirmed");
  const off = String(terms.weekly_off ?? "").toLowerCase();
  const isOff = (date: string) =>
    new Date(`${date}T12:00:00Z`)
      .toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })
      .toLowerCase() === off;
  // A full-day and half-day entry on the same date cannot double-count a leave.
  const days = new Map<string, number>();
  for (const e of confirmed.filter(
    (e) => e.type === "leave" || e.type === "half_day",
  ))
    if (!isOff(e.date))
      days.set(
        e.date,
        Math.min(
          1,
          (days.get(e.date) ?? 0) + (e.type === "half_day" ? 0.5 : 1),
        ),
      );
  const leaves = [...days.values()].reduce((a, b) => a + b, 0);
  const paid =
    typeof terms.paid_leaves_per_month === "number"
      ? terms.paid_leaves_per_month
      : null;
  const extra = paid === null ? 0 : Math.max(0, leaves - paid);
  const rate =
    typeof terms.leave_deduction_per_day === "number"
      ? terms.leave_deduction_per_day
      : null;
  const deduction = rate === null ? 0 : extra * rate;
  const extraDays = new Set(
    confirmed.filter((e) => e.type === "extra_work").map((e) => e.date),
  ).size;
  const extraRate =
    typeof terms.extra_work_rate === "number" ? terms.extra_work_rate : null;
  const bonus = extraRate === null ? 0 : extraDays * extraRate;
  const advances = confirmed
    .filter((e) => e.type === "advance")
    .reduce((s, e) => s + e.amount, 0);
  const base = typeof terms.monthly_pay === "number" ? terms.monthly_pay : null;
  const due =
    base === null
      ? null
      : Math.round((base - deduction + bonus - advances) * 100) / 100;
  const excluded = period.filter((e) => e.status !== "confirmed");
  const notes: string[] = [];
  if (paid === null && leaves)
    notes.push("Paid leave allowance not agreed. No leave deduction applied.");
  if (rate === null && leaves)
    notes.push("Deduction rule not agreed. No leave deduction applied.");
  if (extraRate === null && extraDays)
    notes.push("Extra-work rate not agreed. No extra-work pay added.");
  if (due !== null && due < 0)
    notes.push(
      "Advances or deductions exceed monthly pay. Discuss this balance together.",
    );
  return {
    base,
    leaves,
    paid,
    extra,
    deduction,
    extraDays,
    bonus,
    advances,
    due,
    excluded,
    notes,
    provisional: excluded.length > 0,
  };
}

export type Role = "worker" | "employer";
export type Lang = "en-IN" | "hi-IN" | "kn-IN" | "ta-IN" | "te-IN";
export const roles: Role[] = ["employer", "worker"];
export interface Person {
  name: string;
  language: Lang;
}
export const termKeys = [
  "tasks",
  "days",
  "start_time",
  "end_time",
  "monthly_pay",
  "weekly_off",
  "paid_leaves_per_month",
  "leave_deduction_per_day",
  "extra_work_rate",
  "pay_date",
  "start_date",
] as const;
export type TermKey = (typeof termKeys)[number];
export type TermValue = string | number | string[] | null;
export type Terms = Record<TermKey, TermValue>;
export type Confirmations = Record<
  Role,
  Partial<Record<TermKey, { value: TermValue; at: string }>>
>;
export interface Version {
  id: string;
  number: number;
  terms: Terms;
  confirmations: Confirmations;
  final: Record<Role, string>;
  createdAt: string;
  effectiveFrom: string;
}
export interface Entry {
  id: string;
  type: "leave" | "half_day" | "extra_work" | "advance";
  date: string;
  amount: number;
  note: string;
  createdBy: Role;
  status: "pending" | "confirmed" | "disputed";
  response?: string;
}
export interface Payment {
  id: string;
  month: string;
  due: number;
  amount: number;
  status: "full" | "partial" | "none";
  at: string;
  versionId: string;
}
export interface AuditEvent {
  id: string;
  at: string;
  label: string;
}
export interface PromiseRecord {
  id: string;
  people: Record<Role, Person>;
  versions: Version[];
  entries: Entry[];
  payments: Payment[];
  events: AuditEvent[];
  consents: Record<Role, string>;
  isDemo: boolean;
}
export interface Draft {
  id: string;
  step: number;
  people: Record<Role, Person>;
  consents: Record<Role, string>;
  transcripts: Record<Role, string>;
  terms: Terms;
  heard: Record<Role, Terms>;
  confirmations: Confirmations;
  final: Record<Role, string>;
  index: number;
  role: Role;
  sourceId?: string;
  effectiveFrom?: string;
  error?: string;
}
export interface Store {
  schema: 1;
  promises: PromiseRecord[];
  draft: Draft | null;
  language: Lang;
  onboarded: boolean;
}
export const emptyTerms = (): Terms =>
  Object.fromEntries(termKeys.map((k) => [k, null])) as Terms;
export const emptyConfirmations = (): Confirmations => ({
  worker: {},
  employer: {},
});
export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const localDate = () => new Date().toLocaleDateString("en-CA");
export const currency = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);
export const labels: Record<TermKey, string> = {
  tasks: "Work & responsibilities",
  days: "Working days",
  start_time: "Start time",
  end_time: "Finish time",
  monthly_pay: "Monthly pay",
  weekly_off: "Weekly day off",
  paid_leaves_per_month: "Paid leaves / month",
  leave_deduction_per_day: "Deduction / extra leave",
  extra_work_rate: "Extra work / day",
  pay_date: "Salary paid on",
  start_date: "Starting date",
};
export const numericKeys: TermKey[] = [
  "monthly_pay",
  "paid_leaves_per_month",
  "leave_deduction_per_day",
  "extra_work_rate",
  "pay_date",
];
export function displayTerm(key: TermKey, value: TermValue): string {
  if (value === null) return "Not agreed";
  if (Array.isArray(value)) return value.join(" + ");
  if (
    ["monthly_pay", "leave_deduction_per_day", "extra_work_rate"].includes(key)
  )
    return currency(Number(value));
  if (key === "pay_date") return `Day ${value} of the month`;
  return String(value);
}

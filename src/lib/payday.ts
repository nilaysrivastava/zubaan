// Payday reminders without any notification service: a gentle prompt in the
// app near payday, and a monthly calendar event people can add themselves.
const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) =>
  new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
export function nextPayday(payDate: number, today: string) {
  const [y, m, d] = today.split("-").map(Number);
  let year = y,
    month = m - 1;
  let day = Math.min(payDate, lastDay(year, month));
  if (day < d) {
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
    day = Math.min(payDate, lastDay(year, month));
  }
  const date = `${year}-${pad(month + 1)}-${pad(day)}`;
  const daysAway = Math.round(
    (Date.UTC(year, month, day) - Date.UTC(y, m - 1, d)) / 86400000,
  );
  return { date, daysAway };
}
const icsText = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
export function paydayIcs({
  payDate,
  firstDate,
  title,
  description,
  uid,
}: {
  payDate: number;
  firstDate: string;
  title: string;
  description: string;
  uid: string;
}) {
  const start = firstDate.replace(/-/g, "");
  // Days 29-31 don't exist every month; "last day of the month" keeps it monthly.
  const byDay = payDate > 28 ? -1 : payDate;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Zubaan//Payday reminder//EN",
    "BEGIN:VEVENT",
    `UID:${uid}@zubaan`,
    `DTSTAMP:${start}T000000Z`,
    `DTSTART;VALUE=DATE:${start}`,
    `RRULE:FREQ=MONTHLY;BYMONTHDAY=${byDay}`,
    `SUMMARY:${icsText(title)}`,
    `DESCRIPTION:${icsText(description)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT15H",
    `DESCRIPTION:${icsText(title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
export function downloadIcs(filename: string, ics: string) {
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

import { CalendarPlus } from "lucide-react";
import { downloadIcs, nextPayday, paydayIcs } from "../lib/payday";
export default function PaydayReminder({
  payDate,
  worker,
  employer,
  uid,
  today,
}: {
  payDate: number;
  worker: string;
  employer: string;
  uid: string;
  today: string;
}) {
  return (
    <button
      className="btn secondary full"
      onClick={() =>
        downloadIcs(
          "zubaan-payday.ics",
          paydayIcs({
            payDate,
            firstDate: nextPayday(payDate, today).date,
            title: `Payday · ${worker} & ${employer}`,
            description:
              "Open Zubaan to hear the pay breakdown before paying or receiving. Disputed days stay out until you both agree.",
            uid,
          }),
        )
      }
    >
      <CalendarPlus size={18} />
      Remind me every payday
    </button>
  );
}

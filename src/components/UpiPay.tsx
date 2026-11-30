import { useState } from "react";
import { IndianRupee } from "lucide-react";
// Opens the employer's own UPI app with the agreed amount filled in.
// Zubaan never holds or moves money; the worker still records what arrived.
export const validUpiId = (id: string) =>
  /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/.test(id.trim());
export function upiLink(
  upiId: string,
  payee: string,
  amount: number,
  note: string,
) {
  // Built by hand: several UPI apps don't decode "%40" in the payee address
  // or "+" for spaces, so keep "@" literal (the ID is validated) and use %20.
  const enc = (v: string) => encodeURIComponent(v);
  return `upi://pay?pa=${upiId.trim()}&pn=${enc(payee)}&am=${amount.toFixed(2)}&cu=INR&tn=${enc(note.slice(0, 50))}`;
}
export default function UpiPay({
  amount,
  payee,
  monthLabel,
  storageKey,
}: {
  amount: number;
  payee: string;
  monthLabel: string;
  storageKey: string;
}) {
  const key = `zubaan.upi.${storageKey}`;
  const [upiId, setUpiId] = useState(() => {
    try {
      return localStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  });
  const ok = validUpiId(upiId);
  return (
    <section className="card upi-card">
      <span className="round-icon">
        <IndianRupee />
      </span>
      <h3>Pay {payee} by UPI</h3>
      <label>
        {payee}’s UPI ID
        <input
          value={upiId}
          inputMode="email"
          autoComplete="off"
          placeholder="name@bank"
          onChange={(e) => {
            setUpiId(e.target.value);
            try {
              localStorage.setItem(key, e.target.value.trim());
            } catch {}
          }}
        />
      </label>
      {ok ? (
        <a
          className="btn primary full"
          href={upiLink(upiId, payee, amount, `Zubaan ${monthLabel} pay`)}
        >
          Open UPI app · ₹{amount.toLocaleString("en-IN")}
        </a>
      ) : (
        <button className="btn primary full" disabled>
          Add a UPI ID to pay
        </button>
      )}
      <p className="upi-note">
        Opens your UPI app on this phone with the amount filled in. You confirm
        with your own PIN; Zubaan never moves money. {payee} then records what
        arrived. The UPI ID is saved only on this device.
      </p>
    </section>
  );
}

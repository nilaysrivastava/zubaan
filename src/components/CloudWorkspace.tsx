import { useEffect, useState, useRef, useCallback } from "react";
import { invitationMessage, whatsappShareUrl } from "../lib/share";
import UpiPay from "./UpiPay";
import PaydayReminder from "./PaydayReminder";
import BothSides from "./BothSides";
import {
  AudioLines,
  Plus,
  ShieldCheck,
  Users,
  LogOut,
  Cloud,
  RefreshCw,
  ArrowLeft,
  Mail,
  Copy,
  Check,
  Clock3,
  Wallet,
  CalendarDays,
  AlertTriangle,
  Volume2,
  Download,
  FileText,
  Mic,
  LockKeyhole,
  History,
  Share2,
} from "lucide-react";
import { useAuth } from "../auth/AuthProvider";
import { api } from "../lib/http";
import { type CloudRow } from "../lib/cloud-domain";
import {
  type Draft,
  type Role,
  type Entry,
  termKeys,
  labels,
  displayTerm,
  currency,
  localDate,
  now,
} from "../lib/types";
import { calculatePay, versionForMonth } from "../lib/rules";
import PromiseFlow from "./PromiseFlow";
import { Receipt } from "../App";
import Modal from "./Modal";
import VoiceInput, { Listen } from "./VoiceInput";
import { summary } from "../lib/language";
import { playAudio, setAudioScope } from "../lib/storage";
import { parseLogSpeech } from "../lib/understand";
import { reportedIncome } from "../agent/model";
type Row = CloudRow & { actorRole: Role; inviteEmail?: string | null };
export default function CloudWorkspace({
  initialTarget,
  registerBeforeLeave,
}: {
  initialTarget?: import("../lib/navigation").RecordTarget;
  registerBeforeLeave?: (callback: (() => Promise<boolean>) | null) => void;
} = {}) {
  const { user, signout } = useAuth();
  const [receiptLang, setReceiptLang] = useState(user?.language ?? "en-IN");
  const [rows, setRows] = useState<Row[]>([]),
    [selected, setSelected] = useState<string | null>(null),
    [view, setView] = useState("home"),
    [error, setError] = useState(""),
    [status, setStatus] = useState("Loading your private space…"),
    [modal, setModal] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [inviteEmail, setInviteEmail] = useState(""),
    [inviteLink, setInviteLink] = useState(""),
    [shareLink, setShareLink] = useState(""),
    [month, setMonth] = useState(localDate().slice(0, 7)),
    [partial, setPartial] = useState(""),
    [entry, setEntry] = useState({
      type: "leave" as Entry["type"],
      date: localDate(),
      amount: 0,
      note: "",
    });
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [selected, view]);
  const appliedTarget = useRef<unknown>(null);
  useEffect(() => {
    if (!initialTarget || appliedTarget.current === initialTarget) return;
    if (initialTarget.section === "income") {
      setSelected(null);
      setView("home");
      appliedTarget.current = initialTarget;
      return;
    }
    if (!rows.some((r) => r.id === initialTarget.rowId)) return;
    setSelected(initialTarget.rowId!);
    setView(initialTarget.section);
    if (initialTarget.month) setMonth(initialTarget.month);
    appliedTarget.current = initialTarget;
  }, [initialTarget, rows]);
  useEffect(() => {
    const targetId =
      initialTarget?.section === "income"
        ? "cloud-income"
        : initialTarget?.entryId
          ? "entry-" + initialTarget.entryId
          : null;
    if (!targetId) return;
    const timer = setTimeout(
      () =>
        document
          .getElementById(targetId)
          ?.scrollIntoView({ block: "center", behavior: "smooth" }),
      100,
    );
    return () => clearTimeout(timer);
  }, [initialTarget, view, rows.length]);
  const active = rows.find((r) => r.id === selected);
  const rowRef = useRef<Row | undefined>(active);
  rowRef.current = active;
  const latest = useRef<Draft | null>(null),
    saving = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    conflict = useRef(false);
  const mounted = useRef(true);
  const close = useCallback(() => setModal(null), []);
  function replace(row: Row) {
    setRows((s) =>
      s.some((x) => x.id === row.id)
        ? s.map((x) => (x.id === row.id ? row : x))
        : [row, ...s],
    );
    rowRef.current = row;
  }
  const refresh = useCallback(async () => {
    try {
      const list = await api<Row[]>("/api/cloud");
      if (!mounted.current) return;
      setRows(list);
      setStatus("Private cloud records are up to date");
      setError("");
    } catch (e) {
      if (mounted.current) {
        setError((e as Error).message);
        setStatus("Unable to reach cloud records");
      }
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    const token = new URLSearchParams(location.hash.slice(1)).get("join");
    if (token) {
      api<Row>("/api/cloud/join", { token })
        .then((row) => {
          replace(row);
          setSelected(row.id);
          setView("draft");
          history.replaceState(null, "", location.pathname);
        })
        .catch((e) => setError(e.message));
    }
    const id = setInterval(() => {
      if (!saving.current && !latest.current && !conflict.current)
        void refresh();
    }, 12000);
    return () => {
      mounted.current = false;
      clearInterval(id);
      if (timer.current) clearTimeout(timer.current);
      setAudioScope(null);
    };
  }, [refresh]);
  useEffect(() => {
    setAudioScope(active?.id ?? null);
  }, [active?.id]);
  useEffect(() => {
    registerBeforeLeave?.(async () => {
      if (timer.current) clearTimeout(timer.current);
      for (let n = 0; saving.current && n < 100; n++)
        await new Promise((resolve) => setTimeout(resolve, 50));
      if (saving.current) return false;
      await flush();
      return !latest.current && !saving.current && !conflict.current;
    });
    return () => registerBeforeLeave?.(null);
  }, [registerBeforeLeave]);
  async function flush() {
    if (saving.current || !latest.current || conflict.current) return;
    const row = rowRef.current;
    if (!row) return;
    const draft = latest.current;
    latest.current = null;
    saving.current = true;
    setStatus("Saving your part…");
    try {
      const updated = await api<Row>(`/api/cloud/${row.id}/command`, {
        revision: row.revision,
        command: { kind: "draft", draft },
      });
      rowRef.current = updated;
      if (latest.current)
        replace({
          ...updated,
          payload: { ...updated.payload, draft: latest.current },
        });
      else replace(updated);
      setStatus("Your part is saved to the cloud");
      localStorage.removeItem(`zubaan-recovery:${user!.id}:${row.id}`);
    } catch (e) {
      conflict.current = true;
      setError(
        `${(e as Error).message} Your unsynced draft has been kept on this device.`,
      );
      latest.current = draft;
      localStorage.setItem(
        `zubaan-recovery:${user!.id}:${row.id}`,
        JSON.stringify(draft),
      );
      setStatus("Draft needs your attention");
    } finally {
      saving.current = false;
      if (latest.current && !conflict.current) void flush();
    }
  }
  function patchDraft(draft: Draft) {
    if (conflict.current) return;
    latest.current = draft;
    setRows((s) =>
      s.map((r) =>
        r.id === selected ? { ...r, payload: { ...r.payload, draft } } : r,
      ),
    );
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 650);
  }
  async function command(command: unknown) {
    if (!active || busy) return;
    setError("");
    setBusy(true);
    try {
      await flush();
      if (saving.current || latest.current)
        throw Error("Wait for your draft to save before continuing.");
      const row = rowRef.current!;
      const updated = await api<Row>(`/api/cloud/${row.id}/command`, {
        revision: row.revision,
        command,
      });
      replace(updated);
      setModal(null);
      if ((command as { kind: string }).kind === "seal") setView("receipt");
      if ((command as { kind: string }).kind === "revise") setView("draft");
      setStatus("Saved securely to the cloud");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function create() {
    setBusy(true);
    setError("");
    try {
      const row = await api<Row>("/api/cloud", {
        role: user!.role,
        name: user!.name,
        language: user!.language,
      });
      replace(row);
      setSelected(row.id);
      setView("draft");
      setInviteLink("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function invite() {
    if (!active) return;
    setBusy(true);
    setError("");
    try {
      await flush();
      if (saving.current || latest.current)
        throw Error("Let your draft finish saving first.");
      const result = await api<{ token: string }>(
        `/api/cloud/${active.id}/invite`,
        { username: inviteEmail },
      );
      setInviteLink(`${location.origin}/?invitation=1#join=${result.token}`);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    if (!active) return;
    setBusy(true);
    try {
      const result = await api<{ id: string; token: string }>(
        `/api/cloud/${active.id}/share`,
        {},
      );
      setShareLink(
        `${location.origin}/?receipt=${result.id}#token=${result.token}`,
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const p = active?.payload.record,
    v = p?.versions.at(-1),
    actor = active?.actorRole ?? user!.role,
    personal = p?.people[actor],
    version = p ? versionForMonth(p.versions, month) : undefined,
    pay = version && p ? calculatePay(version.terms, p.entries, month) : null;
  return (
    <div className="cloud-app">
      <header className="cloud-header">
        <button
          className="brand"
          onClick={() => {
            setSelected(null);
            setView("home");
          }}
        >
          <span className="brand-mark">
            <AudioLines size={23} />
          </span>
          <span>zubaan.</span>
        </button>
        <span className="cloud-badge">
          <ShieldCheck size={16} />
          Private workspace
        </span>
        <div>
          <span>{user!.name}</span>
          <button
            className="btn ghost"
            onClick={() =>
              void signout().catch(() =>
                setError(
                  "Could not sign out while disconnected. Reconnect and try again.",
                ),
              )
            }
          >
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </header>
      <main className="cloud-main">
        <div className="cloud-status" role="status">
          <Cloud size={16} />
          {status}
          <button
            className="text-button"
            onClick={() => {
              if (
                latest.current &&
                !confirm(
                  "Reload the latest cloud copy? Your unsynced draft remains in local recovery storage.",
                )
              )
                return;
              latest.current = null;
              conflict.current = false;
              void refresh();
            }}
          >
            <RefreshCw size={15} />
            Reload
          </button>
        </div>
        <button
          className="btn secondary"
          onClick={async () => {
            try {
              const records = [];
              for (const row of active ? [active] : rows)
                records.push(await api(`/api/cloud/${row.id}/export`));
              const url = URL.createObjectURL(
                new Blob(
                  [
                    JSON.stringify(
                      { exportedAt: new Date().toISOString(), records },
                      null,
                      2,
                    ),
                  ],
                  { type: "application/json" },
                ),
              );
              const link = document.createElement("a");
              link.href = url;
              link.download = "zubaan-records.json";
              link.click();
              URL.revokeObjectURL(url);
              setStatus(
                "Your records have been exported. Store the file privately.",
              );
            } catch (e) {
              setError((e as Error).message);
            }
          }}
          disabled={!rows.length}
        >
          <Download size={17} />{" "}
          {active ? "Export this promise + audio" : "Export my records + audio"}
        </button>
        {error && (
          <p className="notice danger" role="alert">
            {error}
          </p>
        )}
        {!active ? (
          <>
            <section
              className={`cloud-welcome ${rows.length ? "has-records" : ""}`}
            >
              <div>
                <p className="eyebrow">YOUR VOICE. YOUR APPROVAL.</p>
                <h1>
                  A clearer promise.
                  <br />A fairer tomorrow.
                </h1>
                <p>
                  Your account can approve only your side. Invite the other
                  person to hear and confirm the same terms.
                </p>
                <button
                  className="btn primary"
                  onClick={() => void create()}
                  disabled={busy}
                >
                  <Mic size={19} />
                  Make a new promise
                </button>
              </div>
              <div className="cloud-welcome-art">
                <ShieldCheck size={45} />
                <strong>
                  Two people.
                  <br />
                  One understanding.
                </strong>
                <p>No one can say “yes” for you.</p>
              </div>
            </section>
            <div className="section-title">
              <div>
                <h2>Your shared promises</h2>
                <p>
                  Only you and the invited participant can open these records.
                </p>
              </div>
              <span className="badge green">
                {status.startsWith("Loading")
                  ? "Loading records…"
                  : `${rows.length} private records`}
              </span>
            </div>
            <div className="cloud-promise-list">
              {rows.map((row) => (
                <button
                  className="cloud-promise-card"
                  key={row.id}
                  onClick={() => {
                    setSelected(row.id);
                    setView(row.payload.draft ? "draft" : "overview");
                    setShareLink("");
                    setInviteLink("");
                    conflict.current = false;
                    latest.current = null;
                  }}
                >
                  <div className="stacked-avatars">
                    <span className="avatar worker">
                      {
                        (
                          row.payload.record?.people ??
                          row.payload.draft!.people
                        ).worker.name[0]
                      }
                    </span>
                    <span className="avatar employer">
                      {
                        (
                          row.payload.record?.people ??
                          row.payload.draft!.people
                        ).employer.name[0]
                      }
                    </span>
                  </div>
                  <h3>
                    {
                      (row.payload.record?.people ?? row.payload.draft!.people)
                        .worker.name
                    }{" "}
                    &{" "}
                    {
                      (row.payload.record?.people ?? row.payload.draft!.people)
                        .employer.name
                    }
                  </h3>
                  <span
                    className={`badge ${row.payload.draft ? "amber" : "green"}`}
                  >
                    {row.payload.draft
                      ? "In progress · needs both voices"
                      : "Both accounts confirmed"}
                  </span>
                  <p>
                    You’re the {row.actorRole}.{" "}
                    {row.worker_id && row.employer_id
                      ? "Your partner has joined."
                      : "Waiting for your partner to join."}
                  </p>
                </button>
              ))}
            </div>
            {!rows.length && !status.startsWith("Loading") && (
              <section className="card empty-state">
                <Users size={35} />
                <h3>Your first promise starts with an invitation.</h3>
                <p>
                  Create a promise, invite the other person by their private
                  username, then each confirm your own terms.
                </p>
              </section>
            )}
            {!status.startsWith("Loading") && (
              <section id="cloud-income" className="card">
                <div className="section-title">
                  <div>
                    <p className="eyebrow">REPORTED RECEIPTS</p>
                    <h2>Income across your households</h2>
                  </div>
                  <Wallet />
                </div>
                <p>
                  Only amounts the worker reported receiving. These are shared
                  records, not bank-verified transactions.
                </p>
                <strong className="pay-total">
                  {currency(
                    reportedIncome(rows).reduce(
                      (total, payment) => total + payment.amount,
                      0,
                    ),
                  )}
                </strong>
                <div className="timeline">
                  {rows
                    .filter((row) => row.actorRole === "worker")
                    .flatMap((row) =>
                      (row.payload.record?.payments ?? []).map((payment) => (
                        <div key={`${row.id}-${payment.month}`}>
                          <span />
                          <strong>
                            {payment.month} · {currency(payment.amount)}
                          </strong>
                          <p>
                            {row.payload.record!.people.worker.name} &amp;{" "}
                            {row.payload.record!.people.employer.name} ·{" "}
                            {payment.status.replaceAll("_", " ")}
                          </p>
                        </div>
                      )),
                    )}
                </div>
              </section>
            )}
            <section className="cloud-privacy-strip">
              <ShieldCheck />
              <div>
                <h3>Your agreement is yours.</h3>
                <p>
                  Only you and your partner can open these records. Demo
                  accounts stay separate. Voice clips are backed up privately
                  only after both people consent.
                </p>
              </div>
            </section>
          </>
        ) : (
          <>
            <button
              className="btn ghost"
              onClick={() => {
                void flush();
                setSelected(null);
                setView("home");
              }}
            >
              <ArrowLeft size={17} />
              All promises
            </button>
            <div className="section-title cloud-detail-title">
              <div>
                <p className="eyebrow">INDEPENDENTLY CONFIRMED</p>
                <h1>
                  {(p?.people ?? active.payload.draft!.people).worker.name} &{" "}
                  {(p?.people ?? active.payload.draft!.people).employer.name}
                </h1>
                <p>
                  Signed in as the {actor}. Your partner’s approvals require
                  their own account.
                </p>
              </div>
              {p && (
                <button
                  className="btn primary"
                  onClick={() => setModal("entry")}
                >
                  <Plus size={18} />
                  Log a day
                </button>
              )}
            </div>
            {active.payload.draft &&
              (!active.worker_id || !active.employer_id) && (
                <section className="card invite-card">
                  <div>
                    <Mail size={24} />
                    <h3>Invite the other voice.</h3>
                    <p>
                      The link works only for the private username you enter.
                      The same person cannot occupy both roles.
                    </p>
                  </div>
                  <label>
                    The other person’s private username
                    <input
                      type="text"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="e.g. sharma_bengaluru"
                    />
                  </label>
                  <button
                    className="btn primary"
                    disabled={
                      !inviteEmail || busy || active.created_by !== user!.id
                    }
                    onClick={() => void invite()}
                  >
                    Create private invitation
                  </button>
                  {inviteLink && (
                    <label>
                      Send this link privately
                      <input readOnly value={inviteLink} />
                      <button
                        className="btn secondary"
                        onClick={() =>
                          void navigator.clipboard.writeText(inviteLink)
                        }
                      >
                        Copy invitation
                      </button>
                      <a
                        className="btn whatsapp"
                        href={whatsappShareUrl(
                          invitationMessage(inviteLink, inviteEmail || undefined),
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Share on WhatsApp
                      </a>
                    </label>
                  )}
                  {active.inviteEmail && (
                    <p className="notice">
                      Invitation is waiting for {active.inviteEmail}.
                    </p>
                  )}
                </section>
              )}
            {p && (
              <div
                className="detail-tabs"
                role="tablist"
                aria-label="Promise sections"
              >
                {[
                  "overview",
                  "activity",
                  "payday",
                  "receipt",
                  "history",
                  ...(active.payload.draft ? ["draft"] : []),
                ].map((x) => (
                  <button
                    role="tab"
                    aria-selected={view === x}
                    className={view === x ? "active" : ""}
                    key={x}
                    onClick={() => setView(x)}
                  >
                    {x === "overview"
                      ? "The promise"
                      : x === "activity"
                        ? "Daily activity"
                        : x === "draft"
                          ? "Open revision"
                          : x[0].toUpperCase() + x.slice(1)}
                  </button>
                ))}
              </div>
            )}
            {view === "draft" && active.payload.draft && (
              <>
                <PromiseFlow
                  draft={{ ...active.payload.draft, role: actor }}
                  allowedRole={actor}
                  onChange={patchDraft}
                  onClose={() => {
                    void flush();
                    setView(p ? "overview" : "home");
                    setSelected(p ? active.id : null);
                  }}
                  onSave={() => void command({ kind: "seal" })}
                />
                <div className="cloud-save-footer">
                  <span>
                    <Cloud size={17} />
                    {status}
                  </span>
                  <button
                    className="btn secondary"
                    disabled={busy || conflict.current}
                    onClick={() => void flush()}
                  >
                    Save my part
                  </button>
                </div>
              </>
            )}
            {p && v && view === "overview" && (
              <div className="detail-grid">
                <section className="card">
                  <h2>The promise you both heard.</h2>
                  <span className="badge green">
                    <ShieldCheck size={14} />
                    Version {v.number} · Two independent accounts
                  </span>
                  <div className="terms-list">
                    {termKeys.map((k) => (
                      <div key={k}>
                        <span>{labels[k]}</span>
                        <strong>{displayTerm(k, v.terms[k])}</strong>
                        {v.terms[k] !== null && <Check size={17} />}
                      </div>
                    ))}
                  </div>
                  <button
                    className="btn secondary"
                    onClick={() => void command({ kind: "revise" })}
                    disabled={busy || Boolean(active.payload.draft)}
                  >
                    <RefreshCw size={17} />
                    Propose a change
                  </button>
                </section>
                <aside>
                  <section className="card forest-card">
                    <AudioLines size={28} />
                    <h3>
                      Your original word.
                      <br />
                      Always here.
                    </h3>
                    <Listen
                      text={summary(v.terms, personal!.language)}
                      lang={personal!.language}
                      label="Hear my promise"
                    />
                  </section>
                  <section className="card">
                    <LockKeyhole size={25} />
                    <h3>Equal standing.</h3>
                    <p>
                      Only you can approve your side. Your partner signs in to
                      approve theirs. Disputed entries stay visible and are left
                      out of payday until both agree.
                    </p>
                  </section>
                </aside>
              </div>
            )}
            {p && view === "activity" && (
              <section className="card">
                <h2>Every day has a voice.</h2>
                <p>New entries stay pending until the other person responds.</p>
                {[...p.entries].reverse().map((e) => (
                  <div
                    id={"entry-" + e.id}
                    className={`activity-row ${initialTarget?.entryId === e.id ? "is-focused-entry" : ""}`}
                    key={e.id}
                  >
                    <span
                      className={`stat-icon ${e.status === "disputed" ? "red" : e.status === "pending" ? "amber" : "green"}`}
                    >
                      {e.status === "disputed" ? (
                        <AlertTriangle size={19} />
                      ) : e.status === "pending" ? (
                        <Clock3 size={19} />
                      ) : (
                        <Check size={19} />
                      )}
                    </span>
                    <div className="activity-copy">
                      <strong>
                        {e.type.replace("_", " ")}
                        <span
                          className={`badge ${e.status === "disputed" ? "red" : e.status === "pending" ? "amber" : "green"}`}
                        >
                          {e.status}
                        </span>
                      </strong>
                      {e.status === "disputed" ? (
                        <BothSides
                          entry={e}
                          names={{
                            worker: p.people.worker.name,
                            employer: p.people.employer.name,
                          }}
                        />
                      ) : (
                        <p>{e.note}</p>
                      )}
                      <small>
                        {e.date} · {p.people[e.createdBy].name}
                      </small>
                      {e.response && e.status !== "disputed" && (
                        <p>{e.response}</p>
                      )}
                    </div>
                    {e.status === "pending" && e.createdBy !== actor && (
                      <div className="entry-actions">
                        <button
                          className="btn secondary"
                          disabled={busy}
                          onClick={() =>
                            void command({
                              kind: "respond",
                              entryId: e.id,
                              status: "disputed",
                            })
                          }
                        >
                          Dispute
                        </button>
                        <button
                          className="btn primary"
                          disabled={busy}
                          onClick={() =>
                            void command({
                              kind: "respond",
                              entryId: e.id,
                              status: "confirmed",
                            })
                          }
                        >
                          Confirm
                        </button>
                      </div>
                    )}
                    {e.status === "pending" && e.createdBy === actor && (
                      <small>Waiting for your partner’s account</small>
                    )}
                  </div>
                ))}
                {!p.entries.length && (
                  <div className="empty-state">
                    <CalendarDays />
                    <h3>No days logged yet.</h3>
                    <p>
                      Leave, extra work, or an advance: say it, then confirm it
                      together.
                    </p>
                  </div>
                )}
              </section>
            )}
            {p && view === "payday" && (
              <>
                <div className="section-title payday-title">
                  <h2>Every rupee, explained.</h2>
                  <label>
                    Work month
                    <input
                      type="month"
                      value={month}
                      onChange={(e) => setMonth(e.target.value)}
                    />
                  </label>
                </div>
                {pay ? (
                  <div className="payday-grid">
                    <section className="card pay-working">
                      <p className="eyebrow">
                        AGREED VERSION {version!.number}
                      </p>
                      {[
                        { label: "Monthly pay", value: pay.base },
                        {
                          label: `Leave deduction · ${pay.leaves} days, ${pay.paid ?? "no"} paid agreed`,
                          value: -pay.deduction,
                        },
                        { label: "Confirmed extra work", value: pay.bonus },
                        { label: "Confirmed advances", value: -pay.advances },
                      ].map((x) => (
                        <div className="pay-line" key={x.label}>
                          <span>{x.label}</span>
                          <strong>
                            {x.value === null
                              ? "Not agreed"
                              : currency(x.value)}
                          </strong>
                        </div>
                      ))}
                      <div className="pay-total">
                        <span>
                          {pay.provisional ? "Undisputed amount" : "Amount due"}
                          <small>
                            {pay.provisional
                              ? "Unresolved entries remain outside pay"
                              : "Confirmed entries only"}
                          </small>
                        </span>
                        <strong>
                          {pay.due === null ? "Not agreed" : currency(pay.due)}
                        </strong>
                      </div>
                      {pay.notes.map((n) => (
                        <p className="notice" key={n}>
                          {n}
                        </p>
                      ))}
                      <Listen
                        lang={personal!.language}
                        text={`Monthly pay ${pay.base}. Leave deduction ${pay.deduction}. Extra work ${pay.bonus}. Advances ${pay.advances}. Amount due ${pay.due}. ${pay.excluded.length} unresolved entries are excluded.`}
                        label="Hear the calculation"
                      />
                      {typeof version?.terms.pay_date === "number" && (
                        <PaydayReminder
                          payDate={version.terms.pay_date}
                          worker={p.people.worker.name}
                          employer={p.people.employer.name}
                          uid={active!.id}
                          today={new Date().toISOString().slice(0, 10)}
                        />
                      )}
                    </section>
                    <aside>
                      {actor === "employer" &&
                        pay.due !== null &&
                        pay.due > 0 && (
                          <UpiPay
                            amount={pay.due}
                            payee={p.people.worker.name}
                            monthLabel={month}
                            storageKey={active!.id}
                          />
                        )}
                      <section className="card">
                        <Wallet />
                        <h3>Did the money arrive?</h3>
                        {p.payments.find((x) => x.month === month) ? (
                          <p className="notice positive">
                            {currency(
                              p.payments.find((x) => x.month === month)!.amount,
                            )}{" "}
                            reported as received.
                          </p>
                        ) : (
                          <button
                            className="btn primary full"
                            disabled={actor !== "worker" || pay.due === null}
                            onClick={() => setModal("payment")}
                          >
                            Record what I received
                          </button>
                        )}
                        {actor !== "worker" && (
                          <p>
                            Only the worker’s account can report payment
                            received.
                          </p>
                        )}
                      </section>
                      <section className="card">
                        <h3>Left out of pay.</h3>
                        {pay.excluded.map((e) => (
                          <p key={e.id}>
                            <strong>
                              {e.date} · {e.status}
                            </strong>
                            <br />
                            {e.note}
                          </p>
                        ))}
                        {!pay.excluded.length && (
                          <p>No unresolved entries for this month.</p>
                        )}
                      </section>
                    </aside>
                  </div>
                ) : (
                  <p className="notice">
                    No agreed version for the selected month.
                  </p>
                )}
              </>
            )}
            {p && v && view === "receipt" && (
              <>
                <Receipt
                  people={p.people}
                  version={v}
                  isDemo={false}
                  lang={receiptLang}
                  onLang={setReceiptLang}
                />
                <div className="receipt-actions">
                  <button
                    className="btn secondary"
                    onClick={async () => {
                      try {
                        const first = await playAudio(`${v.id}/final/worker`);
                        const second = await playAudio(
                          `${v.id}/final/employer`,
                        );
                        if (!first || !second)
                          setError(
                            "One or both approvals have no recorded clip. Tapped approvals do not create audio.",
                          );
                      } catch {
                        setError(
                          "Could not play the private recording. Check your connection and try again.",
                        );
                      }
                    }}
                  >
                    <Volume2 size={18} /> Play original approvals
                  </button>
                  <button
                    className="btn secondary"
                    onClick={() => window.print()}
                  >
                    <Download size={18} />
                    Print / save PDF
                  </button>
                  <button
                    className="btn primary"
                    onClick={() => {
                      setShareLink("");
                      setModal("share");
                    }}
                  >
                    <Share2 size={18} />
                    Create read-only link
                  </button>
                </div>
              </>
            )}
            {p && view === "history" && (
              <section className="card">
                <h2>A memory that stays intact.</h2>
                <div className="timeline">
                  {[...p.events].reverse().map((e) => (
                    <div key={e.id}>
                      <span />
                      <strong>{e.label}</strong>
                      <small>{new Date(e.at).toLocaleString("en-IN")}</small>
                    </div>
                  ))}
                </div>
                {p.versions.map((v) => (
                  <div className="version-row" key={v.id}>
                    <span className="version-circle">v{v.number}</span>
                    <div>
                      <strong>Effective {v.effectiveFrom}</strong>
                      <p>
                        {displayTerm("monthly_pay", v.terms.monthly_pay)}{" "}
                        monthly
                      </p>
                      <Listen
                        text={summary(v.terms, personal!.language)}
                        lang={personal!.language}
                        label="Replay this version"
                      />
                    </div>
                  </div>
                ))}
              </section>
            )}
          </>
        )}
        <footer className="cloud-footer">
          <ShieldCheck size={16} />A shared record, not a legal contract. No
          payment transfers.
        </footer>
      </main>
      {modal && (
        <Modal
          title={
            modal === "entry"
              ? "What happened today?"
              : modal === "share"
                ? "A promise to keep close."
                : "What did you receive?"
          }
          onClose={close}
        >
          {modal === "entry" && (
            <>
              <VoiceInput
                lang={personal!.language}
                onText={(text) => {
                  const result = parseLogSpeech(text, localDate());
                  setEntry((e) => ({ ...e, ...result, note: text }));
                }}
                label="Say the day in your words"
                hint="We’ll pick out the type and date. Check them before saving."
              />
              <div className="two-col">
                <label>
                  Type
                  <select
                    value={entry.type}
                    onChange={(e) =>
                      setEntry((s) => ({
                        ...s,
                        type: e.target.value as Entry["type"],
                      }))
                    }
                  >
                    <option value="leave">Leave</option>
                    <option value="half_day">Half-day leave</option>
                    <option value="extra_work">Extra work</option>
                    <option value="advance">Advance</option>
                  </select>
                </label>
                <label>
                  Date
                  <input
                    type="date"
                    value={entry.date}
                    onChange={(e) =>
                      setEntry((s) => ({ ...s, date: e.target.value }))
                    }
                  />
                </label>
              </div>
              {entry.type === "advance" && (
                <label>
                  Amount in rupees
                  <input
                    type="number"
                    value={entry.amount}
                    min="0"
                    onChange={(e) =>
                      setEntry((s) => ({
                        ...s,
                        amount: Number(e.target.value),
                      }))
                    }
                  />
                </label>
              )}
              <label>
                In your words
                <textarea
                  value={entry.note}
                  onChange={(e) =>
                    setEntry((s) => ({ ...s, note: e.target.value }))
                  }
                />
              </label>
              <button
                className="btn primary full"
                disabled={busy || !entry.note.trim()}
                onClick={() => void command({ kind: "entry", ...entry })}
              >
                Save for the other person to confirm
              </button>
            </>
          )}
          {modal === "payment" && (
            <>
              <p>
                Record what actually reached you. Zubaan does not transfer or
                verify bank payments.
              </p>
              <button
                className="btn primary full"
                disabled={busy}
                onClick={() =>
                  void command({ kind: "payment", month, status: "full" })
                }
              >
                Received in full · Mil gaya
              </button>
              <label>
                Received less · actual rupees
                <input
                  type="number"
                  value={partial}
                  onChange={(e) => setPartial(e.target.value)}
                />
              </label>
              <button
                className="btn secondary full"
                disabled={busy || !partial}
                onClick={() =>
                  void command({
                    kind: "payment",
                    month,
                    status: "partial",
                    amount: Number(partial),
                  })
                }
              >
                Save partial payment
              </button>
              <button
                className="btn secondary full"
                disabled={busy}
                onClick={() =>
                  void command({ kind: "payment", month, status: "none" })
                }
              >
                Not received · Nahi mila
              </button>
            </>
          )}
          {modal === "share" && (
            <>
              <p>
                Creates a read-only copy with names, terms and timestamps.
                Anyone with the complete link can open it for 30 days. Audio and
                daily logs are not shared.
              </p>
              {shareLink ? (
                <label>
                  Share only with the intended person
                  <input readOnly value={shareLink} />
                  <button
                    className="btn secondary"
                    onClick={() =>
                      void navigator.clipboard.writeText(shareLink)
                    }
                  >
                    Copy link
                  </button>
                </label>
              ) : (
                <button
                  className="btn primary full"
                  disabled={busy}
                  onClick={() => void share()}
                >
                  Create 30-day receipt link
                </button>
              )}
            </>
          )}
        </Modal>
      )}
    </div>
  );
}

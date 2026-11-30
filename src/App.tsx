import { useState, useEffect, useCallback, useMemo } from "react";
import {
  AudioLines,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Plus,
  House,
  Wallet,
  ShieldCheck,
  HelpCircle,
  Languages,
  ChevronDown,
  Check,
  CalendarDays,
  Clock3,
  Mic,
  Volume2,
  MoreHorizontal,
  Leaf,
  HeartHandshake,
  AlertTriangle,
  CheckCheck,
  FileText,
  Download,
  Share2,
  History,
  RefreshCw,
  Trash2,
  Search,
  WifiOff,
  LockKeyhole,
  Users,
  MessageCircle,
  Play,
  Settings2,
  X,
} from "lucide-react";
import {
  type Store,
  type PromiseRecord,
  type Role,
  type Lang,
  type Entry,
  type Version,
  type TermKey,
  termKeys,
  labels,
  displayTerm,
  currency,
  uid,
  now,
  localDate,
} from "./lib/types";
import { loadStore, saveStore, playAudio, deleteAudio } from "./lib/storage";
import { newDraft, revisionDraft, addEvent, seedPromise } from "./lib/seed";
import {
  calculatePay,
  canSeal,
  versionForMonth,
  validTerms,
} from "./lib/rules";
import { languages, ui, t, summary } from "./lib/language";
import VoiceInput, { Listen, speak } from "./components/VoiceInput";
import PromiseFlow from "./components/PromiseFlow";
import Modal from "./components/Modal";
import GuidedStory from "./components/GuidedStory";
import { parseLogSpeech } from "./lib/understand";
import { useAuth } from "./auth/AuthProvider";
function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark">
        <AudioLines size={24} strokeWidth={2} />
      </span>
      <span>
        zubaan<span className="brand-period">.</span>
      </span>
    </span>
  );
}
function Wave({ className = "" }: { className?: string }) {
  return (
    <div className={`wave ${className}`} aria-hidden>
      {Array.from({ length: 31 }, (_, i) => (
        <i
          key={i}
          style={{
            height: `${8 + Math.abs(Math.sin(i * 0.71) * Math.cos(i * 0.24)) * 48}px`,
            animationDelay: `${i * 0.04}s`,
          }}
        />
      ))}
    </div>
  );
}
function download(name: string, text: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function monthName(month: string) {
  return new Date(`${month}-02T12:00:00`).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}
function describe(p: PromiseRecord) {
  return `${p.people.worker.name} · ${p.people.employer.name}`;
}
function receiptText(p: PromiseRecord, v: Version) {
  return `ZUBAAN · A spoken promise, kept.\n${describe(p)}\nVersion ${v.number} · Effective ${v.effectiveFrom}\n${termKeys.map((k) => `${labels[k]}: ${displayTerm(k, v.terms[k])}`).join("\n")}\nBoth people confirmed these terms.\n${p.isDemo ? "Fictional demo data.\n" : ""}A shared record, not a legal contract.\n`;
}
export default function App({
  initialTarget,
}: { initialTarget?: import("./lib/navigation").RecordTarget } = {}) {
  const auth = useAuth();
  const [easy, setEasy] = useState(
    () => localStorage.getItem("zubaan-easy") === "true",
  );
  useEffect(() => {
    document.documentElement.classList.toggle("easy-mode", easy);
    localStorage.setItem("zubaan-easy", String(easy));
    return () => document.documentElement.classList.remove("easy-mode");
  }, [easy]);
  const [store, setStore] = useState<Store>(loadStore),
    [view, setView] = useState("home"),
    [selected, setSelected] = useState<string | null>(null),
    [tab, setTab] = useState("overview"),
    [modal, setModal] = useState<string | null>(null),
    [toast, setToast] = useState(""),
    [role, setRole] = useState<Role>(initialTarget?.demoRole ?? "worker"),
    [online, setOnline] = useState(navigator.onLine),
    [search, setSearch] = useState(""),
    [month, setMonth] = useState(""),
    [service, setService] = useState({
      sarvam: false,
      extraction: "Conservative parser",
    }),
    [sharing, setSharing] = useState(false),
    [shareUrl, setShareUrl] = useState(""),
    [receipt, setReceipt] = useState<{
      people: PromiseRecord["people"];
      version: Version;
      isDemo: boolean;
    } | null>(null),
    [receiptError, setReceiptError] = useState("");
  const [entry, setEntry] = useState({
      type: "leave" as Entry["type"],
      date: localDate(),
      amount: "",
      note: "",
    }),
    [entryError, setEntryError] = useState(""),
    [partial, setPartial] = useState(""),
    [deleteConfirm, setDeleteConfirm] = useState(""),
    [draftVisible, setDraftVisible] = useState(false),
    [storageError, setStorageError] = useState("");
  const closeModal = useCallback(() => setModal(null), []);
  const lang = store.language,
    words = ui[lang];
  const p = store.promises.find((p) => p.id === selected);
  const v = p?.versions.at(-1);
  const filtered = store.promises.filter((p) =>
    describe(p).toLowerCase().includes(search.toLowerCase()),
  );
  useEffect(() => {
    try {
      saveStore(store);
      setStorageError("");
    } catch {
      setStorageError(
        "Device storage is full or blocked. Export your records before closing this page.",
      );
    }
  }, [store]);
  useEffect(() => {
    document.documentElement.lang = lang.split("-")[0];
    return () => {
      speechSynthesis?.cancel();
    };
  }, [lang]);
  useEffect(() => {
    const up = () => setOnline(true),
      down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    fetch("/api/health")
      .then((r) => r.json())
      .then(setService)
      .catch(() => {});
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    const params = new URLSearchParams(location.search),
      id = params.get("receipt");
    if (!id) return;
    const token = new URLSearchParams(location.hash.slice(1)).get("token");
    if (!token) {
      setReceiptError(
        "The receipt key is missing. Ask the sender for the complete link.",
      );
      return;
    }
    fetch(`/api/receipts/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (r) => {
        if (!r.ok)
          throw Error(
            "This receipt is unavailable, or its link has been revoked.",
          );
        return r.json();
      })
      .then(setReceipt)
      .catch((e) => setReceiptError(e.message));
  }, []);
  const notify = (s: string) => setToast(s);
  function updatePromise(updated: PromiseRecord) {
    setStore((s) => ({
      ...s,
      promises: s.promises.map((x) => (x.id === updated.id ? updated : x)),
    }));
  }
  function openPromise(p: PromiseRecord, next = "overview") {
    setSelected(p.id);
    setTab(next);
    setView("detail");
    setMonth(p.isDemo ? "2026-03" : localDate().slice(0, 7));
    setShareUrl("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  useEffect(() => {
    if (!initialTarget) return;
    if (!initialTarget.rowId && initialTarget.section === "overview") {
      setView("home");
      return;
    }
    if (initialTarget.section === "income") {
      setView("records");
      return;
    }
    if (
      initialTarget.section === "draft" &&
      store.draft &&
      (store.draft.id === initialTarget.rowId ||
        store.draft.sourceId === initialTarget.rowId)
    ) {
      setDraftVisible(true);
      setView("flow");
      return;
    }
    const record = store.promises.find((p) => p.id === initialTarget.rowId);
    if (record) {
      openPromise(
        record,
        initialTarget.section === "draft" ? "overview" : initialTarget.section,
      );
      if (initialTarget.month) setMonth(initialTarget.month);
    }
  }, [initialTarget]);
  useEffect(() => {
    if (!initialTarget?.entryId) return;
    const timer = setTimeout(
      () =>
        document
          .getElementById("entry-" + initialTarget.entryId)
          ?.scrollIntoView({ block: "center", behavior: "smooth" }),
      100,
    );
    return () => clearTimeout(timer);
  }, [initialTarget, tab]);
  function startPromise() {
    setStore((s) => ({ ...s, draft: s.draft ?? newDraft(), onboarded: true }));
    setDraftVisible(true);
    setView("flow");
  }
  function savePromise() {
    const d = store.draft;
    if (d?.sourceId && !d.effectiveFrom) {
      notify("Choose the work month when this revision takes effect.");
      return;
    }
    if (
      !d ||
      !validTerms(d.terms) ||
      !canSeal(d.terms, d.confirmations, d.final) ||
      !d.consents.worker ||
      !d.consents.employer
    ) {
      notify("Both people must confirm every term and the complete promise.");
      return;
    }
    const existing = store.promises.find((x) => x.id === d.sourceId),
      effective = String(d.terms.start_date ?? localDate());
    const version: Version = {
      id: d.id,
      number: (existing?.versions.length ?? 0) + 1,
      terms: structuredClone(d.terms),
      confirmations: structuredClone(d.confirmations),
      final: structuredClone(d.final),
      createdAt: now(),
      effectiveFrom: existing
        ? d.effectiveFrom!
        : /^\d{4}-\d{2}-\d{2}$/.test(effective)
          ? effective
          : localDate(),
    };
    const record: PromiseRecord = existing
      ? {
          ...existing,
          versions: [...existing.versions, version],
          events: [
            ...existing.events,
            addEvent(`Both voices confirmed version ${version.number}`),
          ],
        }
      : {
          id: d.id,
          people: structuredClone(d.people),
          consents: d.consents,
          versions: [version],
          entries: [],
          payments: [],
          events: [addEvent("Both voices confirmed promise v1")],
          isDemo: false,
        };
    setStore((s) => ({
      ...s,
      promises: existing
        ? s.promises.map((x) => (x.id === existing.id ? record : x))
        : [...s.promises, record],
      draft: null,
    }));
    setDraftVisible(false);
    openPromise(record, "receipt");
    notify("A promise you both understand. Saved on this device.");
  }
  function revise() {
    if (!p) return;
    if (store.draft) {
      notify(
        "Finish or discard your existing draft before starting a revision.",
      );
      return;
    }
    setStore((s) => ({ ...s, draft: revisionDraft(p) }));
    setDraftVisible(true);
    setView("flow");
  }
  const monthly = useMemo(
    () => (p ? versionForMonth(p.versions, month) : undefined),
    [p, month],
  );
  const pay = useMemo(
    () => (monthly && p ? calculatePay(monthly.terms, p.entries, month) : null),
    [monthly, p, month],
  );
  function addEntry() {
    if (!p) return;
    setEntryError("");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date) || !entry.note.trim()) {
      setEntryError("Add a date and a short description.");
      return;
    }
    const amount = entry.type === "advance" ? Number(entry.amount) : 0;
    if (
      !Number.isFinite(amount) ||
      amount < 0 ||
      (entry.type === "advance" && !entry.amount)
    ) {
      setEntryError("Enter the advance amount in rupees.");
      return;
    }
    if (
      p.entries.some(
        (e) =>
          e.date === entry.date &&
          e.type === entry.type &&
          e.status !== "disputed",
      )
    ) {
      setEntryError(
        "This type of entry already exists for that date. Check the activity list first.",
      );
      return;
    }
    updatePromise({
      ...p,
      entries: [
        ...p.entries,
        {
          id: uid(),
          ...entry,
          amount,
          note: entry.note.trim(),
          createdBy: role,
          status: "pending",
        },
      ],
      events: [
        ...p.events,
        addEvent(
          `${p.people[role].name} added ${entry.type.replace("_", " ")}. Waiting for the other person.`,
        ),
      ],
    });
    setModal(null);
    setTab("activity");
    notify("Entry saved. The other person must confirm it.");
    setEntry({ type: "leave", date: localDate(), amount: "", note: "" });
  }
  function respondEntry(id: string, status: "confirmed" | "disputed") {
    if (!p) return;
    const e = p.entries.find((e) => e.id === id);
    if (!e || e.createdBy === role || e.status !== "pending") {
      notify("Only the other person can respond to a pending entry.");
      return;
    }
    updatePromise({
      ...p,
      entries: p.entries.map((e) =>
        e.id === id
          ? {
              ...e,
              status,
              response: `${p.people[role].name} ${status} this entry.`,
            }
          : e,
      ),
      events: [
        ...p.events,
        addEvent(
          `${p.people[role].name} ${status} ${e.type.replace("_", " ")} on ${e.date}`,
        ),
      ],
    });
    notify(
      status === "disputed"
        ? "Flagged as disputed. It will not affect pay."
        : "Entry confirmed by the other person.",
    );
  }
  function recordPayment(status: "full" | "partial" | "none") {
    if (!p || !pay || pay.due === null || !monthly) return;
    if (role !== "worker") {
      notify("Pass the phone to the worker to record whether payment arrived.");
      return;
    }
    const amount =
      status === "full" ? pay.due : status === "none" ? 0 : Number(partial);
    if (
      !Number.isFinite(amount) ||
      amount < 0 ||
      (status === "partial" && (!partial || amount >= pay.due))
    ) {
      notify("Enter the actual amount received, less than the amount due.");
      return;
    }
    if (p.payments.some((x) => x.month === month)) {
      notify(
        "This month already has a payment record. Export it before making a correction.",
      );
      return;
    }
    updatePromise({
      ...p,
      payments: [
        ...p.payments,
        {
          id: uid(),
          month,
          due: pay.due,
          amount,
          status,
          at: now(),
          versionId: monthly.id,
        },
      ],
      events: [
        ...p.events,
        addEvent(
          `${p.people.worker.name} recorded ${currency(amount)} received for ${monthName(month)}`,
        ),
      ],
    });
    setModal(null);
    notify("Payment status saved to your income record.");
  }
  async function playBoth(record: PromiseRecord, version: Version) {
    try {
      const first = await playAudio(`${version.id}/final/employer`);
      const second = await playAudio(`${version.id}/final/worker`);
      if (!first || !second) {
        notify(
          record.isDemo
            ? "Demo approvals are sample data. Record a new promise to hear real voices."
            : "One or both approvals were tapped. No original voice clip is available.",
        );
      }
    } catch {
      notify("Audio could not play. Try again, or read the receipt.");
    }
  }
  async function share() {
    if (!p || !v) return;
    setSharing(true);
    try {
      const r = await fetch("/api/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          people: p.people,
          version: v,
          isDemo: p.isDemo,
        }),
      });
      const result = await r.json();
      if (!r.ok) throw Error(result.error ?? "Sharing is unavailable.");
      const keys = JSON.parse(
        localStorage.getItem("zubaan-share-keys") ?? "{}",
      );
      keys[p.id] = [
        ...(keys[p.id] ?? []),
        { id: result.id, ownerToken: result.ownerToken },
      ];
      localStorage.setItem("zubaan-share-keys", JSON.stringify(keys));
      setShareUrl(
        `${location.origin}/?receipt=${result.id}#token=${result.token}`,
      );
      notify(
        "Read-only receipt link created. Only send it to the intended person.",
      );
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setSharing(false);
    }
  }
  async function deletePromise() {
    if (!p || deleteConfirm !== "DELETE") return;
    try {
      const keys = JSON.parse(
        localStorage.getItem("zubaan-share-keys") ?? "{}",
      );
      for (const key of keys[p.id] ?? []) {
        const r = await fetch(`/api/receipts/${key.id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${key.ownerToken}` },
        });
        if (!r.ok && r.status !== 404)
          throw Error(
            "Could not revoke the shared link. Connect to the server and retry.",
          );
      }
      for (const version of p.versions) await deleteAudio(version.id);
      await deleteAudio(p.id);
      delete keys[p.id];
      localStorage.setItem("zubaan-share-keys", JSON.stringify(keys));
      setStore((s) => ({
        ...s,
        promises: s.promises.filter((x) => x.id !== p.id),
      }));
      setSelected(null);
      setView("home");
      setModal(null);
      setDeleteConfirm("");
      notify("Promise, local audio, and its shared links removed.");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  function exportAll() {
    download(
      "zubaan-records.json",
      JSON.stringify({ exportedAt: now(), promises: store.promises }, null, 2),
      "application/json",
    );
    notify("Records exported. Keep this file somewhere private.");
  }
  function command(text: string) {
    if (/new|naya|नया|ಹೊಸ/i.test(text)) {
      setModal(null);
      startPromise();
    } else if (/income|record|आय|ಆದಾಯ/i.test(text)) {
      setView("records");
      setModal(null);
    } else if (/pay|salary|तनख्वाह|ಸಂಬಳ/i.test(text) && store.promises[0]) {
      openPromise(store.promises[0], "payday");
      setModal(null);
    } else if (/home|promise|vaada|वादा/i.test(text)) {
      setView("home");
      setModal(null);
    } else notify("Try “new promise”, “income records”, or “payday”.");
  }
  if (new URLSearchParams(location.search).has("receipt"))
    return (
      <div className="shared-page">
        <Brand />
        <p className="eyebrow">A SHARED PROMISE · READ ONLY</p>
        {receipt ? (
          <Receipt
            people={receipt.people}
            version={receipt.version}
            isDemo={receipt.isDemo}
            lang={lang}
            onLang={(l) => setStore((s) => ({ ...s, language: l }))}
          />
        ) : (
          <section className="card">
            <h2>
              {receiptError
                ? "We couldn’t open this receipt."
                : "Opening your promise…"}
            </h2>
            <p>{receiptError}</p>
            <a className="btn secondary" href="/">
              Go to Zubaan
            </a>
          </section>
        )}
      </div>
    );
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar">
        <a
          href="#"
          className="brand-link"
          onClick={(e) => {
            e.preventDefault();
            setView("home");
          }}
        >
          <Brand />
        </a>
        <p className="brand-tagline">A spoken promise, kept.</p>
        <div className="workspace-label">YOUR SPACE</div>
        <nav aria-label="Main navigation">
          {[
            { id: "home", name: words.home, icon: House },
            { id: "records", name: words.records, icon: Wallet },
            { id: "help", name: words.help, icon: HelpCircle },
          ].map((n) => (
            <button
              key={n.id}
              className={
                view === n.id || (n.id === "home" && view === "detail")
                  ? "active"
                  : ""
              }
              onClick={() => {
                setView(n.id);
                setDraftVisible(false);
              }}
            >
              <n.icon size={20} />
              {n.name}
              {n.id === "home" && (
                <span className="nav-count">{store.promises.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <div className="line-flower" aria-hidden>
            <Leaf size={30} strokeWidth={1} />
          </div>
          <h3>
            Built on a simple thing.
            <br />
            Trust.
          </h3>
          <p>
            Two voices. Two languages.
            <br />
            One shared understanding.
          </p>
          <span className="mini-rule" />
        </div>
        <div className="sidebar-bottom">
          <button className="text-button" onClick={() => void auth.signout()}>
            Sign out of demo
          </button>
          <button onClick={() => setModal("demo")} className="demo-control">
            <span className="demo-dot" />
            Demo workspace
            <Settings2 size={16} />
          </button>
          <div className="profile">
            <span className="avatar small worker">K</span>
            <div>
              <strong>Kamla & Mrs Sharma</strong>
              <small>Fictional demo household · public sandbox</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="app-shell">
        <header className="topbar">
          <div className="mobile-brand">
            <Brand />
          </div>
          <div className="breadcrumb">
            <span>Your space</span>
            <span>/</span>
            <strong>
              {view === "flow"
                ? "New promise"
                : view === "detail"
                  ? "Promise details"
                  : view === "records"
                    ? "Income records"
                    : view === "help"
                      ? "Help & privacy"
                      : "Overview"}
            </strong>
          </div>
          <div className="topbar-actions">
            <button
              className="text-button"
              aria-pressed={easy}
              onClick={() => setEasy(!easy)}
            >
              {easy ? "Standard view" : "Easy view"}
            </button>
            <button
              className="text-button account-exit"
              onClick={() => void auth.signout()}
            >
              Sign out
            </button>
            <span className="local-status">
              <span className={`status-dot ${online ? "" : "offline"}`} />
              {online ? "Saved on this device" : "Offline · saved locally"}
            </span>
            <label className="language-select">
              <Languages size={17} />
              <span className="sr-only">Interface language</span>
              <select
                aria-label="Interface language"
                value={lang}
                onChange={(e) => {
                  const language = e.target.value as Lang;
                  setStore((s) => ({ ...s, language }));
                  speak(
                    languages.find((l) => l.code === language)!.native,
                    language,
                    notify,
                  );
                }}
              >
                {languages.map((l) => (
                  <option value={l.code} key={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} />
            </label>
            <button
              className="icon-btn help-top"
              aria-label="Help"
              onClick={() => setView("help")}
            >
              <HelpCircle size={20} />
            </button>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {!online && (
            <p className="notice">
              <WifiOff size={18} />
              You’re offline. Your drafts and records stay here. Speech services
              and sharing need a connection.
            </p>
          )}
          {storageError && (
            <p className="notice danger" role="alert">
              {storageError}
            </p>
          )}
          {view === "flow" && draftVisible && store.draft ? (
            <PromiseFlow
              draft={store.draft}
              onChange={(d) => setStore((s) => ({ ...s, draft: d }))}
              onSave={savePromise}
              onClose={() => {
                setView("home");
                setDraftVisible(false);
              }}
            />
          ) : view === "home" ? (
            <>
              <div className="page-intro">
                <div>
                  <p className="eyebrow">
                    <span className="tiny-sun" />
                    YOUR WORD MATTERS
                  </p>
                  <h1>{words.hello}</h1>
                  <p>{words.subtitle}</p>
                </div>
                <div className="today">
                  <CalendarDays size={17} />
                  {new Date().toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </div>
              </div>
              <div className="tour-invitation">
                <span>
                  <AudioLines size={19} />
                  Two voices. One promise. See the difference in two minutes.
                </span>
                <button
                  className="btn secondary"
                  onClick={() => setModal("tour")}
                >
                  <Play size={17} />
                  Try the guided story
                </button>
              </div>
              <section className="hero">
                <div className="hero-copy">
                  <span className="hero-tag">
                    <span /> MADE FOR BOTH OF YOU
                  </span>
                  <h2>
                    A deal you can hear.
                    <br />A promise you can keep.
                  </h2>
                  <p>
                    Say the work, the pay, the little details.
                    <br />
                    We’ll make sure you both mean the same thing.
                  </p>
                  <button className="btn saffron" onClick={startPromise}>
                    <Mic size={19} />
                    {words.newPromise}
                    <ArrowUpRight size={18} />
                  </button>
                  <span className="hero-footnote">
                    <ShieldCheck size={14} />
                    Your language. Your voice. Your say.
                  </span>
                </div>
                <div className="hero-art" aria-hidden>
                  <div className="orbit orbit-one" />
                  <div className="orbit orbit-two" />
                  <div className="art-kannada">ಮಾತು</div>
                  <div className="art-hindi">वादा</div>
                  <div className="art-person worker-person">
                    <span>K</span>
                    <div>
                      <strong>Kamla</strong>
                      <small>ಕನ್ನಡ</small>
                    </div>
                    <span className="art-check">
                      <Check size={14} />
                    </span>
                  </div>
                  <div className="art-bridge">
                    <Wave />
                    <span>one shared understanding</span>
                  </div>
                  <div className="art-person employer-person">
                    <span>S</span>
                    <div>
                      <strong>Mrs Sharma</strong>
                      <small>हिन्दी</small>
                    </div>
                    <span className="art-check">
                      <Check size={14} />
                    </span>
                  </div>
                  <div className="promise-seal">
                    <HeartHandshake size={21} />
                    <span>
                      दो आवाज़ें, एक वादा<small>Two voices. One promise.</small>
                    </span>
                  </div>
                </div>
              </section>
              {store.draft && (
                <div className="draft-banner">
                  <div>
                    <FileText size={20} />
                    <span>
                      <strong>Your unfinished promise is safe.</strong>
                      <small>
                        Continue where you left off, on this device.
                      </small>
                    </span>
                  </div>
                  <button className="btn secondary" onClick={startPromise}>
                    Continue draft
                    <ArrowRight size={17} />
                  </button>
                </div>
              )}
              <div className="stats-grid">
                <div className="stat-card">
                  <span className="stat-icon green">
                    <HeartHandshake size={21} />
                  </span>
                  <div>
                    <small>Shared promises</small>
                    <strong>
                      {store.promises.length.toString().padStart(2, "0")}
                    </strong>
                  </div>
                  <span className="stat-note">Words turned into trust</span>
                </div>
                <div className="stat-card">
                  <span className="stat-icon amber">
                    <Clock3 size={21} />
                  </span>
                  <div>
                    <small>Waiting for a response</small>
                    <strong>
                      {store.promises
                        .flatMap((p) => p.entries)
                        .filter((e) => e.status === "pending")
                        .length.toString()
                        .padStart(2, "0")}
                    </strong>
                  </div>
                  <span className="stat-note">A little clarity needed</span>
                </div>
                <div className="stat-card">
                  <span className="stat-icon sand">
                    <Wallet size={21} />
                  </span>
                  <div>
                    <small>Recorded income</small>
                    <strong>
                      {currency(
                        store.promises
                          .flatMap((p) => p.payments)
                          .reduce((s, x) => s + x.amount, 0),
                      )}
                    </strong>
                  </div>
                  <span className="stat-note">
                    {store.promises.some((p) => p.isDemo)
                      ? "Includes fictional demo records"
                      : "Confirmed as received"}
                  </span>
                </div>
              </div>
              <div className="section-title promises-title">
                <div>
                  <h2>
                    {words.yourPromises}
                    <span className="count-label">{store.promises.length}</span>
                  </h2>
                  <p>Every detail, just as you both agreed.</p>
                </div>
                <label className="search-field">
                  <Search size={17} />
                  <input
                    aria-label="Search promises"
                    placeholder="Find a promise"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
              </div>
              <div className="promise-grid">
                {filtered.map((p) => (
                  <button
                    key={p.id}
                    className="promise-card"
                    onClick={() => openPromise(p)}
                  >
                    <div className="promise-card-top">
                      <div className="stacked-avatars">
                        <span className="avatar worker">
                          {p.people.worker.name[0]}
                        </span>
                        <span className="avatar employer">
                          {p.people.employer.name[0]}
                        </span>
                      </div>
                      <span className="badge green">
                        <CheckCheck size={13} />
                        Both agreed · v{p.versions.at(-1)!.number}
                      </span>
                    </div>
                    <div className="promise-card-name">
                      <h3>
                        {p.people.worker.name}
                        <span> & {p.people.employer.name}</span>
                      </h3>
                      <ArrowUpRight size={20} />
                    </div>
                    <p>
                      {displayTerm("tasks", p.versions.at(-1)!.terms.tasks)}
                      <span className="dot-divider">·</span>
                      {p.isDemo ? "Bengaluru · Demo" : "Shared work promise"}
                    </p>
                    <div className="promise-card-values">
                      <div>
                        <small>Monthly pay</small>
                        <strong>
                          {displayTerm(
                            "monthly_pay",
                            p.versions.at(-1)!.terms.monthly_pay,
                          )}
                        </strong>
                      </div>
                      <div>
                        <small>Working hours</small>
                        <strong>
                          {displayTerm(
                            "start_time",
                            p.versions.at(-1)!.terms.start_time,
                          )}{" "}
                          –{" "}
                          {displayTerm(
                            "end_time",
                            p.versions.at(-1)!.terms.end_time,
                          )}
                        </strong>
                      </div>
                    </div>
                    <div className="promise-card-bottom">
                      <span>
                        <AudioLines size={16} />
                        {
                          languages.find(
                            (l) => l.code === p.people.worker.language,
                          )?.name
                        }{" "}
                        +{" "}
                        {
                          languages.find(
                            (l) => l.code === p.people.employer.language,
                          )?.name
                        }
                      </span>
                      <span>
                        {p.entries.some((e) => e.status === "pending") ? (
                          <>
                            <i className="amber-dot" />
                            Response needed
                          </>
                        ) : (
                          <>
                            <Check size={14} />
                            Up to date
                          </>
                        )}
                      </span>
                    </div>
                  </button>
                ))}
                <button className="add-promise" onClick={startPromise}>
                  <span>
                    <Plus size={25} />
                  </span>
                  <strong>A new beginning</strong>
                  <p>
                    Another household.
                    <br />
                    Another promise, kept.
                  </p>
                  <span className="text-button">
                    Make a promise
                    <ArrowRight size={15} />
                  </span>
                </button>
              </div>
              {filtered.length === 0 && search && (
                <p className="notice">No promises match “{search}”.</p>
              )}
              <section className="how-strip">
                <div>
                  <span className="eyebrow">SIMPLE BY DESIGN</span>
                  <h3>
                    A little less doubt.
                    <br />A lot more understanding.
                  </h3>
                </div>
                {[
                  {
                    n: "01",
                    title: "Say it your way",
                    body: "Speak in the language you think in.",
                    icon: Mic,
                  },
                  {
                    n: "02",
                    title: "Hear the same promise",
                    body: "Every term, confirmed by both of you.",
                    icon: AudioLines,
                  },
                  {
                    n: "03",
                    title: "Keep your word close",
                    body: "Replay it. Log work. Understand payday.",
                    icon: ShieldCheck,
                  },
                ].map((x) => (
                  <div className="how-step" key={x.n}>
                    <span>{x.n}</span>
                    <x.icon size={21} />
                    <h4>{x.title}</h4>
                    <p>{x.body}</p>
                  </div>
                ))}
              </section>
              <footer className="page-footer">
                <span>Built for the way India makes a promise.</span>
                <span>
                  A shared record, not a legal contract.
                  <Leaf size={14} />
                </span>
              </footer>
            </>
          ) : view === "detail" && p && v ? (
            <>
              <button
                className="btn ghost back-link"
                onClick={() => setView("home")}
              >
                <ArrowLeft size={17} />
                All promises
              </button>
              <div className="detail-header">
                <div>
                  <p className="eyebrow">
                    {p.isDemo
                      ? "FICTIONAL DEMO HOUSEHOLD"
                      : "YOUR SHARED PROMISE"}
                  </p>
                  <h1>
                    {p.people.worker.name}
                    <span className="muted"> & </span>
                    {p.people.employer.name}
                  </h1>
                  <p>
                    {displayTerm("tasks", v.terms.tasks)} ·{" "}
                    {
                      languages.find((l) => l.code === p.people.worker.language)
                        ?.name
                    }{" "}
                    +{" "}
                    {
                      languages.find(
                        (l) => l.code === p.people.employer.language,
                      )?.name
                    }
                  </p>
                </div>
                <button
                  className="btn primary"
                  onClick={() => {
                    setEntryError("");
                    setModal("log");
                  }}
                >
                  <Plus size={18} />
                  Log a day
                </button>
              </div>
              <div className="role-bar">
                <span>
                  <Users size={17} />
                  Shared-device role{p.isDemo ? " · Demo" : ""}
                </span>
                <div>
                  {(["worker", "employer"] as Role[]).map((r) => (
                    <button
                      key={r}
                      onClick={() => setRole(r)}
                      className={role === r ? "active" : ""}
                    >
                      As {p.people[r].name}
                    </button>
                  ))}
                </div>
                <small>Pass the phone for the other person’s response.</small>
              </div>
              <div
                className="detail-tabs"
                role="tablist"
                aria-label="Promise sections"
              >
                {[
                  {
                    id: "overview",
                    label: "The promise",
                    icon: HeartHandshake,
                  },
                  {
                    id: "activity",
                    label: "Daily activity",
                    icon: CalendarDays,
                  },
                  { id: "payday", label: "Payday", icon: Wallet },
                  { id: "receipt", label: "Voice receipt", icon: AudioLines },
                  { id: "history", label: "History", icon: History },
                ].map((x) => (
                  <button
                    role="tab"
                    aria-selected={tab === x.id}
                    key={x.id}
                    onClick={() => setTab(x.id)}
                    className={tab === x.id ? "active" : ""}
                  >
                    <x.icon size={17} />
                    {x.label}
                  </button>
                ))}
              </div>
              {tab === "overview" && (
                <div className="detail-grid">
                  <section className="card">
                    <div className="section-title">
                      <h2>The words you both kept.</h2>
                      <span className="badge green">
                        <CheckCheck size={14} />
                        Version {v.number}
                      </span>
                    </div>
                    <p className="muted">
                      Effective from {v.effectiveFrom}. Changes require both
                      voices again.
                    </p>
                    <div className="terms-list">
                      {termKeys.map((k) => (
                        <div key={k}>
                          <span>{labels[k]}</span>
                          <strong>{displayTerm(k, v.terms[k])}</strong>
                          {v.terms[k] !== null ? (
                            <Check size={17} />
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </div>
                      ))}
                    </div>
                    <button className="btn secondary" onClick={revise}>
                      <RefreshCw size={17} />
                      Propose a change
                    </button>
                  </section>
                  <aside>
                    <section className="card forest-card">
                      <AudioLines size={28} />
                      <h3>
                        The promise is
                        <br />
                        always here.
                      </h3>
                      <p>
                        Hear the terms, in your language. As many times as you
                        need.
                      </p>
                      <Listen
                        lang={p.people[role].language}
                        text={summary(v.terms, p.people[role].language)}
                        label="Listen to the promise"
                      />
                    </section>
                    <section className="card">
                      <span className="badge amber">
                        <Clock3 size={14} />
                        {
                          p.entries.filter((e) => e.status === "pending").length
                        }{" "}
                        pending
                      </span>
                      <h3>A moment of clarity.</h3>
                      <p>
                        Confirm a day’s leave or work together, before payday
                        comes.
                      </p>
                      <button
                        className="text-button"
                        onClick={() => setTab("activity")}
                      >
                        Review daily activity
                        <ArrowRight size={16} />
                      </button>
                    </section>
                  </aside>
                </div>
              )}
              {tab === "activity" && (
                <section className="card">
                  <div className="section-title">
                    <div>
                      <h2>Little things, remembered.</h2>
                      <p>Only confirmed entries are included in pay.</p>
                    </div>
                    <span className="badge neutral">
                      {p.entries.length} entries
                    </span>
                  </div>
                  {p.entries.length === 0 && (
                    <div className="empty-state">
                      <CalendarDays />
                      <h3>No days logged yet.</h3>
                      <p>Start with a leave, extra work, or an advance.</p>
                    </div>
                  )}
                  {[...p.entries]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((e) => (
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
                            {e.type === "extra_work"
                              ? "Extra work"
                              : e.type === "half_day"
                                ? "Half-day leave"
                                : e.type === "advance"
                                  ? `Advance · ${currency(e.amount)}`
                                  : "Leave"}
                            <span
                              className={`badge ${e.status === "disputed" ? "red" : e.status === "pending" ? "amber" : "green"}`}
                            >
                              {e.status}
                            </span>
                          </strong>
                          <p>{e.note}</p>
                          <small>
                            {e.date} · Added by {p.people[e.createdBy].name}
                          </small>
                          {e.response && <p className="muted">{e.response}</p>}
                          {e.status === "disputed" && (
                            <small className="dispute-note">
                              Excluded from pay. Zubaan does not decide this
                              dispute.
                            </small>
                          )}
                        </div>
                        {e.status === "pending" && e.createdBy !== role && (
                          <div className="entry-actions">
                            <Listen
                              lang={p.people[role].language}
                              text={`${p.people[e.createdBy].name}: ${e.note}. ${e.date}. ${t(p.people[role].language, "Is that correct?", "सही है?", "ಸರಿ ನಾ?")}`}
                              label="Hear entry"
                            />
                            <button
                              className="btn secondary"
                              onClick={() => respondEntry(e.id, "disputed")}
                            >
                              Dispute
                            </button>
                            <button
                              className="btn primary"
                              onClick={() => respondEntry(e.id, "confirmed")}
                            >
                              Confirm
                            </button>
                          </div>
                        )}
                        {e.status === "pending" && e.createdBy === role && (
                          <span className="muted">
                            Waiting for{" "}
                            {
                              p.people[
                                role === "worker" ? "employer" : "worker"
                              ].name
                            }
                          </span>
                        )}
                      </div>
                    ))}
                </section>
              )}
              {tab === "payday" && (
                <>
                  <div className="section-title payday-title">
                    <div>
                      <h2>Every rupee, explained.</h2>
                      <p>
                        Calculated from the promise version effective for this
                        month.
                      </p>
                    </div>
                    <label>
                      Work month
                      <input
                        aria-label="Work month"
                        type="month"
                        value={month}
                        onChange={(e) => setMonth(e.target.value)}
                      />
                    </label>
                  </div>
                  {pay ? (
                    <div className="payday-grid">
                      <section className="card pay-working">
                        <span className="eyebrow">
                          {monthName(month)} · V{monthly?.number}
                        </span>
                        <h3>Here’s how it adds up.</h3>
                        <div className="pay-line">
                          <span>Monthly pay</span>
                          <strong>
                            {pay.base === null
                              ? "Not agreed"
                              : currency(pay.base)}
                          </strong>
                        </div>
                        <div className="pay-line">
                          <span>
                            Leave deduction
                            <small>
                              {pay.leaves} days taken · {pay.paid ?? "No"} paid
                              leaves agreed
                            </small>
                          </span>
                          <strong>− {currency(pay.deduction)}</strong>
                        </div>
                        <div className="pay-line">
                          <span>
                            Confirmed extra work
                            <small>{pay.extraDays} day(s)</small>
                          </span>
                          <strong>+ {currency(pay.bonus)}</strong>
                        </div>
                        <div className="pay-line">
                          <span>Confirmed advances</span>
                          <strong>− {currency(pay.advances)}</strong>
                        </div>
                        <div className="pay-total">
                          <span>
                            {pay.provisional
                              ? "Undisputed amount"
                              : "Amount due"}
                            <small>
                              {pay.provisional
                                ? "Provisional · unresolved entries below"
                                : "Based on confirmed records"}
                            </small>
                          </span>
                          <strong>
                            {pay.due === null
                              ? "Not agreed"
                              : currency(pay.due)}
                          </strong>
                        </div>
                        {pay.notes.map((n) => (
                          <p className="notice" key={n}>
                            {n}
                          </p>
                        ))}
                        <Listen
                          lang={p.people[role].language}
                          text={t(
                            p.people[role].language,
                            `For ${monthName(month)}, monthly pay ${pay.base}, leave deduction ${pay.deduction}, extra work ${pay.bonus}, advances ${pay.advances}. Amount ${pay.due}. ${pay.excluded.length} unresolved entries are not included.`,
                            `महीने की तनख्वाह ${pay.base}। छुट्टी की कटौती ${pay.deduction}। अतिरिक्त काम ${pay.bonus}। अग्रिम ${pay.advances}। कुल रकम ${pay.due}। ${pay.excluded.length} अनसुलझी बातें शामिल नहीं हैं।`,
                            `ತಿಂಗಳ ಸಂಬಳ ${pay.base}. ರಜೆ ಕಡಿತ ${pay.deduction}. ಹೆಚ್ಚು ಕೆಲಸ ${pay.bonus}. ಮುಂಗಡ ${pay.advances}. ಒಟ್ಟು ${pay.due}. ${pay.excluded.length} ಬಗೆಹರಿಯದ ದಾಖಲೆಗಳು ಸೇರಿಲ್ಲ.`,
                          )}
                          label="Hear the working"
                        />
                      </section>
                      <aside>
                        <section className="card payment-card">
                          <span className="round-icon">
                            <Wallet />
                          </span>
                          <h3>Did the money arrive?</h3>
                          <p>
                            Only {p.people.worker.name} records what they
                            actually received.
                          </p>
                          {p.payments.find((x) => x.month === month) ? (
                            <div className="notice positive">
                              <CheckCheck size={18} />
                              {currency(
                                p.payments.find((x) => x.month === month)!
                                  .amount,
                              )}{" "}
                              recorded as received.
                            </div>
                          ) : (
                            <button
                              className="btn primary full"
                              disabled={pay.due === null || role !== "worker"}
                              onClick={() => setModal("payment")}
                            >
                              Record payment status
                              <ArrowRight size={17} />
                            </button>
                          )}
                          {role !== "worker" && (
                            <p className="muted">
                              Pass the phone to {p.people.worker.name}.
                            </p>
                          )}
                        </section>
                        <section className="card">
                          <span className="badge amber">
                            <AlertTriangle size={14} />
                            {pay.excluded.length} left out of pay
                          </span>
                          <h3>Unresolved, never assumed.</h3>
                          {pay.excluded.map((e) => (
                            <div className="excluded-item" key={e.id}>
                              <strong>
                                {e.type.replace("_", " ")} · {e.date}
                              </strong>
                              <small>
                                {e.status} · {e.note}
                              </small>
                            </div>
                          ))}
                          {!pay.excluded.length && (
                            <p>All entries for this month are confirmed.</p>
                          )}
                        </section>
                      </aside>
                    </div>
                  ) : (
                    <div className="card empty-state">
                      <h3>No agreed version for this month.</h3>
                      <p>Select a month after this promise became effective.</p>
                    </div>
                  )}
                </>
              )}
              {tab === "receipt" && (
                <>
                  <Receipt
                    people={p.people}
                    version={v}
                    isDemo={p.isDemo}
                    lang={lang}
                    onLang={(language) => setStore((s) => ({ ...s, language }))}
                  />
                  <div className="receipt-actions">
                    <button
                      className="btn primary"
                      onClick={() => void playBoth(p, v)}
                    >
                      <Play size={17} />
                      Play both original “haan”
                    </button>
                    <button
                      className="btn secondary"
                      onClick={() =>
                        download("zubaan-promise.txt", receiptText(p, v))
                      }
                    >
                      <Download size={17} />
                      Export summary
                    </button>
                    <button
                      className="btn secondary"
                      onClick={() => {
                        setShareUrl("");
                        setModal("share");
                      }}
                    >
                      <Share2 size={17} />
                      Share a read-only receipt
                    </button>
                  </div>
                  <p className="center muted">
                    Original audio stays on this device. A tapped approval has
                    no voice clip.
                  </p>
                </>
              )}
              {tab === "history" && (
                <div className="detail-grid">
                  <section className="card">
                    <h2>Nothing gets overwritten.</h2>
                    <p>Each change needs both people to say yes again.</p>
                    {[...p.versions].reverse().map((version) => (
                      <div className="version-row" key={version.id}>
                        <span className="version-circle">
                          v{version.number}
                        </span>
                        <div>
                          <strong>{version.effectiveFrom}</strong>
                          <p>
                            Monthly pay{" "}
                            {displayTerm(
                              "monthly_pay",
                              version.terms.monthly_pay,
                            )}{" "}
                            ·{" "}
                            {displayTerm(
                              "paid_leaves_per_month",
                              version.terms.paid_leaves_per_month,
                            )}{" "}
                            paid leaves
                          </p>
                          <Listen
                            text={summary(
                              version.terms,
                              p.people[role].language,
                            )}
                            lang={p.people[role].language}
                            label="Replay this version"
                          />
                          <button
                            className="text-button"
                            onClick={() =>
                              download(
                                `zubaan-v${version.number}.txt`,
                                receiptText(p, version),
                              )
                            }
                          >
                            Export version
                            <Download size={15} />
                          </button>
                        </div>
                        <span className="badge green">Both agreed</span>
                      </div>
                    ))}
                  </section>
                  <section className="card">
                    <h3>The shared memory.</h3>
                    <div className="timeline">
                      {[...p.events].reverse().map((e) => (
                        <div key={e.id}>
                          <span />
                          <strong>{e.label}</strong>
                          <small>
                            {new Date(e.at).toLocaleString("en-IN")}
                          </small>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}
              <div className="detail-footer">
                <span>
                  <ShieldCheck size={16} />A shared record. Your trust belongs
                  to both of you.
                </span>
                <button
                  className="text-button danger-text"
                  onClick={() => {
                    setDeleteConfirm("");
                    setModal("delete");
                  }}
                >
                  Privacy & delete
                </button>
              </div>
            </>
          ) : view === "records" ? (
            <>
              <div className="page-intro">
                <div>
                  <p className="eyebrow">YOUR WORK LEAVES A RECORD</p>
                  <h1>Small days. A growing story.</h1>
                  <p>
                    Income as reported by the worker. No payment is moved
                    through Zubaan.
                  </p>
                </div>
                <button className="btn secondary" onClick={exportAll}>
                  <Download size={17} />
                  Export records
                </button>
              </div>
              <div className="income-hero">
                <span className="round-icon">
                  <Wallet />
                </span>
                <div>
                  <p>Total recorded as received</p>
                  <h2>
                    {currency(
                      store.promises
                        .flatMap((p) => p.payments)
                        .reduce((s, x) => s + x.amount, 0),
                    )}
                  </h2>
                  <small>
                    {store.promises.some((p) => p.isDemo)
                      ? "Includes clearly labelled fictional demo records"
                      : "Across your promises"}
                  </small>
                </div>
                <Wave />
              </div>
              <section className="card">
                <h2>A record of your work.</h2>
                {store.promises
                  .flatMap((p) => p.payments.map((payment) => ({ p, payment })))
                  .sort((a, b) =>
                    b.payment.month.localeCompare(a.payment.month),
                  )
                  .map(({ p, payment }) => (
                    <div className="income-row" key={payment.id}>
                      <span className="stat-icon green">
                        <Wallet size={21} />
                      </span>
                      <div>
                        <strong>{monthName(payment.month)}</strong>
                        <small>
                          {describe(p)}
                          {p.isDemo ? " · Demo" : ""}
                        </small>
                      </div>
                      <div>
                        <strong>{currency(payment.amount)}</strong>
                        <small>
                          {payment.status === "full"
                            ? "Received in full"
                            : payment.status === "partial"
                              ? "Partially received"
                              : "Not received"}
                        </small>
                      </div>
                      <button
                        className="icon-btn"
                        onClick={() => openPromise(p, "payday")}
                        aria-label={`Open ${p.people.worker.name}'s promise`}
                      >
                        <ArrowUpRight size={20} />
                      </button>
                    </div>
                  ))}
                {!store.promises.some((p) => p.payments.length) && (
                  <div className="empty-state">
                    <Wallet />
                    <h3>Your story starts at payday.</h3>
                    <p>Payment reports will appear here.</p>
                  </div>
                )}
              </section>
            </>
          ) : (
            <>
              <div className="page-intro">
                <div>
                  <p className="eyebrow">CLEAR WORDS. NO SMALL PRINT.</p>
                  <h1>Your voice belongs to you.</h1>
                  <p>
                    Understand what’s stored, where it goes, and what you
                    control.
                  </p>
                </div>
              </div>
              <div className="help-grid">
                <section className="card">
                  <ShieldCheck className="help-icon" />
                  <h2>A shared memory.</h2>
                  <p>
                    Zubaan records what two people understood and agreed to. It
                    is not a legal contract, a payment service, or a judge.
                  </p>
                  <p>
                    Disputes are shown clearly and excluded from calculations.
                    Nobody’s disagreement is silently turned into a deduction.
                  </p>
                </section>
                <section className="card">
                  <Mic className="help-icon" />
                  <h2>Where your voice goes.</h2>
                  <p>
                    Audio clips are stored in this browser’s IndexedDB. Browser
                    speech recognition may send audio to the browser provider.
                    With Sarvam enabled, short recordings go to Sarvam through
                    this server for transcription.
                  </p>
                  <p>
                    Transcripts may be sent to your configured AI provider to
                    extract terms. No recordings or transcripts are included in
                    shared receipt links.
                  </p>
                  <span className="badge neutral">
                    {service.sarvam
                      ? "Sarvam configured"
                      : "Browser speech / text fallback"}
                  </span>
                </section>
                <section className="card">
                  <Share2 className="help-icon" />
                  <h2>Share carefully.</h2>
                  <p>
                    Sharing uploads a snapshot of names, terms, languages, and
                    confirmation timestamps to this server. Anyone with the
                    complete link can view it. Send links only to the intended
                    person.
                  </p>
                  <p>
                    These links are read-only. This prototype does not verify
                    people’s identities or sync edits across phones.
                  </p>
                </section>
                <section className="card">
                  <Download className="help-icon" />
                  <h2>Your records. Your choice.</h2>
                  <p>
                    Export your records before clearing browser data. Deleting a
                    promise removes its local audio and revokes receipt links
                    created on this device.
                  </p>
                  <button className="btn secondary" onClick={exportAll}>
                    <Download size={17} />
                    Export all records
                  </button>
                </section>
              </div>
              <section className="card faq-section">
                <h2>A few things worth knowing.</h2>
                {[
                  {
                    q: "What happens if we disagree?",
                    a: "The term is flagged. You both propose the same value, hear it, and confirm separately. An entry marked disputed is never included in pay.",
                  },
                  {
                    q: "Can we use Zubaan without speech recognition?",
                    a: "Yes. Type, dictate with Wispr Flow, or tap the choices. Tapped approvals are labelled honestly; they do not create a voice recording.",
                  },
                  {
                    q: "What if the internet drops?",
                    a: "Drafts, approvals, records and local recordings remain on this device. The app shell is cached after a production visit. Sharing and cloud speech need a connection.",
                  },
                  {
                    q: "Does Kannada playback work on every device?",
                    a: "Playback needs an installed Kannada voice. If a matching voice is unavailable, the app shows the text and a clear notice rather than pretending it played. Voice-line translations still need native-speaker review.",
                  },
                  {
                    q: "What is demo mode?",
                    a: "The Kamla and Mrs Sharma household is fictional. Its approvals and earlier payments are seeded, not real recordings. Create a new promise for your own voice receipts.",
                  },
                ].map((x) => (
                  <details key={x.q}>
                    <summary>{x.q}</summary>
                    <p>{x.a}</p>
                  </details>
                ))}
              </section>
            </>
          )}
        </main>
        <button
          className="voice-fab"
          aria-label="Open voice navigation"
          onClick={() => setModal("voice")}
        >
          <AudioLines size={22} />
          <span>Just say it</span>
        </button>
        <nav className="mobile-nav" aria-label="Mobile navigation">
          <button
            onClick={() => setView("home")}
            className={view === "home" || view === "detail" ? "active" : ""}
          >
            <House size={21} />
            <span>Promises</span>
          </button>
          <button onClick={startPromise}>
            <Plus size={23} />
            <span>New promise</span>
          </button>
          <button
            onClick={() => setView("records")}
            className={view === "records" ? "active" : ""}
          >
            <Wallet size={21} />
            <span>Income</span>
          </button>
          <button
            onClick={() => setView("help")}
            className={view === "help" ? "active" : ""}
          >
            <HelpCircle size={21} />
            <span>Help</span>
          </button>
        </nav>
      </div>
      {modal && (
        <Modal
          title={
            modal === "tour"
              ? "Two voices. One promise."
              : modal === "log"
                ? "Remember a day."
                : modal === "payment"
                  ? "What did you receive?"
                  : modal === "share"
                    ? "Keep the promise close."
                    : modal === "delete"
                      ? "Your privacy, your choice."
                      : modal === "demo"
                        ? "A space to try things."
                        : "Where would you like to go?"
          }
          onClose={closeModal}
        >
          {modal === "tour" && (
            <GuidedStory
              onExplore={() => {
                const demo = store.promises.find((x) => x.isDemo);
                if (demo) openPromise(demo, "payday");
                setModal(null);
              }}
            />
          )}
          {modal === "log" && p && (
            <>
              <div className="notice">
                Adding as {p.people[role].name}.{" "}
                {p.people[role === "worker" ? "employer" : "worker"].name} will
                need to confirm.
              </div>
              <VoiceInput
                lang={p.people[role].language}
                audioKey={`${p.id}/log/${entry.date}/${entry.type}/${role}`}
                onText={(text) => {
                  const parsed = parseLogSpeech(text, localDate());
                  setEntry({
                    ...entry,
                    ...parsed,
                    amount: String(parsed.amount),
                    note: text,
                  });
                }}
                label="Say what happened"
                hint="Then check the type and date below."
              />
              <div className="two-col">
                <label>
                  Entry type
                  <select
                    value={entry.type}
                    onChange={(e) =>
                      setEntry({
                        ...entry,
                        type: e.target.value as Entry["type"],
                      })
                    }
                  >
                    <option value="leave">Leave</option>
                    <option value="half_day">Half-day leave</option>
                    <option value="extra_work">Extra work</option>
                    <option value="advance">Advance received</option>
                  </select>
                </label>
                <label>
                  Date
                  <input
                    type="date"
                    value={entry.date}
                    onChange={(e) =>
                      setEntry({ ...entry, date: e.target.value })
                    }
                  />
                </label>
              </div>
              {entry.type === "advance" && (
                <label>
                  Amount in rupees
                  <input
                    type="number"
                    min="0"
                    value={entry.amount}
                    onChange={(e) =>
                      setEntry({ ...entry, amount: e.target.value })
                    }
                  />
                </label>
              )}
              <label>
                What happened
                <textarea
                  value={entry.note}
                  onChange={(e) => setEntry({ ...entry, note: e.target.value })}
                  placeholder="A short description, in your own words"
                />
              </label>
              {entryError && (
                <p className="notice danger" role="alert">
                  {entryError}
                </p>
              )}
              <Listen
                text={`${entry.type.replace("_", " ")}. ${entry.date}. ${entry.note}`}
                lang={p.people[role].language}
                label="Hear it back"
              />
              <button className="btn primary full" onClick={addEntry}>
                Save as pending
                <ArrowRight size={17} />
              </button>
            </>
          )}
          {modal === "payment" && pay && p && (
            <>
              <p>
                For {monthName(month)} ·{" "}
                {pay.provisional ? "Undisputed amount" : "Amount due"}{" "}
                <strong>
                  {pay.due === null ? "Not agreed" : currency(pay.due)}
                </strong>
              </p>
              <p>{p.people.worker.name}, record what actually reached you.</p>
              <VoiceInput
                lang={p.people.worker.language}
                audioKey={`${p.id}/payment/${month}`}
                label="Say mil gaya, kam mila, or nahi mila"
                onText={(text) => {
                  if (/nahi|not|नहीं|ಇಲ್ಲ/.test(text.toLowerCase()))
                    recordPayment("none");
                  else if (/kam|less|कम/.test(text.toLowerCase())) {
                    setPartial(text.match(/\d+/)?.[0] ?? "");
                    notify(
                      "Check the amount below, then save partial payment.",
                    );
                  } else if (
                    /mil gaya|received|मिल गया|ಸಿಕ್ಕ/.test(text.toLowerCase())
                  )
                    recordPayment("full");
                  else notify("Use the payment choices below.");
                }}
              />
              <button
                className="btn primary full"
                onClick={() => recordPayment("full")}
              >
                <Check size={17} />
                Received in full · Mil gaya
              </button>
              <div className="partial-payment">
                <label>
                  Received less · actual rupees
                  <input
                    type="number"
                    min="0"
                    value={partial}
                    onChange={(e) => setPartial(e.target.value)}
                    placeholder="Amount received"
                  />
                </label>
                <button
                  className="btn secondary full"
                  onClick={() => recordPayment("partial")}
                >
                  Save partial payment · Kam mila
                </button>
              </div>
              <button
                className="btn secondary full"
                onClick={() => recordPayment("none")}
              >
                Not received · Nahi mila
              </button>
            </>
          )}
          {modal === "share" && (
            <>
              <span className="round-icon">
                <Share2 />
              </span>
              <p>
                This uploads a read-only snapshot of the promise to this server.
                Names, terms, languages, and approval timestamps are included.
                Original audio and daily logs stay on your device.
              </p>
              <p>
                Anyone with the complete link can open it. Share only with the
                intended person. You can revoke it by deleting the promise on
                this device.
              </p>
              {shareUrl ? (
                <>
                  <label>
                    Private receipt link
                    <input readOnly value={shareUrl} />
                  </label>
                  <div className="two-col">
                    <button
                      className="btn secondary"
                      onClick={() => {
                        navigator.clipboard
                          .writeText(shareUrl)
                          .then(() => notify("Link copied."))
                          .catch(() =>
                            notify("Select the link above and copy it."),
                          );
                      }}
                    >
                      Copy link
                    </button>
                    <a
                      className="btn primary"
                      href={`https://wa.me/?text=${encodeURIComponent(`Our Zubaan promise. Open in your language: ${shareUrl}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle size={18} />
                      Share on WhatsApp
                    </a>
                  </div>
                </>
              ) : (
                <button
                  className="btn primary full"
                  onClick={() => void share()}
                  disabled={sharing || !online}
                >
                  {sharing ? "Creating receipt…" : "Create read-only link"}
                  <LockKeyhole size={18} />
                </button>
              )}
            </>
          )}
          {modal === "delete" && p && (
            <>
              <p>
                Delete <strong>{describe(p)}</strong> from this browser,
                including recordings and payment history. Receipt links created
                here will be revoked. Other people’s downloaded copies cannot be
                removed.
              </p>
              <button
                className="btn secondary full"
                onClick={() =>
                  download(
                    "zubaan-promise-backup.json",
                    JSON.stringify(p, null, 2),
                    "application/json",
                  )
                }
              >
                <Download size={17} />
                Export before deleting
              </button>
              <label>
                Type DELETE to confirm
                <input
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  autoComplete="off"
                />
              </label>
              <button
                className="btn destructive full"
                disabled={deleteConfirm !== "DELETE"}
                onClick={() => void deletePromise()}
              >
                <Trash2 size={17} />
                Delete this promise
              </button>
            </>
          )}
          {modal === "demo" && (
            <>
              <p>
                The sample household follows Kamla and Mrs Sharma through March:
                ₹6,000 pay, three paid leaves, four confirmed leave days, and
                one disputed extra-work day.
              </p>
              <div className="notice positive">
                <Wallet size={18} />
                Undisputed amount: ₹5,800. The disputed day adds nothing.
              </div>
              <button
                className="btn primary full"
                onClick={() => {
                  const demo = store.promises.find((p) => p.isDemo);
                  if (demo) {
                    openPromise(demo, "payday");
                    setModal(null);
                  } else {
                    const demo = seedPromise();
                    setStore((s) => ({
                      ...s,
                      promises: [...s.promises, demo],
                    }));
                    openPromise(demo, "payday");
                    setModal(null);
                  }
                }}
              >
                Explore the payday story
                <ArrowRight size={17} />
              </button>
              <button
                className="btn secondary full"
                onClick={() => {
                  setModal(null);
                  startPromise();
                }}
              >
                Try making a new promise
                <Mic size={17} />
              </button>
              <button
                className="btn secondary full"
                onClick={() => {
                  const demo = seedPromise();
                  setStore((s) => ({
                    ...s,
                    promises: [...s.promises.filter((p) => !p.isDemo), demo],
                  }));
                  openPromise(demo);
                  setModal(null);
                  notify(
                    "Fictional demo household reset. Your own promises are unchanged.",
                  );
                }}
              >
                <RefreshCw size={17} />
                Reset fictional demo household
              </button>
              {store.draft && (
                <button
                  className="text-button danger-text"
                  onClick={() => {
                    setStore((s) => ({ ...s, draft: null }));
                    setModal(null);
                    setView("home");
                    notify(
                      "Unfinished draft discarded. Saved promises are unchanged.",
                    );
                  }}
                >
                  Discard unfinished draft
                </button>
              )}
            </>
          )}
          {modal === "voice" && (
            <>
              <p>
                Voice navigation listens only after you tap the microphone. Your
                speech provider may process the audio. Try “new promise”,
                “income records”, or “payday”.
              </p>
              <VoiceInput
                lang={lang}
                onText={command}
                label="Say where you want to go"
              />
              {["New promise", "Income records", "Payday"].map((s) => (
                <button
                  className="btn secondary full"
                  key={s}
                  onClick={() => command(s)}
                >
                  {s}
                  <ArrowRight size={17} />
                </button>
              ))}
            </>
          )}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
export function Receipt({
  people,
  version: v,
  isDemo,
  lang,
  onLang,
}: {
  people: PromiseRecord["people"];
  version: Version;
  isDemo: boolean;
  lang: Lang;
  onLang: (l: Lang) => void;
}) {
  return (
    <section className="receipt">
      <div className="receipt-ribbon">
        <ShieldCheck size={20} />
        <span>BOTH VOICES. ONE PROMISE.</span>
        <span>V{v.number}</span>
      </div>
      <div className="receipt-inner">
        <div className="receipt-brand">
          <Brand />
          <span className="badge green">
            <CheckCheck size={14} />
            Both confirmed
          </span>
        </div>
        <p className="eyebrow">
          {isDemo
            ? "SAMPLE VOICE RECEIPT · FICTIONAL DATA"
            : "YOUR VOICE RECEIPT"}
        </p>
        <h2>
          A spoken promise,
          <br />
          <em>kept.</em>
        </h2>
        <div className="receipt-people">
          <div>
            <span className="avatar worker">{people.worker.name[0]}</span>
            <strong>{people.worker.name}</strong>
            <small>
              {languages.find((l) => l.code === people.worker.language)?.native}
            </small>
          </div>
          <AudioLines size={30} />
          <div>
            <span className="avatar employer">{people.employer.name[0]}</span>
            <strong>{people.employer.name}</strong>
            <small>
              {
                languages.find((l) => l.code === people.employer.language)
                  ?.native
              }
            </small>
          </div>
        </div>
        <div className="receipt-terms">
          {termKeys.map((k) => (
            <div key={k}>
              <span>{labels[k]}</span>
              <strong>{displayTerm(k, v.terms[k])}</strong>
            </div>
          ))}
        </div>
        <div className="receipt-confirmations">
          {(["worker", "employer"] as Role[]).map((role) => (
            <div key={role}>
              <CheckCheck size={18} />
              <span>
                {people[role].name} confirmed
                <small>{new Date(v.final[role]).toLocaleString("en-IN")}</small>
              </span>
            </div>
          ))}
        </div>
        <div className="receipt-listen">
          <label>
            Hear this promise in
            <select
              aria-label="Receipt playback language"
              value={lang}
              onChange={(e) => onLang(e.target.value as Lang)}
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} · {l.name}
                </option>
              ))}
            </select>
          </label>
          <Listen
            lang={lang}
            text={summary(v.terms, lang)}
            label="Listen to the promise"
          />
        </div>
        <p className="receipt-disclaimer">
          <LockKeyhole size={13} />
          Version {v.number} · Effective {v.effectiveFrom}
          <br />A shared record of understanding. Not a legal contract.
        </p>
      </div>
      <div className="receipt-teeth" />
    </section>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Mic,
  Square,
  ArrowUp,
  ArrowUpRight,
  ArrowLeft,
  Check,
  X,
  Keyboard,
  Volume2,
  Compass,
  ChevronDown,
  ShieldCheck,
  Wallet,
  CalendarDays,
  ArrowRight,
  Copy,
  RefreshCw,
  LogOut,
  Loader2,
  MessageCircle,
} from "lucide-react";
import { useAuth } from "../auth/AuthProvider";
import { api } from "../lib/http";
import { loadStore, saveStore } from "../lib/storage";
import { newDraft } from "../lib/seed";

import {
  calculatePay,
  canSeal,
  changeTerm,
  sameValue,
  validTerms,
  versionForMonth,
} from "../lib/rules";
import {
  type Store,
  currency,
  displayTerm,
  labels,
  localDate,
  now,
  numericKeys,
  termKeys,
  type Draft,
  type Entry,
  type Lang,
  type Role,
  type TermKey,
} from "../lib/types";
import { extractConservative } from "../lib/extract";
import { summary, detectLanguage, ui, t, languages } from "../lib/language";
import { speak } from "../components/VoiceInput";
import { deviceVoice, playCloudVoice } from "../lib/voice";
import { nextPayday } from "../lib/payday";
import {
  flushOutbox,
  isConnectionError,
  loadOutbox,
  saveOutbox,
  type Queued,
} from "../lib/outbox";
import { invitationMessage, whatsappShareUrl } from "../lib/share";
import {
  agentReply,
  matchChoice,
  parseIntent,
  spokenAmount,
  spokenDate,
  spokenMonth,
  type Intent,
} from "./intents";
import {
  dealProposal,
  demoRows,
  storeDemoRow,
  reportedIncome,
  type AgentRow,
} from "./model";
import useAgentSpeech from "./useAgentSpeech";
import WorkspaceHeader from "../components/WorkspaceHeader";
import Modal from "../components/Modal";
import OutcomeCard from "./OutcomeCard";
import { commandOutcome } from "./outcome";
import { maskReply, recentContext } from "./conversation";
import type { RecordTarget } from "../lib/navigation";
import type { AiCapabilities, AiUnderstanding } from "./ai-types";
import { aiMayInterpret, proposalIntent } from "./ai-intent";

import {
  copy,
  entryLabel,
  readableDate,
  readableMonth,
  demoAiOptedOut,
  rememberDemoAi,
  type Choice,
  type Action,
  type Dialog,
  type Card,
} from "./workspace-support";

export default function VoiceWorkspace({
  onExplore,
  active = true,
  preferencesRequest = 0,
}: {
  onExplore: (target?: RecordTarget) => void;
  active?: boolean;
  preferencesRequest?: number;
}) {
  const { user, signout } = useAuth();
  const demo = Boolean(user?.isDemo);
  const local = useRef<Store | null>(null);
  if (demo && !local.current) local.current = loadStore();
  const [language, setLanguage] = useState<Lang>(
      demo ? local.current!.language : user!.language,
    ),
    [demoRole, setDemoRole] = useState<Role>(user!.role);
  const [rows, setRows] = useState<AgentRow[]>(() =>
      demo ? demoRows(local.current!, user!.role) : [],
    ),
    [loading, setLoading] = useState(!demo),
    [offline, setOffline] = useState(false),
    [busy, setBusy] = useState(false),
    [text, setText] = useState(""),
    [typing, setTyping] = useState(false),
    [selected, setSelected] = useState<string | null>(null),
    [month, setMonth] = useState(demo ? "2026-03" : localDate().slice(0, 7));
  const [dialog, setDialog] = useState<Dialog>({ kind: "idle" }),
    [card, setCard] = useState<Card | null>(null),
    [reply, setReply] = useState<{
      text: string;
      turn: number;
      ready?: boolean;
    }>({ text: "", turn: 0 }),
    [heard, setHeard] = useState(""),
    [history, setHistory] = useState<{ who: string; text: string }[]>([]),
    [notice, setNotice] = useState("");
  const lastEntry = useRef<{ rowId: string; entryId: string } | null>(null);
  const replySequence = useRef(0),
    currentTask = useRef(""),
    lastRequest = useRef(""),
    historyRef = useRef(history);
  historyRef.current = history;
  const rowsRef = useRef(rows),
    dialogRef = useRef(dialog),
    working = useRef(false),
    handler = useRef<(s: string) => void>(() => {});
  rowsRef.current = rows;
  dialogRef.current = dialog;
  const [outbox, setOutbox] = useState<Queued[]>(() =>
    demo ? [] : loadOutbox(user!.id),
  );
  const flushing = useRef(false);
  const [aiConfig, setAiConfig] = useState<AiCapabilities | null>(null);
  const [cloudAi, setCloudAi] = useState(false);
  const [voiceChoice, setVoiceChoice] = useState(false);
  const [preferences, setPreferences] = useState(false);
  const [voiceConnecting, setVoiceConnecting] = useState(false);
  useEffect(() => {
    let alive = true;
    api<AiCapabilities>("/api/ai/config")
      .then((v) => {
        if (!alive) return;
        setAiConfig(v);
        // The public demo holds only fictional records, so it starts with the
        // smarter voice on (clearly labelled, one tap to turn off). Private
        // accounts stay opt-in.
        if (demo && v.understanding && !demoAiOptedOut()) setCloudAi(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [demo]);
  const speech = useAgentSpeech(
    language,
    (s) => handler.current(s),
    cloudAi && Boolean(aiConfig?.speech),
    cloudAi && Boolean(aiConfig?.voice),
  );
  // Read replies aloud even for typed requests. On by default for the worker,
  // who may prefer listening to reading; anyone can turn it off.
  const [readAloud, setReadAloud] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("zubaan.read-aloud");
      if (saved !== null) return saved === "1";
    } catch {}
    return (demo ? demoRole : user!.role) === "worker";
  });
  function speakOnce(text: string, report = false) {
    const lang = languageRef.current;
    if (deviceVoice(lang) || lang === "en-IN") {
      speak(text, lang, report ? setNotice : undefined);
      return;
    }
    if (cloudAi && aiConfig?.voice) {
      playCloudVoice(text, lang).catch(() => {
        if (report) setNotice("Cloud voice is unavailable right now.");
      });
      return;
    }
    if (report)
      setNotice(
        "No voice for this language is installed on this device. The reply is on screen.",
      );
  }
  useEffect(() => {
    if (
      speech.notice.startsWith("Browser speech could not connect") &&
      aiConfig?.speech &&
      !cloudAi
    )
      setVoiceChoice(true);
  }, [speech.notice, aiConfig?.speech, cloudAi]);
  const wasActive = useRef(active);
  useEffect(() => {
    if (wasActive.current === active) return;
    wasActive.current = active;
    if (!active) {
      speech.stop();
      setVoiceChoice(false);
    } else if (demo) {
      local.current = loadStore();
      setRows(demoRows(local.current, demoRole, rowsRef.current));
    } else void refresh();
  }, [active]);
  useEffect(() => {
    if (preferencesRequest > 0) setPreferences(true);
  }, [preferencesRequest]);
  const c = copy[language];
  // Handlers read the live language so a reply follows a switch made earlier in the same turn.
  const languageRef = useRef(language);
  languageRef.current = language;
  const autoLanguage = useRef(true);
  const tr = (en: string, hi: string, kn: string, ta?: string, te?: string) =>
    t(languageRef.current, en, hi, kn, ta, te);
  const entryName = (type: Entry["type"]) =>
    ({
      leave: tr("Day off", "छुट्टी", "ರಜೆ", "விடுப்பு", "సెలవు"),
      half_day: tr(
        "Half-day leave",
        "आधे दिन की छुट्टी",
        "ಅರ್ಧ ದಿನದ ರಜೆ",
        "அரை நாள் விடுப்பு",
        "అర్ధ రోజు సెలవు",
      ),
      extra_work: tr(
        "Extra work",
        "अतिरिक्त काम",
        "ಹೆಚ್ಚುವರಿ ಕೆಲಸ",
        "கூடுதல் வேலை",
        "అదనపు పని",
      ),
      advance: tr("Advance", "एडवांस", "ಮುಂಗಡ", "முன்பணம்", "అడ్వాన్స్"),
    })[type];
  const dateIn = (date: string) =>
    new Date(date + "T12:00:00").toLocaleDateString(languageRef.current, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const monthIn = (month: string) =>
    new Date(month + "-02T12:00:00").toLocaleDateString(languageRef.current, {
      month: "long",
      year: "numeric",
    });
  const roleFor = (row: AgentRow) => (demo ? demoRole : row.actorRole);
  const labelFor = (row: AgentRow) => {
    const people = row.payload.record?.people ?? row.payload.draft!.people;
    return (
      people[roleFor(row) === "worker" ? "employer" : "worker"].name ||
      "Your partner"
    );
  };
  const rowById = (id: string) => {
    const row = rowsRef.current.find((r) => r.id === id);
    if (!row) throw Error("This promise is unavailable. Reload your records.");
    return row;
  };
  function say(
    message: string,
    next: Dialog = { kind: "idle" },
    nextCard: Card | null = null,
  ) {
    const sequence = ++replySequence.current;
    // A second AI call only rephrases the canonical answer into the person's
    // language. Skip it (and its latency) when the answer is already in that
    // language, e.g. the translated read-backs and pay answers.
    const alreadyInLanguage =
      languageRef.current === "en-IN"
        ? !/[\u0900-\u097F\u0C80-\u0CFF]/.test(message)
        : detectLanguage(message) === languageRef.current;
    const phrase =
      cloudAi &&
      Boolean(aiConfig?.understanding) &&
      Boolean(message) &&
      !alreadyInLanguage &&
      ["idle", "date", "amount", "effective"].includes(next.kind);
    setReply({ text: message, turn: sequence, ready: !phrase });
    setDialog(next);
    setCard(nextCard);
    if (message)
      setHistory((h) => [...h, { who: "Zubaan", text: message }].slice(-16));
    if (phrase) {
      const names = rowsRef.current.flatMap((r) =>
        Object.values(r.payload.record?.people ?? r.payload.draft!.people).map(
          (p) => p.name,
        ),
      );
      const masked = maskReply(message, names);
      const question = maskReply(lastRequest.current, names).text.replace(
        /\[\[F\d+\]\]/g,
        "[private detail]",
      );
      api<{ reply: string }>("/api/ai/reply", {
        text: masked.text,
        question,
        language: languageRef.current,
        aiConsent: true,
      })
        .then((result) => {
          if (sequence !== replySequence.current) return;
          const natural = masked.restore(result.reply);
          setReply({ text: natural, turn: sequence, ready: true });
          setHistory((h) =>
            h.map((line, i) =>
              i === h.length - 1 && line.who === "Zubaan"
                ? { ...line, text: natural }
                : line,
            ),
          );
        })
        .catch(() => {
          if (sequence === replySequence.current)
            setReply({ text: message, turn: sequence, ready: true });
        });
    }
  }
  const refresh = useCallback(async () => {
    if (demo) return true;
    try {
      const list = await api<AgentRow[]>("/api/cloud");
      setRows(list);
      setOffline(false);
      setLoading(false);
      return true;
    } catch {
      setOffline(true);
      setLoading(false);
      return false;
    }
  }, [demo]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!working.current) void refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, [refresh]);
  useEffect(() => {
    const back = () => void refresh();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [refresh]);
  useEffect(() => {
    if (demo || offline || loading || !outbox.length || flushing.current)
      return;
    flushing.current = true;
    const latest = new Map<string, AgentRow>();
    void flushOutbox(outbox, async (q) => {
      const row =
        latest.get(q.rowId) ?? rowsRef.current.find((r) => r.id === q.rowId);
      if (!row)
        throw Object.assign(new Error("That agreement is unavailable."), {
          status: 404,
        });
      latest.set(q.rowId, await send(row, q.command));
    })
      .then(({ sent, failed, left }) => {
        saveOutbox(user!.id, left);
        setOutbox(left);
        if (left.length) setOffline(true);
        const parts = [
          sent.length
            ? `Sent what you saved offline: ${sent.map((q) => q.label).join(", ")}.`
            : "",
          failed.length
            ? `Couldn’t send ${failed.map((q) => q.label).join(", ")}; please say it again.`
            : "",
        ].filter(Boolean);
        if (parts.length) setNotice(parts.join(" "));
      })
      .finally(() => {
        flushing.current = false;
      });
  }, [offline, loading, outbox.length]);
  useEffect(() => {
    if (!reply.text || reply.ready === false) return;
    if (speech.enabled) speech.respond(reply.text);
    else if (readAloud) speakOnce(reply.text);
  }, [reply.turn, reply.ready]);
  useEffect(() => {
    if (demo && local.current) {
      local.current = { ...local.current, language };
      saveStore(local.current);
    }
  }, [language, demo]);
  function publish(row: AgentRow) {
    if (demo) {
      local.current = storeDemoRow(local.current!, row);
      saveStore(local.current);
      setRows(
        demoRows(local.current, demoRole, [
          ...rowsRef.current.filter((r) => r.id !== row.id),
          row,
        ]),
      );
    } else
      setRows((list) =>
        list.some((r) => r.id === row.id)
          ? list.map((r) => (r.id === row.id ? row : r))
          : [row, ...list],
      );
    rowsRef.current = rowsRef.current.some((r) => r.id === row.id)
      ? rowsRef.current.map((r) => (r.id === row.id ? row : r))
      : [row, ...rowsRef.current];
  }
  async function send(row: AgentRow, command: any) {
    let updated: AgentRow;
    if (demo) {
      const { applyCommand } = await import("../lib/cloud-domain");
      updated = {
        ...row,
        payload: applyCommand(row, command, demoRole),
        revision: row.revision + 1,
      };
    } else
      updated = await api<AgentRow>(`/api/cloud/${row.id}/command`, {
        revision: row.revision,
        command,
      });
    publish(updated);
    return updated;
  }
  function confirm(
    message: string,
    action: Action,
    title: string,
    lines: string[] = [],
    value?: string,
  ) {
    say(
      message,
      { kind: "confirm", action },
      { title, lines, value, tone: "confirm" },
    );
  }
  function reviewNext(row: AgentRow) {
    const draft = row.payload.draft;
    if (!draft) return;
    const role = roleFor(row);
    const key = termKeys.find(
      (k) =>
        draft.terms[k] !== null &&
        (!draft.confirmations[role][k] ||
          !sameValue(draft.confirmations[role][k]!.value, draft.terms[k])),
    );
    if (!termKeys.some((k) => draft.terms[k] !== null)) {
      say(
        "Tell me the work and pay you discussed. For example, “Cooking and cleaning, salary 6000, three paid leaves.”",
        { kind: "deal", rowId: row.id },
      );
      return;
    }
    if (key) {
      const understood = draft.heard[role][key];
      const difference =
        understood !== null && !sameValue(understood, draft.terms[key]);
      say(
        `${labelFor(row)}. ${labels[key]}: ${displayTerm(key, draft.terms[key])}. ${difference ? `Your earlier words said ${displayTerm(key, understood)}. Please check the difference. ` : ""}${tr(
          "Is this right? Say yes, or say the correct value.",
          "क्या यह सही है? हाँ कहें या सही जानकारी बताएँ।",
          "ಇದು ಸರಿಯೇ? ಹೌದು ಹೇಳಿ ಅಥವಾ ಸರಿಯಾದ ಮೌಲ್ಯ ಹೇಳಿ.",
          "இது சரியா? ஆம் என்று சொல்லுங்கள், அல்லது சரியான மதிப்பைச் சொல்லுங்கள்.",
          "ఇది సరైనదేనా? అవును అనండి, లేదా సరైన విలువ చెప్పండి.",
        )}`,
        { kind: "review", rowId: row.id, revision: row.revision, key },
        {
          title: labels[key],
          value: displayTerm(key, draft.terms[key]),
          lines: [
            `With ${labelFor(row)}`,
            difference
              ? `Earlier understanding: ${displayTerm(key, understood)}`
              : "Your own approval only",
          ],
          tone: "confirm",
        },
      );
    } else if (draft.final[role]) {
      if (canSeal(draft.terms, draft.confirmations, draft.final))
        confirm(
          "Both people have approved. Save your shared receipt?",
          {
            kind: "command",
            rowId: row.id,
            revision: row.revision,
            command: { kind: "seal" },
          },
          "Both voices agree",
        );
      else
        say(
          `Your part is confirmed. ${labelFor(row)} must review and approve from their own account. Say “continue my promise” when they are ready.`,
          { kind: "idle" },
          {
            title: "Your part is done",
            lines: [
              "Your own approvals are saved.",
              `Waiting for ${labelFor(row)}’s own answers.`,
            ],
            tone: "waiting",
            destination: { rowId: row.id, section: "draft" },
            actionLabel: "View agreement progress",
          },
        );
    } else
      say(
        tr(
          "You have heard and confirmed every populated term. Do you give your final agreement? Say yes to confirm your own side.",
          "आपने हर तय शर्त सुनकर पक्का किया है। क्या आप अंतिम सहमति देते हैं? अपनी ओर से हाँ कहें।",
          "ನೀವು ಪ್ರತಿಯೊಂದು ಷರತ್ತನ್ನು ಕೇಳಿ ಖಚಿತಪಡಿಸಿದ್ದೀರಿ. ನಿಮ್ಮ ಅಂತಿಮ ಒಪ್ಪಿಗೆ ಇದೆಯೇ? ಹೌದು ಹೇಳಿ.",

          "ஒவ்வொரு நிபந்தனையையும் கேட்டு உறுதி செய்துவிட்டீர்கள். உங்கள் இறுதி ஒப்புதலைத் தருகிறீர்களா? உங்கள் பக்கத்தை உறுதிப்படுத்த ஆம் என்று சொல்லுங்கள்.",
          "మీరు ప్రతి నిబంధనను విని నిర్ధారించారు. మీ తుది అంగీకారం ఇస్తారా? మీ వైపు నిర్ధారించడానికి అవును అనండి.",
        ),
        { kind: "final", rowId: row.id, revision: row.revision },
        {
          title: "Your final agreement",
          lines: [
            "Only your side will be approved.",
            `${labelFor(row)}’s answer stays independent.`,
          ],
          tone: "confirm",
        },
      );
  }
  function continueDraft(row: AgentRow) {
    const d = row.payload.draft;
    if (!d) {
      showPromise(row);
      return;
    }
    setSelected(row.id);
    const role = roleFor(row),
      other = role === "worker" ? "employer" : "worker";
    if (!d.consents[role]) {
      confirm(
        tr(
          "May Zubaan save the words and terms you choose to share for this promise? You can use text as well. Say yes or cancel.",
          "क्या ज़ुबान इस वादे के लिए आपके चुने शब्द और शर्तें सहेज सकता है? हाँ या रद्द कहें।",
          "ಈ ಒಪ್ಪಂದಕ್ಕಾಗಿ ನೀವು ಹಂಚುವ ಮಾತು ಮತ್ತು ಷರತ್ತುಗಳನ್ನು ಉಳಿಸಬಹುದೇ? ಹೌದು ಅಥವಾ ರದ್ದು ಹೇಳಿ.",

          "இந்த ஒப்பந்தத்திற்காக நீங்கள் பகிரும் வார்த்தைகளையும் நிபந்தனைகளையும் Zubaan சேமிக்கலாமா? எழுதியும் சொல்லலாம். ஆம் அல்லது ரத்து என்று சொல்லுங்கள்.",
          "ఈ ఒప్పందం కోసం మీరు పంచుకునే మాటలు, నిబంధనలను Zubaan సేవ్ చేయవచ్చా? రాసి కూడా చెప్పవచ్చు. అవును లేదా రద్దు అనండి.",
        ),
        {
          kind: "command",
          rowId: row.id,
          revision: row.revision,
          command: {
            kind: "draft",
            draft: { ...d, consents: { ...d.consents, [role]: now() } },
          },
          after: "draft",
        },
        "Your consent",
        [
          "No voice clip is saved by this conversation.",
          "The full records interface still supports original audio clips.",
        ],
      );
      return;
    }
    if (!row.worker_id || !row.employer_id) {
      say(
        "What is your partner’s private username? They can create an account first. Say or type the username carefully.",
        { kind: "invite", rowId: row.id },
        {
          title: "Invite your partner",
          lines: ["They will approve their own side from their account."],
        },
      );
      return;
    }
    if (!d.consents[other]) {
      say(
        "Your consent is saved. Your partner must give their own consent before we save the deal. Ask them to open this promise from their account, then say “continue my promise”.",
        { kind: "idle" },
        {
          title: "Waiting for your partner",
          lines: [`${labelFor(row)} has not consented yet.`],
          tone: "waiting",
        },
      );
      return;
    }
    if (d.sourceId && !d.effectiveFrom) {
      say(
        "Which work month should this revision start? Say “this month”, “next month”, or a month like 2026-12.",
        { kind: "effective", rowId: row.id },
      );
      return;
    }
    if (!d.transcripts[role] && !Object.keys(d.confirmations[role]).length) {
      say(
        tr(
          "Tell me the work, pay and other details you discussed. I will read them back one at a time. If your partner already entered the terms, say “review current terms”.",
          "काम, वेतन और चर्चा की बातें बताएँ। मैं एक-एक शर्त पढ़ूँगा। पहले से दर्ज शर्तों के लिए “review current terms” कहें।",
          "ಕೆಲಸ, ಸಂಬಳ ಮತ್ತು ಚರ್ಚಿಸಿದ ವಿವರಗಳನ್ನು ಹೇಳಿ. ಒಂದೊಂದಾಗಿ ಓದುತ್ತೇನೆ. ಈಗಿರುವ ಷರತ್ತುಗಳಿಗೆ “review current terms” ಹೇಳಿ.",

          "நீங்கள் பேசிய வேலை, சம்பளம் மற்றும் பிற விவரங்களைச் சொல்லுங்கள். ஒவ்வொன்றாகத் திரும்பப் படித்துக் காட்டுவேன். மற்றவர் ஏற்கனவே நிபந்தனைகளைச் சேர்த்திருந்தால், “review current terms” என்று சொல்லுங்கள்.",
          "మీరు మాట్లాడుకున్న పని, జీతం, ఇతర వివరాలు చెప్పండి. ఒక్కొక్కటిగా మళ్లీ చదివి వినిపిస్తాను. అవతలి వారు ఇప్పటికే నిబంధనలు నమోదు చేసి ఉంటే, “review current terms” అనండి.",
        ),
        { kind: "deal", rowId: row.id },
        {
          title: "Tell me the deal",
          lines: [
            "Only explicit details become proposed terms.",
            "Missing terms stay “Not agreed”.",
          ],
        },
      );
      return;
    }
    reviewNext(row);
  }
  function showPromise(row: AgentRow) {
    const p = row.payload.record;
    if (!p) {
      continueDraft(row);
      return;
    }
    const v = p.versions.at(-1)!;
    say(
      summary(v.terms, languageRef.current),
      { kind: "idle" },
      {
        title: `Your promise with ${labelFor(row)}`,
        lines: termKeys.map(
          (k) => `${labels[k]}: ${displayTerm(k, v.terms[k])}`,
        ),
      },
    );
  }
  async function chooseRequest(intent: Intent, words: string) {
    const pool =
      intent.kind === "review" && rowsRef.current.some((r) => r.payload.draft)
        ? rowsRef.current.filter((r) => r.payload.draft)
        : rowsRef.current;
    const eligible = pool.filter((r) =>
      ["review", "revise"].includes(intent.kind)
        ? Boolean(r.payload.draft || r.payload.record)
        : Boolean(r.payload.record),
    );
    if (!eligible.length) {
      say(
        "There is no shared promise ready for that yet. Say “make a new promise” to begin.",
      );
      return;
    }
    const choices = eligible.map((r) => ({
      id: r.id,
      label: `${labelFor(r)} · ${r.payload.draft ? "In progress" : "Agreed " + (r.payload.record?.versions.at(-1)?.effectiveFrom ?? "")}`,
    }));
    const named = matchChoice(words, choices);
    const chosen = named
      ? rowById(named)
      : eligible.length === 1
        ? eligible[0]
        : undefined;
    if (chosen) {
      setSelected(chosen.id);
      await runRequest(intent, words, chosen);
    } else
      say(
        tr(
          "Which household is this for? Say the name or choose below.",
          "किस घर के लिए? नाम कहें या नीचे चुनें।",
          "ಯಾವ ಮನೆಯ ಬಗ್ಗೆ? ಹೆಸರು ಹೇಳಿ ಅಥವಾ ಕೆಳಗೆ ಆಯ್ಕೆಮಾಡಿ.",

          "இது எந்த வீட்டுக்கானது? பெயரைச் சொல்லுங்கள் அல்லது கீழே தேர்ந்தெடுங்கள்.",
          "ఇది ఏ ఇంటి కోసం? పేరు చెప్పండి లేదా కింద ఎంచుకోండి.",
        ),
        { kind: "choose", intent, words, choices },
        {
          title: "Choose a household",
          lines: ["I won’t guess which promise to change."],
        },
      );
  }
  function showEntryStatus(row: AgentRow, entryId: string) {
    const entry = row.payload.record?.entries.find((e) => e.id === entryId);
    if (!entry) {
      say("That entry is unavailable. Please open your records.");
      return;
    }
    lastEntry.current = { rowId: row.id, entryId };
    const status =
      entry.status === "pending"
        ? `waiting for ${labelFor(row)} to respond`
        : entry.status;
    say(
      `${entryLabel[entry.type]} on ${readableDate(entry.date)} is ${status}. ${entry.status === "pending" ? `It does not affect pay until ${labelFor(row)} confirms it.` : entry.status === "disputed" ? `It stays excluded from pay.${entry.response && !/ (?:disputed|confirmed) this entry\.$/.test(entry.response) ? ` ${row.payload.record!.people[entry.createdBy === "worker" ? "employer" : "worker"].name}’s side: “${entry.response}”.` : ""}` : `The shared record includes ${labelFor(row)}’s answer.`}`,
      { kind: "idle" },
      {
        title: "Request status",
        tone: "success",
        outcome: { rowId: row.id, command: { kind: "entry", entryId } },
      },
    );
  }
  async function runRequest(intent: Intent, words: string, row: AgentRow) {
    const p = row.payload.record,
      role = roleFor(row);
    setSelected(row.id);
    currentTask.current = JSON.stringify({
      request: intent,
      question: words,
      stage: "active",
    }).slice(0, 800);
    if (intent.kind === "status") {
      const date = spokenDate(words, localDate());
      const focused =
        lastEntry.current?.rowId === row.id
          ? row.payload.record?.entries.find(
              (e) => e.id === lastEntry.current!.entryId,
            )
          : undefined;
      if (focused && (!date || focused.date === date)) {
        showEntryStatus(row, focused.id);
        return;
      }
      const entries = (row.payload.record?.entries ?? []).filter(
        (e) =>
          (!date || e.date === date) &&
          (!/leave|day off|छुट्टी|रजे|ರಜೆ/i.test(words) ||
            e.type === "leave" ||
            e.type === "half_day"),
      );
      if (entries.length === 1) {
        showEntryStatus(row, entries[0].id);
        return;
      }
      if (!entries.length) {
        say(
          "There is no matching leave or request in this household. Tell me another date, or open Records.",
        );
        return;
      }
      say("Which request do you want to check? Choose its date below.", {
        kind: "choose",
        entryRow: row.id,
        intent,
        words,
        choices: entries.map((e) => ({
          id: e.id,
          label: `${entryLabel[e.type]} · ${e.date} · ${e.status}`,
        })),
      });
      return;
    }
    if (intent.kind === "review") {
      continueDraft(row);
      return;
    }
    if (intent.kind === "revise") {
      if (row.payload.draft) {
        continueDraft(row);
        return;
      }
      confirm(
        "Start a new version of this promise? Your existing agreement stays intact. Both people must approve any changes.",
        {
          kind: "command",
          rowId: row.id,
          revision: row.revision,
          command: { kind: "revise" },
          after: "draft",
        },
        "Propose a change",
        [`With ${labelFor(row)}`],
      );
      return;
    }
    if (!p) {
      say("Finish this promise with your partner first.");
      return;
    }
    const workMonth = spokenMonth(words, month, localDate()),
      version = versionForMonth(p.versions, workMonth),
      pay = version ? calculatePay(version.terms, p.entries, workMonth) : null;
    if (intent.kind === "pay") {
      setMonth(workMonth);
      if (!version || !pay) {
        say(
          `There is no agreed version for ${readableMonth(workMonth)}. I won’t invent an amount.`,
        );
        return;
      }
      const w = ui[languageRef.current];
      const lines = [
        `${w.monthlyPay}: ${
          pay.base === null
            ? tr(
                "Not agreed",
                "तय नहीं",
                "ಒಪ್ಪಿಲ್ಲ",
                "ஒப்புக்கொள்ளப்படவில்லை",
                "అంగీకరించలేదు",
              )
            : currency(pay.base)
        }`,
        `${w.leaveDeduction}: ${currency(pay.deduction)}`,
        `${w.extraWork}: ${currency(pay.bonus)}`,
        `${w.advances}: ${currency(pay.advances)}`,
        tr(
          `${pay.excluded.length} pending or disputed ${pay.excluded.length === 1 ? "entry" : "entries"} left out`,
          `${pay.excluded.length} बाकी या विवादित दिन शामिल नहीं`,
          `${pay.excluded.length} ಬಾಕಿ ಅಥವಾ ವಿವಾದಿತ ದಿನಗಳು ಸೇರಿಲ್ಲ`,

          `${pay.excluded.length} நிலுவை அல்லது சர்ச்சைக்குரிய நாட்கள் சேர்க்கப்படவில்லை`,
          `${pay.excluded.length} పెండింగ్ లేదా వివాదంలో ఉన్న రోజులు చేర్చలేదు`,
        ),
        ...pay.notes,
      ];
      say(
        pay.due === null
          ? `I cannot calculate pay yet. ${"Monthly pay is not agreed."} Both people need to agree the missing rules.`
          : tr(
              `For ${readableMonth(workMonth)}, the undisputed amount is ${currency(pay.due)}. ${pay.excluded.length ? "This remains provisional: pending and disputed entries are left out." : "Every change uses the rules you both agreed."}`,
              `${monthIn(workMonth)} के लिए बिना विवाद की रकम ${currency(pay.due)} है। ${pay.excluded.length ? "यह अभी अस्थायी है: बाकी और विवादित दिन इसमें नहीं जोड़े गए।" : "हर बदलाव आप दोनों के तय नियमों से है।"}`,
              `${monthIn(workMonth)} ತಿಂಗಳಿಗೆ ವಿವಾದವಿಲ್ಲದ ಮೊತ್ತ ${currency(pay.due)}. ${pay.excluded.length ? "ಇದು ಇನ್ನೂ ತಾತ್ಕಾಲಿಕ: ಬಾಕಿ ಮತ್ತು ವಿವಾದಿತ ದಿನಗಳನ್ನು ಸೇರಿಸಿಲ್ಲ." : "ಪ್ರತಿ ಬದಲಾವಣೆ ನೀವಿಬ್ಬರೂ ಒಪ್ಪಿದ ನಿಯಮಗಳಂತೆ."}`,

              `${monthIn(workMonth)} மாதத்திற்கு சர்ச்சையில்லாத தொகை ${currency(pay.due)}. ${pay.excluded.length ? "இது இன்னும் தற்காலிகமானது: நிலுவை மற்றும் சர்ச்சைக்குரிய நாட்கள் சேர்க்கப்படவில்லை." : "ஒவ்வொரு மாற்றமும் நீங்கள் இருவரும் ஒப்புக்கொண்ட விதிகளின்படி."}`,
              `${monthIn(workMonth)} నెలకు వివాదం లేని మొత్తం ${currency(pay.due)}. ${pay.excluded.length ? "ఇది ఇంకా తాత్కాలికం: పెండింగ్, వివాదంలో ఉన్న రోజులు చేర్చలేదు." : "ప్రతి మార్పు మీ ఇద్దరూ అంగీకరించిన నియమాల ప్రకారమే."}`,
            ),
        { kind: "idle" },
        {
          title: `${monthIn(workMonth)} · ${labelFor(row)}`,
          value: pay.due === null ? "Not agreed" : currency(pay.due),
          lines,
          tone: "pay",
          destination: { rowId: row.id, section: "payday", month: workMonth },
          actionLabel: "View pay record",
        },
      );
      return;
    }
    if (intent.kind === "entry") {
      if (!intent.date) {
        say(
          tr(
            "Which day? Say “today”, “tomorrow”, a weekday, or a date like 2026-12-02. I won’t assume a date.",
            "कौन सा दिन? “आज”, “परसों” या 2026-12-02 जैसी तारीख बोलिए। मैं खुद से तारीख नहीं मानूँगा।",
            "ಯಾವ ದಿನ? “ಇಂದು”, “ನಾಳೆ”, “ನಾಡಿದ್ದು” ಅಥವಾ 2026-12-02 ರಂತಹ ದಿನಾಂಕ ಹೇಳಿ. ನಾನು ದಿನಾಂಕವನ್ನು ಊಹಿಸುವುದಿಲ್ಲ.",

            "எந்த நாள்? “இன்று”, “நாளை”, “நாளை மறுநாள்” அல்லது 2026-12-02 போன்ற தேதியைச் சொல்லுங்கள். நான் தேதியை ஊகிக்க மாட்டேன்.",
            "ఏ రోజు? “ఈరోజు”, “రేపు”, “ఎల్లుండి” లేదా 2026-12-02 లాంటి తేదీ చెప్పండి. నేను తేదీని ఊహించను.",
          ),
          { kind: "date", rowId: row.id, intent },
        );
        return;
      }
      if (intent.type === "advance" && (!intent.amount || intent.amount <= 0)) {
        say(
          tr(
            "How much was the advance? Say the amount in rupees.",
            "एडवांस कितना था? रकम रुपयों में बोलिए।",
            "ಮುಂಗಡ ಎಷ್ಟು? ಮೊತ್ತವನ್ನು ರೂಪಾಯಿಯಲ್ಲಿ ಹೇಳಿ.",

            "முன்பணம் எவ்வளவு? தொகையை ரூபாயில் சொல்லுங்கள்.",
            "అడ్వాన్స్ ఎంత? మొత్తాన్ని రూపాయల్లో చెప్పండి.",
          ),
          {
            kind: "amount",
            rowId: row.id,
            intent,
          },
        );
        return;
      }
      confirm(
        tr(
          `${entryName(intent.type)}, ${dateIn(intent.date)}, with ${labelFor(row)}${intent.type === "advance" ? `, ${currency(intent.amount!)}` : ""}. Save this for your partner to confirm?`,
          `${entryName(intent.type)}, ${dateIn(intent.date)}, ${labelFor(row)} के साथ${intent.type === "advance" ? `, ${currency(intent.amount!)}` : ""}। क्या इसे सहेजूँ ताकि ${labelFor(row)} पक्का कर सकें?`,
          `${entryName(intent.type)}, ${dateIn(intent.date)}, ${labelFor(row)} ಅವರೊಂದಿಗೆ${intent.type === "advance" ? `, ${currency(intent.amount!)}` : ""}. ${labelFor(row)} ಖಚಿತಪಡಿಸಲು ಇದನ್ನು ಉಳಿಸಲೇ?`,

          `${entryName(intent.type)}, ${dateIn(intent.date)}, ${labelFor(row)} உடன்${intent.type === "advance" ? `, ${currency(intent.amount!)}` : ""}. ${labelFor(row)} உறுதிப்படுத்த இதைச் சேமிக்கலாமா?`,
          `${entryName(intent.type)}, ${dateIn(intent.date)}, ${labelFor(row)} తో${intent.type === "advance" ? `, ${currency(intent.amount!)}` : ""}. ${labelFor(row)} నిర్ధారించడానికి దీన్ని సేవ్ చేయనా?`,
        ),
        {
          kind: "command",
          rowId: row.id,
          revision: row.revision,
          command: {
            kind: "entry",
            type: intent.type,
            date: intent.date,
            amount: intent.amount ?? 0,
            note: intent.words.slice(0, 1000),
          },
        },
        entryName(intent.type),
        [
          dateIn(intent.date),
          tr(
            `With ${labelFor(row)}`,
            `${labelFor(row)} के साथ`,
            `${labelFor(row)} ಅವರೊಂದಿಗೆ`,

            `${labelFor(row)} உடன்`,
            `${labelFor(row)} తో`,
          ),
          tr(
            `Waiting for ${labelFor(row)} to say yes`,
            `${labelFor(row)} की हाँ का इंतज़ार`,
            `${labelFor(row)} ಅವರ ಒಪ್ಪಿಗೆಗೆ ಕಾಯುತ್ತಿದೆ`,

            `${labelFor(row)} ஆம் சொல்லக் காத்திருக்கிறது`,
            `${labelFor(row)} అవును అనడానికి వేచి ఉంది`,
          ),
        ],
        intent.type === "advance" ? currency(intent.amount!) : undefined,
      );
      return;
    }
    if (intent.kind === "payment") {
      if (role !== "worker") {
        say(
          "Only the worker can report what they received. You can ask me to explain the pay, or open the payment record.",
        );
        return;
      }
      if (!pay || pay.due === null) {
        say(
          "Pay cannot be calculated for this month yet. Both people need to agree the missing pay rules first.",
        );
        return;
      }
      if (p.payments.some((x) => x.month === workMonth)) {
        say(
          `There is already a payment report for ${readableMonth(workMonth)}. Open records to inspect it; I won’t add a duplicate.`,
        );
        return;
      }
      if (
        intent.status === undefined ||
        (intent.amount === undefined && intent.status === "partial")
      ) {
        say(
          "How much did you actually receive? Say an amount, “all of it”, or “nothing”.",
          { kind: "amount", rowId: row.id, intent, month: workMonth },
        );
        return;
      }
      const amount =
        intent.status === "none"
          ? 0
          : intent.status === "full"
            ? pay.due
            : intent.amount!;
      if (amount > pay.due) {
        say(
          `That is above the current calculated amount of ${currency(pay.due)}. Please inspect the agreed pay and entries before recording it.`,
        );
        return;
      }
      const status =
        amount === 0 ? "none" : amount === pay.due ? "full" : "partial";
      confirm(
        `Record ${currency(amount)} received for ${readableMonth(workMonth)}, with ${labelFor(row)}? This records your report; it does not transfer money.`,
        {
          kind: "command",
          rowId: row.id,
          revision: row.revision,
          command: { kind: "payment", month: workMonth, status, amount },
        },
        "Money received",
        [readableMonth(workMonth), "Reported by you, not bank-verified"],
        currency(amount),
      );
      return;
    }
    if (intent.kind === "respond") {
      const entries = p.entries.filter(
        (e) => e.status === "pending" && e.createdBy !== role,
      );
      if (!entries.length) {
        say(
          "Nothing is waiting for your answer on this promise. You cannot confirm an entry you created yourself.",
        );
        return;
      }
      if (entries.length > 1) {
        say("Which entry should I review with you?", {
          kind: "choose",
          intent,
          words,
          entryRow: row.id,
          choices: entries.map((e) => ({
            id: e.id,
            label: `${entryLabel[e.type]} · ${e.date}${e.amount ? " · " + currency(e.amount) : ""}`,
          })),
        });
        return;
      }
      prepareResponse(row, entries[0], intent.status);
      return;
    }
    if (intent.kind === "share") {
      confirm(
        "Create a read-only receipt link? Anyone holding the link can see both names and the agreed terms. Voice clips and daily logs stay private.",
        { kind: "share", rowId: row.id },
        "Share a receipt",
        [
          "Names and agreed terms will be visible to anyone with the link.",
          "Link expires after 30 days.",
        ],
      );
      return;
    }
    if (intent.kind === "export") {
      confirm(
        "Download a private copy of this promise and any stored audio to this device? Keep the file somewhere safe.",
        { kind: "export", rowId: row.id },
        "Your private copy",
        [
          `With ${labelFor(row)}`,
          "This file can contain personal details and voice clips.",
        ],
      );
      return;
    }
  }
  function prepareResponse(
    row: AgentRow,
    entry: Entry,
    status: "confirmed" | "disputed",
    reason?: string,
  ) {
    // A disagreement is easier to settle when both sides are on record, so ask
    // for this person's side first (they can skip).
    if (status === "disputed" && reason === undefined) {
      say(
        tr(
          `${labelFor(row)} said: “${entry.note}”. What is your side, in one sentence? Say “skip” to leave it out.`,
          `${labelFor(row)} ने कहा: “${entry.note}”। आपकी बात क्या है, एक वाक्य में? छोड़ना हो तो “skip” कहें।`,
          `${labelFor(row)} ಹೇಳಿದ್ದು: “${entry.note}”. ನಿಮ್ಮ ಮಾತು ಏನು, ಒಂದು ವಾಕ್ಯದಲ್ಲಿ? ಬಿಡಲು “skip” ಹೇಳಿ.`,

          `${labelFor(row)} சொன்னது: “${entry.note}”. உங்கள் பக்கம் என்ன, ஒரு வாக்கியத்தில்? விட்டுவிட “skip” என்று சொல்லுங்கள்.`,
          `${labelFor(row)} అన్నారు: “${entry.note}”. మీ మాట ఏమిటి, ఒక్క వాక్యంలో? వదిలేయాలంటే “skip” అనండి.`,
        ),
        { kind: "reason", rowId: row.id, entryId: entry.id },
      );
      return;
    }
    confirm(
      tr(
        `${status === "confirmed" ? "Confirm" : "Dispute"} ${entryLabel[entry.type].toLowerCase()} on ${readableDate(entry.date)}${entry.amount ? " for " + currency(entry.amount) : ""}? ${labelFor(row)} wrote: ${entry.note}.`,
        `${dateIn(entry.date)} की ${entryName(entry.type)}${entry.amount ? " (" + currency(entry.amount) + ")" : ""} ${status === "confirmed" ? "पक्की करें" : "पर असहमति दर्ज करें"}? ${labelFor(row)} ने लिखा: ${entry.note}।`,
        `${dateIn(entry.date)} ರ ${entryName(entry.type)}${entry.amount ? " (" + currency(entry.amount) + ")" : ""} ${status === "confirmed" ? "ಖಚಿತಪಡಿಸಲೇ" : "ಒಪ್ಪಿಗೆ ಇಲ್ಲ ಎಂದು ದಾಖಲಿಸಲೇ"}? ${labelFor(row)} ಬರೆದದ್ದು: ${entry.note}.`,

        `${dateIn(entry.date)} ${entryName(entry.type)}${entry.amount ? " (" + currency(entry.amount) + ")" : ""} — ${status === "confirmed" ? "உறுதிப்படுத்தவா" : "மறுப்பைப் பதிவு செய்யவா"}? ${labelFor(row)} எழுதியது: ${entry.note}.`,
        `${dateIn(entry.date)} ${entryName(entry.type)}${entry.amount ? " (" + currency(entry.amount) + ")" : ""} — ${status === "confirmed" ? "నిర్ధారించనా" : "అభ్యంతరం నమోదు చేయనా"}? ${labelFor(row)} రాశారు: ${entry.note}.`,
      ),
      {
        kind: "command",
        rowId: row.id,
        revision: row.revision,
        command: {
          kind: "respond",
          entryId: entry.id,
          status,
          ...(reason ? { note: reason.slice(0, 1000) } : {}),
        },
      },
      status === "confirmed"
        ? tr(
            "Confirm this entry?",
            "क्या यह सही है?",
            "ಇದು ಸರಿಯೇ?",
            "இது சரியா?",
            "ఇది సరైనదేనా?",
          )
        : tr(
            "Flag a disagreement",
            "असहमति दर्ज करें",
            "ಒಪ್ಪಿಗೆ ಇಲ್ಲ",
            "மறுப்பைப் பதிவு செய்",
            "అభ్యంతరం నమోదు",
          ),
      [
        `${labelFor(row)} · ${readableDate(entry.date)}`,
        entry.note,
        ...(reason
          ? [
              tr(
                `Your side: “${reason}”`,
                `आपकी बात: “${reason}”`,
                `ನಿಮ್ಮ ಮಾತು: “${reason}”`,

                `உங்கள் பக்கம்: “${reason}”`,
                `మీ మాట: “${reason}”`,
              ),
            ]
          : []),
        status === "disputed"
          ? tr(
              "It will stay visible and remain outside pay.",
              "यह दिखता रहेगा और तनख्वाह में नहीं जुड़ेगा।",
              "ಇದು ಕಾಣುತ್ತಿರುತ್ತದೆ ಮತ್ತು ಸಂಬಳಕ್ಕೆ ಸೇರುವುದಿಲ್ಲ.",

              "இது தெரியும்படி இருக்கும், சம்பளத்தில் சேர்க்கப்படாது.",
              "ఇది కనిపిస్తూనే ఉంటుంది, జీతంలో చేరదు.",
            )
          : tr(
              "Only agreed pay rules will be applied.",
              "सिर्फ़ तय नियम लागू होंगे।",
              "ಒಪ್ಪಿದ ನಿಯಮಗಳು ಮಾತ್ರ ಅನ್ವಯಿಸುತ್ತವೆ.",

              "ஒப்புக்கொண்ட விதிகள் மட்டுமே பொருந்தும்.",
              "అంగీకరించిన నియమాలు మాత్రమే వర్తిస్తాయి.",
            ),
      ],
    );
  }
  async function execute(action: Action) {
    if (action.kind === "create") {
      if (rowsRef.current.some((r) => r.payload.draft)) {
        say(
          "You already have an unfinished promise. Let’s continue that instead.",
        );
        await chooseRequest({ kind: "review" }, "continue my promise");
        return;
      }
      let row: AgentRow;
      if (demo) {
        const d = newDraft();
        d.role = demoRole;
        d.people[demoRole] = {
          name: demoRole === "worker" ? "Kamla" : "Mrs Sharma",
          language: languageRef.current,
        };
        d.people[demoRole === "worker" ? "employer" : "worker"].name =
          demoRole === "worker" ? "Mrs Sharma" : "Kamla";
        row = {
          id: d.id,
          created_by: `demo-${demoRole}`,
          worker_id: "demo-worker",
          employer_id: "demo-employer",
          payload: { draft: d, record: null },
          revision: 0,
          created_at: now(),
          updated_at: now(),
          actorRole: demoRole,
        };
        publish(row);
      } else {
        row = await api<AgentRow>("/api/cloud", {
          role: user!.role,
          name: user!.name,
          language: languageRef.current,
        });
        publish(row);
      }
      continueDraft(row);
      return;
    }
    const row = rowById(action.rowId);
    if ("revision" in action && row.revision !== action.revision) {
      say(
        "This promise changed after I read it back. Please ask again so I can use the latest version.",
      );
      await refresh();
      return;
    }
    if (action.kind === "command") {
      let updated: AgentRow;
      try {
        updated = await send(row, action.command);
      } catch (error) {
        // Offline: keep a day-off/advance/extra-work log on this phone and send
        // it later. Nothing else is queued, and nothing is shared until sent.
        if (
          !demo &&
          action.command.kind === "entry" &&
          isConnectionError(error)
        ) {
          const queued: Queued = {
            id: crypto.randomUUID(),
            rowId: row.id,
            command: action.command,
            label: `${entryName(action.command.type)} · ${dateIn(action.command.date)}`,
            at: new Date().toISOString(),
          };
          const next = [...loadOutbox(user!.id), queued];
          saveOutbox(user!.id, next);
          setOutbox(next);
          setOffline(true);
          say(
            tr(
              `No connection right now. I’ve kept this on your phone and will send it to ${labelFor(row)} as soon as you’re back online. It isn’t shared yet.`,
              `अभी इंटरनेट नहीं है। मैंने इसे आपके फ़ोन पर रख लिया है और ऑनलाइन होते ही ${labelFor(row)} को भेज दूँगा। अभी यह साझा नहीं हुआ है।`,
              `ಈಗ ಇಂಟರ್ನೆಟ್ ಇಲ್ಲ. ಇದನ್ನು ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಇಟ್ಟಿದ್ದೇನೆ, ಆನ್‌ಲೈನ್ ಆದ ತಕ್ಷಣ ${labelFor(row)} ಅವರಿಗೆ ಕಳುಹಿಸುತ್ತೇನೆ. ಇನ್ನೂ ಹಂಚಿಕೊಂಡಿಲ್ಲ.`,

              `இப்போது இணைய இணைப்பு இல்லை. இதை உங்கள் போனில் வைத்திருக்கிறேன்; இணைப்பு வந்ததும் ${labelFor(row)} க்கு அனுப்புவேன். இன்னும் பகிரப்படவில்லை.`,
              `ఇప్పుడు ఇంటర్నెట్ లేదు. దీన్ని మీ ఫోన్‌లో ఉంచాను; ఆన్‌లైన్ రాగానే ${labelFor(row)} కి పంపిస్తాను. ఇంకా పంచుకోలేదు.`,
            ),
          );
          return;
        }
        throw error;
      }
      if (action.after === "draft") {
        continueDraft(updated);
        return;
      }
      if (action.after === "review") {
        reviewNext(updated);
        return;
      }
      const completedCommand = {
        ...action.command,
        ...(action.command.kind === "entry"
          ? { entryId: updated.payload.record?.entries.at(-1)?.id }
          : {}),
      };
      if (completedCommand.entryId)
        lastEntry.current = {
          rowId: updated.id,
          entryId: completedCommand.entryId,
        };
      const result = commandOutcome(updated, completedCommand);
      say(
        action.command.kind === "seal"
          ? tr(
              "Your shared promise is saved. Both people independently approved it.",
              "आपका साझा वादा सहेज लिया गया। दोनों ने अलग-अलग मंज़ूरी दी है।",
              "ನಿಮ್ಮ ಹಂಚಿದ ಒಪ್ಪಂದ ಉಳಿಸಲಾಗಿದೆ. ಇಬ್ಬರೂ ಪ್ರತ್ಯೇಕವಾಗಿ ಒಪ್ಪಿದ್ದಾರೆ.",

              "உங்கள் பகிரப்பட்ட ஒப்பந்தம் சேமிக்கப்பட்டது. இருவரும் தனித்தனியாக ஒப்புக்கொண்டனர்.",
              "మీ ఉమ్మడి ఒప్పందం సేవ్ అయింది. ఇద్దరూ విడివిడిగా అంగీకరించారు.",
            )
          : action.command.kind === "entry"
            ? tr(
                `Saved. Waiting for ${labelFor(updated)} to say yes; it won’t change pay until then.`,
                `सहेज लिया। ${labelFor(updated)} की हाँ का इंतज़ार है; तब तक तनख्वाह पर असर नहीं।`,
                `ಉಳಿಸಲಾಗಿದೆ. ${labelFor(updated)} ಅವರ ಒಪ್ಪಿಗೆಗೆ ಕಾಯುತ್ತಿದೆ; ಅಲ್ಲಿಯವರೆಗೆ ಸಂಬಳ ಬದಲಾಗುವುದಿಲ್ಲ.`,

                `சேமிக்கப்பட்டது. ${labelFor(updated)} ஆம் சொல்லக் காத்திருக்கிறது; அதுவரை சம்பளம் மாறாது.`,
                `సేవ్ అయింది. ${labelFor(updated)} అవును అనడానికి వేచి ఉంది; అప్పటివరకు జీతం మారదు.`,
              )
            : action.command.kind === "respond"
              ? tr(
                  "Your answer is saved in the shared record.",
                  "आपका जवाब साझा रिकॉर्ड में सहेज लिया गया।",
                  "ನಿಮ್ಮ ಉತ್ತರ ಹಂಚಿದ ದಾಖಲೆಯಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ.",

                  "உங்கள் பதில் பகிரப்பட்ட பதிவில் சேமிக்கப்பட்டது.",
                  "మీ సమాధానం ఉమ్మడి రికార్డులో సేవ్ అయింది.",
                )
              : tr(
                  "Your payment report is saved. No money was transferred.",
                  "आपकी भुगतान जानकारी सहेज ली गई। कोई पैसा भेजा नहीं गया।",
                  "ನಿಮ್ಮ ಪಾವತಿ ವರದಿ ಉಳಿಸಲಾಗಿದೆ. ಯಾವುದೇ ಹಣ ವರ್ಗಾಯಿಸಿಲ್ಲ.",

                  "நீங்கள் பெற்ற தொகை பதிவு சேமிக்கப்பட்டது. பணம் எதுவும் அனுப்பப்படவில்லை.",
                  "మీ చెల్లింపు వివరం సేవ్ అయింది. డబ్బు ఏదీ బదిలీ కాలేదు.",
                ),
        { kind: "idle" },
        {
          title: result?.title ?? "Saved",
          tone: "success",
          outcome: { rowId: updated.id, command: completedCommand },
        },
      );
      return;
    }
    if (action.kind === "invite") {
      const result = await api<{ token: string }>(
        `/api/cloud/${row.id}/invite`,
        { username: action.username },
      );
      const link = `${location.origin}/?invitation=1#join=${result.token}`;
      await refresh();
      say(
        "Your invitation is ready. Copy the link and share it with your partner. Only the username you named can accept it.",
        { kind: "idle" },
        {
          title: `Invitation for ${action.username}`,
          destination: { rowId: row.id, section: "draft" },
          actionLabel: "View invitation progress",
          link,
          lines: [
            "Expires after seven days.",
            "Your partner must sign in and consent independently.",
          ],
          tone: "success",
        },
      );
      return;
    }
    if (action.kind === "share") {
      if (demo) {
        say(
          "Public demo records stay on this device. Use a private account to create a durable sharing link.",
        );
        return;
      }
      const result = await api<{ id: string; token: string }>(
        `/api/cloud/${row.id}/share`,
        {},
      );
      say(
        "Your read-only link is ready. Share it only with people you trust.",
        { kind: "idle" },
        {
          title: "Read-only receipt",
          destination: { rowId: row.id, section: "receipt" },
          actionLabel: "View shared promise",
          link: `${location.origin}/?receipt=${result.id}#token=${result.token}`,
          lines: [
            "Anyone with this link can read the names and terms.",
            "Expires in 30 days.",
          ],
          tone: "success",
        },
      );
      return;
    }
    if (action.kind === "export") {
      const data = demo
        ? { exportedAt: now(), ...row.payload }
        : await api(`/api/cloud/${row.id}/export`);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "zubaan-private-promise.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      say(
        "Your private copy is ready and the download has started. Keep it private.",
        { kind: "idle" },
        {
          title: "Your copy is ready",
          lines: [
            "File: zubaan-private-promise.json",
            "Includes your saved promise and available recordings.",
            "Check your browser downloads if the file has not appeared.",
          ],
          tone: "success",
          destination: {
            rowId: row.id,
            section: row.payload.record ? "receipt" : "draft",
          },
          actionLabel: "Back to this promise",
        },
      );
    }
  }
  async function changeValue(row: AgentRow, key: TermKey, words: string) {
    const d = row.payload.draft!;
    let value: any;
    if (numericKeys.includes(key)) value = spokenAmount(words);
    else value = extractConservative(words).terms[key];
    if (value === undefined || value === null) {
      say(
        `Please say a clear value for ${labels[key]}. You can also open records and edit it there.`,
        { kind: "change", rowId: row.id, key },
      );
      return;
    }
    if (sameValue(d.terms[key], value)) {
      reviewNext(row);
      return;
    }
    const changed = changeTerm(d.terms, d.confirmations, key, value);
    if (!validTerms(changed.terms)) {
      say("That value is outside the allowed range. Please try again.", {
        kind: "change",
        rowId: row.id,
        key,
      });
      return;
    }
    const draft = {
      ...d,
      ...changed,
      heard: {
        ...d.heard,
        [roleFor(row)]: { ...d.heard[roleFor(row)], [key]: value },
      },
      final: { worker: "", employer: "" },
    };
    confirm(
      `Propose ${labels[key]} as ${displayTerm(key, value)}? Both people must confirm this changed term again.`,
      {
        kind: "command",
        rowId: row.id,
        revision: row.revision,
        command: { kind: "draft", draft },
        after: "review",
      },
      "A proposed change",
      [labels[key], "Both people will hear and confirm it again."],
      displayTerm(key, value),
    );
  }
  async function handleWords(raw: string) {
    let words = raw.trim();
    if (!words || working.current) return;
    working.current = true;
    replySequence.current++;
    lastRequest.current = words;
    setBusy(true);
    setHeard(words);
    setText("");
    setNotice("");
    setHistory((h) => [...h, { who: "You", text: words }].slice(-16));
    try {
      let intent = parseIntent(words, localDate());
      // Reply in the language the person actually used (script or romanized words),
      // unless they picked one explicitly. Short yes/no answers never switch.
      const spoken = detectLanguage(words);
      if (
        autoLanguage.current &&
        spoken &&
        spoken !== languageRef.current &&
        intent.kind !== "language" &&
        agentReply(words) === "unknown"
      ) {
        languageRef.current = spoken;
        setLanguage(spoken);
      }
      const state = dialogRef.current,
        answer = agentReply(words);
      let understood: AiUnderstanding | null = null;
      if (
        cloudAi &&
        aiConfig?.understanding &&
        aiMayInterpret(state.kind, intent, answer)
      ) {
        try {
          understood = await api<AiUnderstanding>("/api/ai/understand", {
            text: words,
            today: localDate(),
            language: languageRef.current,
            aiConsent: true,
            context: {
              kind: state.kind,
              prompt: reply.text.slice(0, 600) || "What task?",
              recent: recentContext(historyRef.current),
              task: currentTask.current.slice(0, 800),
            },
          });
          if (state.kind === "idle") {
            const local = intent;
            intent = proposalIntent(understood, raw.trim());
            // Deterministic date words beat the model: if the rule parser read an
            // unambiguous date ("parso … chahiye" → +2), never let a model guess override it.
            if (
              intent.kind === "entry" &&
              local.kind === "entry" &&
              local.date &&
              intent.date !== local.date
            )
              intent = { ...intent, date: local.date };
            if (understood.month) words += " " + understood.month;
          }
        } catch {
          setNotice(
            "Cloud AI could not answer. Using standard commands; check the read-back carefully.",
          );
        }
      }
      if (intent.kind === "pause") {
        speech.stop();
        say("Voice session stopped. You can start again whenever you like.");
        return;
      }
      if (
        state.kind === "review" &&
        answer === "no" &&
        !/cancel|रद्द/.test(words)
      ) {
        say(`What is the correct ${labels[state.key]}?`, {
          kind: "change",
          rowId: state.rowId,
          key: state.key,
        });
        return;
      }
      if (intent.kind === "cancel") {
        say(
          tr(
            "Cancelled. Nothing else was saved. What would you like to do?",
            "रद्द कर दिया। और कुछ नहीं सहेजा गया। अब क्या करना है?",
            "ರದ್ದುಮಾಡಲಾಗಿದೆ. ಬೇರೆ ಏನೂ ಉಳಿಸಿಲ್ಲ. ಮುಂದೆ ಏನು ಮಾಡಬೇಕು?",

            "ரத்து செய்யப்பட்டது. வேறு எதுவும் சேமிக்கப்படவில்லை. அடுத்து என்ன செய்ய வேண்டும்?",
            "రద్దు చేశాను. ఇంకేమీ సేవ్ చేయలేదు. తర్వాత ఏం చేయాలి?",
          ),
        );
        return;
      }
      if (intent.kind === "language") {
        speech.stop();
        autoLanguage.current = false;
        languageRef.current = intent.language;
        setLanguage(intent.language);
        setReply({ text: "", turn: 0 });
        setDialog({ kind: "idle" });
        setCard(null);
        return;
      }
      if (intent.kind === "repeat") {
        setReply((r) => ({ ...r, turn: r.turn + 1 }));
        return;
      }
      if (intent.kind === "records") {
        speech.stop();
        openRecords();
        return;
      }
      if (intent.kind === "signout") {
        speech.stop();
        await signout();
        return;
      }
      if (intent.kind === "refresh") {
        const connected = await refresh();
        say(
          connected
            ? "Your latest records are ready. What would you like to do?"
            : "I cannot reach your private records yet. Say reconnect to try again. No changes have been requested.",
        );
        return;
      }
      if (
        offline &&
        !demo &&
        state.kind === "idle" &&
        intent.kind !== "entry"
      ) {
        say(
          "I cannot reach your private records. You can still log a day off, an advance or extra work; I’ll keep it on this phone and send it when you’re back online. Say reconnect to try again.",
        );
        return;
      }
      if (intent.kind === "help") {
        say(
          "Try “I am not coming tomorrow”, “explain my pay”, “I received 5000”, “what needs my answer”, or “make a new promise”. I ask before saving changes. Say “cancel” to go back, “repeat”, or “stop listening”.",
        );
        return;
      }
      if (
        demo &&
        /^(?:switch to|act as|be) (?:the )?(worker|employer|kamla|mrs sharma)$/i.test(
          words,
        )
      ) {
        const role: Role = /employer|sharma/i.test(words)
          ? "employer"
          : "worker";
        setDemoRole(role);
        if (local.current) setRows(demoRows(local.current, role));
        say(
          `Demo switched to the ${role}'s side. Real accounts can only approve their own side.`,
        );
        return;
      }
      if (state.kind === "confirm") {
        if (answer === "yes") {
          await execute(state.action);
          return;
        }
        if (answer === "no") {
          say("Cancelled. Nothing else was saved.");
          return;
        }
        if (intent.kind === "entry") {
          await chooseRequest(intent, words);
          return;
        }
        if (
          state.action.kind === "command" &&
          state.action.command.kind === "entry"
        ) {
          const cmd = state.action.command,
            date = spokenDate(words, localDate()),
            amount = cmd.type === "advance" ? spokenAmount(words) : undefined;
          if (date !== undefined || amount !== undefined) {
            await runRequest(
              {
                kind: "entry",
                type: cmd.type,
                date: date ?? cmd.date,
                amount: amount ?? cmd.amount,
                words: cmd.note,
              },
              words,
              rowById(state.action.rowId),
            );
            return;
          }
        }
        say(
          "I have not saved this. Say a clear “yes” to confirm, or “cancel” to go back.",
          state,
          card,
        );
        return;
      }
      if (state.kind === "choose") {
        const same =
          /^(same(?: one| household)?|that one|wahi|वही|उसी घर|ಅದೇ)$/i.test(
            words.trim(),
          );
        const id =
          matchChoice(words, state.choices) ??
          (same && selected && state.choices.some((c) => c.id === selected)
            ? selected
            : undefined);
        if (!id) {
          say(
            "I could not identify one choice. Say the name, first, second, or choose a button.",
            state,
            card,
          );
          return;
        }
        if (state.entryRow) {
          const row = rowById(state.entryRow);
          const e = row.payload.record!.entries.find((e) => e.id === id);
          if (state.intent.kind === "status" && e) {
            showEntryStatus(row, e.id);
            return;
          }
          if (!e || e.status !== "pending")
            throw Error(
              "That entry is no longer waiting for an answer. Ask for the latest pending entries.",
            );
          prepareResponse(
            row,
            e,
            state.intent.kind === "respond" ? state.intent.status : "confirmed",
          );
        } else await runRequest(state.intent, state.words, rowById(id));
        return;
      }
      if (state.kind === "date") {
        const date = understood?.date ?? spokenDate(words, localDate());
        if (!date) {
          say(
            "I did not get a clear date. Say today, tomorrow, a weekday, or a full date.",
            state,
          );
          return;
        }
        await runRequest(
          { ...state.intent, date },
          state.intent.words,
          rowById(state.rowId),
        );
        return;
      }
      if (state.kind === "amount") {
        const amount = understood?.amount ?? spokenAmount(words);
        const none = /^(nothing|none|zero|नहीं|कुछ नहीं|ಏನೂ ಇಲ್ಲ)$/i.test(words),
          full = /^(all of it|full|everything|पूरा|पूरे)$/i.test(words);
        if (amount === undefined && !none && !full) {
          say("Say one amount in rupees, “all of it”, or “nothing”.", state);
          return;
        }
        if (state.intent.kind === "entry")
          await runRequest(
            { ...state.intent, amount: amount ?? 0 },
            state.intent.words,
            rowById(state.rowId),
          );
        else
          await runRequest(
            {
              kind: "payment",
              amount: amount ?? 0,
              status: none ? "none" : full ? "full" : "partial",
            },
            state.month ?? month,
            rowById(state.rowId),
          );
        return;
      }
      if (state.kind === "invite") {
        const username = words
          .toLowerCase()
          .trim()
          .replace(/\s+underscore\s+/g, "_")
          .replace(/\s+/g, "");
        if (!/^[a-z0-9_]{3,40}$/.test(username) || username.endsWith("_demo")) {
          say(
            "Use your partner’s private username: letters, numbers and underscores. You can type it for accuracy.",
            state,
          );
          setTyping(true);
          return;
        }
        const row = rowById(state.rowId);
        confirm(
          `Invite the private username ${username}? Please check every letter before saying yes.`,
          { kind: "invite", rowId: row.id, revision: row.revision, username },
          "Check the username",
          [username, "Only this account will be allowed to join."],
        );
        return;
      }
      if (state.kind === "effective") {
        const effective =
          understood?.month ?? spokenMonth(words, "", localDate());
        if (!effective || effective < localDate().slice(0, 7)) {
          say(
            "Choose this month or a future month. I will not apply a revision retroactively.",
            state,
          );
          return;
        }
        const row = rowById(state.rowId);
        confirm(
          `Start this revision in ${readableMonth(effective)}? Both people still need to approve the terms.`,
          {
            kind: "command",
            rowId: row.id,
            revision: row.revision,
            command: {
              kind: "draft",
              draft: {
                ...row.payload.draft!,
                effectiveFrom: effective + "-01",
              },
            },
            after: "draft",
          },
          "Revision starts",
          [readableMonth(effective)],
        );
        return;
      }
      if (state.kind === "deal") {
        const row = rowById(state.rowId);
        if (
          /review current terms|read (?:them|it|these) back|continue/i.test(
            words,
          )
        ) {
          reviewNext(row);
          return;
        }
        let extracted = extractConservative(words).terms;
        try {
          const result =
            demo && !cloudAi
              ? { terms: extracted }
              : await api<{ terms: typeof extracted }>("/api/extract", {
                  text: words,
                  aiConsent: cloudAi,
                });
          if (result.terms) extracted = result.terms;
        } catch {
          /* keyless fallback remains available */
        }
        if (Object.values(extracted).every((v) => v === null)) {
          say(
            "I did not hear a supported term clearly. Try “salary 6000, three paid leaves”, or open records for manual entry.",
            state,
          );
          return;
        }
        const draft = dealProposal(
          row.payload.draft!,
          roleFor(row),
          words,
          extracted,
        );
        confirm(
          "Here is what I understood. Save these as proposed terms, then hear each one back? Nothing is agreed yet.",
          {
            kind: "command",
            rowId: row.id,
            revision: row.revision,
            command: { kind: "draft", draft },
            after: "review",
          },
          "Proposed terms",
          termKeys
            .filter((k) => extracted[k] !== null)
            .map((k) => `${labels[k]}: ${displayTerm(k, extracted[k])}`),
        );
        return;
      }
      if (state.kind === "change") {
        await changeValue(rowById(state.rowId), state.key, words);
        return;
      }
      if (state.kind === "reason") {
        const row = rowById(state.rowId),
          entry = row.payload.record?.entries.find(
            (e) => e.id === state.entryId,
          );
        if (!entry || entry.status !== "pending") {
          say("That entry was already answered. Nothing was changed.");
          return;
        }
        const skipped =
          /^(skip|no reason|nothing|kuch nahi|छोड़ो|ಬೇಡ)[.!]*$/i.test(
            words.trim(),
          );
        prepareResponse(row, entry, "disputed", skipped ? "" : words.trim());
        return;
      }
      if (state.kind === "review") {
        const row = rowById(state.rowId),
          d = row.payload.draft!,
          role = roleFor(row);
        if (row.revision !== state.revision) {
          say(
            "The promise changed. I will read the latest term before you confirm it.",
          );
          reviewNext(row);
          return;
        }
        if (answer === "yes") {
          const draft = {
            ...d,
            confirmations: {
              ...d.confirmations,
              [role]: {
                ...d.confirmations[role],
                [state.key]: { value: d.terms[state.key], at: now() },
              },
            },
            heard: {
              ...d.heard,
              [role]: { ...d.heard[role], [state.key]: d.terms[state.key] },
            },
          };
          reviewNext(await send(row, { kind: "draft", draft }));
          return;
        }
        if (/^(change it|change this|no|नहीं|ಇಲ್ಲ)$/i.test(words)) {
          say(
            `What is the correct ${labels[state.key]}? This becomes a proposal, and both people must confirm again.`,
            { kind: "change", rowId: row.id, key: state.key },
          );
          return;
        }
        await changeValue(row, state.key, words);
        return;
      }
      if (state.kind === "final") {
        const row = rowById(state.rowId),
          d = row.payload.draft!,
          role = roleFor(row);
        if (row.revision !== state.revision) {
          reviewNext(row);
          return;
        }
        if (answer !== "yes") {
          say(
            "Your final agreement is not saved. Say yes to approve your own side, or cancel.",
            state,
            card,
          );
          return;
        }
        const updated = await send(row, {
          kind: "draft",
          draft: { ...d, final: { ...d.final, [role]: now() } },
        });
        if (
          canSeal(
            updated.payload.draft!.terms,
            updated.payload.draft!.confirmations,
            updated.payload.draft!.final,
          )
        ) {
          const sealed = await send(updated, { kind: "seal" });
          say(
            "Both people have independently approved. Your shared promise is saved.",
            { kind: "idle" },
            {
              title: "A promise, kept",
              tone: "success",
              outcome: { rowId: sealed.id, command: { kind: "seal" } },
            },
          );
        } else reviewNext(updated);
        return;
      }
      if (intent.kind === "multiple") {
        say(
          "Let’s do one thing at a time. Tell me about the day off first, then the advance or extra work.",
        );
        return;
      }
      if (intent.kind === "new") {
        confirm(
          "Start a new shared promise? Each person will give their own consent and answers.",
          { kind: "create" },
          "A new promise",
          ["Existing promises stay unchanged."],
        );
        return;
      }
      if (intent.kind === "income") {
        const payments = reportedIncome(
            rowsRef.current,
            demo ? demoRole : undefined,
          ),
          total = payments.reduce((n, p) => n + p.amount, 0);
        say(
          `Your records contain ${currency(total)} reported as received across ${payments.length} payment reports. These are worker-reported amounts, not bank-verified payments.`,
          { kind: "idle" },
          {
            title: "Reported income",
            destination: { section: "income" },
            actionLabel: "View income records",
            value: currency(total),
            lines: payments
              .slice(-5)
              .map((p) => `${readableMonth(p.month)} · ${currency(p.amount)}`),
            tone: "pay",
          },
        );
        return;
      }
      if (intent.kind === "status") {
        const focus = lastEntry.current?.rowId ?? selected;
        if (focus && rowsRef.current.some((r) => r.id === focus))
          await runRequest(intent, words, rowById(focus));
        else await chooseRequest(intent, words);
        return;
      }
      if (intent.kind === "pending") {
        const choices = rowsRef.current.flatMap((row) =>
          (row.payload.record?.entries ?? [])
            .filter(
              (e) => e.status === "pending" && e.createdBy !== roleFor(row),
            )
            .map((e) => ({
              id: row.id + "|" + e.id,
              label: `${labelFor(row)} · ${entryLabel[e.type]} · ${e.date}`,
            })),
        );
        if (!choices.length) {
          say(
            "There are no daily entries waiting for your answer. Say “continue my promise” to review an unfinished agreement.",
          );
          return;
        }
        say(
          `${choices.length} ${choices.length === 1 ? "entry needs" : "entries need"} your answer. Open the relevant household by saying its name, or say “confirm the entry” or “dispute the entry”.`,
          { kind: "idle" },
          {
            title: "Your answer matters",
            lines: choices.slice(0, 5).map((c) => c.label),
            tone: "waiting",
          },
        );
        return;
      }
      if (
        [
          "entry",
          "payment",
          "pay",
          "review",
          "revise",
          "respond",
          "export",
          "share",
        ].includes(intent.kind)
      ) {
        await chooseRequest(intent, words);
        return;
      }
      if (understood?.clarification) {
        say(understood.clarification);
        return;
      }
      say(
        tr(
          "I can help with a day off, advances, extra work, pay, and your shared promise. Tell me one thing you want to do, or say “help”.",
          "मैं छुट्टी, अग्रिम, अतिरिक्त काम, वेतन और वादे में मदद कर सकता हूँ। एक काम बताएँ या “मदद” कहें।",
          "ರಜೆ, ಮುಂಗಡ, ಹೆಚ್ಚುವರಿ ಕೆಲಸ, ಸಂಬಳ ಮತ್ತು ಒಪ್ಪಂದದಲ್ಲಿ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ. ಒಂದು ಕೆಲಸ ಹೇಳಿ ಅಥವಾ “ಸಹಾಯ” ಹೇಳಿ.",

          "விடுப்பு, முன்பணம், கூடுதல் வேலை, சம்பளம் மற்றும் உங்கள் ஒப்பந்தம் பற்றி உதவ முடியும். ஒரு விஷயத்தைச் சொல்லுங்கள், அல்லது “help” என்று சொல்லுங்கள்.",
          "సెలవు, అడ్వాన్స్, అదనపు పని, జీతం, మీ ఒప్పందం గురించి సహాయం చేయగలను. ఒక పని చెప్పండి, లేదా “help” అనండి.",
        ),
      );
    } catch (e) {
      await refresh();
      say(
        `${(e as Error).message} I could not confirm the result. Check the latest record before repeating a save.`,
      );
      setNotice(
        "If a connection timed out, check your records before repeating a save.",
      );
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  handler.current = (s) => void handleWords(s);
  const waiting = rows.flatMap((r) =>
    (r.payload.record?.entries ?? []).filter(
      (e) => e.status === "pending" && e.createdBy !== roleFor(r),
    ),
  ).length;
  const unfinished = rows.some((r) => r.payload.draft);
  // A gentle payday prompt within three days of an agreed payday.
  const today = localDate();
  const paydaySoon = rows
    .flatMap((r) => {
      const record = r.payload.record;
      const payDate = record
        ? versionForMonth(record.versions, today.slice(0, 7))?.terms.pay_date
        : null;
      if (typeof payDate !== "number") return [];
      const next = nextPayday(payDate, today);
      if (next.daysAway > 3) return [];
      // Pay early in a month is usually for the month before.
      const d = new Date(next.date + "T12:00:00Z");
      if (payDate <= 15) d.setUTCMonth(d.getUTCMonth() - 1, 1);
      const payMonth = d
        .toLocaleDateString("en-IN", { month: "long", year: "numeric" })
        .toLowerCase();
      return [{ name: labelFor(r), payMonth, ...next }];
    })
    .sort((a, b) => a.daysAway - b.daysAway)[0];
  const examples =
    language === "hi-IN"
      ? ["कल छुट्टी चाहिए", "वेतन बताओ", "मदद"]
      : language === "kn-IN"
        ? ["ನಾಳೆ ರಜೆ ಬೇಕು", "ಎಷ್ಟು ಸಂಬಳ", "ಸಹಾಯ"]
        : language === "ta-IN"
          ? ["நாளை விடுப்பு வேண்டும்", "எவ்வளவு சம்பளம்", "உதவி"]
          : language === "te-IN"
            ? ["రేపు సెలవు కావాలి", "జీతం ఎంత", "సహాయం"]
            : [
                demo ? "Explain March pay" : "Explain my pay",
                "I am not coming tomorrow",
                unfinished ? "Continue my promise" : "Make a new promise",
              ];
  const confirming = ["confirm", "review", "final"].includes(dialog.kind);
  const choices = dialog.kind === "choose" ? dialog.choices : [];
  const resultRow = card?.outcome
    ? rows.find((r) => r.id === card.outcome!.rowId)
    : undefined;
  const outcome =
    resultRow && card?.outcome
      ? commandOutcome(resultRow, card.outcome.command)
      : null;
  const hasResult = Boolean(outcome || (card && dialog.kind === "idle"));
  function openRecords(target?: RecordTarget) {
    speech.stop();
    setVoiceChoice(false);
    if (dialogRef.current.kind !== "idle") {
      setDialog({ kind: "idle" });
      setCard(null);
      setReply({ text: "", turn: 0 });
      setHeard("");
    }
    onExplore(demo ? { section: "overview", ...target, demoRole } : target);
  }
  function resetConversation() {
    speech.stop();
    say("");
    setHeard("");
    setText("");
  }
  function startVoice() {
    if (speech.enabled) {
      speech.stop();
      return;
    }
    if (cloudAi && aiConfig?.speech) {
      speech.start("cloud");
      return;
    }
    if (aiConfig) {
      if (aiConfig.speech) setVoiceChoice(true);
      else {
        speech.start("browser");
      }
      return;
    }
    setVoiceConnecting(true);
    api<AiCapabilities>("/api/ai/config")
      .then((caps) => {
        setAiConfig(caps);
        if (caps.speech) setVoiceChoice(true);
        else speech.start("browser");
      })
      .catch(() =>
        setNotice(
          "The voice server may be waking up. Tap the microphone to retry, or type your request.",
        ),
      )
      .finally(() => setVoiceConnecting(false));
  }
  const micCaption = voiceConnecting
    ? "Connecting voice…"
    : busy || reply.ready === false
      ? c.thinking
      : speech.phase === "starting"
        ? "Opening microphone…"
        : speech.phase === "thinking"
          ? "Transcribing…"
          : speech.phase === "listening"
            ? c.listening
            : speech.phase === "speaking"
              ? c.speaking
              : speech.enabled
                ? "Voice session on"
                : c.speak;
  const micControl = (
    <div
      className={`agent-presence ${speech.phase} ${speech.enabled ? "engaged" : ""}`}
    >
      <span className="orb-ring ring-a" aria-hidden />
      <span className="orb-ring ring-b" aria-hidden />
      <button
        className="voice-orb"
        disabled={busy || voiceConnecting}
        onClick={startVoice}
        aria-label={speech.enabled ? c.stop : c.speak}
        aria-pressed={speech.enabled}
      >
        {busy || voiceConnecting ? (
          <Loader2 className="spin" size={32} aria-hidden />
        ) : speech.enabled ? (
          <Square size={27} aria-hidden />
        ) : (
          <Mic size={38} strokeWidth={1.5} aria-hidden />
        )}
        <span className="orb-glint" aria-hidden />
      </button>
      <span className="presence-caption" role="status">
        {micCaption}
      </span>
    </div>
  );
  return (
    <div
      className={`voice-world connected-voice ${reply.text ? "in-task" : "at-home"} ${hasResult ? "showing-result" : ""}`}
    >
      <a className="skip-link" href="#voice-main">
        Skip to conversation
      </a>
      <WorkspaceHeader
        active="voice"
        lang={language}
        onTalk={() => {
          if (!busy) resetConversation();
        }}
        onRecords={() => openRecords()}
        onSettings={() => {
          speech.stop();
          setPreferences(true);
        }}
      />
      <main id="voice-main" className="conversation-main">
        <div className="voice-context">
          <span className={`voice-context-dot ${offline ? "offline" : ""}`} />
          {demo
            ? "Practice space"
            : offline
              ? "Reconnecting to records"
              : loading
                ? "Opening your space"
                : "Your private space"}
          <span className="voice-context-divider">/</span>
          {demo ? (demoRole === "worker" ? "Kamla" : "Mrs Sharma") : user!.name}
        </div>
        <section
          className={`conversation-stage ${reply.text ? "has-reply" : ""}`}
          aria-labelledby="conversation-heading"
          aria-busy={busy}
        >
          <div className="conversation-intro">
            <p className="eyebrow">
              {hasResult
                ? "A LITTLE MORE CLARITY."
                : reply.text
                  ? "LET’S GET THIS RIGHT"
                  : "YOUR WORD. TAKEN CARE OF."}
            </p>
            <h1 id="conversation-heading">
              {hasResult
                ? "Here’s where things stand."
                : reply.text
                  ? "One step at a time."
                  : c.welcome}
            </h1>
            {!reply.text && <p>{c.hint}</p>}
          </div>
          {reply.text && (
            <ol className="task-progress" aria-label="Request progress">
              <li className="done">
                <Check size={13} />
                Request
              </li>
              <li className={hasResult ? "done" : "current"}>
                {hasResult ? <Check size={13} /> : <span>2</span>}Review
              </li>
              <li className={hasResult ? "current" : ""}>
                <span>3</span>Result
              </li>
            </ol>
          )}
          {!reply.text && micControl}
          {heard && !hasResult && (
            <p className="heard-line">
              <span>{c.heard}</span> “{heard}”
            </p>
          )}
          {speech.interim && (
            <p className="heard-line" aria-live="polite">
              <span>{c.listening}</span> “{speech.interim}”
            </p>
          )}
          {reply.text && !outcome && (
            <div className="agent-answer" aria-live="polite">
              <p>{reply.text}</p>
              <button
                className="answer-listen"
                aria-label="Hear this reply"
                onClick={() => speakOnce(reply.text, true)}
              >
                <Volume2 size={18} />
              </button>
            </div>
          )}
          {outcome && resultRow ? (
            <OutcomeCard
              outcome={outcome}
              household={labelFor(resultRow)}
              onOpen={() => openRecords(outcome.target)}
            />
          ) : (
            card && (
              <section
                className={`agent-result ${card.tone ?? ""}`}
                aria-label={card.title}
              >
                <div className="agent-result-heading">
                  {card.tone === "pay" ? (
                    <Wallet size={20} />
                  ) : card.tone === "success" ? (
                    <Check size={20} />
                  ) : (
                    <ShieldCheck size={20} />
                  )}
                  <h2>{card.title}</h2>
                </div>
                {card.value && (
                  <strong className="agent-result-value">{card.value}</strong>
                )}
                {card.lines && (
                  <ul>
                    {card.lines.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                )}
                {card.link && (
                  <div className="agent-link">
                    <label>
                      Private link
                      <input
                        value={card.link}
                        readOnly
                        onFocus={(e) => e.target.select()}
                      />
                    </label>
                    <button
                      className="btn secondary"
                      onClick={() =>
                        void navigator.clipboard
                          .writeText(card.link!)
                          .then(() =>
                            setNotice(
                              "Link copied. Share it only with the intended person.",
                            ),
                          )
                          .catch(() =>
                            setNotice("Select the link and copy it manually."),
                          )
                      }
                    >
                      <Copy size={17} />
                      Copy link
                    </button>
                    <a
                      className="btn whatsapp"
                      href={whatsappShareUrl(invitationMessage(card.link))}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle size={17} />
                      Share on WhatsApp
                    </a>
                  </div>
                )}
                {card.destination && (
                  <div className="outcome-actions">
                    <button
                      className="btn primary"
                      onClick={() => openRecords(card.destination)}
                    >
                      {card.actionLabel ?? "Open record"}
                      <ArrowUpRight size={17} />
                    </button>
                  </div>
                )}
                {confirming && (
                  <div className="agent-confirm">
                    <button
                      className="btn primary"
                      disabled={busy}
                      onClick={() => void handleWords("yes")}
                    >
                      <Check size={18} />
                      {c.yes}
                    </button>
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => void handleWords("cancel")}
                    >
                      {c.cancel}
                    </button>
                    {dialog.kind === "review" && (
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() => void handleWords("change it")}
                      >
                        Change this value
                      </button>
                    )}
                  </div>
                )}
              </section>
            )
          )}
          {confirming && !card && (
            <div className="agent-confirm">
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => void handleWords("yes")}
              >
                {c.yes}
              </button>
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() => void handleWords("cancel")}
              >
                {c.cancel}
              </button>
            </div>
          )}
          {choices.length > 0 && (
            <div className="agent-choices">
              {choices.map((choice, i) => (
                <button
                  key={choice.id}
                  onClick={() => void handleWords(String(i + 1))}
                  disabled={busy}
                >
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {choice.label}
                  <ArrowRight size={17} />
                </button>
              ))}
            </div>
          )}
          {!reply.text && (
            <div className="voice-examples">
              <p>{c.example}</p>
              <div>
                {examples.map((example) => (
                  <button
                    key={example}
                    disabled={busy || loading}
                    onClick={() => void handleWords(example)}
                  >
                    <span>{example}</span>
                    <ArrowUpRight size={14} />
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className={`agent-commandbar ${reply.text ? "compact" : ""}`}>
            {reply.text && micControl}
            <form
              id="agent-text-input"
              className="agent-composer"
              onSubmit={(e) => {
                e.preventDefault();
                void handleWords(text);
              }}
            >
              <label className="sr-only" htmlFor="agent-request">
                Your request to Zubaan
              </label>
              <input
                id="agent-request"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={2000}
                placeholder={
                  reply.text
                    ? "Ask your next question…"
                    : "Or type, or dictate with Wispr Flow…"
                }
                autoComplete="off"
              />
              <button
                aria-label="Send request"
                disabled={busy || !text.trim() || loading}
              >
                <ArrowUp size={21} />
              </button>
            </form>
          </div>
          {speech.phase === "listening" && (
            <div className="voice-turn-controls">
              <p>Speak, then pause. You can also finish this turn below.</p>
              <button className="btn secondary" onClick={speech.finish}>
                I’ve finished speaking
              </button>
            </div>
          )}
          {reply.text && (
            <div className="conversation-tools">
              <span>
                <span
                  className={`status-dot ${speech.enabled ? "" : "offline"}`}
                />
                {speech.enabled
                  ? micCaption
                  : "Microphone off · you’re in control"}
              </span>
              {!hasResult && !confirming && (
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={resetConversation}
                >
                  Cancel request
                </button>
              )}
            </div>
          )}
          {(speech.notice || notice) && (
            <p className="agent-notice" role="status">
              {notice || speech.notice}
            </p>
          )}
        </section>
        {(waiting > 0 || unfinished || paydaySoon) && !reply.text && (
          <section className="voice-priorities" aria-label="What matters now">
            {paydaySoon && (
              <button
                onClick={() =>
                  void handleWords(`explain my pay for ${paydaySoon.payMonth}`)
                }
              >
                <span className="priority-symbol">
                  <CalendarDays size={20} />
                </span>
                <span>
                  <strong>
                    {paydaySoon.daysAway === 0
                      ? tr(
                          "Payday is today",
                          "आज तनख्वाह का दिन है",
                          "ಇಂದು ಸಂಬಳದ ದಿನ",

                          "இன்று சம்பள நாள்",
                          "ఈరోజు జీతం రోజు",
                        )
                      : tr(
                          `Payday in ${paydaySoon.daysAway} ${paydaySoon.daysAway === 1 ? "day" : "days"}`,
                          `${paydaySoon.daysAway} दिन में तनख्वाह का दिन`,
                          `${paydaySoon.daysAway} ದಿನದಲ್ಲಿ ಸಂಬಳದ ದಿನ`,

                          `இன்னும் ${paydaySoon.daysAway} நாளில் சம்பள நாள்`,
                          `ఇంకా ${paydaySoon.daysAway} రోజుల్లో జీతం రోజు`,
                        )}
                  </strong>
                  <small>
                    {tr(
                      `Hear the breakdown with ${paydaySoon.name} before money changes hands.`,
                      `पैसे देने-लेने से पहले ${paydaySoon.name} के साथ हिसाब सुनें।`,
                      `ಹಣ ಕೊಡುವ ಮೊದಲು ${paydaySoon.name} ಅವರೊಂದಿಗೆ ಲೆಕ್ಕ ಕೇಳಿ.`,

                      `பணம் கொடுப்பதற்கு முன் ${paydaySoon.name} உடன் கணக்கைக் கேளுங்கள்.`,
                      `డబ్బు ఇచ్చే ముందు ${paydaySoon.name} తో లెక్క వినండి.`,
                    )}
                  </small>
                </span>
                <ArrowRight size={19} />
              </button>
            )}
            {(waiting > 0 || unfinished) && (
              <button
                onClick={() =>
                  void handleWords(
                    waiting > 0
                      ? "what needs my answer"
                      : "continue my promise",
                  )
                }
              >
                <span className="priority-symbol">
                  {waiting > 0 ? (
                    <MessageCircle size={20} />
                  ) : (
                    <AudioLines size={20} />
                  )}
                </span>
                <span>
                  <strong>
                    {waiting > 0
                      ? `${waiting} ${waiting === 1 ? "answer needs" : "answers need"} your voice`
                      : "Your promise is waiting"}
                  </strong>
                  <small>
                    {waiting > 0
                      ? "Hear what your partner has asked you to check."
                      : "Pick up where you left off, one answer at a time."}
                  </small>
                </span>
                <ArrowRight size={19} />
              </button>
            )}
          </section>
        )}
        <footer className="conversation-footer">
          <span>
            <ShieldCheck size={14} />
            {cloudAi
              ? "Smarter voice on · audio and requests go to Groq AI"
              : "Microphone off until you start"}{" "}
            · {languages.find((l) => l.code === language)?.native}
            {outbox.length > 0 && (
              <>
                {" · "}
                <strong>
                  {outbox.length} waiting to send when you’re online
                </strong>
              </>
            )}
            {cloudAi && (
              <>
                {" · "}
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    speech.stop();
                    setCloudAi(false);
                    if (demo) rememberDemoAi(false);
                  }}
                >
                  Turn off
                </button>
              </>
            )}
          </span>
          <details>
            <summary>
              Recent conversation
              <ChevronDown size={14} />
            </summary>
            <div>
              {history.length ? (
                history.map((line, i) => (
                  <p key={i}>
                    <strong>{line.who}: </strong>
                    {line.text}
                  </p>
                ))
              ) : (
                <p>Your requests will appear here.</p>
              )}
            </div>
          </details>
        </footer>
      </main>
      {voiceChoice && (
        <Modal
          title="Choose how to speak"
          onClose={() => setVoiceChoice(false)}
        >
          <div className="voice-provider-dialog">
            <p>
              Groq transcribes your audio and interprets your requests. No
              original voice clips are stored by this conversation.{" "}
              {demo
                ? "This uses a limited shared demo allowance. Your fictional records stay on this device."
                : "Your partner still gives their own approvals."}
            </p>
            <button
              className="btn primary full"
              onClick={() => {
                setVoiceChoice(false);
                setCloudAi(true);
                speech.start("cloud");
              }}
            >
              <Mic size={18} />
              Use Groq voice
            </button>
            <button
              className="btn secondary full"
              onClick={() => {
                setVoiceChoice(false);
                document.getElementById("agent-request")?.focus();
              }}
            >
              Use text instead
            </button>
            <details>
              <summary>Other speech option</summary>
              <p>Built-in speech may not connect in embedded browsers.</p>
              <button
                className="text-button"
                onClick={() => {
                  setVoiceChoice(false);
                  setCloudAi(false);
                  speech.start("browser");
                }}
              >
                Try browser speech
              </button>
            </details>
          </div>
        </Modal>
      )}
      {preferences && (
        <Modal
          title="Preferences & account"
          onClose={() => setPreferences(false)}
        >
          <div className="workspace-preferences">
            <p className="eyebrow">
              {demo ? "FICTIONAL PRACTICE SPACE" : "YOUR PRIVATE SPACE"}
            </p>
            <h3>{user!.name}</h3>
            <label>
              Conversation language
              <select
                value={language}
                onChange={(e) => {
                  speech.stop();
                  autoLanguage.current = false;
                  setLanguage(e.target.value as Lang);
                }}
              >
                <option value="en-IN">English</option>
                <option value="hi-IN">हिन्दी</option>
                <option value="kn-IN">ಕನ್ನಡ</option>
                <option value="ta-IN">தமிழ்</option>
                <option value="te-IN">తెలుగు</option>
              </select>
            </label>
            <div className="preference-option">
              <label>
                <input
                  type="checkbox"
                  checked={readAloud}
                  onChange={(e) => {
                    setReadAloud(e.target.checked);
                    try {
                      localStorage.setItem(
                        "zubaan.read-aloud",
                        e.target.checked ? "1" : "0",
                      );
                    } catch {}
                  }}
                />
                Read replies aloud, even when I type
              </label>
            </div>
            {aiConfig && (aiConfig.understanding || aiConfig.speech) && (
              <div className="preference-option">
                <label>
                  <input
                    type="checkbox"
                    checked={cloudAi}
                    onChange={(e) => {
                      speech.stop();
                      setCloudAi(e.target.checked);
                      if (demo) rememberDemoAi(e.target.checked);
                    }}
                  />
                  Use smarter cloud voice · {aiConfig.provider}
                </label>
                <p>
                  Optional: sends spoken audio, request text and supplied deal
                  terms to the AI provider. Full records and passwords are not
                  sent. Turn off any time.
                </p>
              </div>
            )}
            {demo && (
              <label>
                Practice side
                <select
                  value={demoRole}
                  onChange={(e) => {
                    speech.stop();
                    const role = e.target.value as Role;
                    setDemoRole(role);
                    setRows(demoRows(local.current!, role));
                    say("");
                  }}
                >
                  <option value="worker">Kamla · worker</option>
                  <option value="employer">Mrs Sharma · employer</option>
                </select>
              </label>
            )}
            <p className="preferences-privacy">
              <ShieldCheck size={17} />
              Your partner always gives their own approvals. This is a shared
              record, not a legal contract.
            </p>
            <button
              className="btn secondary"
              onClick={() =>
                void signout().catch(() =>
                  setNotice("Reconnect to sign out safely."),
                )
              }
            >
              <LogOut size={17} />
              Sign out
            </button>
            {offline && (
              <button className="btn secondary" onClick={() => void refresh()}>
                Reconnect
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

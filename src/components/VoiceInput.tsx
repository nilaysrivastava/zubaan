import { useState, useEffect, useRef } from "react";
import {
  Mic,
  Square,
  Keyboard,
  Volume2,
  AudioLines,
  Loader2,
} from "lucide-react";
import { type Lang } from "../lib/types";
import { apiFetch } from "../lib/http";
import { saveAudio } from "../lib/storage";
export function speak(
  text: string,
  lang: Lang,
  onError?: (message: string) => void,
) {
  if (!("speechSynthesis" in window)) {
    onError?.("Speech playback is unavailable. The full text is shown below.");
    return;
  }
  speechSynthesis.cancel();
  const voices = speechSynthesis.getVoices();
  const voice =
    voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ??
    voices.find((v) => v.lang.startsWith(lang.slice(0, 2)));
  if (!voice && lang !== "en-IN") {
    onError?.(
      "No matching voice is installed on this device. Read the displayed text together, or install a voice in your device settings.",
    );
    return;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  if (voice) u.voice = voice;
  u.rate = 0.82;
  u.onerror = () => onError?.("Playback stopped. You can try again.");
  speechSynthesis.speak(u);
}
export function Listen({
  text,
  lang = "en-IN",
  label = "Listen",
  className = "",
}: {
  text: string;
  lang?: Lang;
  label?: string;
  className?: string;
}) {
  const [error, setError] = useState("");
  return (
    <>
      <button
        className={`btn ghost ${className}`}
        onClick={() => {
          setError("");
          speak(text, lang, setError);
        }}
      >
        <Volume2 size={18} aria-hidden />
        {label}
      </button>
      {error && (
        <p className="notice" role="status">
          {error}
        </p>
      )}
    </>
  );
}
interface Props {
  onText: (s: string) => void;
  lang: Lang;
  audioKey?: string;
  label?: string;
  hint?: string;
  autoApply?: boolean;
}
export default function VoiceInput({
  onText,
  lang,
  audioKey,
  label = "Tap to speak",
  hint = "Speak naturally. You can also type or use Wispr Flow.",
  autoApply = false,
}: Props) {
  const [value, setValue] = useState(""),
    [active, setActive] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [manual, setManual] = useState(false),
    [seconds, setSeconds] = useState(0),
    [mode, setMode] = useState("Checking speech…"),
    [cloudAvailable, setCloudAvailable] = useState(false),
    [cloudConsent, setCloudConsent] = useState(false);
  const recording = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    recognition = useRef<any>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    result = useRef(""),
    alive = useRef(true),
    cloud = useRef(false),
    failures = useRef(0),
    pendingBlob = useRef<Blob | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;
  useEffect(() => {
    alive.current = true;
    apiFetch("/api/ai/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (alive.current) setCloudAvailable(Boolean(s?.speech));
      })
      .catch(() => {});
    setMode("Browser speech / type");
    return () => {
      alive.current = false;
      recognition.current?.abort();
      if (recording.current?.state === "recording") recording.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [active]);
  async function stop() {
    if (timer.current) clearTimeout(timer.current);
    recognition.current?.stop();
    if (recording.current?.state === "recording") recording.current.stop();
    stream.current?.getTracks().forEach((t) => t.stop());
    setActive(false);
  }
  function noResult() {
    failures.current++;
    setError(
      "No clear speech was heard. Try a shorter sentence, or use the text box. Your earlier answers are safe.",
    );
    if (failures.current >= 2) setManual(true);
  }
  async function start() {
    cloud.current = cloudConsent && cloudAvailable;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    setError("");
    setValue("");
    result.current = "";
    pendingBlob.current = null;
    setSeconds(0);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg"].find(
        (m) => MediaRecorder.isTypeSupported(m),
      );
      const rec = new MediaRecorder(
        stream.current,
        mime ? { mimeType: mime } : undefined,
      );
      recording.current = rec;
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = async () => {
        const blob = new Blob(chunks, { type: rec.mimeType });
        pendingBlob.current = blob;
        stream.current?.getTracks().forEach((t) => t.stop());
        if (!alive.current) return;
        if (cloud.current) {
          setBusy(true);
          try {
            const data = new FormData();
            data.append(
              "file",
              blob,
              `turn.${rec.mimeType.includes("mp4") ? "mp4" : "webm"}`,
            );
            data.append("language", lang);
            data.append("aiConsent", "true");
            const r = await apiFetch("/api/stt", {
              method: "POST",
              body: data,
            });
            if (!r.ok)
              throw new Error(
                "Speech service unavailable. Try browser speech or use the text box.",
              );
            const body = await r.json();
            if (!body.transcript?.trim()) {
              noResult();
              return;
            }
            result.current = body.transcript;
            setValue(body.transcript);
            if (autoApply) {
              if (audioKey) await saveAudio(audioKey, blob);
              onTextRef.current(body.transcript);
            }
          } catch (e) {
            setError((e as Error).message);
            cloud.current = false;
            setMode("Browser speech / type");
            setManual(true);
          } finally {
            setBusy(false);
          }
        }
      };
      if (!cloud.current) {
        const SR =
          (window as any).SpeechRecognition ??
          (window as any).webkitSpeechRecognition;
        if (SR) {
          const sr = new SR();
          recognition.current = sr;
          sr.lang = lang;
          sr.continuous = true;
          sr.interimResults = true;
          sr.onresult = (e: any) => {
            let text = "";
            for (let i = 0; i < e.results.length; i++)
              text += e.results[i][0].transcript + " ";
            result.current = text.trim();
            setValue(result.current);
          };
          sr.onerror = (e: any) => {
            if (e.error !== "aborted") {
              setError(
                "Browser speech could not connect. Type your words or dictate with Wispr Flow.",
              );
              setManual(true);
            }
            void stop();
          };
          sr.onend = () => {
            if (recording.current?.state === "recording") void stop();
            if (!result.current) noResult();
          };
          sr.start();
        } else {
          setManual(true);
          setError(
            "Speech recognition is unavailable here. Audio can still be recorded; enter the words below to continue.",
          );
        }
      }
      rec.start();
      setActive(true);
      timer.current = setTimeout(() => void stop(), 29000);
    } catch {
      stream.current?.getTracks().forEach((t) => t.stop());
      setError(
        "Microphone access was not available. You can type or use Wispr Flow instead.",
      );
      setManual(true);
      setActive(false);
    }
  }
  async function apply() {
    try {
      if (audioKey && pendingBlob.current)
        await saveAudio(audioKey, pendingBlob.current);
      onText(value.trim());
      if (!autoApply) setValue("");
    } catch {
      setError(
        "Audio could not be saved on this device. Please retry or use the text fallback.",
      );
    }
  }
  return (
    <div className="voice-input">
      {cloudAvailable && (
        <label className="agent-ai-consent">
          <input
            type="checkbox"
            checked={cloudConsent}
            disabled={active || busy}
            onChange={(e) => {
              setCloudConsent(e.target.checked);
              setMode(
                e.target.checked ? "Cloud speech" : "Browser speech / type",
              );
            }}
          />{" "}
          Use cloud speech · sends this turn’s audio to the configured provider
        </label>
      )}
      <div className={`voice-control ${active ? "listening" : ""}`}>
        <button
          className="mic-button"
          aria-label={active ? "Stop recording" : label}
          onClick={() => void (active ? stop() : start())}
          disabled={busy}
        >
          {busy ? (
            <Loader2 className="spin" size={26} />
          ) : active ? (
            <Square size={24} />
          ) : (
            <Mic size={27} />
          )}
        </button>
        <div>
          <strong>
            {busy
              ? "Understanding your words…"
              : active
                ? `Listening… ${seconds}s / 30s`
                : label}
          </strong>
          <small>{active ? "Tap to finish your turn" : hint}</small>
        </div>
        {active && (
          <div className="live-wave" aria-hidden>
            {[1, 2, 3, 4, 5].map((x) => (
              <i key={x} />
            ))}
          </div>
        )}
      </div>
      <div className="voice-meta">
        <span>
          <AudioLines size={13} aria-hidden />
          {mode}
        </span>
        <button
          className="text-button"
          onClick={() => setManual(!manual)}
          aria-expanded={manual}
        >
          <Keyboard size={15} aria-hidden />
          {manual ? "Hide text" : "Use text instead"}
        </button>
      </div>
      {error && (
        <p role="status" className="notice">
          {error}
        </p>
      )}
      {(manual || value) && (
        <div className="transcript">
          <label>
            What was said
            <textarea
              aria-label="Spoken words"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Your words will appear here…"
              rows={3}
            />
          </label>
          <button
            className="btn primary"
            disabled={!value.trim() || active || busy}
            onClick={() => void apply()}
          >
            Use these words
          </button>
        </div>
      )}
    </div>
  );
}

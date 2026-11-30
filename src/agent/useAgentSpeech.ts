import { useCallback, useEffect, useRef, useState } from "react";
import { type Lang } from "../lib/types";
export type SpeechPhase = "idle" | "listening" | "thinking" | "speaking";
export function recognitionText(
  results: ArrayLike<{
    isFinal: boolean;
    [index: number]: { transcript: string };
  }>,
) {
  let interim = "",
    final = "";
  for (let i = 0; i < results.length; i++) {
    interim += results[i][0].transcript + " ";
    if (results[i].isFinal) final += results[i][0].transcript + " ";
  }
  return { interim: interim.trim(), final: final.trim() };
}
// Every capture has a generation. Stopped or superseded recognizers cannot submit a late result.
export default function useAgentSpeech(
  language: Lang,
  onWords: (words: string) => void,
) {
  const [phase, setPhase] = useState<SpeechPhase>("idle"),
    [enabled, setEnabled] = useState(false),
    [interim, setInterim] = useState(""),
    [notice, setNotice] = useState("");
  const alive = useRef(true),
    engaged = useRef(false),
    generation = useRef(0),
    recognizer = useRef<any>(null),
    deadline = useRef<ReturnType<typeof setTimeout> | null>(null),
    callback = useRef(onWords),
    lang = useRef(language);
  callback.current = onWords;
  lang.current = language;
  const supported =
    typeof window !== "undefined" &&
    Boolean(
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition,
    );
  const stop = useCallback(() => {
    engaged.current = false;
    generation.current++;
    recognizer.current?.abort();
    recognizer.current = null;
    if (deadline.current) clearTimeout(deadline.current);
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    if (alive.current) {
      setEnabled(false);
      setPhase("idle");
      setInterim("");
    }
  }, []);
  const listen = useCallback(() => {
    if (!alive.current || !engaged.current) return;
    const SR =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SR) {
      stop();
      setNotice(
        "Voice recognition is unavailable in this browser. You can type, use Wispr Flow, or use the buttons below.",
      );
      return;
    }
    const turn = ++generation.current;
    let words = "";
    let failed = false;
    const sr = new SR();
    recognizer.current = sr;
    sr.lang = lang.current;
    sr.continuous = false;
    sr.interimResults = true;
    sr.maxAlternatives = 1;
    sr.onstart = () => {
      if (turn === generation.current && alive.current) {
        setPhase("listening");
        setInterim("");
      }
    };
    sr.onresult = (event: any) => {
      if (turn !== generation.current || !alive.current) return;
      const transcript = recognitionText(event.results);
      setInterim(transcript.interim);
      words = transcript.final;
    };
    sr.onerror = (event: any) => {
      if (
        turn !== generation.current ||
        !alive.current ||
        event.error === "aborted"
      )
        return;
      failed = true;
      stop();
      setNotice(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Microphone permission was not available. Use the text box, or allow the microphone and try again."
          : event.error === "no-speech"
            ? "I did not hear clear words. Tap the microphone when you are ready."
            : "Speech recognition could not connect. Try again, or type your request.",
      );
    };
    sr.onend = () => {
      if (deadline.current) clearTimeout(deadline.current);
      if (turn !== generation.current || !alive.current || failed) return;
      recognizer.current = null;
      if (words) {
        setPhase("thinking");
        setInterim("");
        callback.current(words);
      } else {
        stop();
        setNotice(
          "I did not hear clear words. Tap the microphone when you are ready.",
        );
      }
    };
    try {
      sr.start();
      deadline.current = setTimeout(() => {
        if (turn === generation.current) sr.stop();
      }, 29000);
    } catch {
      stop();
      setNotice("Tap the microphone to reconnect, or type your request.");
    }
  }, [stop]);
  const start = useCallback(() => {
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    setNotice("");
    engaged.current = true;
    setEnabled(true);
    listen();
  }, [listen]);
  const respond = useCallback(
    (text: string) => {
      if (!engaged.current || !alive.current) return;
      generation.current++;
      recognizer.current?.abort();
      recognizer.current = null;
      if (deadline.current) clearTimeout(deadline.current);
      if (!("speechSynthesis" in window)) {
        setNotice(
          "Spoken replies are unavailable here. The full reply is on screen.",
        );
        listen();
        return;
      }
      speechSynthesis.cancel();
      const voice = speechSynthesis
        .getVoices()
        .find((v) => v.lang.toLowerCase().startsWith(lang.current.slice(0, 2)));
      if (!voice && lang.current !== "en-IN") {
        setNotice(
          "A matching playback voice is not installed. Read the reply on screen; the microphone can still understand your selected language.",
        );
        listen();
        return;
      }
      const turn = generation.current,
        u = new SpeechSynthesisUtterance(text);
      u.lang = lang.current;
      if (voice) u.voice = voice;
      u.rate = 0.9;
      setPhase("speaking");
      const next = () => {
        if (alive.current && engaged.current && turn === generation.current)
          listen();
      };
      u.onend = next;
      u.onerror = () => {
        if (turn === generation.current) {
          setNotice("Spoken playback stopped. The reply is on screen.");
          next();
        }
      };
      speechSynthesis.speak(u);
    },
    [listen],
  );
  useEffect(() => {
    alive.current = true;
    const visibility = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      stop();
      alive.current = false;
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [stop]);
  useEffect(() => {
    stop();
  }, [language, stop]);
  return { phase, enabled, interim, notice, supported, start, stop, respond };
}

import { useCallback, useEffect, useRef, useState } from "react";
import { playCloudVoice, stopCloudAudio } from "../lib/voice";
import { type Lang } from "../lib/types";
import { apiFetch } from "../lib/http";
export type SpeechPhase =
  "idle" | "starting" | "listening" | "thinking" | "speaking";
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
  cloud = false,
  cloudVoice = false,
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
    lang = useRef(language),
    cloudRef = useRef(cloud),
    cloudVoiceRef = useRef(cloudVoice),
    sessionAudio = useRef<AudioContext | null>(null);
  cloudRef.current = cloud;
  cloudVoiceRef.current = cloudVoice;
  callback.current = onWords;
  lang.current = language;
  const supported =
    typeof window !== "undefined" &&
    Boolean(
      (cloud &&
        typeof navigator.mediaDevices?.getUserMedia === "function" &&
        typeof window.MediaRecorder === "function") ||
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition,
    );
  const stop = useCallback(() => {
    engaged.current = false;
    generation.current++;
    recognizer.current?.abort();
    recognizer.current = null;
    if (sessionAudio.current && sessionAudio.current.state !== "closed")
      void sessionAudio.current.close().catch(() => {});
    sessionAudio.current = null;
    if (deadline.current) clearTimeout(deadline.current);
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    stopCloudAudio();
    if (alive.current) {
      setEnabled(false);
      setPhase("idle");
      setInterim("");
    }
  }, []);
  const listen = useCallback(() => {
    if (!alive.current || !engaged.current) return;
    setPhase("starting");
    if (cloudRef.current) {
      const turn = ++generation.current;
      const controller = new AbortController();
      let media: MediaStream | null = null,
        recorder: MediaRecorder | null = null,
        audio: AudioContext | null = null,
        source: MediaStreamAudioSourceNode | null = null;
      let interval: ReturnType<typeof setInterval> | null = null;
      const release = () => {
        if (interval) clearInterval(interval);
        interval = null;
        media?.getTracks().forEach((t) => t.stop());
        source?.disconnect();
      };
      recognizer.current = {
        abort: () => {
          controller.abort();
          if (recorder?.state === "recording") recorder.stop();
          release();
        },
      };
      void (async () => {
        try {
          media = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          if (turn !== generation.current || !engaged.current) {
            release();
            return;
          }
          const mime = [
            "audio/webm;codecs=opus",
            "audio/mp4",
            "audio/ogg",
          ].find((m) => MediaRecorder.isTypeSupported(m));
          recorder = new MediaRecorder(
            media,
            mime ? { mimeType: mime } : undefined,
          );
          const chunks: BlobPart[] = [];
          recognizer.current.finish = () => {
            if (recorder?.state === "recording") recorder.stop();
          };
          recorder.ondataavailable = (e) => {
            if (e.data.size) chunks.push(e.data);
          };
          recorder.onstop = async () => {
            release();
            if (
              turn !== generation.current ||
              !alive.current ||
              controller.signal.aborted
            )
              return;
            if (deadline.current) clearTimeout(deadline.current);
            setPhase("thinking");
            setInterim("");
            try {
              const blob = new Blob(chunks, { type: recorder!.mimeType });
              const form = new FormData();
              form.append("file", blob, "turn.webm");
              form.append("language", lang.current);
              form.append("aiConsent", "true");
              const timeout = setTimeout(() => controller.abort(), 20000);
              let response: Response;
              try {
                response = await apiFetch("/api/stt", {
                  method: "POST",
                  body: form,
                  signal: controller.signal,
                });
              } finally {
                clearTimeout(timeout);
              }
              const result = await response.json();
              if (!response.ok)
                throw Error(result.error || "Speech service unavailable.");
              if (turn !== generation.current || !alive.current) return;
              if (!result.transcript?.trim())
                throw Error("No clear speech detected.");
              recognizer.current = null;
              callback.current(result.transcript.trim());
            } catch (e) {
              if (turn !== generation.current || !alive.current) return;
              stop();
              setNotice(
                `${(e as Error).message} Try again, turn cloud voice off, or type your request.`,
              );
            }
          };
          recorder.onerror = () => {
            if (turn === generation.current) {
              stop();
              setNotice("Recording stopped. Please try again or type.");
            }
          };
          audio = sessionAudio.current;
          if (!audio) throw Error("Audio session unavailable");
          await audio.resume();
          if (turn !== generation.current) {
            release();
            return;
          }
          const analyser = audio.createAnalyser();
          analyser.fftSize = 1024;
          source = audio.createMediaStreamSource(media);
          source.connect(analyser);
          const samples = new Float32Array(analyser.fftSize);
          let voiced = 0,
            lastVoice = Date.now(),
            started = Date.now();
          recorder.start();
          setPhase("listening");
          setInterim("");
          interval = setInterval(() => {
            if (turn !== generation.current) {
              release();
              return;
            }
            analyser.getFloatTimeDomainData(samples);
            const rms = Math.sqrt(
              samples.reduce((n, v) => n + v * v, 0) / samples.length,
            );
            if (rms > 0.012) {
              voiced += 100;
              lastVoice = Date.now();
            }
            if (voiced >= 400 && Date.now() - lastVoice > 2200) {
              if (recorder?.state === "recording") recorder.stop();
            } else if (!voiced && Date.now() - started > 10000) {
              setNotice(
                "The microphone is open. Speak when ready, or press ‘I’ve finished speaking’ to send this turn. Turns end after 29 seconds.",
              );
            }
          }, 100);
          deadline.current = setTimeout(() => {
            if (turn === generation.current && recorder?.state === "recording")
              recorder.stop();
          }, 29000);
        } catch (e) {
          release();
          if (turn !== generation.current || !alive.current) return;
          stop();
          setNotice(
            (e as Error).name === "NotAllowedError"
              ? "Microphone permission was not available. Allow it when ready, or type."
              : "Microphone capture is unavailable. Turn cloud voice off or type your request.",
          );
        }
      })();
      return;
    }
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
            : "Browser speech could not connect. Use Groq voice instead, or type your request.",
      );
    };
    sr.onend = () => {
      if (turn !== generation.current || !alive.current || failed) return;
      if (deadline.current) clearTimeout(deadline.current);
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
  const start = useCallback(
    (provider?: "cloud" | "browser") => {
      if (provider) cloudRef.current = provider === "cloud";
      if ("speechSynthesis" in window) speechSynthesis.cancel();
      setNotice("");
      if (cloudRef.current) {
        try {
          // Construct/resume during the user's click, before getUserMedia's asynchronous permission step.
          if (!sessionAudio.current || sessionAudio.current.state === "closed")
            sessionAudio.current = new AudioContext();
          void sessionAudio.current.resume().catch(() => {
            stop();
            setNotice("Audio could not start. Tap again or use text.");
          });
        } catch {
          setNotice(
            "Cloud recording is unavailable in this browser. Use text or another supported device.",
          );
          return;
        }
      }
      engaged.current = true;
      setEnabled(true);
      listen();
    },
    [listen, stop],
  );
  const finish = useCallback(() => {
    if (recognizer.current?.finish) recognizer.current.finish();
    else recognizer.current?.stop?.();
  }, []);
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
      if (!voice && lang.current !== "en-IN" && cloudVoiceRef.current) {
        const turn = generation.current;
        setPhase("speaking");
        const next = () => {
          if (alive.current && engaged.current && turn === generation.current)
            listen();
        };
        playCloudVoice(text, lang.current, next).catch(() => {
          if (turn !== generation.current) return;
          setNotice("Cloud voice is unavailable. The full reply is on screen.");
          next();
        });
        return;
      }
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
      let advanced = false;
      const next = () => {
        if (advanced) return;
        advanced = true;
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
  // No stop() on language change: each turn builds a new recognizer with the live
  // language, and an automatic switch must not cut the conversation. Explicit
  // switches (preferences, "speak Hindi") stop speech themselves.
  return {
    phase,
    enabled,
    interim,
    notice,
    supported,
    start,
    stop,
    finish,
    respond,
  };
}

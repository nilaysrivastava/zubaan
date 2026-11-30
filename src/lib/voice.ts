import { api } from "./http";
import type { Lang } from "./types";
// Device voices first; a server voice (Sarvam Bulbul) only when the device has
// none for the language and the person has turned the cloud voice on.
export function deviceVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  if (typeof window === "undefined" || !("speechSynthesis" in window))
    return undefined;
  const voices = speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)))
  );
}
let current: HTMLAudioElement | null = null;
export function stopCloudAudio() {
  current?.pause();
  current = null;
}
export async function playCloudVoice(
  text: string,
  lang: Lang,
  onEnd?: () => void,
): Promise<void> {
  const { audio, mime } = await api<{ audio: string; mime: string }>(
    "/api/tts",
    { text: text.slice(0, 600), language: lang, aiConsent: true },
  );
  stopCloudAudio();
  const element = new Audio(`data:${mime};base64,${audio}`);
  current = element;
  element.onended = () => {
    if (current === element) current = null;
    onEnd?.();
  };
  await element.play();
}

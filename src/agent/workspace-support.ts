// Types, fixed copy and small helpers for the voice workspace, kept apart
// from the component so the conversation logic is easier to read.
import type { Intent } from "./intents";
import type { Entry, TermKey } from "../lib/types";
import type { RecordTarget } from "../lib/navigation";
export type Choice = { id: string; label: string };
export type Action =
  | {
      kind: "command";
      rowId: string;
      revision: number;
      command: any;
      after?: "draft" | "review";
    }
  | { kind: "create" }
  | { kind: "invite"; rowId: string; username: string; revision: number }
  | { kind: "export" | "share"; rowId: string };
export type Dialog =
  | { kind: "idle" }
  | {
      kind: "choose";
      choices: Choice[];
      intent: Intent;
      words: string;
      entryRow?: string;
    }
  | { kind: "confirm"; action: Action }
  | { kind: "date"; rowId: string; intent: Extract<Intent, { kind: "entry" }> }
  | {
      kind: "amount";
      rowId: string;
      month?: string;
      intent: Extract<Intent, { kind: "entry" | "payment" }>;
    }
  | { kind: "invite" | "deal" | "effective"; rowId: string }
  | { kind: "review"; rowId: string; revision: number; key: TermKey }
  | { kind: "final"; rowId: string; revision: number }
  | { kind: "change"; rowId: string; key: TermKey }
  | { kind: "reason"; rowId: string; entryId: string };
export type Card = {
  title: string;
  value?: string;
  lines?: string[];
  tone?: "pay" | "confirm" | "success" | "waiting";
  link?: string;
  destination?: RecordTarget;
  actionLabel?: string;
  outcome?: {
    rowId: string;
    command: { kind: string; entryId?: string; month?: string };
  };
};
export const copy = {
  "en-IN": {
    welcome: "What would you like to do?",
    hint: "A day off. A question about pay. A promise to keep.",
    speak: "Tap to speak",
    listening: "I’m listening",
    thinking: "Let me work on that",
    speaking: "Your assistant is speaking",
    stop: "Stop voice session",
    keyboard: "Prefer to type?",
    placeholder: "Tell Zubaan what you need…",
    explore: "Explore records",
    heard: "You said",
    cancel: "Cancel",
    yes: "Yes, confirm",
    reply: "Your assistant",
    example: "TRY SAYING",
    privacy: "Your microphone is off until you start. Stop at any time.",
    next: "What’s next?",
    details: "Conversation & details",
  },
  "hi-IN": {
    welcome: "आज क्या करना है?",
    hint: "छुट्टी, वेतन का सवाल या काम का वादा।",
    speak: "बोलने के लिए दबाएँ",
    listening: "मैं सुन रही हूँ",
    thinking: "एक पल, समझ रही हूँ",
    speaking: "आपकी सहायक बोल रही है",
    stop: "बातचीत रोकें",
    keyboard: "लिखना चाहेंगे?",
    placeholder: "ज़ुबान को बताएँ…",
    explore: "रिकॉर्ड देखें",
    heard: "आपने कहा",
    cancel: "रद्द करें",
    yes: "हाँ, पक्का करें",
    reply: "आपकी सहायक",
    example: "ऐसे कहें",
    privacy: "शुरू करने तक माइक बंद है। कभी भी रोक सकते हैं।",
    next: "अगला कदम?",
    details: "बातचीत और जानकारी",
  },
  "kn-IN": {
    welcome: "ಇಂದು ಏನು ಮಾಡಬೇಕು?",
    hint: "ರಜೆ, ಸಂಬಳದ ಪ್ರಶ್ನೆ ಅಥವಾ ಕೆಲಸದ ಒಪ್ಪಂದ.",
    speak: "ಮಾತನಾಡಲು ಒತ್ತಿ",
    listening: "ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ",
    thinking: "ಒಂದು ಕ್ಷಣ",
    speaking: "ನಿಮ್ಮ ಸಹಾಯಕ ಮಾತನಾಡುತ್ತಿದೆ",
    stop: "ಮಾತುಕತೆ ನಿಲ್ಲಿಸಿ",
    keyboard: "ಬರೆಯಲು ಇಷ್ಟವೇ?",
    placeholder: "ನಿಮಗೆ ಬೇಕಾದುದನ್ನು ತಿಳಿಸಿ…",
    explore: "ದಾಖಲೆಗಳನ್ನು ನೋಡಿ",
    heard: "ನೀವು ಹೇಳಿದ್ದು",
    cancel: "ರದ್ದುಮಾಡಿ",
    yes: "ಹೌದು, ಖಚಿತಪಡಿಸಿ",
    reply: "ನಿಮ್ಮ ಸಹಾಯಕ",
    example: "ಹೀಗೆ ಹೇಳಿ",
    privacy: "ನೀವು ಪ್ರಾರಂಭಿಸುವವರೆಗೆ ಮೈಕ್ ಆಫ್ ಆಗಿದೆ. ಯಾವಾಗ ಬೇಕಾದರೂ ನಿಲ್ಲಿಸಿ.",
    next: "ಮುಂದೇನು?",
    details: "ಮಾತುಕತೆ ಮತ್ತು ಮಾಹಿತಿ",
  },
};
export const entryLabel: Record<Entry["type"], string> = {
  leave: "Day off",
  half_day: "Half-day leave",
  extra_work: "Extra work",
  advance: "Advance",
};
export const readableDate = (date: string) =>
  new Date(date + "T12:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export const readableMonth = (month: string) =>
  new Date(month + "-02T12:00:00").toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
export const demoAiKey = "zubaan.demo-ai-off";
export function demoAiOptedOut() {
  try {
    return localStorage.getItem(demoAiKey) === "1";
  } catch {
    return false;
  }
}
export function rememberDemoAi(on: boolean) {
  try {
    if (on) localStorage.removeItem(demoAiKey);
    else localStorage.setItem(demoAiKey, "1");
  } catch {}
}

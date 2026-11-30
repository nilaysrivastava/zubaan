import { ui } from "../lib/language";
import type { Lang } from "../lib/types";
import {
  AudioLines,
  MessageCircle,
  Files,
  Settings2,
  Loader2,
} from "lucide-react";
export default function WorkspaceHeader({
  active,
  onTalk,
  onRecords,
  onSettings,
  busy = false,
  lang = "en-IN",
}: {
  active: "voice" | "records";
  onTalk: () => void;
  onRecords: () => void;
  onSettings: () => void;
  busy?: boolean;
  lang?: Lang;
}) {
  const words = ui[lang];
  return (
    <header className="workspace-header">
      <button
        className="brand"
        onClick={onTalk}
        aria-label="Zubaan conversation home"
      >
        <span className="brand-mark">
          <AudioLines size={22} />
        </span>
        <span>zubaan.</span>
      </button>
      <nav className="workspace-switch" aria-label="Workspace navigation">
        <button
          aria-current={active === "voice" ? "page" : undefined}
          onClick={onTalk}
          disabled={busy}
        >
          <MessageCircle size={17} aria-hidden />
          <span>{words.talk}</span>
        </button>
        <button
          aria-current={active === "records" ? "page" : undefined}
          onClick={onRecords}
          disabled={busy}
        >
          <Files size={17} aria-hidden />
          <span>{words.recordsTab}</span>
        </button>
      </nav>
      <button
        className="workspace-settings"
        onClick={onSettings}
        disabled={busy}
        aria-label="Preferences and account"
      >
        {busy ? (
          <Loader2 className="spin" size={19} />
        ) : (
          <Settings2 size={19} />
        )}
      </button>
    </header>
  );
}

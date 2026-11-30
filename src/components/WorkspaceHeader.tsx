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
}: {
  active: "voice" | "records";
  onTalk: () => void;
  onRecords: () => void;
  onSettings: () => void;
  busy?: boolean;
}) {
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
          <span>Talk</span>
        </button>
        <button
          aria-current={active === "records" ? "page" : undefined}
          onClick={onRecords}
          disabled={busy}
        >
          <Files size={17} aria-hidden />
          <span>Records</span>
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

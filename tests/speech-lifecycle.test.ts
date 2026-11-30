import { createElement } from "react";
import { create, act, type ReactTestRenderer } from "react-test-renderer";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import useAgentSpeech from "../src/agent/useAgentSpeech";
import { apiFetch } from "../src/lib/http";
vi.mock("../src/lib/http", () => ({ apiFetch: vi.fn() }));
let hook: ReturnType<typeof useAgentSpeech>,
  renderer: ReactTestRenderer,
  rms = 0;
let contexts: FakeAudio[] = [],
  recorders: FakeRecorder[] = [],
  events: string[] = [];
const trackStop = vi.fn(),
  words = vi.fn(),
  getMic = vi.fn();
const stream = { getTracks: () => [{ stop: trackStop }] };
class FakeAudio {
  state = "suspended";
  constructor() {
    contexts.push(this);
    events.push("audio-created");
  }
  resume() {
    events.push("audio-resumed");
    this.state = "running";
    return Promise.resolve();
  }
  close() {
    this.state = "closed";
    return Promise.resolve();
  }
  createAnalyser() {
    return {
      fftSize: 1024,
      getFloatTimeDomainData: (a: Float32Array) => a.fill(rms),
    };
  }
  createMediaStreamSource() {
    return { connect: vi.fn(), disconnect: vi.fn() };
  }
}
class FakeRecorder {
  static isTypeSupported() {
    return true;
  }
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable: any;
  onstop: any;
  onerror: any;
  constructor() {
    recorders.push(this);
  }
  start() {
    this.state = "recording";
  }
  stop() {
    if (this.state !== "recording") return;
    this.state = "inactive";
    queueMicrotask(() => {
      this.ondataavailable?.({ data: new Blob(["fictional test audio"]) });
      void this.onstop?.();
    });
  }
}
function Probe({ cloud = false }: { cloud?: boolean }) {
  hook = useAgentSpeech("en-IN", words, cloud);
  return null;
}
beforeEach(async () => {
  vi.useFakeTimers();
  events = [];
  contexts = [];
  recorders = [];
  rms = 0;
  trackStop.mockClear();
  words.mockClear();
  getMic.mockReset();
  getMic.mockImplementation(() => {
    events.push("microphone-requested");
    return Promise.resolve(stream);
  });
  vi.stubGlobal("window", {});
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: getMic } });
  vi.stubGlobal("document", {
    hidden: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal("AudioContext", FakeAudio);
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.mocked(apiFetch)
    .mockReset()
    .mockResolvedValue(
      new Response(JSON.stringify({ transcript: "I need leave tomorrow" })),
    );
  await act(async () => {
    renderer = create(createElement(Probe));
  });
});
afterEach(async () => {
  await act(async () => renderer.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("resumes audio before the asynchronous permission step, and switching provider state does not cancel capture", async () => {
  let resolveMic: (v: unknown) => void = () => {};
  getMic.mockImplementation(() => {
    events.push("microphone-requested");
    return new Promise((r) => {
      resolveMic = r;
    });
  });
  await act(async () => hook.start("cloud"));
  expect(events).toEqual([
    "audio-created",
    "audio-resumed",
    "microphone-requested",
  ]);
  expect(hook.phase).toBe("starting");
  await act(async () => {
    resolveMic(stream);
  });
  expect(hook.phase).toBe("listening");
  await act(async () => renderer.update(createElement(Probe, { cloud: true })));
  expect(recorders[0].state).toBe("recording");
  expect(hook.enabled).toBe(true);
});
it("keeps a quiet microphone open beyond seven seconds and allows explicit finish", async () => {
  await act(async () => hook.start("cloud"));
  await act(async () => {vi.advanceTimersByTime(11000);});
  expect(recorders[0].state).toBe("recording");
  expect(hook.notice).toContain("microphone is open");
  await act(async () => {
    hook.finish();
    await vi.runAllTicks();
  });
  expect(trackStop).toHaveBeenCalled();
  expect(apiFetch).toHaveBeenCalledOnce();
  expect(words).toHaveBeenCalledWith("I need leave tomorrow");
  const form = vi.mocked(apiFetch).mock.calls[0][1]!.body as FormData;
  expect(form.get("aiConsent")).toBe("true");
  expect(contexts[0].state).toBe("running");
});
it("waits through short pauses before automatically sending a spoken turn", async () => {
  await act(async () => hook.start("cloud"));
  rms = 0.04;
  await act(async () => {vi.advanceTimersByTime(500);});
  rms = 0;
  await act(async () => {vi.advanceTimersByTime(1500);});
  expect(recorders[0].state).toBe("recording");
  await act(async () => {
    vi.advanceTimersByTime(1000);
    await vi.runAllTicks();
  });
  expect(words).toHaveBeenCalledOnce();
});
it("discards a cancelled permission request and releases its late-arriving microphone", async () => {
  let resolveMic: (v: unknown) => void = () => {};
  getMic.mockImplementation(
    () =>
      new Promise((r) => {
        resolveMic = r;
      }),
  );
  await act(async () => hook.start("cloud"));
  await act(async () => hook.stop());
  await act(async () => {
    resolveMic(stream);
  });
  expect(trackStop).toHaveBeenCalled();
  expect(apiFetch).not.toHaveBeenCalled();
  expect(recorders).toHaveLength(0);
  expect(contexts[0].state).toBe("closed");
});
it("cancels an active recording without submitting it or delivering a late transcript", async () => {
  await act(async () => hook.start("cloud"));
  await act(async () => {
    hook.stop();
    await vi.runAllTicks();
  });
  expect(recorders[0].state).toBe("inactive");
  expect(apiFetch).not.toHaveBeenCalled();
  expect(words).not.toHaveBeenCalled();
  expect(contexts[0].state).toBe("closed");
});

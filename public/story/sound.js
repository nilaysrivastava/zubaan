/* Soft jungle sound, synthesised with WebAudio (no audio files): rain and a low forest bed, occasional bird calls, and
   parrot cues. Off by default; the header toggle turns it on and remembers the choice for this visit. */
(() => {
  "use strict";
  const btn = document.getElementById("soundBtn");
  if (!btn) return;
  let ctx = null, master = null, on = false, birdTimer = 0;
  const label = btn.querySelector(".lbl");
  const noise = (seconds) => {
    const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }  // brown-ish
    return b;
  };
  const bed = () => {
    const src = ctx.createBufferSource(); src.buffer = noise(4); src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
    const g = ctx.createGain(); g.gain.value = 0.18;
    src.connect(lp).connect(g).connect(master); src.start();
    const rain = ctx.createBufferSource(); const rb = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), rd = rb.getChannelData(0);
    for (let i = 0; i < rd.length; i++) rd[i] = (Math.random() * 2 - 1) * 0.4;
    rain.buffer = rb; rain.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2400;
    const rg = ctx.createGain(); rg.gain.value = 0.05;
    rain.connect(hp).connect(rg).connect(master); rain.start();
  };
  const chirp = (f0 = 2600, f1 = 3800, dur = 0.12, gain = 0.06, when = 0) => {
    if (!ctx || !on) return;
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
  };
  const bird = () => { const n = 2 + Math.floor(Math.random() * 3), base = 2200 + Math.random() * 1500; for (let i = 0; i < n; i++) chirp(base, base * 1.35, 0.09, 0.04, i * 0.13); };
  const parrot = () => { chirp(1400, 2300, 0.12, 0.07, 0); chirp(2300, 1500, 0.16, 0.07, 0.15); };
  const schedule = () => { clearTimeout(birdTimer); if (!on) return; birdTimer = setTimeout(() => { bird(); schedule(); }, 4000 + Math.random() * 7000); };
  const set = (v) => {
    on = v;
    btn.setAttribute("aria-pressed", String(on));
    btn.classList.toggle("on", on);
    label.textContent = on ? "Sound on" : "Sound off";
    try { sessionStorage.setItem("zubaan-story-sound", on ? "1" : "0"); } catch (e) {}
    if (on) {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); bed(); }
      ctx.resume(); master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.6); bird(); schedule();
    } else if (ctx) { master.gain.setTargetAtTime(0, ctx.currentTime, 0.3); clearTimeout(birdTimer); }
  };
  btn.addEventListener("click", () => set(!on));
  window.__sound = { parrot, bird, chirp: () => chirp(), get on() { return on; } };
})();

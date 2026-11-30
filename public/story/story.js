/* The walk through the forest. The page is complete without this file; on wide screens that allow motion, this adds
   smooth scrolling (Lenis), the push through the banyan gate, parallax depth, scene cross-fades, the chapter rail,
   one surprising moment per chapter, and animals whose walk is driven by scroll (they stop when you stop). */
(() => {
  "use strict";
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const motion = root.classList.contains("motion");
  const sound = () => window.__sound;

  // ---------------------------------------------------------------- interactions that work everywhere
  const receipt = $("#receipt");
  if (receipt) receipt.addEventListener("click", () => receipt.classList.toggle("flipped"));
  const totaBtn = $("#totaBtn"), parrotPanel = $("#parrotPanel");
  const speak = () => {
    if (!parrotPanel) return;
    parrotPanel.classList.remove("speaking"); void parrotPanel.offsetWidth; parrotPanel.classList.add("speaking");
    sound()?.on && sound().parrot();
  };
  if (totaBtn) totaBtn.addEventListener("click", speak);

  // ---------------------------------------------------------------- the loading veil
  const veil = $("#veil");
  const lift = () => {
    document.body.classList.add("ready");
    if (veil) setTimeout(() => veil.remove(), 1400);
    if (motion && window.__startMist) setTimeout(window.__startMist, 300);  // heavy effects start after first paint
  };
  if (document.readyState === "complete") setTimeout(lift, 500); else addEventListener("load", () => setTimeout(lift, 500));

  if (!motion) return;

  // ---------------------------------------------------------------- smooth scroll
  let lenis = null;
  if (window.Lenis) {
    lenis = new Lenis({ duration: 1.2, smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const t = $(a.getAttribute("href")); if (t) { e.preventDefault(); lenis.scrollTo(t, { offset: a.getAttribute("href") === "#top" ? 0 : -40 }); }
    }));
  }

  // ---------------------------------------------------------------- references
  const hero = $(".hero"), banyan = $("#banyan"), copy = $("#heroCopy"), card = $("#thresholdCard"), glow = $("#diyaGlow");
  const hint = $(".scrollhint"), toran = $("#toran"), front = $("#banyanFront");
  const layers = $$(".forest .layer").map((l) => ({ el: l, svg: l.querySelector("svg"), speed: [0.06, 0.15, 0.36, 0.62][+l.dataset.depth] }));
  const sections = $$("[data-scene]").map((s) => ({ el: s, scene: +s.dataset.scene, id: s.id }));
  const rail = $$("#rail a");
  const art = window.__art || { animals: {}, wave: () => {} };
  const A = art.animals;
  const w1 = $(".wave-pair .w1"), w2 = $(".wave-pair .w2"), voicePanel = $("#voicePanel");
  const vineL = $("#vineL"), vineR = $("#vineR"), knot = $("#vineKnot"), gapGlow = $("#vineGap");
  const vLeaves = $$('[data-set="2"] .vine-leaf, [data-set="2"] .flower');
  const leaveTerm = $("#leaveTerm"), ticks = $("#leaveTicks"), foot = $("#promiseFoot");
  const redLeaf = $("#redLeaf"), calCells = $$("#cal .d.lv, #cal .d.dp");
  const palm = $("#palmleaf"), due = $("#dueVal");
  const brightness = { 0: 0.3, 1: 0.45, 2: 0.4, 3: 0.55, 4: 0.45, 5: 0.35, 6: 0.95, 7: 1.1 };
  const vLen = (p) => (p ? p.getTotalLength() : 1);
  const LL = vLen(vineL), LR = vLen(vineR);
  [vineL, vineR].forEach((v, i) => { if (v) { const L = i ? LR : LL; v.style.strokeDasharray = `${L}`; v.style.strokeDashoffset = `${L}`; } });

  // section progress: 0 when its top reaches the bottom of the screen, 1 when its bottom leaves the top
  const prog = (el) => { const r = el.getBoundingClientRect(); return clamp((innerHeight - r.top) / (r.height + innerHeight)); };
  const byId = (id) => sections.find((s) => s.id === id)?.el;

  // place an animal in the 1600x1000 fauna canvas; legs swing with distance walked
  const pose = (an, x, y, s, walked, flip = false, swing = 14) => {
    if (!an) return;
    if (an.photo) {
      // photos are sized in canvas units; a walking bob stands in for the drawn legs. tiger faces left, leopard right
      if (an.key === "tiger") flip = !flip; else if (an.key !== "leopard") flip = false;
      s = an.size || 1; y -= Math.abs(Math.sin(walked)) * 5;
    }
    an.g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${flip ? -s : s} ${s})`);
    (an.legs || []).forEach((lg, i) => {
      const a = Math.sin(walked + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * swing;
      lg.setAttribute("transform", `translate(${lg.dataset.x} ${lg.dataset.y}) rotate(${a.toFixed(1)})`);
    });
  };
  const show = (an, on) => { if (an) an.g.style.opacity = on.toFixed(2); };

  let scene = -1, lastParrot = false, lastLeafFall = false, wasMet = false;
  const header = $(".top");
  const tick = () => {
    const y = scrollY;
    header?.classList.toggle("scrolled", y > 40);

    // parallax: each depth slides at its own speed; tiles repeat so the forest never ends
    for (const L of layers) {
      if (!L.svg) continue;
      const tile = L.svg.getBoundingClientRect().height / 2 || innerHeight;
      L.el.style.transform = `translate3d(0, ${(-((y * L.speed) % tile)).toFixed(1)}px, 0)`;
    }

    // 1. the banyan gate: push through the hanging roots; the job card rises from the diya glow
    const hr = hero.getBoundingClientRect();
    const hp = clamp(-hr.top / Math.max(1, hr.height - innerHeight));
    copy.style.opacity = (1 - smooth(0, 0.28, hp)).toFixed(3);
    copy.style.transform = `translateY(${(-60 * smooth(0, 0.3, hp)).toFixed(1)}px)`;
    hint.style.opacity = (1 - smooth(0, 0.08, hp)).toFixed(2);
    const push = 1 + Math.pow(hp, 2) * 6;
    banyan.style.transform = `scale(${push.toFixed(3)})`;
    banyan.style.opacity = (1 - smooth(0.62, 0.92, hp)).toFixed(3);
    front.style.transform = `scale(${(1 + hp * 1.4).toFixed(3)})`;
    toran.style.transform = `translateY(${(-160 * smooth(0.1, 0.5, hp)).toFixed(1)}px)`;
    glow.style.transform = `translate(-50%, -50%) scale(${(1 + hp * 3).toFixed(2)})`;
    glow.style.opacity = (0.55 + 0.45 * smooth(0, 0.5, hp) - 0.6 * smooth(0.85, 1, hp)).toFixed(2);
    const cp = smooth(0.42, 0.78, hp);
    card.style.opacity = (smooth(0.4, 0.55, hp) * (1 - smooth(0.93, 1, hp))).toFixed(3);
    card.style.transform = `translate(-50%, ${lerp(30, -50, cp).toFixed(1)}%) scale(${lerp(0.2, 1, cp).toFixed(3)})`;

    if (A.heroTiger) {
      if (A.heroTiger.photo) A.heroTiger.size = lerp(0.78, 0.98, smooth(0, 0.55, hp));  // walks out of the roots towards you
      pose(A.heroTiger, lerp(1330, A.heroTiger.photo ? 1200 : 1060, smooth(0, 0.5, hp)), A.heroTiger.photo ? 1010 : 975, 2.2, y * 0.02 + 0.6, true, 15);
      A.heroTiger.g.style.opacity = (1 - smooth(0.45, 0.7, hp)).toFixed(2);
    }
    (A.drops || []).forEach((d, i) => {
      const dy = ((y * 0.7 + i * 190) % 1150) - 60;
      d.setAttribute("cx", (980 + i * 105).toFixed(0)); d.setAttribute("cy", dy.toFixed(0));
      d.style.opacity = hp > 0.6 ? 0.85 : 0;
    });
    // which place are we in? cross-fade the scenery and light
    let cur = 0;
    for (const s of sections) { const r = s.el.getBoundingClientRect(); if (r.top < innerHeight * 0.55) cur = s.scene; }
    if (cur !== scene) {
      scene = cur; document.body.dataset.scene = String(cur);
      rail.forEach((a) => a.classList.toggle("on", +a.dataset.ch === Math.min(6, cur)));
      if (window.__mist) window.__mist.brightTo = brightness[cur] ?? 0.4;
      if (cur > 0) sound()?.on && Math.random() < 0.5 && sound().bird();
    }
    if (window.__mist) window.__mist.scroll = y / Math.max(1, document.body.scrollHeight);

    // 2. the stream: the two waveforms ripple as you walk; the leave words light up
    const vEl = byId("voices"), vp = vEl ? prog(vEl) : 0;
    if (w1 && vp > 0 && vp < 1) { art.wave(w1, 34, 0.09, vp * 9); art.wave(w2, 30, 0.07, 1.7 - vp * 7); }
    voicePanel?.classList.toggle("lit", vp > 0.45);

    // 3. the vine arch: two vines grow toward each other, stop short (2 vs 4), then knot at 3
    const aEl = byId("arch"), ap = aEl ? prog(aEl) : 0;
    const grow = smooth(0.12, 0.42, ap) * 0.9 + smooth(0.6, 0.7, ap) * 0.1;
    if (vineL) { vineL.style.strokeDashoffset = (LL * (1 - grow)).toFixed(1); vineR.style.strokeDashoffset = (LR * (1 - grow)).toFixed(1); }
    vLeaves.forEach((n) => { n.style.opacity = +n.dataset.at < grow ? 1 : 0; });
    const met = ap > 0.64;
    gapGlow?.classList.toggle("on", ap > 0.38 && !met);
    gapGlow?.classList.toggle("met", met);
    if (met && !wasMet && window.__mist) window.__mist.burst = { x: innerWidth * 0.5, y: innerHeight * 0.22 };
    wasMet = met;
    knot?.classList.toggle("on", met);
    if (leaveTerm) {
      leaveTerm.classList.toggle("resolved", met);
      ticks.textContent = met ? "✓ ✓" : "?";
      foot.textContent = met ? "Both confirmed 3. The same value, read back to each." : ap > 0.4 ? "Explained to each, in their own language. Nothing is picked for them." : "Amber means the two people heard different things.";
    }

    // 4. the canopy: the parrot repeats both lines
    const pEl = byId("parrot"), pp = pEl ? prog(pEl) : 0;
    const speaking = pp > 0.38 && pp < 0.9;
    if (speaking && !lastParrot) speak();
    lastParrot = speaking;
    parrotPanel?.classList.toggle("e1on", pp > 0.36);
    parrotPanel?.classList.toggle("e2on", pp > 0.5);

    // 5. the stump: the receipt leaf rises onto the stage
    const sEl = byId("sealed"), sp = sEl ? prog(sEl) : 0;
    if (receipt) receipt.style.setProperty("--rise", smooth(0.15, 0.4, sp).toFixed(3));

    // 6. the forest floor: confirmed leaves fill in, then a red leaf falls and stays outside the count
    const mEl = byId("month"), mp = mEl ? prog(mEl) : 0;
    calCells.forEach((c, i) => c.classList.toggle("on", mp > 0.22 + i * 0.06));
    if (redLeaf) {
      const fp = smooth(0.45, 0.75, mp);
      const fx = 1180 + Math.sin(fp * 9) * 60 - fp * 80, fy = lerp(120, 900, fp), rot = Math.sin(fp * 7) * 50 + fp * 120;
      redLeaf.setAttribute("transform", `translate(${fx.toFixed(1)} ${fy.toFixed(1)}) rotate(${rot.toFixed(1)})`);
      const fell = fp > 0.98;
      if (fell && !lastLeafFall) sound()?.on && sound().chirp();
      lastLeafFall = fell;
    }

    // 7. the waterfall clearing: the palm-leaf ledger unrolls and counts to the amount due
    const lEl = byId("ledger"), lp = lEl ? prog(lEl) : 0;
    if (palm) {
      palm.style.setProperty("--unroll", smooth(0.12, 0.42, lp).toFixed(3));
      const v = Math.round(lerp(6000, 5800, smooth(0.3, 0.45, lp)) / 10) * 10;
      due.textContent = "₹" + v.toLocaleString("en-IN");
    }

    // sunrise: the light grows as you walk into the finale
    const fEl = $("#enter"), fpr = fEl ? prog(fEl) : 0;
    document.body.style.setProperty("--sun", smooth(0.1, 0.6, fpr).toFixed(3));

    // animals: walk with the scroll
    const W = 1600;
    // elephant and calf amble along the stream, and again through the waterfall clearing
    const eP = lp > 0 && lp < 1 ? lp : -1;
    show(A.elephant, eP >= 0 ? smooth(0.02, 0.12, eP) * (1 - smooth(0.88, 0.98, eP)) : 0);
    show(A.calf, eP >= 0 ? smooth(0.05, 0.15, eP) * (1 - smooth(0.9, 1, eP)) : 0);
    if (eP >= 0) {
      const ex = lerp(W + 380, A.elephant?.photo ? 1170 : 1120, smooth(0, 0.7, eP)), walked = y * 0.018;  // the right half, clear of the text column
      pose(A.elephant, A.elephant?.photo ? ex + 160 : ex, 1005, 1.55, walked * 0.6, true);
      pose(A.calf, ex + 300, 992, 1.55, walked * 1.25, true);
    }
    // the tiger prowls through the ferns by the stream, on the right
    show(A.tiger, vp > 0 && vp < 1 ? smooth(0.03, 0.12, vp) * (1 - smooth(0.9, 1, vp)) : 0);
    if (vp > 0 && vp < 1) pose(A.tiger, lerp(W + 420, 1060, smooth(0, 0.75, vp)), 992, 2.4, y * 0.02, true, 16);
    // the peacock struts in the arch and fans its tail when they agree
    show(A.peacock, ap > 0 && ap < 1 ? smooth(0.05, 0.15, ap) * (1 - smooth(0.92, 1, ap)) : 0);
    if (A.peacock && ap > 0 && ap < 1) {
      pose(A.peacock, lerp(W + 260, A.peacock.photo ? 1270 : 1180, smooth(0.05, 0.6, ap)), 1000, 1.25, 0, true);
      const fan = smooth(0.6, 0.66, ap);  // opens as the vines knot
      A.peacock.fan.style.transform = A.peacock.photo ? `scale(${lerp(0.62, 1, fan).toFixed(3)})` : `scale(${lerp(0.08, 1, fan).toFixed(3)})`;
      if (A.peacock.photo) A.peacock.fan.style.filter = `brightness(${lerp(0.95, 1.45, fan).toFixed(2)}) saturate(${lerp(1, 1.25, fan).toFixed(2)})`;
    }
    // the leopard pads along the canopy branch
    // (the photo leopard brings its own branch and pads in from the left, in the open floor below the copy)
    const lph = A.leopard?.photo;
    show(A.leopard, pp > 0 && pp < 1 ? smooth(0.05, 0.15, pp) * (1 - (lph ? smooth(0.4, 0.48, pp) : smooth(0.9, 1, pp))) : 0);
    if (pp > 0 && pp < 1) {
      if (lph) pose(A.leopard, lerp(-260, 400, smooth(0.02, 0.5, pp)), 1010, 1, y * 0.02, false);
      else pose(A.leopard, lerp(W + 300, 1120, smooth(0, 0.6, pp)), 172, 1.4, y * 0.02, true, 14);
    }
    // a rose-ringed parakeet keeps watch on a bare stick while the receipt is sealed
    show(A.parakeet, sp > 0 && sp < 1 ? smooth(0.08, 0.2, sp) * (1 - smooth(0.85, 0.97, sp)) : 0);
    if (sp > 0 && sp < 1) pose(A.parakeet, lerp(1600, 1490, smooth(0, 0.5, sp)), 1030 + 40 * (1 - smooth(0, 0.4, sp)), 1, 0);
    // a deer drifts through the far mist on the forest floor and stump scenes
    const dP = sp > 0 && sp < 1 ? sp : mp > 0 && mp < 1 ? mp : -1;
    show(A.deer, dP >= 0 ? 0.55 * smooth(0.05, 0.15, dP) * (1 - smooth(0.88, 0.98, dP)) : 0);
    if (dP >= 0) pose(A.deer, lerp(W + 120, 900, dP), 800, 0.85, y * 0.025, true, 16);
    // the parrot guides you between places
    const guide = hp > 0.7 && scene < 7;
    show(A.parrot, guide ? 0.95 : 0);
    if (A.parrot && guide) {
      const gx = 900 + ((y * 0.35) % 800), gy = 140 + Math.sin(y * 0.004) * 40;  // flies ahead on the right, never over the headlines
      A.parrot.g.setAttribute("transform", `translate(${gx.toFixed(1)} ${gy.toFixed(1)}) scale(.9)`);
      A.parrot.wing.setAttribute("transform", `rotate(${(Math.sin(y * 0.06) * 28).toFixed(1)} 6 -6)`);
    }
  };

  let queued = false;
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; tick(); }); } };
  if (lenis) lenis.on("scroll", onScroll); else addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  tick();
})();

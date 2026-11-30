/* A day in the forest, as you walk: honey bees by day, fireflies from golden hour, then a moon that rises out of the
   treeline with stars and sky lanterns, a soft monsoon shower with splashes, honey bees around a hanging rock-bee hive (they drift toward the pointer), and
   the elephants at the waterfall spraying water over their backs. Wide screens with motion only; it stops itself in
   lite mode and when the tab is hidden. The page is complete without this file. */
(() => {
  "use strict";
  const root = document.documentElement;
  if (!root.classList.contains("motion")) return;
  const forest = document.getElementById("forest");
  if (!forest) return;
  let s = 29; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const scene = () => +(document.body.dataset.scene || 0);
  const K = Math.min(devicePixelRatio || 1, 1.5);

  // ---------------------------------------------------------------- canvases: one behind the leaves, one in front
  const back = document.createElement("canvas"); back.className = "night-sky"; back.setAttribute("aria-hidden", "true");
  const front = document.createElement("canvas"); front.className = "night-front"; front.setAttribute("aria-hidden", "true");
  const sky = document.getElementById("sky");
  if (sky && sky.nextSibling) forest.insertBefore(back, sky.nextSibling); else forest.prepend(back);
  document.body.appendChild(front);
  const bx = back.getContext("2d"), fx = front.getContext("2d");
  let W = innerWidth, H = innerHeight;
  const size = () => {
    W = innerWidth; H = innerHeight;
    for (const c of [back, front]) { c.width = W * K; c.height = H * K; }
    bx.setTransform(K, 0, 0, K, 0, 0); fx.setTransform(K, 0, 0, K, 0, 0);
  };
  size(); addEventListener("resize", size);

  const pointer = { x: W * 0.7, y: H * 0.4, seen: false };
  addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = true; }, { passive: true });

  // ---------------------------------------------------------------- the night: stars, moon, lanterns
  const stars = Array.from({ length: 170 }, () => ({ x: rnd(), y: rnd() * 0.62, r: 0.4 + rnd() * 1.3, ph: rnd() * 6.28, sp: 0.6 + rnd() * 1.6 }));
  const lanterns = Array.from({ length: 9 }, (_, i) => ({ x: 0.12 + rnd() * 0.8, y: 1.1 + rnd() * 0.9, sp: 0.012 + rnd() * 0.014, sw: rnd() * 6.28, sz: 0.7 + rnd() * 0.6, i }));
  let night = 0, rain = 0, hive = 0, moonUp = 0;  // eased amounts

  const drawNight = (t) => {
    bx.clearRect(0, 0, W, H);
    if (night < 0.01) return;
    const sc = scrollY * 0.03;
    // stars
    for (const st of stars) {
      const a = (0.35 + 0.65 * Math.max(0, Math.sin(t * st.sp + st.ph))) * night;
      bx.fillStyle = `rgba(235,245,255,${(a * 0.85).toFixed(3)})`;
      bx.beginPath(); bx.arc(st.x * W, (st.y * H - sc) % H, st.r, 0, 6.283); bx.fill();
    }
    // a shooting star now and then
    const ss = (t % 11) / 11;
    if (ss < 0.07) {
      const p = ss / 0.07, x0 = W * 0.2, y0 = H * 0.08;
      const x = x0 + p * W * 0.35, y = y0 + p * H * 0.16;
      const g = bx.createLinearGradient(x - 90, y - 40, x, y);
      g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, `rgba(255,255,240,${(0.9 * night * (1 - p)).toFixed(3)})`);
      bx.strokeStyle = g; bx.lineWidth = 2; bx.beginPath(); bx.moveTo(x - 90, y - 40); bx.lineTo(x, y); bx.stroke();
    }
    // the moon, with a soft halo, drifting slowly as you walk
    const mx = W * (0.24 + 0.5 * moonUp), my = H * (0.62 - 0.45 * moonUp), mr = Math.max(34, Math.min(W, H) * 0.055);
    const halo = bx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 6);
    halo.addColorStop(0, `rgba(225,238,255,${(0.42 * night).toFixed(3)})`); halo.addColorStop(0.35, `rgba(170,200,230,${(0.12 * night).toFixed(3)})`); halo.addColorStop(1, "rgba(120,150,190,0)");
    bx.fillStyle = halo; bx.beginPath(); bx.arc(mx, my, mr * 6, 0, 6.283); bx.fill();
    const disc = bx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    disc.addColorStop(0, `rgba(255,253,240,${night.toFixed(3)})`); disc.addColorStop(1, `rgba(214,226,232,${night.toFixed(3)})`);
    bx.fillStyle = disc; bx.beginPath(); bx.arc(mx, my, mr, 0, 6.283); bx.fill();
    bx.fillStyle = `rgba(160,175,185,${(0.28 * night).toFixed(3)})`;  // soft maria
    [[-0.25, -0.1, 0.22], [0.2, 0.15, 0.16], [0.05, -0.35, 0.12], [-0.1, 0.3, 0.1]].forEach(([dx, dy, r]) => { bx.beginPath(); bx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, 6.283); bx.fill(); });
    // sky lanterns (kandeel) rising through the canopy, flickering warm
    for (const l of lanterns) {
      l.y -= l.sp * 0.016; if (l.y < -0.15) { l.y = 1.15; l.x = 0.1 + rnd() * 0.8; }
      const x = l.x * W + Math.sin(t * 0.5 + l.sw) * 18, y = l.y * H, z = l.sz * Math.max(14, W * 0.012);
      const fl = 0.75 + 0.25 * Math.sin(t * 9 + l.i) * Math.sin(t * 5.3 + l.i * 2);
      const glow = bx.createRadialGradient(x, y, 0, x, y, z * 4);
      glow.addColorStop(0, `rgba(255,190,90,${(0.5 * fl * night).toFixed(3)})`); glow.addColorStop(1, "rgba(255,150,60,0)");
      bx.fillStyle = glow; bx.beginPath(); bx.arc(x, y, z * 4, 0, 6.283); bx.fill();
      bx.fillStyle = `rgba(255,${Math.round(170 + 40 * fl)},110,${(0.95 * night).toFixed(3)})`;
      bx.beginPath(); bx.moveTo(x - z * 0.55, y - z * 0.7); bx.lineTo(x + z * 0.55, y - z * 0.7); bx.lineTo(x + z * 0.42, y + z * 0.6); bx.lineTo(x - z * 0.42, y + z * 0.6); bx.closePath(); bx.fill();
      bx.fillStyle = `rgba(255,245,200,${(0.9 * fl * night).toFixed(3)})`; bx.beginPath(); bx.arc(x, y + z * 0.35, z * 0.16, 0, 6.283); bx.fill();
    }
  };

  // ---------------------------------------------------------------- monsoon rain with splashes
  const drops = Array.from({ length: 260 }, () => ({ x: rnd(), y: rnd(), l: 10 + rnd() * 18, sp: 0.9 + rnd() * 0.8, z: rnd() }));
  const splashes = [];
  const drawRain = (dt) => {
    if (rain < 0.01) return;
    fx.lineCap = "round";
    const n = Math.round(drops.length * rain);
    for (let i = 0; i < n; i++) {
      const d = drops[i];
      d.y += d.sp * dt * (0.9 + d.z); d.x += dt * 0.12 * d.sp;
      if (d.y > 1.02) {
        if (d.z > 0.55 && splashes.length < 60) splashes.push({ x: d.x * W, y: H * (0.86 + d.z * 0.12), t: 0 });
        d.y = -0.05 - rnd() * 0.2; d.x = rnd() * 1.1 - 0.1;
      }
      const x = d.x * W, y = d.y * H;
      fx.strokeStyle = `rgba(205,226,240,${((0.12 + d.z * 0.28) * rain).toFixed(3)})`; fx.lineWidth = 0.6 + d.z * 0.9;
      fx.beginPath(); fx.moveTo(x, y); fx.lineTo(x - d.l * 0.18, y - d.l * (0.6 + d.z)); fx.stroke();
    }
    for (let i = splashes.length - 1; i >= 0; i--) {
      const p = splashes[i]; p.t += dt * 2.6;
      if (p.t >= 1) { splashes.splice(i, 1); continue; }
      fx.strokeStyle = `rgba(215,236,248,${((1 - p.t) * 0.5 * rain).toFixed(3)})`; fx.lineWidth = 1;
      fx.beginPath(); fx.ellipse(p.x, p.y, 3 + p.t * 12, 1 + p.t * 3, 0, 0, 6.283); fx.stroke();
    }
  };

  // ---------------------------------------------------------------- honey bees and a rock-bee hive
  const hivePos = () => ({ x: W * 0.9, y: H * 0.13 });
  const bees = Array.from({ length: 11 }, (_, i) => ({ a: rnd() * 6.28, r: 30 + rnd() * 90, sp: 0.8 + rnd() * 1.2, ph: rnd() * 6.28, x: W * 0.9, y: H * 0.2, curious: i < 3 }));
  const drawHive = (t) => {
    if (hive < 0.02) return;
    const { x, y } = hivePos(), w = Math.max(60, W * 0.05), h = w * 1.25;
    fx.save(); fx.globalAlpha = hive;
    fx.strokeStyle = "rgba(60,40,22,.9)"; fx.lineWidth = 6; fx.beginPath(); fx.moveTo(x - w * 1.6, y - h * 0.62); fx.quadraticCurveTo(x, y - h * 0.8, x + w * 1.8, y - h * 0.5); fx.stroke();
    const g = fx.createRadialGradient(x - w * 0.2, y - h * 0.1, w * 0.1, x, y, w);
    g.addColorStop(0, "#f6c95a"); g.addColorStop(0.6, "#d99a2b"); g.addColorStop(1, "#8a5a17");
    fx.fillStyle = g; fx.beginPath(); fx.moveTo(x - w * 0.62, y - h * 0.58);
    fx.bezierCurveTo(x - w * 0.9, y + h * 0.1, x - w * 0.3, y + h * 0.55, x, y + h * 0.5);
    fx.bezierCurveTo(x + w * 0.3, y + h * 0.55, x + w * 0.9, y + h * 0.1, x + w * 0.62, y - h * 0.58); fx.closePath(); fx.fill();
    fx.strokeStyle = "rgba(120,72,18,.45)"; fx.lineWidth = 1;  // honeycomb texture
    for (let r = -3; r <= 3; r++) for (let c = -2; c <= 2; c++) {
      const hx = x + c * w * 0.26 + (r % 2 ? w * 0.13 : 0), hy = y + r * w * 0.2, rr = w * 0.12;
      if (Math.abs(hx - x) > w * 0.55 || hy < y - h * 0.5 || hy > y + h * 0.42) continue;
      fx.beginPath(); for (let k = 0; k < 6; k++) { const an = k * 1.047 + 0.52; fx[k ? "lineTo" : "moveTo"](hx + Math.cos(an) * rr, hy + Math.sin(an) * rr); } fx.closePath(); fx.stroke();
    }
    fx.fillStyle = `rgba(255,214,120,${(0.25 + 0.15 * Math.sin(t * 2)).toFixed(3)})`;  // a drip of honey
    fx.beginPath(); fx.ellipse(x + w * 0.1, y + h * 0.56 + Math.abs(Math.sin(t * 0.7)) * 8, 3, 5, 0, 0, 6.283); fx.fill();
    fx.restore();
  };
  const drawBees = (t, dt) => {
    if (hive < 0.02) return;
    const hp = hivePos();
    fx.save(); fx.globalAlpha = hive;
    for (const b of bees) {
      b.a += dt * b.sp; b.ph += dt * 3;
      let tx = hp.x + Math.cos(b.a) * b.r * 1.4, ty = hp.y + 40 + Math.sin(b.a * 2) * b.r * 0.6;  // figure-of-eight round the hive
      if (b.curious && pointer.seen) { tx = pointer.x + Math.cos(b.a * 1.7) * 46; ty = pointer.y + Math.sin(b.a * 2.3) * 30; }
      b.x += (tx - b.x) * Math.min(1, dt * 2.2); b.y += (ty - b.y) * Math.min(1, dt * 2.2);
      const x = b.x + Math.sin(b.ph * 7) * 1.5, y = b.y + Math.cos(b.ph * 9) * 1.5, z = Math.max(5, W * 0.0045);
      const flap = Math.abs(Math.sin(t * 60 + b.ph));
      fx.fillStyle = "rgba(235,245,255,.55)";  // wings
      fx.beginPath(); fx.ellipse(x - z * 0.3, y - z * 0.9, z * 0.55, z * (0.25 + 0.5 * flap), -0.5, 0, 6.283); fx.fill();
      fx.beginPath(); fx.ellipse(x + z * 0.3, y - z * 0.9, z * 0.55, z * (0.25 + 0.5 * flap), 0.5, 0, 6.283); fx.fill();
      fx.fillStyle = "#f2c230"; fx.beginPath(); fx.ellipse(x, y, z, z * 0.62, 0, 0, 6.283); fx.fill();
      fx.fillStyle = "#2a1b0a"; fx.fillRect(x - z * 0.2, y - z * 0.6, z * 0.22, z * 1.2); fx.fillRect(x + z * 0.32, y - z * 0.5, z * 0.2, z * 1.0);
      fx.beginPath(); fx.arc(x - z * 0.95, y, z * 0.32, 0, 6.283); fx.fill();
    }
    fx.restore();
  };

  // ---------------------------------------------------------------- elephants spraying water over their backs
  const spray = [];
  let nextSpray = 2, cycle = 0;
  const trunkOf = (sel) => document.querySelector(`${sel} .trunk-sway`);
  const visible = (el) => el && +getComputedStyle(el.closest(".animal")).opacity > 0.55;
  const startSpray = (sel, power) => {
    const tr = trunkOf(sel); if (!visible(tr)) return;
    const an = tr.closest(".animal");
    an.classList.remove("spray"); void an.getBBox; an.classList.add("spray");
    setTimeout(() => an.classList.remove("spray"), 2600);
    // emit from the raised trunk tip for a little over a second, arcing back over the elephant
    let n = 0;
    const emit = () => {
      if (n++ > 22) return;
      const r = tr.getBoundingClientRect(), body = an.getBoundingClientRect();
      const tipX = r.left + r.width * 0.15, tipY = r.top + 4, dir = Math.sign(body.left + body.width / 2 - tipX) || 1;
      for (let k = 0; k < 9 * power; k++) spray.push({ x: tipX, y: tipY, vx: dir * (90 + rnd() * 160) * power, vy: -(260 + rnd() * 200) * power, life: 0, r: 1 + rnd() * 2.4 });
      setTimeout(emit, 50);
    };
    setTimeout(emit, 650);
  };
  const drawSpray = (dt) => {
    for (let i = spray.length - 1; i >= 0; i--) {
      const p = spray[i]; p.life += dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life > 1.6 || p.y > H + 10) { spray.splice(i, 1); continue; }
      const a = Math.max(0, 1 - p.life / 1.6);
      fx.fillStyle = `rgba(225,246,255,${(0.85 * a).toFixed(3)})`; fx.shadowColor = "rgba(200,240,255,.9)"; fx.shadowBlur = 6;
      fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 6.283); fx.fill();
    }
    fx.shadowBlur = 0;
  };

  // ---------------------------------------------------------------- whimsy: fireflies and glowing mushrooms
  const flies = Array.from({ length: 46 }, (_, i) => ({ x: rnd() * W, y: H * (0.4 + rnd() * 0.58), ph: rnd() * 6.28, sp: 0.4 + rnd() * 0.8, bl: 1.2 + rnd() * 2.2, r: 1.2 + rnd() * 1.4, c: i % 4 ? "214,255,120" : "255,206,110" }));
  const shrooms = Array.from({ length: 14 }, (_, i) => ({ x: (i < 7 ? 0.02 + rnd() * 0.18 : 0.8 + rnd() * 0.18), s: 0.6 + rnd() * 0.8, ph: rnd() * 6.28 }));
  let day = 1, glowNight = 0;
  const drawWhimsy = (t, dt) => {
    if (glowNight > 0.02) {
      for (const m of shrooms) {
        const x = m.x * W, base = H - 6, z = m.s * Math.max(9, W * 0.008), pulse = 0.65 + 0.35 * Math.sin(t * 1.4 + m.ph);
        const glow = fx.createRadialGradient(x, base - z * 1.4, 0, x, base - z * 1.4, z * 5);
        glow.addColorStop(0, `rgba(120,255,220,${(0.32 * pulse * glowNight).toFixed(3)})`); glow.addColorStop(1, "rgba(80,220,200,0)");
        fx.fillStyle = glow; fx.beginPath(); fx.arc(x, base - z * 1.4, z * 5, 0, 6.283); fx.fill();
        fx.fillStyle = `rgba(210,250,235,${(0.75 * glowNight).toFixed(3)})`; fx.fillRect(x - z * 0.18, base - z * 1.5, z * 0.36, z * 1.5);
        fx.fillStyle = `rgba(110,240,210,${((0.6 + 0.4 * pulse) * glowNight).toFixed(3)})`;
        fx.beginPath(); fx.ellipse(x, base - z * 1.5, z * 0.95, z * 0.6, 0, Math.PI, 0); fx.fill();
        fx.fillStyle = `rgba(240,255,250,${(0.8 * glowNight).toFixed(3)})`;
        for (let k = -1; k <= 1; k++) { fx.beginPath(); fx.arc(x + k * z * 0.4, base - z * 1.75, z * 0.09, 0, 6.283); fx.fill(); }
      }
    }
    if (day > 0.02) {   // fireflies: soft blinking lights that drift low through the trees from golden hour on
      for (const f of flies) {
        f.ph += dt * f.sp; f.x += Math.cos(f.ph * 0.7) * dt * 18; f.y += Math.sin(f.ph * 0.9) * dt * 12;
        if (f.x < -20) f.x = W + 20; if (f.x > W + 20) f.x = -20; if (f.y < H * 0.35) f.y = H * 0.35; if (f.y > H * 0.98) f.y = H * 0.98;
        const blink = Math.max(0, Math.sin(t * f.bl + f.ph * 3)) ** 3, a = blink * day;
        if (a < 0.02) continue;
        const r = f.r * (W / 1440 + 0.4);
        const glow = fx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r * 7);
        glow.addColorStop(0, `rgba(${f.c},${(0.55 * a).toFixed(3)})`); glow.addColorStop(1, `rgba(${f.c},0)`);
        fx.fillStyle = glow; fx.beginPath(); fx.arc(f.x, f.y, r * 7, 0, 6.283); fx.fill();
        fx.fillStyle = `rgba(255,255,220,${(0.95 * a).toFixed(3)})`; fx.beginPath(); fx.arc(f.x, f.y, r, 0, 6.283); fx.fill();
      }
    }
  };

  // ---------------------------------------------------------------- loop
  let last = performance.now(), running = true;
  const loop = (now) => {
    if (!running) return;
    if (root.classList.contains("lite")) { back.remove(); front.remove(); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
    const sc = scene();
    night += ((sc >= 7 ? 1 : sc === 6 ? 0.85 : sc === 5 ? 0.12 : 0) - night) * Math.min(1, dt * 1.2);  // first stars at sunset, night after
    moonUp += ((sc >= 7 ? 1 : 0) - moonUp) * Math.min(1, dt * 0.5);  // the moon rises from the treeline as you walk into the last place
    rain += ((sc === 6 ? 0.6 : sc === 7 ? 0.2 : 0) - rain) * Math.min(1, dt * 0.8);  // a soft monsoon shower after dark
    hive += ((sc >= 1 && sc <= 4 ? 1 : 0) - hive) * Math.min(1, dt * 1.5);     // honey bees work through the daylight hours
    drawNight(t);
    fx.clearRect(0, 0, W, H);
    drawRain(dt);
    day += ((sc >= 4 ? 1 : 0) - day) * Math.min(1, dt * 1.2);  // fireflies from golden hour into the night
    glowNight += ((sc >= 6 ? 1 : 0) - glowNight) * Math.min(1, dt * 1.2);
    drawWhimsy(t, dt);
    drawHive(t); drawBees(t, dt);
    nextSpray -= dt;
    if (nextSpray <= 0) { nextSpray = 4.2; cycle++; startSpray(".elephant:not(.calf)", 1); if (cycle % 2 === 0) setTimeout(() => startSpray(".elephant.calf", 0.6), 900); }
    drawSpray(dt);
    requestAnimationFrame(loop);
  };
  document.addEventListener("visibilitychange", () => { running = !document.hidden; if (running) { last = performance.now(); requestAnimationFrame(loop); } });
  const go = () => requestAnimationFrame(loop);
  if (document.body.classList.contains("ready")) go(); else setTimeout(go, 900);
})();

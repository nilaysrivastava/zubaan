/* Procedural artwork for the forest walk: layered foliage silhouettes (far, pale and misty; near, dark and crisp with rim
   light), the banyan gate, the marigold toran, scene set pieces and the animals. Everything is SVG built at load time,
   so the page ships no images. Exposes window.__art for story.js. */
(() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const R = (a, b) => a + rnd() * (b - a);
  const f1 = (n) => n.toFixed(1);

  // ------------------------------------------------------------------ leaf and plant shapes
  // a monstera leaf, pointing up from its stem at (0,0): a smooth heart-shaped blade cut by curved slits (an SVG
  // mask), a gradient body, a midrib, and a rim of light along one edge
  let leafId = 0;
  const monsteraLeaf = (g, s, grad, rimCls = "rim") => {
    const id = "lm" + leafId++;
    const blade = `M0 0C${f1(-s * 0.25)} ${f1(-s * 0.2)} ${f1(-s * 1.05)} ${f1(-s * 0.5)} ${f1(-s * 1.0)} ${f1(-s * 1.25)}C${f1(-s * 0.95)} ${f1(-s * 1.85)} ${f1(-s * 0.3)} ${f1(-s * 2.15)} 0 ${f1(-s * 2.05)}C${f1(s * 0.3)} ${f1(-s * 2.15)} ${f1(s * 0.95)} ${f1(-s * 1.85)} ${f1(s * 1.0)} ${f1(-s * 1.25)}C${f1(s * 1.05)} ${f1(-s * 0.5)} ${f1(s * 0.25)} ${f1(-s * 0.2)} 0 0Z`;
    const mask = el("mask", { id, maskUnits: "userSpaceOnUse", x: f1(-s * 1.3), y: f1(-s * 2.4), width: f1(s * 2.6), height: f1(s * 2.6) }, g);
    el("path", { d: blade, fill: "#fff" }, mask);
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const yy = -s * (0.55 + k * 0.38), x0 = side * s * (0.18 + k * 0.02), x1 = side * s * 1.2;
      el("path", { d: `M${f1(x0)} ${f1(yy)}Q${f1((x0 + x1) / 2)} ${f1(yy - s * 0.05 - k * 3)} ${f1(x1)} ${f1(yy - s * 0.18)}`, stroke: "#000", "stroke-width": f1(s * 0.07), fill: "none", "stroke-linecap": "round" }, mask);
    }
    const body = el("g", { mask: `url(#${id})` }, g);
    el("path", { d: blade, fill: `url(#${grad})` }, body);
    el("path", { d: `M0 0Q${f1(s * 0.04)} ${f1(-s)} 0 ${f1(-s * 1.95)}`, class: "rib" }, body);
    el("path", { d: blade, class: rimCls }, body);
  };
  // a tapered leaflet from (x,y) along angle a: two curved edges meeting at a point
  const leaflet = (x, y, a, L, w) => {
    const tx = x + Math.cos(a) * L, ty = y + Math.sin(a) * L, nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
    const mx = x + Math.cos(a) * L * 0.45, my = y + Math.sin(a) * L * 0.45;
    return `M${f1(x)} ${f1(y)}Q${f1(mx + nx)} ${f1(my + ny)} ${f1(tx)} ${f1(ty)}Q${f1(mx - nx * 0.6)} ${f1(my - ny * 0.6)} ${f1(x)} ${f1(y)}Z`;
  };
  // a palm frond: a curved spine with drooping, tapered leaflets on both sides
  const frond = (g, x, y, len, ang, droop, cls) => {
    const leaflets = [];
    let px = x, py = y, a = ang;
    const n = 16, step = len / n;
    let spine = `M${f1(x)} ${f1(y)}`;
    for (let i = 0; i < n; i++) {
      a += droop / n;
      px += Math.cos(a) * step; py += Math.sin(a) * step;
      spine += ` L${f1(px)} ${f1(py)}`;
      const L = len * 0.34 * Math.sin(Math.PI * (i + 1) / (n + 1)) * (0.85 + rnd() * 0.3);
      for (const side of [-1, 1]) leaflets.push(leaflet(px, py, a + side * 0.95 + 0.45, L, L * 0.09));
    }
    const sw = el("g", { class: "sway", style: `animation-delay:${f1(-rnd() * 6)}s` }, g);
    el("path", { d: spine, class: cls + " stroke", "stroke-width": Math.max(1.5, len / 110) }, sw);
    el("path", { d: leaflets.join(""), class: cls + " fill" }, sw);
  };
  // a fern: shorter, feathery
  const fern = (g, x, y, len, ang, cls) => frond(g, x, y, len, ang, 0.9, cls);
  // a tall tree: trunk and soft crown blobs
  const tree = (g, x, h, w, cls) => {
    el("path", { d: `M${x - w} 1000 C${x - w * 0.6} ${1000 - h * 0.5} ${x - w * 0.4} ${1000 - h * 0.8} ${x - w * 0.2} ${1000 - h} L${x + w * 0.2} ${1000 - h} C${x + w * 0.4} ${1000 - h * 0.8} ${x + w * 0.6} ${1000 - h * 0.5} ${x + w} 1000 Z`, class: cls }, g);
    for (let i = 0; i < 6; i++) el("ellipse", { cx: f1(x + R(-w * 6, w * 6)), cy: f1(1000 - h - R(-30, 80)), rx: f1(R(w * 3, w * 6)), ry: f1(R(w * 1.6, w * 3)), class: cls }, g);
  };
  // hanging aerial roots of a banyan
  const roots = (g, x0, x1, top, n, cls, long = 1) => {
    for (let i = 0; i < n; i++) {
      const x = R(x0, x1), len = R(200, 760) * long, w = R(1.2, 5);
      let d = `M${f1(x)} ${top}`;
      const segs = 6;
      for (let k = 1; k <= segs; k++) d += ` Q${f1(x + R(-14, 14))} ${f1(top + (len * (k - 0.5)) / segs)} ${f1(x + R(-6, 6))} ${f1(top + (len * k) / segs)}`;
      el("path", { d, class: cls + " root", "stroke-width": f1(w) }, g);
    }
  };

  // ------------------------------------------------------------------ parallax foliage layers (each tile repeats twice vertically)
  const layer = (sel, depth) => {
    const host = $(sel);
    if (!host) return;
    const svg = el("svg", { viewBox: "0 0 1600 2000", preserveAspectRatio: "xMidYMin slice" }, host);
    const defs = el("defs", {}, svg);
    for (const [id, a, b] of [["gNear", "#2c5a3a", "#0b1d12"], ["gBlur", "#173524", "#06110b"]]) {
      const lg = el("linearGradient", { id, x1: 0, y1: 1, x2: 0.4, y2: 0 }, defs);
      el("stop", { offset: 0, "stop-color": b }, lg); el("stop", { offset: 0.7, "stop-color": a }, lg); el("stop", { offset: 1, "stop-color": a }, lg);
    }
    const tile = (oy) => {
      const g = el("g", { transform: `translate(0 ${oy})` }, svg);
      if (depth === 0) {          // far: tall pale trees in mist
        seed = 101;
        for (let i = 0; i < 9; i++) tree(g, R(0, 1600), R(520, 860), R(10, 22), "far");
        roots(g, 0, 1600, 120, 26, "far", 0.8);
      } else if (depth === 1) {   // mid: palms and ferns
        seed = 202;
        for (let i = 0; i < 7; i++) {
          const x = R(0, 1600), h = R(380, 620);
          el("path", { d: `M${f1(x)} 1000 Q${f1(x + R(-60, 60))} ${f1(1000 - h / 2)} ${f1(x + R(-30, 30))} ${f1(1000 - h)}`, class: "mid stroke", "stroke-width": 9 }, g);
          for (let k = 0; k < 7; k++) frond(g, x, 1000 - h, R(150, 230), -Math.PI / 2 + (k - 3) * 0.55, (k < 3 ? -1 : 1) * 0.9, "mid");
        }
        for (let i = 0; i < 10; i++) fern(g, R(0, 1600), 1000, R(120, 200), -Math.PI / 2 + R(-0.9, 0.9), "mid");
      } else if (depth === 2) {   // near: a few monstera leaves and fronds at the edges, gradient-lit, with rim light
        seed = 303;
        for (const side of [0, 1]) {
          for (let i = 0; i < 2; i++) {
            const x = side ? R(1480, 1640) : R(-40, 120), y = 180 + i * 420 + R(-60, 60), sz = R(60, 105);
            const lg = el("g", { transform: `translate(${f1(x)} ${f1(y)}) rotate(${f1(side ? R(-110, -60) : R(60, 110))})` }, g);
            monsteraLeaf(el("g", { class: "sway", style: `animation-delay:${f1(-R(0, 6))}s` }, lg), sz, "gNear");
            for (let k = 0; k < 3; k++) el("circle", { cx: f1(R(-sz * 0.5, sz * 0.5)), cy: f1(-R(sz * 0.4, sz * 1.7)), r: f1(R(2.2, 3.8)), class: "dew", style: `animation-delay:${f1(R(0, 4))}s` }, lg);
          }
          for (let i = 0; i < 2; i++) frond(g, side ? 1650 : -50, R(150, 850), R(230, 320), side ? Math.PI + R(-0.35, 0.15) : R(-0.15, 0.35), side ? -0.7 : 0.7, "near");
        }
      } else {                    // nearest: huge soft leaves at the corners, out of focus
        seed = 404;
        for (const [x, y, rot, s] of [[-90, 60, 125, 210], [1690, 930, -60, 200]]) {
          const lg = el("g", { transform: `translate(${x} ${y}) rotate(${rot})` }, g);
          monsteraLeaf(lg, s * 0.85, "gBlur", "rim faint");
        }
      }
    };
    tile(0); tile(1000);
  };
  layer(".layer.l0", 0); layer(".layer.l1", 1); layer(".layer.l2", 2); layer(".layer.l3", 3);

  // ------------------------------------------------------------------ hero: the banyan gate and the toran
  const back = $("#banyanBack"), rootsG = $("#banyanRoots"), front = $("#banyanFront"), toran = $("#toran");
  if (back) {
    seed = 7;
    // canopy mass across the top and two great trunks framing the gate
    el("path", { d: "M-50 -50H1650V230C1500 300 1380 210 1240 260S980 200 800 250S520 190 380 250S120 210 -50 280Z", class: "canopy" }, back);
    el("path", { d: "M-50 1050V0H360C420 180 400 420 450 620C480 760 470 900 520 1050Z", class: "trunk" }, back);
    el("path", { d: "M1650 1050V0H1240C1180 180 1200 420 1150 620C1120 760 1130 900 1080 1050Z", class: "trunk" }, back);
    el("path", { d: "M360 0C420 180 400 420 450 620C480 760 470 900 520 1050", class: "rimline" }, back);
    el("path", { d: "M1240 0C1180 180 1200 420 1150 620C1120 760 1130 900 1080 1050", class: "rimline" }, back);
    roots(rootsG, 380, 1220, 200, 70, "hero");
    roots(front, -20, 420, 120, 22, "heroNear", 1.3);
    roots(front, 1180, 1620, 120, 22, "heroNear", 1.3);
    // toran: a marigold string with mango leaves, sagging across the top
    const string = el("path", { d: "M620 96Q930 176 1240 96", class: "toran-string" }, toran);
    const L = string.getTotalLength();
    for (let s = 0; s <= L; s += 22) {
      const p = string.getPointAtLength(s);
      const pos = el("g", { transform: `translate(${f1(p.x)} ${f1(p.y)})` }, toran);
      const g = el("g", { class: "toran-bead", style: `animation-delay:${f1(-(s / L) * 5)}s` }, pos);  // the sway lives on the inner group
      if ((s / 22) % 4 === 2) el("path", { d: "M0 4C-9 18-9 40 0 58C9 40 9 18 0 4Z", class: "mango" }, g);
      el("circle", { r: 9, class: (s / 22) % 2 ? "marigold y" : "marigold" }, g);
      el("circle", { r: 3.5, class: "marigold-core" }, g);
    }
  }

  // ------------------------------------------------------------------ scene set pieces (crossfaded by story.js)
  const sets = $("#sets");
  const setSvg = (name) => {
    const s = el("svg", { viewBox: "0 0 1600 1000", preserveAspectRatio: "xMidYMid slice", class: "set", "data-set": name }, sets);
    return s;
  };
  if (sets) {
    // 1. stream: water across the floor with shimmer, reeds and stones
    let s = setSvg("1");
    el("path", { d: "M-20 830C300 800 520 860 820 830S1300 800 1620 840V1020H-20Z", class: "water" }, s);
    for (let i = 0; i < 26; i++) { const y = R(845, 990), x = R(0, 1500); el("path", { d: `M${f1(x)} ${f1(y)}h${f1(R(40, 120))}`, class: "shimmer", style: `animation-delay:${f1(R(0, 4))}s` }, s); }
    for (let i = 0; i < 9; i++) el("ellipse", { cx: f1(R(0, 1600)), cy: f1(R(900, 990)), rx: f1(R(30, 70)), ry: f1(R(10, 20)), class: "stone" }, s);
    seed = 55; for (let i = 0; i < 14; i++) fern(s, R(0, 1600), 860, R(70, 130), -Math.PI / 2 + R(-0.5, 0.5), "reed");
    // 2. vine arch: two vines climbing from the floor toward each other (story.js grows and knots them)
    s = setSvg("2");
    el("path", { id: "vineL", d: "M180 1000C200 760 260 520 420 360C540 240 680 190 770 200", class: "vine" }, s);
    el("path", { id: "vineR", d: "M1420 1000C1400 760 1340 520 1180 360C1060 240 920 190 830 200", class: "vine" }, s);
    el("circle", { id: "vineGap", cx: 800, cy: 200, r: 46, class: "gap-glow" }, s);
    el("path", { id: "vineKnot", d: "M760 205C780 170 820 170 840 205C820 240 780 240 760 205Z", class: "knot" }, s);
    const vl = $("#vineL", s), vr = $("#vineR", s);
    for (const v of [vl, vr]) {
      const L = v.getTotalLength();
      for (let d = 30; d < L - 20; d += 34) {
        const p = v.getPointAtLength(d), q = v.getPointAtLength(d + 1), a = Math.atan2(q.y - p.y, q.x - p.x) * 57.3 + ((d / 34) % 2 ? 70 : -70);
        el("path", { d: "M0 0C-6-6-6-18 0-26C6-18 6-6 0 0Z", transform: `translate(${f1(p.x)} ${f1(p.y)}) rotate(${f1(a)}) scale(1.3)`, class: "vine-leaf", "data-at": f1(d / L) }, s);
        if ((d / 34) % 5 === 3) el("circle", { cx: f1(p.x), cy: f1(p.y), r: 7, class: "flower", "data-at": f1(d / L) }, s);
      }
    }
    // 3. canopy: a great branch across the upper forest (the leopard walks along it)
    s = setSvg("3");
    el("path", { d: "M-40 180C200 160 420 210 700 180S1200 130 1640 170L1640 214C1200 184 900 234 700 228S240 214 -40 230Z", class: "branch" }, s);
    el("path", { d: "M-40 180C200 160 420 210 700 180S1200 130 1640 170", class: "rimline" }, s);
    seed = 66; for (let i = 0; i < 8; i++) { const x = R(0, 1600); for (let k = 0; k < 4; k++) frond(s, x, 180, R(90, 150), -Math.PI / 2 + R(-1.2, 1.2), R(-0.6, 0.6), "canopyleaf"); }
    // 4. stump stage under a small arch of leaves
    s = setSvg("4");
    el("path", { d: "M1040 1000C1050 900 1050 840 1030 800H1420C1400 840 1400 900 1410 1000Z", class: "stump" }, s);
    el("ellipse", { cx: 1225, cy: 800, rx: 195, ry: 26, class: "stump-top" }, s);
    for (let r = 40; r < 190; r += 30) el("ellipse", { cx: 1225, cy: 800, rx: r, ry: r * 0.13, class: "ring" }, s);
    el("path", { d: "M1040 1000C1020 940 990 920 950 930M1410 1000C1440 950 1470 930 1510 936", class: "rootline" }, s);
    // 5. forest floor: leaf litter, and the red leaf that falls and stays outside
    s = setSvg("5");
    el("path", { d: "M-20 880C400 860 900 900 1620 870V1020H-20Z", class: "ground" }, s);
    seed = 77; for (let i = 0; i < 60; i++) el("path", { d: "M0 0C-5-5-5-14 0-20C5-14 5-5 0 0Z", transform: `translate(${f1(R(0, 1600))} ${f1(R(880, 1000))}) rotate(${f1(R(0, 360))}) scale(${f1(R(1, 2))})`, class: "litter" }, s);
    el("path", { id: "redLeaf", d: "M0 0C-14-14-14-40 0-58C14-40 14-14 0 0Z", class: "red-leaf", transform: "translate(1180 120)" }, s);
    // 6. waterfall clearing: a bright sheet of falling water between two cliffs, a pool, rising spray and mist
    s = setSvg("6");
    const wd = el("defs", {}, s);
    const wg = el("linearGradient", { id: "fallG", x1: 0, y1: 0, x2: 1, y2: 0 }, wd);
    [[0, "#cfe6dc", 0.35], [0.25, "#ffffff", 0.95], [0.6, "#e8f6ef", 0.85], [1, "#bcd8cc", 0.3]].forEach(([o, c, op]) => el("stop", { offset: o, "stop-color": c, "stop-opacity": op }, wg));
    el("path", { d: "M940 -20H1240C1200 200 1230 420 1180 640C1160 760 1180 860 1150 1020H940Z", class: "cliff" }, s);
    el("path", { d: "M1560 -20H1640V1020H1500C1530 840 1480 600 1520 380S1520 120 1560 -20Z", class: "cliff" }, s);
    el("path", { d: "M1240 -20H1560C1530 120 1540 300 1510 420C1490 520 1500 700 1490 860H1180C1170 700 1200 520 1210 380C1225 220 1210 120 1240 -20Z", fill: "url(#fallG)", class: "sheet" }, s);
    const fall = el("g", { class: "fall" }, s);
    for (let i = 0; i < 34; i++) el("path", { d: `M${f1(1235 + i * 8.5 + R(-3, 3))} -20C${f1(1230 + i * 8.5)} 300 ${f1(1220 + i * 8)} 600 ${f1(1200 + i * 8.6)} 870`, class: "fall-line", style: `animation-delay:${f1(R(0, 1.2))}s` }, fall);
    el("ellipse", { cx: 1340, cy: 920, rx: 420, ry: 80, class: "pool" }, s);
    for (let i = 0; i < 10; i++) el("path", { d: `M${f1(R(1000, 1650))} ${f1(R(900, 980))}h${f1(R(40, 110))}`, class: "shimmer", style: `animation-delay:${f1(R(0, 4))}s` }, s);
    el("ellipse", { cx: 1345, cy: 860, rx: 260, ry: 90, class: "spray" }, s);
    el("ellipse", { cx: 1345, cy: 790, rx: 200, ry: 120, class: "spray soft" }, s);
    // 7. sunrise: the sun breaking through the canopy, golden rays, birds lifting off
    s = setSvg("7");
    const sd = el("defs", {}, s), sg = el("radialGradient", { id: "sunG" }, sd);
    [[0, "#fff8e0", 1], [0.25, "#ffd88a", 0.9], [0.6, "#f6a94d", 0.35], [1, "#f6a94d", 0]].forEach(([o, c, op]) => el("stop", { offset: o, "stop-color": c, "stop-opacity": op }, sg));
    el("circle", { cx: 800, cy: 260, r: 420, fill: "url(#sunG)", class: "sun" }, s);
    const sr = el("g", { class: "sunrays" }, s);
    for (let i = 0; i < 14; i++) { const a = -Math.PI * 0.05 + (i / 13) * Math.PI * 1.1; el("path", { d: `M800 260L${f1(800 + Math.cos(a) * 1400)} ${f1(260 + Math.sin(a) * 1400 - 60)}L${f1(800 + Math.cos(a + 0.05) * 1400)} ${f1(260 + Math.sin(a + 0.05) * 1400)}Z`, class: "sunray", style: `animation-delay:${f1(-i * 0.7)}s` }, sr); }
    for (let i = 0; i < 9; i++) el("path", { d: `M${f1(R(600, 1100))} ${f1(R(420, 560))}q11-11 22 0q11-11 22 0`, class: "bird lift", style: `animation-delay:${f1(R(0, 3))}s` }, s);
  }

  // ------------------------------------------------------------------ animals: natural proportions, colour, soft rim light,
  // idle motion on inner groups (tails, ears, trunks, heads) so they stay alive when you stop scrolling
  const animals = {};
  const part = (g, d, cls = "body") => { el("path", { d, class: cls }, g); el("path", { d, class: "rim" }, g); };
  const leg = (g, x, y, h, w, cls = "body") => {
    const lg = el("g", { class: "leg", transform: `translate(${x} ${y})`, "data-x": x, "data-y": y }, g);
    part(lg, `M${-w / 2} 0C${-w / 2} ${h * 0.4} ${-w * 0.45} ${h * 0.8} ${-w * 0.55} ${h}H${w * 0.55}C${w * 0.45} ${h * 0.8} ${w / 2} ${h * 0.4} ${w / 2} 0Z`, cls);
    return lg;
  };
  const idle = (parent, cls) => el("g", { class: "idle " + cls }, parent);
  // a big cat (tiger or leopard), facing right, feet on y=0
  const bigCat = (parent, kind) => {
    const g = el("g", { class: "animal " + kind }, parent);
    const paw = (lg, w) => el("ellipse", { cx: 3, cy: 0, rx: w * 0.75, ry: w * 0.32, class: "body paw" }, lg);
    const catLeg = (x, y, h, w, cls) => {
      const lg = el("g", { class: "leg", transform: `translate(${x} ${y})`, "data-x": x, "data-y": y }, g);
      const d = `M${-w * 0.7} 0C${-w * 0.8} ${h * 0.35} ${-w * 0.35} ${h * 0.55} ${-w * 0.38} ${h * 0.92}L${w * 0.42} ${h * 0.92}C${w * 0.38} ${h * 0.55} ${w * 0.75} ${h * 0.3} ${w * 0.6} 0Z`;
      el("path", { d, class: cls }, lg); el("path", { d, class: "rim" }, lg);
      el("g", { transform: `translate(0 ${h * 0.92})` }, lg).appendChild(paw(lg, w));
      return lg;
    };
    const legs = [catLeg(-52, -48, 48, 22, "body"), catLeg(54, -50, 50, 22, "body"), catLeg(-34, -46, 46, 19, "body dim"), catLeg(70, -48, 48, 19, "body dim")];
    const tail = idle(g, "tail-swing", -80, -60);
    el("path", { d: "M-80-62C-122-66-146-48-142-14C-140 2-128 6-124-8", class: "tail" }, tail);
    const torso = idle(g, "breathe", 0, -40);
    part(torso, "M-86-56C-94-84-64-100-24-96C2-106 44-106 70-96C92-88 102-72 96-58C90-46 74-44 62-46C30-38-28-36-60-42C-76-44-84-48-86-56Z");
    el("path", { d: "M-60-44C-28-36 30-36 64-46", class: "belly" }, torso);
    const head = idle(g, "head-bob", 86, -70);
    part(head, "M78-82C84-106 118-116 138-98C150-88 150-68 136-60C122-52 98-54 84-62C78-68 76-76 78-82Z");
    part(head, "M128-74C140-74 150-68 150-62C148-56 138-54 130-58Z", "body muzzle");
    el("path", { d: "M92-104l3-12 9 8M114-108l7-10 6 12", class: "ears" }, head);
    el("circle", { cx: 126, cy: -86, r: 3, class: "eyelit" }, head);
    seed = kind === "tiger" ? 97 : 88;
    if (kind === "tiger") {
      for (let i = 0; i < 12; i++) { const x = -74 + i * 13.5 + R(-3, 3), top = -96 + Math.abs(i - 6) * 1.2, len = R(18, 30); el("path", { d: `M${f1(x)} ${f1(top)}C${f1(x - 7)} ${f1(top + len * 0.4)} ${f1(x + 5)} ${f1(top + len * 0.7)} ${f1(x - 2)} ${f1(top + len)}`, class: "stripe" }, torso); }
      for (let i = 0; i < 4; i++) el("path", { d: `M${100 + i * 8} -98C${96 + i * 8} -90 ${102 + i * 8} -84 ${98 + i * 8} -78`, class: "stripe thin" }, head);
      for (let i = 0; i < 5; i++) el("path", { d: `M${-96 - i * 9} -60c-4 6 2 10-2 16`, class: "stripe thin" }, tail);
    } else {
      for (let i = 0; i < 26; i++) el("circle", { cx: f1(R(-70, 80)), cy: f1(R(-84, -50)), r: f1(R(2, 3.6)), class: "rosette" }, torso);
    }
    return { g, legs };
  };
  // a Bengal tiger, drawn with proper anatomy: shoulder hump, deep chest, tucked belly, jointed legs, big paws,
  // white cheek ruff and muzzle, round ears with white spots, tapered wedge stripes clipped to the body, ringed tail
  let tigerN = 0;
  const tigerArt = (parent) => {
    const id = "tg" + (++tigerN);
    const svgRoot = parent.ownerSVGElement || parent;
    let defs = svgRoot.querySelector("defs"); if (!defs) defs = el("defs", {}, svgRoot);
    const grad = el("linearGradient", { id: id + "c", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el("stop", { offset: 0, "stop-color": "#b8541a" }, grad); el("stop", { offset: 0.45, "stop-color": "#e8862f" }, grad); el("stop", { offset: 0.8, "stop-color": "#f0a654" }, grad);
    const g = el("g", { class: "animal tiger real" }, parent);
    const STRIPE = "#1a0f08";
    const tleg = (x, y, d, back) => {
      const lg = el("g", { class: "leg", transform: `translate(${x} ${y})`, "data-x": x, "data-y": y }, g);
      el("path", { d, fill: back ? "#b9601f" : `url(#${id}c)`, class: "tl" }, lg);
      el("path", { d, class: "rim" }, lg);
      return lg;
    };
    const FRONT = "M-13 0C-15 16-10 30-11 44C-12 52-13 58-12 62C-14 64-16 66-14 68C-8 70 6 70 16 68C20 66 18 63 12 62C11 56 11 50 11 44C13 30 15 14 13 0Z";
    const HIND = "M-22 0C-28 18-16 30-8 38C-6 46-10 54-11 62C-14 64-16 66-14 68C-8 70 6 70 15 68C19 66 17 63 11 62C10 54 10 46 9 40C17 28 22 12 18 0Z";
    const legs = [tleg(-80, -58, HIND, true), tleg(76, -60, FRONT, true), tleg(-62, -60, HIND), tleg(90, -60, FRONT)];
    legs.forEach((lg) => { for (let k = 0; k < 3; k++) el("path", { d: `M${-8 + k * 3} ${14 + k * 12}c6 2 10 2 14 0`, fill: "none", stroke: STRIPE, "stroke-width": 3.2, "stroke-linecap": "round" }, lg); });
    const tail = idle(g, "tail-swing", -112, -78);
    const TD = "M-114-78C-150-74-170-56-168-30C-167-18-160-10-152-14";
    el("path", { d: TD, fill: "none", stroke: "#e07f2c", "stroke-width": 11, "stroke-linecap": "round" }, tail);
    el("path", { d: TD, fill: "none", stroke: STRIPE, "stroke-width": 11.5, "stroke-dasharray": "5 11", "stroke-dashoffset": 4 }, tail);
    el("circle", { cx: -152, cy: -14, r: 6.2, fill: STRIPE }, tail);
    const torso = idle(g, "breathe", 0, -50);
    const BODY = "M-120-72C-114-98-84-106-44-101C-10-97 26-104 56-113C78-119 98-112 106-98L110-84C112-68 104-52 92-46C72-39 42-37 12-40C-18-42-50-39-82-44C-104-47-120-54-120-72Z";
    const clip = el("clipPath", { id: id + "k" }, defs); el("path", { d: BODY }, clip);
    el("path", { d: BODY, fill: `url(#${id}c)` }, torso);
    const inner = el("g", { "clip-path": `url(#${id}k)` }, torso);
    el("path", { d: "M-100-46C-60-36 20-34 96-48L96-34L-100-34Z", fill: "#f6e6c8" }, inner);   // cream belly
    seed = 97;
    for (let i = 0; i < 15; i++) {  // tapered wedge stripes, some doubled, falling from the spine
      const x = -112 + i * 14 + R(-3, 3), top = -114, len = R(34, 58), w = R(3.5, 6.5), lean = R(-10, 2);
      el("path", { d: `M${f1(x - w)} ${top}C${f1(x - w + lean)} ${f1(top + len * 0.5)} ${f1(x + lean * 1.4)} ${f1(top + len * 0.8)} ${f1(x + lean * 1.6)} ${f1(top + len)}C${f1(x + lean + 1)} ${f1(top + len * 0.6)} ${f1(x + w * 0.6 + lean)} ${f1(top + len * 0.35)} ${f1(x + w)} ${top}Z`, fill: STRIPE }, inner);
      if (i % 3 === 1) el("path", { d: `M${f1(x + 7)} ${f1(top + 6)}c${f1(lean * 0.4)} 10 ${f1(lean * 0.7 + 2)} 18 ${f1(lean)} ${f1(len * 0.55)}`, fill: "none", stroke: STRIPE, "stroke-width": 2.6, "stroke-linecap": "round" }, inner);
    }
    for (let i = 0; i < 8; i++) { const x = -96 + i * 22 + R(-4, 4), len = R(10, 18);  // short flank stripes rising from the belly
      el("path", { d: `M${f1(x - 3)} -38C${f1(x - 4)} ${f1(-38 - len * 0.6)} ${f1(x + 2)} ${f1(-38 - len)} ${f1(x + 3)} ${f1(-40 - len)}C${f1(x + 3)} ${f1(-40 - len * 0.5)} ${f1(x + 4)} -40 ${f1(x + 4)} -36Z`, fill: STRIPE }, inner); }
    el("path", { d: "M-120-74C-122-62-118-52-108-47", fill: "none", stroke: STRIPE, "stroke-width": 4, "stroke-linecap": "round" }, inner);
    el("path", { d: BODY, class: "rim" }, torso);
    const head = idle(g, "head-bob", 104, -96);
    const HEAD = "M102-110C106-128 128-138 150-131C165-126 174-112 175-99C179-95 181-88 177-83C171-76 160-73 151-75C138-70 120-73 110-83C101-91 98-102 102-110Z";
    el("circle", { cx: 116, cy: -129, r: 8.5, fill: "#c86a24" }, head); el("circle", { cx: 116, cy: -129, r: 4, fill: "#f8eedc" }, head);   // ears with white spots
    el("circle", { cx: 134, cy: -135, r: 7.5, fill: "#c86a24" }, head); el("circle", { cx: 134, cy: -135, r: 3.5, fill: "#f8eedc" }, head);
    el("path", { d: HEAD, fill: `url(#${id}c)` }, head);
    el("path", { d: "M112-96C118-82 136-76 152-79C142-86 132-92 127-103C122-100 116-99 112-96Z", fill: "#f8eedc" }, head);   // cheek ruff
    el("path", { d: "M154-95C166-98 176-91 177-84C172-77 160-76 152-80C150-86 151-91 154-95Z", fill: "#f8eedc" }, head);      // muzzle
    el("path", { d: "M141-114C148-118 156-117 160-112", fill: "none", stroke: "#f8eedc", "stroke-width": 3.4, "stroke-linecap": "round" }, head);  // brow
    el("path", { d: "M171-92l7 1.5-3.6 4.2Z", fill: "#3b1d14" }, head);  // nose
    el("ellipse", { cx: 152, cy: -106, rx: 3.6, ry: 2.4, class: "eyelit" }, head);
    el("circle", { cx: 152.6, cy: -106, r: 1.2, fill: "#1a0f08" }, head);
    for (const d of ["M122-124c4 6 4 12 1 17", "M130-127c3 7 3 13 0 18", "M138-128c2 6 2 11 0 15", "M114-104c6 2 10 6 12 11", "M118-112c6 1 11 5 13 9", "M160-102c3 3 4 7 3 11"])
      el("path", { d, fill: "none", stroke: STRIPE, "stroke-width": 3, "stroke-linecap": "round" }, head);
    el("path", { d: "M164-82c8-2 16-2 24 1M164-80c8 1 15 4 21 8", fill: "none", stroke: "#fffaf0", "stroke-width": 0.9, opacity: 0.8 }, head);  // whiskers
    el("path", { d: HEAD, class: "rim" }, head);
    return { g, legs };
  };
  const elephant = (parent, scale, cls = "") => {
    const g = el("g", { class: "animal elephant " + cls }, parent), inner = el("g", { transform: `scale(${scale})` }, g);
    const legs = [leg(inner, -52, -78, 78, 30), leg(inner, 50, -78, 78, 30), leg(inner, -30, -74, 74, 28, "body dim"), leg(inner, 70, -74, 74, 28, "body dim")];
    const tail = idle(inner, "tail-swing slow", -88, -128);
    el("path", { d: "M-88-128C-100-120-104-100-100-80", class: "tail" }, tail);
    part(inner, "M-88-110C-96-160-50-196 10-196C70-196 104-170 110-130C114-100 104-80 86-72H-74C-90-80-86-96-88-110Z");
    const trunk = idle(inner, "trunk-sway", 130, -120);
    part(trunk, "M96-176C124-190 158-176 160-146C162-126 154-112 146-100C148-80 150-50 156-30C160-18 150-12 144-24C136-44 132-70 126-88C116-86 104-96 98-110Z");
    el("path", { d: "M138-104C150-98 160-100 166-110", class: "tusk" }, trunk);
    const ear = idle(inner, "ear-flap", 90, -150);
    part(ear, "M88-170C70-176 56-150 62-124C68-104 86-100 100-112C104-140 100-162 88-170Z", "ear");
    return { g, legs };
  };
  const peacock = (parent) => {
    const g = el("g", { class: "animal peacock" }, parent);
    const fan = el("g", { class: "fan" }, el("g", { transform: "translate(-6 -64)" }, g));
    for (let i = 0; i < 31; i++) {
      const a = -Math.PI * 0.97 + (i / 30) * Math.PI * 0.94, L = 170 + (i % 2) * 14;
      const x = Math.cos(a) * L, y = Math.sin(a) * L;
      el("path", { d: `M0 0Q${f1(x * 0.5 + 6)} ${f1(y * 0.5)} ${f1(x)} ${f1(y)}`, class: "quill" }, fan);
      el("ellipse", { cx: f1(x), cy: f1(y), rx: 11, ry: 15, transform: `rotate(${f1(a * 57.3 + 90)} ${f1(x)} ${f1(y)})`, class: "eye-outer" }, fan);
      el("ellipse", { cx: f1(x), cy: f1(y), rx: 7, ry: 10, transform: `rotate(${f1(a * 57.3 + 90)} ${f1(x)} ${f1(y)})`, class: "eye-ring" }, fan);
      el("circle", { cx: f1(x), cy: f1(y), r: 4, class: "eye-inner" }, fan);
    }
    part(g, "M-10-40C-170-40-230-22-250-6C-190-14-90-16-12-22Z", "train");
    leg(g, 0, -30, 30, 4, "thin"); leg(g, 14, -30, 30, 4, "thin");
    part(g, "M-26-40C-30-70 0-84 22-74C32-70 34-56 30-44C20-30-10-28-26-40Z", "plume");
    const head = idle(g, "head-bob", 30, -76);
    part(head, "M18-70C22-96 24-118 34-130C42-138 52-132 50-122C46-110 40-96 34-72Z", "plume");
    el("path", { d: "M50-124l12 4-12 3", class: "beak" }, head);
    for (let i = 0; i < 3; i++) el("circle", { cx: 36 + i * 4, cy: -142 - i * 2, r: 2.6, class: "crest" }, head);
    return { g, fan };
  };
  const parrot = (parent) => {
    const g = el("g", { class: "animal parrot" }, parent);
    part(g, "M-30 0C-20-18 10-24 30-12C40-6 40 6 28 10C10 16-14 14-30 0Z", "green");
    el("path", { d: "M-28 2L-90 26L-88 16L-30-4Z", class: "green tailp" }, g);
    el("path", { d: "M30-10C40-12 46-4 40 2C38-4 34-6 30-6Z", class: "beak-red" }, g);
    el("circle", { cx: 26, cy: -8, r: 2, class: "eyelit" }, g);
    const wing = el("g", { class: "wing" }, g);
    el("path", { d: "M-4-6C-24-46 12-68 28-58C12-44 6-24 6-6Z", class: "green dark" }, wing);
    return { g, wing };
  };
  const deer = (parent) => {
    const g = el("g", { class: "animal deer" }, parent);
    const legs = [leg(g, -26, -50, 50, 6), leg(g, 24, -50, 50, 6), leg(g, -16, -48, 48, 5, "body dim"), leg(g, 32, -48, 48, 5, "body dim")];
    part(g, "M-40-52C-44-70-20-78 10-76C34-74 44-66 42-54C40-46 30-44 20-46H-30C-38-46-40-48-40-52Z");
    const head = idle(g, "head-bob slow", 40, -70);
    part(head, "M30-70C34-90 40-104 52-108C60-110 66-104 62-98C56-92 50-84 44-66Z");
    el("path", { d: "M50-108C46-124 40-130 34-134M50-108C52-124 58-132 66-136M44-118L36-122M54-122L62-124", class: "antler" }, head);
    return { g, legs };
  };
  const fauna = $("#fauna");
  if (fauna) {
    const svg = el("svg", { viewBox: "0 0 1600 1000", preserveAspectRatio: "xMidYMid slice" }, fauna);
    animals.deer = deer(svg); animals.deer.g.classList.add("far-animal");
    animals.tiger = tigerArt(svg);
    animals.elephant = elephant(svg, 1); animals.calf = elephant(svg, 0.55, "calf");
    animals.peacock = peacock(svg);
    animals.leopard = bigCat(svg, "leopard");
    animals.parrot = parrot(svg);
    // dew drops that fall from the canopy as you walk
    animals.drops = Array.from({ length: 6 }, (_, i) => el("ellipse", { rx: 2.2, ry: 3.4, class: "drop", "data-i": i }, svg));
  }
  // the hero gets its own tiger, prowling between the banyan roots on the side away from the text
  const heroF = $("#heroFauna");
  if (heroF) { animals.heroTiger = tigerArt(heroF); animals.heroTiger.g.style.opacity = "1"; }

  // ------------------------------------------------------------------ the parrot in the canopy panel, waveforms, stamp, calendar
  const tota = $("#tota");
  if (tota) {
    el("path", { d: "M20 150C60 140 160 140 200 150", class: "perch" }, tota);
    const b = el("g", { class: "tota-body" }, el("g", { transform: "translate(110 120)" }, tota));  // the bob lives on the inner group
    el("path", { d: "M-34 30C-40-10-20-56 10-62C34-66 50-46 44-20C40 4 20 30-34 30Z", class: "green" }, b);
    el("path", { d: "M-30 26L-60 90L-48 88L-20 30Z", class: "green dark" }, b);
    el("path", { d: "M-20-8C-30-30-6-48 14-40C-2-30-6-10-6 8Z", class: "green dark" }, b);
    el("path", { d: "M36-50C52-52 60-38 50-28C48-36 42-40 34-40Z", class: "beak-red" }, b);
    el("circle", { cx: 22, cy: -46, r: 4, class: "eye" }, b);
    el("path", { d: "M14-34C24-30 32-32 40-38", class: "collar" }, b);
    const say = el("g", { class: "say", transform: "translate(170 52)" }, tota);
    for (let i = 0; i < 3; i++) el("path", { d: `M${i * 9} ${-12 - i * 6}a${14 + i * 9} ${14 + i * 9} 0 0 1 0 ${24 + i * 12}`, class: "say-arc", style: `animation-delay:${i * 0.15}s` }, say);
  }
  const wave = (path, amp, freq, phase, w = 520, mid = 60) => {
    let d = `M0 ${mid}`;
    for (let x = 0; x <= w; x += 6) {
      const env = Math.sin((Math.PI * x) / w);
      d += ` L${x} ${f1(mid + Math.sin(x * freq + phase) * amp * env * (0.6 + 0.4 * Math.sin(x * 0.11 + phase * 2)))}`;
    }
    path.setAttribute("d", d);
  };
  document.querySelectorAll(".wave-pair .w1").forEach((p) => wave(p, 34, 0.09, 0));
  document.querySelectorAll(".wave-pair .w2").forEach((p) => wave(p, 30, 0.07, 1.7));
  document.querySelectorAll(".stamp .sw1").forEach((p) => wave(p, 16, 0.1, 0.3, 300, 30));
  document.querySelectorAll(".stamp .sw2").forEach((p) => wave(p, 14, 0.08, 2.1, 300, 30));
  const cal = $("#cal");
  if (cal) {
    ["S", "M", "T", "W", "T", "F", "S"].forEach((d) => { const h = document.createElement("span"); h.className = "d head"; h.textContent = d; cal.appendChild(h); });
    const leaves = [5, 12, 18, 24], disputed = 14;  // March 2026 starts on a Sunday
    for (let day = 1; day <= 31; day++) {
      const c = document.createElement("span");
      c.className = "d" + ((day - 1) % 7 === 0 ? " off" : "") + (leaves.includes(day) ? " lv" : "") + (day === disputed ? " dp" : "");
      c.textContent = day;
      cal.appendChild(c);
    }
  }

  window.__art = { animals, wave };
})();

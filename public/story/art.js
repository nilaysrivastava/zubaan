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

  // a banyan: a fluted trunk that splits into limbs, a broad low crown, and curtains of aerial roots, some thick
  // enough to have become pillar trunks of their own
  const banyan = (g, x, s, cls = "") => {
    const b = el("g", { class: "banyan " + cls, transform: `translate(${x} 1000) scale(${s})` }, g);
    for (let i = 0; i < 9; i++) el("ellipse", { cx: f1(R(-330, 330)), cy: f1(R(-640, -560)), rx: f1(R(120, 210)), ry: f1(R(60, 100)), class: "crown back" }, b);
    el("path", { d: "M-70 0C-60-120-50-260-60-360C-120-420-220-450-320-470L-310-490C-210-480-110-450-40-410C-30-470-40-540-70-600H70C40-540 30-470 40-410C110-450 210-480 310-490L320-470C220-450 120-420 60-360C50-260 60-120 70 0Z", class: "bark" }, b);
    el("path", { d: "M-30 0C-26-120-24-260-30-380M18 0C20-140 22-260 16-390", class: "flute" }, b);
    for (const px of [-250, -170, 190, 270]) el("path", { d: `M${px - 9} 0C${px - 7}-160 ${px - 8}-320 ${px - 6}-470H${px + 6}C${px + 8}-320 ${px + 7}-160 ${px + 9} 0Z`, class: "bark pillar" }, b);
    seed = Math.round(x) + 7; roots(b, -330, 330, -480, 34, "aerial", 0.75);
    for (let i = 0; i < 12; i++) el("ellipse", { cx: f1(R(-360, 360)), cy: f1(R(-600, -500)), rx: f1(R(90, 170)), ry: f1(R(46, 80)), class: "crown" }, b);
    return b;
  };
  // a tall straight jungle tree for framing the edges, near and dark
  const edgeTree = (g, x, w, cls = "") => {
    el("path", { d: `M${x - w} 1000C${x - w * 0.8} 700 ${x - w * 0.6} 300 ${x - w * 0.5} -20H${x + w * 0.5}C${x + w * 0.6} 300 ${x + w * 0.8} 700 ${x + w} 1000Z`, class: "bark edge " + cls }, g);
    el("path", { d: `M${x - w * 0.5} -20C${x - w * 0.6} 300 ${x - w * 0.8} 700 ${x - w} 1000`, class: "rimline" }, g);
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
    banyan(s, 1380, 0.72, "far");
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
    banyan(s, 1250, 0.85, "far");
    el("path", { d: "M-40 180C200 160 420 210 700 180S1200 130 1640 170L1640 214C1200 184 900 234 700 228S240 214 -40 230Z", class: "branch" }, s);
    el("path", { d: "M-40 180C200 160 420 210 700 180S1200 130 1640 170", class: "rimline" }, s);
    seed = 66; for (let i = 0; i < 8; i++) { const x = R(0, 1600); for (let k = 0; k < 4; k++) frond(s, x, 180, R(90, 150), -Math.PI / 2 + R(-1.2, 1.2), R(-0.6, 0.6), "canopyleaf"); }
    // 4. stump stage under a small arch of leaves
    s = setSvg("4");
    // more forest round the stump: a great banyan behind it, tall dark trunks framing both edges
    edgeTree(s, 250, 26, "far"); edgeTree(s, 980, 22, "far"); banyan(s, 1230, 0.95); banyan(s, 420, 0.6, "far");
    edgeTree(s, 30, 70); edgeTree(s, 150, 38); edgeTree(s, 1575, 76); edgeTree(s, 1480, 36);
    el("path", { d: "M1040 1000C1050 900 1050 840 1030 800H1420C1400 840 1400 900 1410 1000Z", class: "stump" }, s);
    el("ellipse", { cx: 1225, cy: 800, rx: 195, ry: 26, class: "stump-top" }, s);
    for (let r = 40; r < 190; r += 30) el("ellipse", { cx: 1225, cy: 800, rx: r, ry: r * 0.13, class: "ring" }, s);
    el("path", { d: "M1040 1000C1020 940 990 920 950 930M1410 1000C1440 950 1470 930 1510 936", class: "rootline" }, s);
    // 5. forest floor: leaf litter, and the red leaf that falls and stays outside
    s = setSvg("5");
    banyan(s, 1360, 0.8, "far"); edgeTree(s, 40, 60); edgeTree(s, 1570, 64);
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
    // 7. moonrise: the full moon lifting over the canopy, pale beams, night birds crossing it
    s = setSvg("7");
    const sd = el("defs", {}, s), sg = el("radialGradient", { id: "sunG" }, sd);
    [[0, "#fffdf2", 1], [0.16, "#f4f1e2", 1], [0.17, "#dfe8f0", 0.5], [0.45, "#a9c3dc", 0.18], [1, "#a9c3dc", 0]].forEach(([o, c, op]) => el("stop", { offset: o, "stop-color": c, "stop-opacity": op }, sg));
    el("circle", { cx: 1240, cy: 230, r: 520, fill: "url(#sunG)", class: "sun" }, s);
    const sr = el("g", { class: "sunrays" }, s);
    for (let i = 0; i < 14; i++) { const a = -Math.PI * 0.05 + (i / 13) * Math.PI * 1.1; el("path", { d: `M1240 230L${f1(1240 + Math.cos(a) * 1400)} ${f1(230 + Math.sin(a) * 1400 - 60)}L${f1(1240 + Math.cos(a + 0.05) * 1400)} ${f1(230 + Math.sin(a + 0.05) * 1400)}Z`, class: "sunray", style: `animation-delay:${f1(-i * 0.7)}s` }, sr); }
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
  // a Bengal tiger, side view facing right, feet on y=0: one long, low silhouette (deep chest, shoulder blade, tucked
  // waist, heavy haunch) on long legs with big paws, shaded fur with a cream belly, organic tapering stripes that are
  // doubled and broken in places, a long head with brow patch, white muzzle and cheek ruff, amber eye, black-backed ears
  // with white spots, and a long ringed tail with a black tip
  // kind: "tiger", "white" (a white Bengal tiger: cream fur, brown-black stripes, blue eyes) or "lion" (tawny, no stripes,
  // a dark shaggy mane, a tufted tail)
  const CATS = {
    tiger: { fur: ["#93390f", "#c95f1d", "#e8892f", "#f4ae5a"], far: ["#7a300e", "#a94f19", "#c26e30"], head: ["#a4461a", "#df7a2a", "#f2aa58"], ink: "#170c06", eye: "#f1b13a", nose: "#b5654f", tail: ["#c25d1d", "#e5852f"], stripes: true },
    white: { fur: ["#a9a196", "#d3cbbd", "#ebe5d9", "#f7f3ea"], far: ["#8a8278", "#a59c90", "#bcb4a7"], head: ["#c2b9ab", "#e3dccf", "#f5f1e8"], ink: "#2a211b", eye: "#8cc4e6", nose: "#d49a90", tail: ["#c9c1b4", "#ece6da"], stripes: true },
    lion: { fur: ["#9a6a2c", "#c39048", "#d9ac66", "#e9cf98"], far: ["#80561f", "#a07337", "#b98f52"], head: ["#b07c3c", "#d4a15a", "#e7c78c"], ink: "#3a2412", eye: "#e2a63a", nose: "#9c5a48", tail: ["#b1803e", "#d6a660"], stripes: false, mane: true },
  };
  CATS.lioness = { ...CATS.lion, mane: false };
  let tigerN = 0;
  const bigCatArt = (parent, kind = "tiger") => {
    const P = CATS[kind];
    const id = "tg" + (++tigerN);
    const svgRoot = parent.ownerSVGElement || parent;
    let defs = svgRoot.querySelector("defs"); if (!defs) defs = el("defs", {}, svgRoot);
    const grad = (tag, name, stops, at = {}) => { const gr = el(tag, { id: id + name, ...at }, defs); stops.forEach(([o, c, op = 1]) => el("stop", { offset: o, "stop-color": c, "stop-opacity": op }, gr)); return `url(#${id + name})`; };
    const V = { x1: 0, y1: 0, x2: 0, y2: 1 };
    const FUR = grad("linearGradient", "f", [[0, P.fur[0]], [0.22, P.fur[1]], [0.55, P.fur[2]], [1, P.fur[3]]], V);
    const FURF = grad("linearGradient", "b", [[0, P.far[0]], [0.6, P.far[1]], [1, P.far[2]]], V);
    const HEADF = grad("linearGradient", "h", [[0, P.head[0]], [0.5, P.head[1]], [1, P.head[2]]], V);
    const SHINE = grad("radialGradient", "s", [[0, "#ffd9a0", 0.32], [1, "#ffd9a0", 0]]);
    const CREAM = "#fbf1df", INK = P.ink, EDGE = kind === "white" ? "#6b6258" : "#4a1f0b", STR = P.stripes;
    const g = el("g", { class: `animal ${kind === "lion" ? "lion" : "tiger"} real ${kind}` }, parent);
    el("ellipse", { cx: -10, cy: 2, rx: 170, ry: 8, fill: "#000", opacity: 0.25 }, g);   // contact shadow
    const strk = (p, d, w, c = INK, op = 1) => el("path", { d, fill: "none", stroke: c, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: op }, p);
    // a stripe: a brush stroke from (x0,y0) to (x1,y1) bowed through (cx,cy), w wide at the start (both: tapered at both ends)
    const stripe = (p, [x0, y0, cx, cy, x1, y1, w], both = false) => {
      w *= 0.82; const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, s = both ? 0.15 : 1;
      el("path", { d: `M${f1(x0 + nx * w * s)} ${f1(y0 + ny * w * s)}Q${f1(cx + nx * w)} ${f1(cy + ny * w)} ${f1(x1)} ${f1(y1)}Q${f1(cx - nx * w)} ${f1(cy - ny * w)} ${f1(x0 - nx * w * s)} ${f1(y0 - ny * w * s)}Z`, fill: INK }, p);
    };
    // legs swing about their tops (story.js); the far pair is in shade
    const FRONT = "M-20 0C-25 18-22 34-16 48C-12 60-12 74-12 84C-13 88-17 92-16 96C-15 99-9 100 4 100C16 100 24 99 25 96C26 93 21 90 13 88C12 76 12 60 14 46C16 30 18 14 16 0Z";
    const HIND = "M-20 0C-26 20-30 44-30 60C-30 66-28 70-24 74C-20 82-18 89-18 94C-19 98-14 100-6 100H12C21 100 23 96 16 93C11 88 6 80 4 70C2 60 8 40 14 24C18 12 18 4 16 0Z";
    const tleg = (x, y, front, far) => {
      const d = front ? FRONT : HIND;
      const lg = el("g", { class: "leg", transform: `translate(${x} ${y})`, "data-x": x, "data-y": y }, g);
      el("path", { d, fill: far ? FURF : FUR, stroke: EDGE, "stroke-width": 1.2, "stroke-opacity": 0.6 }, lg);
      const st = far ? "#2a1307" : INK;
      if (STR) {
      if (front) { [[50, 9], [60, 8], [70, 7]].forEach(([yy, w]) => strk(lg, `M14 ${yy}c-4 2-${w} 3-${w + 5} 2`, 2.6, st)); }
      else { [[76, 8], [84, 7]].forEach(([yy, w]) => strk(lg, `M8 ${yy}c-4 1-${w} 2-${w + 4} 1`, 2.4, st)); } }
      if (!far) {
        strk(lg, front ? "M-15 50C-12 62-12 74-12 86" : "M-26 64C-24 72-20 80-18 90", 4.5, CREAM, 0.9);   // pale back of the leg
        el("path", { d: "M-15 96C-9 99 14 99 24 96", fill: "none", stroke: "#f6dfb8", "stroke-width": 2.2, opacity: 0.7 }, lg);   // paw
        strk(lg, "M2 99v-4M10 99v-4", 1.2, "#7a3a14", 0.7);   // toes
      }
      return lg;
    };
    const legs = [tleg(-104, -100, false, true), tleg(60, -100, true, true), tleg(-122, -100, false), tleg(82, -100, true)];
    // tail: a long curve that lifts at the tip, black rings that get closer toward the black tip
    const tail = idle(g, "tail-swing", -152, -116);
    const TD = "M-150-116C-180-112-200-92-202-60C-203-38-196-22-182-16";
    strk(tail, TD, P.mane ? 9 : 13, P.tail[0]); strk(tail, TD, P.mane ? 6 : 9, P.tail[1]);
    if (STR) { const rings = strk(tail, TD, 13.5); rings.setAttribute("stroke-linecap", "butt"); rings.setAttribute("stroke-dasharray", "0 26 4 14 5 13 5 11 6 10 6 9 7 8 300");
      strk(tail, "M-194-26C-191-21-187-18-182-16", 12.5); }
    else el("ellipse", { cx: -182, cy: -16, rx: 9, ry: 7, fill: "#4a2a12" }, tail);   // the lion's tail tuft
    // torso
    const torso = idle(g, "breathe", 0, -62);
    const BODY = "M-152-116C-148-130-128-136-106-131C-76-125-44-120-14-121C14-122 40-138 70-140C92-141 110-132 122-122L134-100C130-86 120-74 106-66C94-60 72-60 50-62C22-64-8-68-36-73C-58-76-76-80-90-78C-104-72-118-62-134-62C-152-64-164-82-164-96C-164-106-160-112-152-116Z";
    const clip = el("clipPath", { id: id + "k" }, defs); el("path", { d: BODY }, clip);
    el("path", { d: BODY, fill: FUR }, torso);
    const inner = el("g", { "clip-path": `url(#${id}k)` }, torso);
    el("ellipse", { cx: 72, cy: -108, rx: 40, ry: 26, fill: SHINE }, inner);     // shoulder
    el("ellipse", { cx: -128, cy: -104, rx: 36, ry: 28, fill: SHINE }, inner);   // haunch
    strk(inner, "M-156-126C-100-134-30-126-6-128C30-130 56-142 130-128", 12, "#6e290b", 0.5);   // darker along the spine
    // cream underside, chest to inner thigh, with a soft orange seam
    const BELLY = "M134-96C128-84 116-74 102-70C88-66 68-67 48-68C18-69-12-71-40-75C-62-77-80-81-96-80L-110-60L140-60Z";
    el("path", { d: BELLY, fill: CREAM }, inner);
    strk(inner, "M134-96C128-84 116-74 102-70C88-66 68-67 48-68C18-69-12-71-40-75C-62-77-80-81-96-80", 4, "#e6a058", 0.6);
    el("rect", { x: -170, y: -70, width: 320, height: 12, fill: "#3a1606", opacity: 0.12 }, inner);
    if (STR) {
    // stripes over the ribs and flank: from the spine, leaning a little back, some doubled, some broken
    [[-86, -128, -90, -110, -94, -88, 4], [-76, -126, -78, -112, -80, -98, 3], [-62, -124, -66, -104, -72, -84, 4.5], [-48, -123, -50, -110, -54, -98, 3],
     [-36, -122, -40, -100, -46, -78, 4.5], [-28, -122, -30, -112, -32, -104, 2.6], [-14, -123, -18, -102, -26, -76, 4.5], [0, -124, -2, -110, -6, -96, 3],
     [12, -126, 8, -104, 2, -74, 4.5], [26, -129, 24, -112, 18, -96, 3.2], [40, -133, 36, -114, 30, -92, 4], [54, -136, 52, -120, 48, -106, 3]]
      .forEach((s) => stripe(inner, s));
    // stripes that rise from the belly to meet them, and floating flecks between
    [[-60, -76, -58, -84, -54, -92, 3.6], [-40, -74, -38, -82, -34, -90, 3.4], [-12, -70, -10, -78, -6, -86, 3.6], [16, -68, 18, -76, 22, -84, 3.4], [40, -67, 42, -74, 46, -81, 3]]
      .forEach((s) => stripe(inner, s));
    [[-22, -94, -21, -90, -20, -84, 2.4], [6, -90, 7, -86, 8, -80, 2.4], [-52, -92, -51, -88, -50, -82, 2.2], [30, -86, 31, -82, 32, -76, 2.2]].forEach((s) => stripe(inner, s, true));
    // haunch: stripes that wrap round the thigh like contour lines
    for (const [r, w] of [[16, 3.6], [28, 4.2], [40, 4], [52, 3.4]]) strk(inner, `M${f1(-114 - r * 0.15)} -131C${f1(-116 - r * 1.15)} ${f1(-124 + r * 0.25)} ${f1(-118 - r * 1.05)} ${f1(-104 + r * 0.7)} ${f1(-116 - r * 0.45)} ${f1(-90 + r * 0.55)}`, w);
    strk(inner, "M-158-110C-163-98-163-86-158-76", 3.2); strk(inner, "M-100-76C-106-72-112-68-120-66", 2.6);
    // shoulder: finer, shorter marks
    [[68, -130, 66, -118, 62, -106, 2.8], [86, -124, 82, -112, 80, -100, 2.6], [102, -116, 99, -106, 100, -94, 2.4], [74, -100, 73, -94, 72, -86, 2.2]].forEach((s) => stripe(inner, s));
    }
    el("path", { d: BODY, fill: "none", stroke: EDGE, "stroke-width": 1.4, "stroke-opacity": 0.55 }, torso);
    
    // head: low and long, straight nose bridge, square muzzle
    const head = idle(g, "head-bob", 116, -110);
    const HEAD = "M122-130C130-142 148-146 164-142C176-139 186-130 196-120C201-115 205-110 205-106C205-101 203-98 198-97C196-91 190-87 182-86C170-83 156-82 144-85C132-88 122-96 118-106C116-116 117-124 122-130Z";
    const ear = (x, y, s, far) => {
      el("path", { d: `M${f1(x - 10 * s)} ${f1(y + 7 * s)}C${f1(x - 13 * s)} ${f1(y - 10 * s)} ${f1(x + 2 * s)} ${f1(y - 18 * s)} ${f1(x + 10 * s)} ${f1(y - 9 * s)}C${f1(x + 13 * s)} ${f1(y - 5 * s)} ${f1(x + 12 * s)} ${f1(y + 2 * s)} ${f1(x + 9 * s)} ${f1(y + 6 * s)}Z`, fill: P.mane ? (far ? "#7a4e22" : "#9a6a34") : far ? "#2a160b" : INK }, head);
      if (!P.mane) el("ellipse", { cx: x, cy: y - 4 * s, rx: 3.8 * s, ry: 3 * s, fill: CREAM }, head);
    };
    if (P.mane) {   // a dark, shaggy mane round the neck and the back of the head
      const mane = (r, c) => { let d = ""; for (let i = 0; i <= 30; i++) { const a = -Math.PI + (i / 30) * Math.PI * 2, rr = r * (i % 2 ? 0.84 : 1.08); d += `${i ? "L" : "M"}${f1(146 + Math.cos(a) * rr * 0.95)} ${f1(-106 + Math.sin(a) * rr * 1.05)}`; } el("path", { d: d + "Z", fill: c, "stroke-linejoin": "round", stroke: c, "stroke-width": 6 }, head); };
      mane(58, "#5a3414"); mane(48, "#7d4a1d"); mane(38, "#9a6128");
    }
    ear(150, -142, 0.85, true); ear(134, -138, 1);
    const hclip = el("clipPath", { id: id + "q" }, defs); el("path", { d: HEAD }, hclip);
    el("path", { d: HEAD, fill: HEADF }, head);
    const hi = el("g", { "clip-path": `url(#${id}q)` }, head);
    el("ellipse", { cx: 156, cy: -136, rx: 26, ry: 9, fill: SHINE }, hi);
    // white muzzle and chin, brow patch, white under the eye
    el("path", { d: "M170-116C182-116 196-112 206-106C206-98 201-94 194-93C184-91 172-94 164-100C162-108 165-114 170-116Z", fill: CREAM }, hi);
    el("path", { d: "M160-86C170-86 180-88 188-91C186-85 176-82 164-82Z", fill: "#efe1c9" }, hi);
    el("ellipse", { cx: 169, cy: -134, rx: 9, ry: 3.6, fill: CREAM, transform: "rotate(-12 169 -134)" }, hi);
    // forehead and cheek stripes
    if (STR) { strk(hi, "M150-146C152-138 151-132 148-127", 3.2); strk(hi, "M158-144C160-138 159-134 157-131", 2.6); strk(hi, "M141-143C142-136 140-130 137-125", 3.2);
    strk(hi, "M166-142C170-140 176-138 181-135", 2.2); strk(hi, "M130-128C134-120 135-113 133-106", 3.4); strk(hi, "M121-120C126-114 127-107 125-100", 3.2); }
    // eye: amber almond with a dark rim and the dark line running back
    el("path", { d: "M164-125C168-129 176-129 181-124C176-121 169-120 164-125Z", fill: P.eye, stroke: INK, "stroke-width": 1.8, "stroke-linejoin": "round", class: "eyelit" }, hi);
    el("circle", { cx: 173.5, cy: -124.6, r: 2, fill: INK }, hi); el("circle", { cx: 174.3, cy: -125.5, r: 0.7, fill: "#fff" }, hi);
    strk(hi, "M164-125C158-123 153-119 150-113", 2.4); strk(hi, "M166-118C172-116 178-117 182-120", 1.8, "#fff6e6");
    // nose, lip line, whisker spots
    el("path", { d: "M195-114C200-115 205-112 206-108C205-105 202-104 200-104C198-107 196-111 195-114Z", fill: P.nose }, hi);
    strk(hi, "M204-103C203-98 199-96 193-96C189-96 185-97 182-99", 1.7);
    [[186, -108], [191, -107], [196, -106], [184, -103], [189, -102], [194, -101]].forEach(([x, y]) => el("circle", { cx: x, cy: y, r: 0.9, fill: INK }, hi));
    el("path", { d: HEAD, fill: "none", stroke: EDGE, "stroke-width": 1.4, "stroke-opacity": 0.55 }, head);
    // the fluffy cheek ruff, spilling past the jaw, with its two dark lines
    el("path", { d: "M160-110C148-106 136-104 126-103C121-101 119-98 121-95C118-92 120-89 124-89C123-86 127-84 131-86C133-83 137-83 140-85C143-83 147-83 149-85C154-82 164-84 172-88C172-98 168-106 160-110Z", fill: CREAM }, hi);
    if (STR) { strk(hi, "M156-104C146-102 136-101 127-98", 2.6); strk(hi, "M154-96C147-94 140-93 133-90", 2.2); }
    for (const d of ["M190-106C202-108 216-112 228-118", "M190-104C204-104 218-104 232-106", "M190-102C202-100 216-96 228-92", "M188-100C198-96 208-90 216-84"])
      el("path", { d, fill: "none", stroke: "#fffaf0", "stroke-width": 0.9, opacity: 0.85 }, head);
    
    return { g, legs };
  };

  // a red fox, facing right, feet on y=0: slim body, black socks, pointed black-backed ears, white chin and chest, a big
  // brush of a tail with a white tip
  let foxN = 0;
  const fox = (parent) => {
    const id = "fx" + (++foxN), svgRoot = parent.ownerSVGElement || parent;
    let defs = svgRoot.querySelector("defs"); if (!defs) defs = el("defs", {}, svgRoot);
    const gr = el("linearGradient", { id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    [[0, "#9c3a10"], [0.5, "#d9612a"], [1, "#ee8a45"]].forEach(([o, c]) => el("stop", { offset: o, "stop-color": c }, gr));
    const F = `url(#${id})`, INK = "#1c120c", W = "#fbf3e6";
    const g = el("g", { class: "animal fox real" }, parent);
    el("ellipse", { cx: 0, cy: 1.5, rx: 62, ry: 4, fill: "#000", opacity: 0.25 }, g);
    const fleg = (x, far) => { const lg = el("g", { class: "leg", transform: `translate(${x} -34)`, "data-x": x, "data-y": -34 }, g);
      el("path", { d: "M-5 0C-6 10-4 20-4 28C-5 31-6 33-4 34H6C7 32 4 31 3 29C3 20 4 10 5 0Z", fill: far ? "#7a2e0e" : F }, lg);
      el("path", { d: "M-4 16C-4 22-4 26-4 28C-5 31-6 33-4 34H6C7 32 4 31 3 29C3 24 3 20 3 16Z", fill: INK }, lg); return lg; };
    const legs = [fleg(-30, true), fleg(26, true), fleg(-38), fleg(34)];
    const tail = idle(g, "tail-swing", -44, -40);
    el("path", { d: "M-44-44C-66-50-90-42-100-24C-104-14-98-8-90-10C-80-14-70-24-58-30C-52-33-46-36-44-38Z", fill: F }, tail);
    el("path", { d: "M-100-24C-104-14-98-8-90-10C-92-14-94-20-100-24Z", fill: W }, tail);
    const body = idle(g, "breathe", 0, -34);
    el("path", { d: "M-46-40C-44-52-24-56 0-54C18-53 32-56 42-50L48-40C44-32 32-30 16-31C-4-32-24-30-38-32C-46-34-48-36-46-40Z", fill: F }, body);
    el("path", { d: "M48-40C44-32 32-30 16-31C8-31 2-31-4-32C8-36 30-36 46-44Z", fill: W }, body);
    const head = idle(g, "head-bob", 40, -48);
    el("path", { d: "M46-58L48-78L58-62Z", fill: INK }, head); el("path", { d: "M54-60L60-78L64-58Z", fill: INK }, head);
    el("path", { d: "M49-62L50-72L55-63Z", fill: "#e9b48a" }, head);
    el("path", { d: "M38-54C42-64 56-66 64-60L84-50C86-48 85-46 82-45L66-43C58-39 48-40 42-46Z", fill: F }, head);
    el("path", { d: "M58-50L84-47L82-45L66-43C60-42 54-44 52-48Z", fill: W }, head);
    el("circle", { cx: 84.5, cy: -48.5, r: 2.2, fill: INK }, head);
    el("path", { d: "M60-56C62-58 66-58 68-56C66-55 62-55 60-56Z", fill: "#e8a33a", stroke: INK, "stroke-width": 1, class: "eyelit" }, head);
    return { g, legs };
  };
  const tigerArt = (parent) => bigCatArt(parent, "tiger");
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
    animals.whiteTiger = bigCatArt(svg, "white");
    animals.lion = bigCatArt(svg, "lion"); animals.lioness = bigCatArt(svg, "lioness");
    animals.fox = fox(svg); animals.fox2 = fox(svg);
    animals.elephant2 = elephant(svg, 0.9, "herd"); animals.calf2 = elephant(svg, 0.5, "calf herd");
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

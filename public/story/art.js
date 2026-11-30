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
  // a monstera leaf: heart-ish blade with deep side slits, pointing up from (0,0)
  const monstera = (s) => {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * Math.PI * 2, r = (0.9 + 0.12 * Math.sin(t * 3)) * s;
      pts.push([Math.sin(t) * r * 0.95, -s * 1.05 - Math.cos(t) * r]);
    }
    let d = `M0 0 L${f1(pts[0][0])} ${f1(pts[0][1])}`;
    pts.forEach(([x, y], i) => {
      if (i && i % 3 === 0 && i !== 12 && i < 23) {
        const cx = x * 0.35, cy = -s * 1.05 + (y + s * 1.05) * 0.35;  // a slit toward the midrib
        d += ` L${f1(cx)} ${f1(cy)} L${f1(x)} ${f1(y)}`;
      } else d += ` L${f1(x)} ${f1(y)}`;
    });
    return d + " Z";
  };
  // a palm frond: a curved spine with thin leaflets on both sides
  const frond = (g, x, y, len, ang, droop, cls) => {
    const leaflets = [];
    let px = x, py = y, a = ang;
    const step = len / 18;
    let spine = `M${f1(x)} ${f1(y)}`;
    for (let i = 0; i < 18; i++) {
      a += droop / 18;
      px += Math.cos(a) * step; py += Math.sin(a) * step;
      spine += ` L${f1(px)} ${f1(py)}`;
      const L = len * 0.32 * Math.sin(Math.PI * (i + 1) / 19);
      for (const side of [-1, 1]) {
        const la = a + side * 1.05 + 0.35;
        leaflets.push(`M${f1(px)} ${f1(py)} Q${f1(px + Math.cos(la) * L * 0.6 + side * 3)} ${f1(py + Math.sin(la) * L * 0.6)} ${f1(px + Math.cos(la) * L)} ${f1(py + Math.sin(la) * L + L * 0.25)}`);
      }
    }
    el("path", { d: spine, class: cls + " stroke", "stroke-width": Math.max(1.5, len / 90) }, g);
    el("path", { d: leaflets.join(" "), class: cls + " stroke leaflets", "stroke-width": Math.max(2, len / 55) }, g);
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
      } else if (depth === 2) {   // near: monstera and fronds from the edges, crisp, with rim light
        seed = 303;
        for (const side of [0, 1]) {
          for (let i = 0; i < 4; i++) {
            const x = side ? R(1420, 1640) : R(-40, 180), y = R(80, 960), s = R(70, 130);
            const rot = side ? R(-120, -40) : R(40, 120);
            const lg = el("g", { transform: `translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)})` }, g);
            el("path", { d: monstera(s), class: "near" }, lg);
            el("path", { d: monstera(s), class: "rim" }, lg);
            el("path", { d: `M0 0 L0 ${f1(-s * 2)}`, class: "rib" }, lg);
          }
          for (let i = 0; i < 3; i++) frond(g, side ? 1640 : -40, R(100, 900), R(220, 320), side ? Math.PI + R(-0.4, 0.2) : R(-0.2, 0.4), side ? -0.6 : 0.6, "near");
        }
      } else {                    // nearest: huge soft leaves at the corners, out of focus
        seed = 404;
        for (const [x, y, rot, s] of [[-60, 80, 120, 230], [1660, 140, -125, 260], [-80, 880, 60, 240], [1680, 900, -60, 220]]) {
          const lg = el("g", { transform: `translate(${x} ${y}) rotate(${rot})` }, g);
          el("path", { d: monstera(s), class: "blur" }, lg);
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
    const string = el("path", { d: "M380 236Q800 330 1220 236", class: "toran-string" }, toran);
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
    el("path", { d: "M-40 300C200 280 420 330 700 300S1200 250 1640 290L1640 330C1200 300 900 350 700 344S240 330 -40 346Z", class: "branch" }, s);
    el("path", { d: "M-40 300C200 280 420 330 700 300S1200 250 1640 290", class: "rimline" }, s);
    seed = 66; for (let i = 0; i < 8; i++) { const x = R(0, 1600); for (let k = 0; k < 4; k++) frond(s, x, 300, R(90, 150), -Math.PI / 2 + R(-1.2, 1.2), R(-0.6, 0.6), "canopyleaf"); }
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
    // 6. waterfall clearing: a cliff, falling water, a pool and spray
    s = setSvg("6");
    el("path", { d: "M1180 -20H1640V1020H1120C1160 860 1100 640 1150 420S1140 120 1180 -20Z", class: "cliff" }, s);
    const fall = el("g", { class: "fall" }, s);
    for (let i = 0; i < 18; i++) el("path", { d: `M${f1(1250 + i * 9 + R(-3, 3))} -20V860`, class: "fall-line", style: `animation-delay:${f1(R(0, 1.2))}s` }, fall);
    el("ellipse", { cx: 1330, cy: 900, rx: 320, ry: 70, class: "pool" }, s);
    el("ellipse", { cx: 1330, cy: 860, rx: 160, ry: 60, class: "spray" }, s);
    // 7. sunrise: handled by the sky gradient; a few birds
    s = setSvg("7");
    for (let i = 0; i < 5; i++) el("path", { d: `M${800 + i * 46} ${160 + (i % 2) * 20}q10-10 20 0q10-10 20 0`, class: "bird" }, s);
  }

  // ------------------------------------------------------------------ animals: natural silhouettes with soft rim light
  const fauna = $("#fauna");
  const animals = {};
  if (fauna) {
    const svg = el("svg", { viewBox: "0 0 1600 1000", preserveAspectRatio: "xMidYMid slice" }, fauna);
    const part = (g, d, cls = "body") => { el("path", { d, class: cls }, g); el("path", { d, class: "rim" }, g); };
    const leg = (g, x, y, h, w, cls = "body") => {
      const lg = el("g", { class: "leg", transform: `translate(${x} ${y})`, "data-x": x, "data-y": y }, g);
      part(lg, `M${-w / 2} 0C${-w / 2} ${h * 0.4} ${-w * 0.45} ${h * 0.8} ${-w * 0.55} ${h}H${w * 0.55}C${w * 0.45} ${h * 0.8} ${w / 2} ${h * 0.4} ${w / 2} 0Z`, cls);
      return lg;
    };
    // elephant (facing right), feet on y=0
    const elephant = (scale) => {
      const g = el("g", { class: "animal elephant" }, svg), inner = el("g", { transform: `scale(${scale})` }, g);
      const legs = [leg(inner, -52, -78, 78, 30), leg(inner, 50, -78, 78, 30), leg(inner, -30, -74, 74, 28, "body dim"), leg(inner, 70, -74, 74, 28, "body dim")];
      part(inner, "M-88-110C-96-160-50-196 10-196C70-196 104-170 110-130C114-100 104-80 86-72H-74C-90-80-86-96-88-110Z");
      part(inner, "M96-176C124-190 158-176 160-146C162-126 154-112 146-100C148-80 150-50 156-30C160-18 150-12 144-24C136-44 132-70 126-88C116-86 104-96 98-110Z");
      part(inner, "M88-170C70-176 56-150 62-124C68-104 86-100 100-112C104-140 100-162 88-170Z", "ear");
      el("path", { d: "M138-104C150-98 160-100 166-110", class: "tusk" }, inner);
      el("path", { d: "M-88-128C-100-120-104-100-100-80", class: "tail" }, inner);
      return { g, legs, base: scale };
    };
    animals.elephant = elephant(1);
    animals.calf = elephant(0.55);
    // peacock (facing right) with a folded train and a fan that opens
    {
      const g = el("g", { class: "animal peacock" }, svg);
      const fan = el("g", { class: "fan", transform: "translate(-6 -64)" }, g);
      for (let i = 0; i < 25; i++) {
        const a = -Math.PI * 0.95 + (i / 24) * Math.PI * 0.9, L = 150 + (i % 2) * 12;
        const x = Math.cos(a) * L, y = Math.sin(a) * L;
        el("path", { d: `M0 0L${f1(x)} ${f1(y)}`, class: "quill" }, fan);
        el("ellipse", { cx: f1(x), cy: f1(y), rx: 9, ry: 12, transform: `rotate(${f1(a * 57.3 + 90)} ${f1(x)} ${f1(y)})`, class: "eye-outer" }, fan);
        el("circle", { cx: f1(x), cy: f1(y), r: 4, class: "eye-inner" }, fan);
      }
      part(g, "M-10-40C-170-40-230-22-250-6C-190-14-90-16-12-22Z", "train");
      leg(g, 0, -30, 30, 4, "thin"); leg(g, 14, -30, 30, 4, "thin");
      part(g, "M-26-40C-30-70 0-84 22-74C32-70 34-56 30-44C20-30-10-28-26-40Z", "plume");
      part(g, "M18-70C22-96 24-118 34-130C42-138 52-132 50-122C46-110 40-96 34-72Z", "plume");
      el("path", { d: "M50-124l12 4-12 3", class: "beak" }, g);
      for (let i = 0; i < 3; i++) el("circle", { cx: 36 + i * 4, cy: -142 - i * 2, r: 2.4, class: "crest" }, g);
      animals.peacock = { g, fan };
    }
    // leopard (facing right), low and long, walking a branch
    {
      const g = el("g", { class: "animal leopard" }, svg);
      const legs = [leg(g, -50, -36, 36, 13), leg(g, 44, -36, 36, 13), leg(g, -34, -34, 34, 12, "body dim"), leg(g, 58, -34, 34, 12, "body dim")];
      part(g, "M-70-40C-74-64-40-74 0-72C40-72 70-70 78-56C84-44 74-34 60-34H-60C-70-34-70-36-70-40Z");
      part(g, "M70-62C78-80 104-84 114-70C120-60 116-48 104-46C92-44 80-48 70-50Z");
      el("path", { d: "M84-78l4-8 5 7M98-80l5-8 4 9", class: "ears" }, g);
      el("path", { d: "M-70-54C-110-56-130-40-126-10C-124 4-112 6-110-6", class: "tail" }, g);
      seed = 88; for (let i = 0; i < 22; i++) el("circle", { cx: f1(R(-60, 66)), cy: f1(R(-68, -42)), r: f1(R(1.6, 3.2)), class: "spot" }, g);
      animals.leopard = { g, legs };
    }
    // parrot, the guide: flies ahead between scenes
    {
      const g = el("g", { class: "animal parrot" }, svg);
      part(g, "M-30 0C-20-18 10-24 30-12C40-6 40 6 28 10C10 16-14 14-30 0Z", "green");
      el("path", { d: "M-28 2L-80 22L-78 14L-30-4Z", class: "green tailp" }, g);
      el("path", { d: "M30-10C38-12 44-6 40 0C38-4 34-6 30-6Z", class: "beak-red" }, g);
      const wing = el("g", { class: "wing" }, g);
      el("path", { d: "M-4-6C-20-40 10-60 24-52C10-40 6-22 6-6Z", class: "green dark" }, wing);
      animals.parrot = { g, wing };
    }
    // deer in the far mist
    {
      const g = el("g", { class: "animal deer far-animal" }, svg);
      const legs = [leg(g, -26, -50, 50, 6), leg(g, 24, -50, 50, 6), leg(g, -16, -48, 48, 5, "body dim"), leg(g, 32, -48, 48, 5, "body dim")];
      part(g, "M-40-52C-44-70-20-78 10-76C34-74 44-66 42-54C40-46 30-44 20-46H-30C-38-46-40-48-40-52Z");
      part(g, "M30-70C34-90 40-104 52-108C60-110 66-104 62-98C56-92 50-84 44-66Z");
      el("path", { d: "M50-108C46-124 40-130 34-134M50-108C52-124 58-132 66-136M44-118L36-122M54-122L62-124", class: "antler" }, g);
      animals.deer = { g, legs };
    }
  }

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

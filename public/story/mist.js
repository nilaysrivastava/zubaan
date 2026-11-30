/* Drifting forest mist (WebGL, domain-warped fbm, transparent so the scene's sky shows through), plus fireflies and
   pollen in the light. Half resolution, DPR capped, paused when the tab is hidden. Started lazily after the veil lifts.
   Without WebGL, on phones or with reduced motion, the CSS mist gradients stay as the fallback and none of this runs. */
(() => {
  "use strict";
  const root = document.documentElement;
  if (!root.classList.contains("motion")) return;
  const state = { scene: 0, sceneTo: 0, bright: 0.35, brightTo: 0.35, scroll: 0, rain: 0, rainTo: 0.5, spray: null };
  window.__mist = state;
  const start = () => {
    if (root.classList.contains("lite")) return;
    const forest = document.getElementById("forest");
    // ------------------------------------------------------------ mist shader
    const canvas = document.createElement("canvas");
    canvas.className = "mist-gl";
    const gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: "low-power" });
    let draw = null;
    if (gl) {
      const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
      const fs = `precision mediump float;
uniform vec2 res; uniform float t; uniform float sc; uniform float br;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 r=mat2(.8,-.6,.6,.8);for(int i=0;i<5;i++){v+=a*n(p);p=r*p*2.02;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/res; vec2 q=uv; q.x*=res.x/res.y;
  float tt=t*.03; q.y+=sc*.6;
  vec2 w=vec2(fbm(q*1.3+vec2(tt,0.)),fbm(q*1.3+vec2(4.1,2.3)-tt));
  float f=fbm(q*1.6+2.6*w+vec2(tt*.7,0.));
  float banks=fbm(vec2(q.x*1.1+t*.018,q.y*3.2))*smoothstep(.75,.05,uv.y);
  float a=smoothstep(.45,1.,f)*.55+banks*.45;
  // light shafts from the upper left, catching the mist
  float shaft=pow(max(0.,sin((uv.x*1.4+uv.y*.9)*9.+sc*3.)*.5+.5),8.)*smoothstep(.0,.9,uv.y);
  a+=shaft*.18*br*f;
  vec3 c=mix(vec3(.74,.84,.78),vec3(.96,.93,.82),shaft*br);
  gl_FragColor=vec4(c,clamp(a*.62*(.7+br*.5),0.,.72));
}`;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
      const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
      const prog = v && f && gl.createProgram();
      if (prog) {
        gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          gl.useProgram(prog);
          const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
          const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          const U = (k) => gl.getUniformLocation(prog, k);
          const u = { res: U("res"), t: U("t"), sc: U("sc"), br: U("br") };
          const size = () => {
            const k = 0.5 * Math.min(devicePixelRatio || 1, 1.5);
            canvas.width = Math.max(2, Math.round(innerWidth * k)); canvas.height = Math.max(2, Math.round(innerHeight * k));
            gl.viewport(0, 0, canvas.width, canvas.height);
          };
          size(); addEventListener("resize", size);
          forest.insertBefore(canvas, forest.querySelector(".layer.l1"));
          root.classList.add("has-mist");
          const t0 = performance.now();
          draw = (now) => {
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform1f(u.t, (now - t0) / 1000);
            gl.uniform1f(u.sc, state.scroll); gl.uniform1f(u.br, state.bright);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          };
        }
      }
    }
    // ------------------------------------------------------------ fireflies and pollen
    const fly = document.createElement("canvas"); fly.className = "motes";
    const ctx = fly.getContext("2d");
    let s = 13; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    const fsize = () => { const k = Math.min(devicePixelRatio || 1, 1.5); fly.width = innerWidth * k; fly.height = innerHeight * k; ctx.setTransform(k, 0, 0, k, 0, 0); };
    fsize(); addEventListener("resize", fsize);
    const flies = Array.from({ length: innerWidth < 1100 ? 110 : 170 }, () => ({ x: rnd() * innerWidth, y: rnd() * innerHeight, vx: 0, vy: 0, ph: rnd() * 6.28, r: 1.2 + rnd() * 2.4, warm: rnd() < 0.3 }));
    // gentle night rain: thin slanted streaks, with tiny splashes where they land
    const drops = Array.from({ length: 240 }, () => ({ x: rnd() * (innerWidth + 200), y: rnd() * innerHeight, len: 10 + rnd() * 18, sp: 0.7 + rnd() * 0.6, k: rnd() }));
    const splashes = [], water = [];
    // the elephant's shower: story.js hands over the trunk tip each frame while it sprays
    state.spray = (x, y, amt = 1) => {
      for (let i = 0; i < Math.round(5 * amt); i++)
        water.push({ x, y, vx: (0.6 + rnd() * 2.4) * (rnd() < 0.85 ? 1 : -1), vy: -(3.2 + rnd() * 3.4) * amt, life: 0, r: 1 + rnd() * 1.8 });
      if (water.length > 500) water.splice(0, water.length - 500);
    };
    const flash = document.getElementById("flash");
    let nextBolt = performance.now() + 7000;
    const pollen = Array.from({ length: 110 }, () => ({ x: rnd() * innerWidth, y: rnd() * innerHeight, sp: 0.3 + rnd() * 0.8, ph: rnd() * 6.28, r: 0.6 + rnd() * 1.2 }));
    document.body.appendChild(fly);  // above the scenery and the hero, below the header
    let last = performance.now(), running = true, slow = 0, frames = 0;
    const loop = (now) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      // detect a machine that can't keep up and switch to lite mode
      frames++; if (dt > 0.034) slow++;
      if (frames === 120 && slow > 60) { root.classList.add("lite"); canvas.remove(); fly.remove(); return; }
      state.bright += (state.brightTo - state.bright) * 0.04;
      state.rain += (state.rainTo - state.rain) * 0.02;
      // far-off lightning now and then while it rains: a soft flash in the sky, never a strobe
      if (now > nextBolt) {
        nextBolt = now + 9000 + rnd() * 12000;
        if (state.rain > 0.45 && flash && flash.animate) flash.animate([{ opacity: 0 }, { opacity: 0.55, offset: 0.08 }, { opacity: 0.1, offset: 0.2 }, { opacity: 0.4, offset: 0.3 }, { opacity: 0 }], { duration: 1400, easing: "ease-out" });
      }
      if (draw) draw(now);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      if (state.burst) {  // the vines knot: fireflies swarm out from the arch
        for (const f of flies) { const dx = f.x - state.burst.x, dy = f.y - state.burst.y, d = Math.hypot(dx, dy) || 1; f.x = state.burst.x + dx * 0.15; f.y = state.burst.y + dy * 0.15; f.vx += (dx / d) * 7; f.vy += (dy / d) * 7; }
        state.burst = null;
      }
      for (const f of flies) {
        f.ph += dt * 0.8; f.vx += Math.cos(f.ph * 1.3) * 0.012; f.vy += Math.sin(f.ph) * 0.012;
        f.vx *= 0.96; f.vy *= 0.96; f.x += f.vx * dt * 60; f.y += f.vy * dt * 60;
        if (f.x < -10) f.x = innerWidth + 10; if (f.x > innerWidth + 10) f.x = -10;
        if (f.y < -10) f.y = innerHeight + 10; if (f.y > innerHeight + 10) f.y = -10;
        const a = 0.55 + 0.45 * Math.sin(now / 650 + f.ph * 3);
        ctx.beginPath(); ctx.fillStyle = f.warm ? `rgba(255,214,130,${Math.max(0.05, a).toFixed(3)})` : `rgba(236,246,160,${Math.max(0.05, a).toFixed(3)})`;
        ctx.shadowColor = f.warm ? "rgba(255,190,90,1)" : "rgba(214,236,120,1)"; ctx.shadowBlur = 18;
        ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      }
      ctx.shadowBlur = 0;
      // rain
      const nDrops = Math.round(drops.length * state.rain);
      if (nDrops > 0) {
        ctx.lineWidth = 1; ctx.lineCap = "round";
        for (let i = 0; i < nDrops; i++) {
          const d = drops[i];
          d.y += d.sp * dt * 900; d.x -= d.sp * dt * 160;
          if (d.y > innerHeight) {
            if (splashes.length < 60 && d.k < 0.4) splashes.push({ x: d.x, y: innerHeight - 6 - d.k * 60, t: 0 });
            d.y = -d.len - rnd() * 80; d.x = rnd() * (innerWidth + 200);
          }
          ctx.strokeStyle = `rgba(205,226,245,${(0.2 + d.k * 0.3).toFixed(3)})`;
          ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.len * 0.18, d.y - d.len); ctx.stroke();
        }
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        const sp = splashes[i]; sp.t += dt * 3.2;
        if (sp.t >= 1) { splashes.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(210,230,245,${(0.35 * (1 - sp.t)).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(sp.x, sp.y, 2 + sp.t * 9, 0.8 + sp.t * 2.4, 0, Math.PI, 2 * Math.PI); ctx.stroke();
      }
      // shower water: arcs up from the trunk and rains back down over the elephant, catching the moonlight
      for (let i = water.length - 1; i >= 0; i--) {
        const w = water[i]; w.life += dt; w.vy += dt * 12; w.x += w.vx * dt * 60; w.y += w.vy * dt * 60;
        if (w.life > 1.6 || w.y > innerHeight + 10) { water.splice(i, 1); continue; }
        const a = Math.min(1, 2 - w.life * 1.25);
        ctx.fillStyle = `rgba(214,236,255,${(0.85 * a).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(w.x, w.y, w.r, w.r * 1.6, Math.atan2(w.vy, w.vx) + 1.57, 0, 6.283); ctx.fill();
        if (w.r > 2.2) { ctx.fillStyle = `rgba(255,255,255,${(0.9 * a).toFixed(3)})`; ctx.fillRect(w.x - 0.5, w.y - 1, 1, 1); }
      }
      for (const p of pollen) {
        p.ph += dt * 0.5; p.y += p.sp * dt * 8; p.x += (Math.sin(p.ph) * 0.5 + 0.35) * p.sp * dt * 10;
        if (p.y > innerHeight + 4) { p.y = -4; p.x = rnd() * innerWidth; }
        if (p.x > innerWidth + 4) p.x = -4;
        const a = (0.18 + 0.3 * Math.max(0, Math.sin(now / 900 + p.ph * 4))) * (0.5 + state.bright);
        ctx.fillStyle = `rgba(250,236,190,${a.toFixed(3)})`; ctx.fillRect(p.x, p.y, p.r, p.r);
      }
      requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", () => { running = !document.hidden; if (running) { last = performance.now(); requestAnimationFrame(loop); } });
    requestAnimationFrame(loop);
  };
  window.__startMist = start;
})();

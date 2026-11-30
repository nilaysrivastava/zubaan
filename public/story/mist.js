/* Drifting forest mist (WebGL, domain-warped fbm, transparent so the scene's sky shows through), plus fireflies and
   pollen in the light. Half resolution, DPR capped, paused when the tab is hidden. Started lazily after the veil lifts.
   Without WebGL, on phones or with reduced motion, the CSS mist gradients stay as the fallback and none of this runs. */
(() => {
  "use strict";
  const root = document.documentElement;
  if (!root.classList.contains("motion")) return;
  const state = { scene: 0, sceneTo: 0, bright: 0.35, brightTo: 0.35, scroll: 0 };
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
    const flies = Array.from({ length: innerWidth < 1100 ? 70 : 110 }, () => ({ x: rnd() * innerWidth, y: rnd() * innerHeight, vx: 0, vy: 0, ph: rnd() * 6.28, r: 1.4 + rnd() * 2.2 }));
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
        ctx.beginPath(); ctx.fillStyle = `rgba(236,246,160,${Math.max(0.05, a).toFixed(3)})`; ctx.shadowColor = "rgba(214,236,120,1)"; ctx.shadowBlur = 16;
        ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      }
      ctx.shadowBlur = 0;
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

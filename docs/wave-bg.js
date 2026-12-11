/**
 * FlawGate & parasjaveri.com — Flowing Liquid Wave Backdrop (`wave-bg.js`, v3.6.0)
 * Open-source zero-dependency WebGL GLSL fluid wave shader (inspired by Google Gemini's
 * luminous braided wave ribbons & liquid-glass refraction), with automatic HiDPI 2D Canvas
 * ribbon fallback, spring-damped pointer interaction, off-screen auto-pause,
 * WCAG 2.2.2 Pause/Play control, and `prefers-reduced-motion: reduce` static frame.
 */
(() => {
  'use strict';

  const VERT_SRC = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  // Sculpted liquid-glass braided wave shader on pure white/titanium light field
  // with subtle Gemini/Nano-Banana opalescent refraction along wave crests.
  const FRAG_SRC = `
    precision highp float;
    varying vec2 v_uv;
    uniform vec2 u_res;
    uniform float u_time;
    uniform vec2 u_mouse;
    uniform float u_mouseAmt;
    uniform float u_scroll;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = rot * p * 2.02;
        a *= 0.5;
      }
      return v;
    }

    // Smooth single wave ribbon energy + caustic crest highlight
    vec2 ribbon(vec2 p, float freq, float speed, float amp, float yOff, float phase, float width) {
      float warp = (fbm(vec2(p.x * 1.15 + u_time * 0.14 + phase, phase * 1.7)) - 0.5) * 0.18;
      float y = yOff
        + sin(p.x * freq + u_time * speed + phase) * amp
        + cos(p.x * (freq * 0.55) - u_time * (speed * 0.72) + phase * 1.3) * (amp * 0.45)
        + warp;
      float d = abs(p.y - y);
      float body = exp(-pow(d / width, 2.0));
      float crest = exp(-pow(d / (width * 0.18), 2.0));
      return vec2(body, crest);
    }

    void main() {
      vec2 uv = v_uv;
      float aspect = u_res.x / max(u_res.y, 1.0);
      vec2 p = vec2((uv.x - 0.5) * min(aspect, 2.1), uv.y - 0.5);

      // Gentle cursor gravitational ripple
      vec2 mp = vec2((u_mouse.x - 0.5) * min(aspect, 2.1), (1.0 - u_mouse.y) - 0.5);
      vec2 md = p - mp;
      float dist = length(md);
      float ripple = exp(-dist * 2.4) * u_mouseAmt;
      p.y += sin(dist * 7.5 - u_time * 2.6) * 0.032 * ripple;
      p.x += md.x * 0.04 * ripple;
      p.y += u_scroll * 0.08;

      // Pure Apple titanium-white base
      vec3 base = mix(vec3(0.976, 0.980, 0.992), vec3(1.0, 1.0, 1.0), smoothstep(0.0, 0.72, 1.0 - uv.y));

      // 5 braided Gemini / Nano-Banana inspired liquid ribbons
      vec2 r1 = ribbon(p, 2.45,  0.58, 0.145, -0.06, 0.0, 0.155);
      vec2 r2 = ribbon(p, 3.10, -0.46, 0.125,  0.04, 1.4, 0.135);
      vec2 r3 = ribbon(p, 2.05,  0.38, 0.165,  0.11, 2.8, 0.175);
      vec2 r4 = ribbon(p, 3.85,  0.64, 0.095, -0.14, 4.1, 0.115);
      vec2 r5 = ribbon(p, 1.65, -0.34, 0.135,  0.01, 5.2, 0.190);

      // Iridescent opalescent glass tints (subtle, airy, high-contrast for black typography)
      vec3 cSapphire = vec3(0.45, 0.64, 0.99);
      vec3 cViolet   = vec3(0.64, 0.54, 0.98);
      vec3 cCyan     = vec3(0.32, 0.80, 0.94);
      vec3 cPlatinum = vec3(0.76, 0.79, 0.86);
      vec3 cGold     = vec3(0.95, 0.76, 0.52);

      // Blend translucent liquid silk into the white canvas
      vec3 col = base;
      col = mix(col, mix(base, cSapphire, 0.24), r1.x * 0.68);
      col = mix(col, mix(base, cViolet,   0.22), r2.x * 0.62);
      col = mix(col, mix(base, cCyan,     0.22), r3.x * 0.58);
      col = mix(col, mix(base, cPlatinum, 0.30), r4.x * 0.52);
      col = mix(col, mix(base, cGold,     0.17), r5.x * 0.45);

      // Luminous specular liquid-glass wave crests
      float crestSum = r1.y * 0.46 + r2.y * 0.42 + r3.y * 0.36 + r4.y * 0.34 + r5.y * 0.28;
      vec3 crestTint = mix(cSapphire, cViolet, 0.5 + 0.5 * sin(p.x * 1.9 + u_time * 0.6));
      crestTint = mix(crestTint, cCyan, 0.35 * (0.5 + 0.5 * cos(p.x * 2.5 - u_time * 0.45)));
      col = mix(col, mix(vec3(1.0), crestTint, 0.38), clamp(crestSum, 0.0, 0.82));

      // Subtle caustic sheen under pointer
      col = mix(col, vec3(1.0), ripple * 0.22);

      // Soft top & bottom edge fade so hero typography stays razor-crisp
      float edgeFade = smoothstep(0.0, 0.18, uv.y) * smoothstep(1.0, 0.78, uv.y);
      col = mix(vec3(1.0), col, mix(0.45, 1.0, edgeFade));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createWebGLRenderer(canvas) {
    let gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'low-power' })
        || canvas.getContext('experimental-webgl', { alpha: false, antialias: true });
    } catch {
      return null;
    }
    if (!gl) return null;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const locPos = gl.getAttribLocation(prog, 'a_pos');
    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uMouseAmt = gl.getUniformLocation(prog, 'u_mouseAmt');
    const uScroll = gl.getUniformLocation(prog, 'u_scroll');

    return {
      resize(w, h) {
        gl.viewport(0, 0, w, h);
      },
      render(t, mx, my, mAmt, scrollNorm) {
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(locPos);
        gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uTime, t);
        gl.uniform2f(uMouse, mx, my);
        gl.uniform1f(uMouseAmt, mAmt);
        gl.uniform1f(uScroll, scrollNorm);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  function create2DRenderer(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;

    const waves = [
      { freq: 2.3, speed: 0.62, amp: 0.12, y: 0.52, phase: 0.0, fill: 'rgba(115, 163, 252, 0.14)', stroke: 'rgba(115, 163, 252, 0.34)' },
      { freq: 3.0, speed: -0.48, amp: 0.10, y: 0.46, phase: 1.5, fill: 'rgba(163, 138, 250, 0.12)', stroke: 'rgba(163, 138, 250, 0.30)' },
      { freq: 1.9, speed: 0.42, amp: 0.14, y: 0.58, phase: 2.8, fill: 'rgba(82, 204, 240, 0.12)', stroke: 'rgba(82, 204, 240, 0.28)' },
      { freq: 3.5, speed: 0.68, amp: 0.08, y: 0.42, phase: 4.1, fill: 'rgba(180, 186, 204, 0.14)', stroke: 'rgba(255, 255, 255, 0.72)' },
      { freq: 1.6, speed: -0.34, amp: 0.11, y: 0.50, phase: 5.2, fill: 'rgba(242, 194, 133, 0.09)', stroke: 'rgba(242, 194, 133, 0.24)' },
    ];

    return {
      resize() {},
      render(t, mx, my, mAmt, scrollNorm) {
        const w = canvas.width;
        const h = canvas.height;
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#FAFAFC');
        bg.addColorStop(0.65, '#FFFFFF');
        bg.addColorStop(1, '#F5F5F7');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const steps = 48;
        waves.forEach((wv) => {
          ctx.beginPath();
          const baseY = h * (wv.y + scrollNorm * 0.06);
          for (let i = 0; i <= steps; i += 1) {
            const u = i / steps;
            const x = u * w;
            const dx = u - mx;
            const pull = Math.exp(-(dx * dx) * 10) * (my - 0.5) * h * 0.14 * mAmt;
            const y = baseY
              + Math.sin(u * Math.PI * wv.freq + t * wv.speed + wv.phase) * h * wv.amp
              + Math.cos(u * Math.PI * (wv.freq * 0.55) - t * (wv.speed * 0.7) + wv.phase) * h * (wv.amp * 0.45)
              + pull;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();
          ctx.fillStyle = wv.fill;
          ctx.fill();

          ctx.strokeStyle = wv.stroke;
          ctx.lineWidth = Math.max(1.2, h * 0.003);
          ctx.stroke();
        });
      },
    };
  }

  function mountWaveCanvas(canvas) {
    const renderer = createWebGLRenderer(canvas) || create2DRenderer(canvas);
    if (!renderer) return;

    const host = canvas.closest('.hero-stage, .wave-stage') || canvas.parentElement;
    const toggleBtn = host ? host.querySelector('[data-wave-toggle]') : null;
    const reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    let userPaused = Boolean(reduceMq && reduceMq.matches);
    let inView = true;
    let tabHidden = document.hidden;
    let rafId = 0;
    let lastTs = 0;
    let simTime = 2.4;

    let targetMx = 0.5;
    let targetMy = 0.42;
    let mx = 0.5;
    let my = 0.42;
    let targetAmt = 0;
    let mAmt = 0;
    let scrollNorm = 0;

    function syncSize() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.25 : 1.75);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        renderer.resize(w, h);
      }
      renderer.render(simTime, mx, my, mAmt, scrollNorm);
    }

    function updateToggleUi() {
      if (!toggleBtn) return;
      toggleBtn.textContent = userPaused ? 'Play wave' : 'Pause wave';
      toggleBtn.setAttribute('aria-label', userPaused ? 'Play animated wave background' : 'Pause animated wave background');
    }

    function shouldRun() {
      return !userPaused && inView && !tabHidden;
    }

    function tick(ts) {
      rafId = 0;
      if (!shouldRun()) return;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      simTime += dt;

      // Smooth spring-like damping toward pointer
      const ease = 1 - Math.exp(-dt * 5.5);
      mx += (targetMx - mx) * ease;
      my += (targetMy - my) * ease;
      mAmt += (targetAmt - mAmt) * ease;
      scrollNorm = Math.min(1, Math.max(0, window.scrollY / Math.max(1, window.innerHeight)));

      renderer.render(simTime, mx, my, mAmt, scrollNorm);
      rafId = window.requestAnimationFrame(tick);
    }

    function syncLoop() {
      if (shouldRun()) {
        if (!rafId) {
          lastTs = 0;
          rafId = window.requestAnimationFrame(tick);
        }
      } else if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    if (host) {
      host.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return;
        targetMx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        targetMy = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        targetAmt = 1;
      }, { passive: true });

      host.addEventListener('pointerleave', () => {
        targetAmt = 0;
      }, { passive: true });
    }

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        userPaused = !userPaused;
        updateToggleUi();
        syncLoop();
      });
    }

    if (reduceMq && reduceMq.addEventListener) {
      reduceMq.addEventListener('change', (e) => {
        userPaused = e.matches;
        updateToggleUi();
        syncLoop();
      });
    }

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        inView = entry.isIntersecting;
        syncLoop();
      }, { threshold: 0.02 });
      io.observe(canvas);
    }

    document.addEventListener('visibilitychange', () => {
      tabHidden = document.hidden;
      syncLoop();
    });

    if ('ResizeObserver' in window) {
      new ResizeObserver(syncSize).observe(canvas);
    } else {
      window.addEventListener('resize', syncSize, { passive: true });
    }

    syncSize();
    updateToggleUi();
    canvas.classList.add('is-live');
    syncLoop();
  }

  function initAll() {
    document.querySelectorAll('canvas[data-wave-bg]').forEach(mountWaveCanvas);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll, { once: true });
  } else {
    initAll();
  }
})();

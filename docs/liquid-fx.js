// FlawGate Tactile Visual Engine (zero dependencies)
// 1. Full-bleed WebGL GLSL optical liquid refraction background (ice-white & silver caustics)
// 2. Vercel/Linear cursor-tracking specular glass sheen on .lg-surface / .hub-card
// 3. Draggable Liquid-Glass Before/After compression slider
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. Full-Bleed WebGL Optical Liquid Shader */
  const canvas = document.getElementById('fg-bg-webgl');
  if (canvas && !reduced) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
    if (gl) {
      const vsSrc = `
        attribute vec2 a_pos;
        varying vec2 v_uv;
        void main() {
          v_uv = a_pos * 0.5 + 0.5;
          gl_Position = vec4(a_pos, 0.0, 1.0);
        }
      `;
      const fsSrc = `
        precision mediump float;
        varying vec2 v_uv;
        uniform vec2 u_res;
        uniform vec2 u_mouse;
        uniform float u_time;
        uniform float u_hover;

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
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = rot * p * 2.02;
            a *= 0.5;
          }
          return v;
        }
        void main() {
          vec2 aspect = vec2(u_res.x / max(u_res.y, 1.0), 1.0);
          vec2 uv = v_uv;
          vec2 p = (uv - 0.5) * aspect * 2.2;
          vec2 m = (u_mouse - 0.5) * aspect * 2.2;

          // Smooth liquid domain warping
          float t = u_time * 0.16;
          vec2 q = vec2(fbm(p + vec2(t, -t * 0.7)), fbm(p + vec2(-t * 0.6, t * 0.9) + 4.2));

          // Cursor optical ripple refraction
          float d = length(p - m);
          float ripple = sin(d * 13.0 - u_time * 2.6) * exp(-d * 2.4) * 0.14 * u_hover;
          vec2 dir = normalize(p - m + vec2(0.0001));
          vec2 warped = p + q * 0.68 + dir * ripple;

          float h = fbm(warped * 1.45 - vec2(t * 0.4, t * 0.25));
          // Specular caustic ridge (liquid glass highlight)
          float caustic = pow(smoothstep(0.46, 0.84, h), 2.2);
          float trough = smoothstep(0.22, 0.58, h);

          // Pure Apple Pearl-White -> Cool Silver -> Subtle Platinum palette
          vec3 pureWhite = vec3(1.0, 1.0, 1.0);
          vec3 coolSilver = vec3(0.925, 0.933, 0.955);
          vec3 liquidRim = vec3(0.845, 0.858, 0.892);

          vec3 col = mix(coolSilver, pureWhite, trough);
          col = mix(col, liquidRim, caustic * 0.55);

          // Fade smoothly toward bottom so reading sections stay crisp white
          float fade = smoothstep(0.0, 0.92, uv.y);
          col = mix(pureWhite, col, fade * 0.85);
          gl_FragColor = vec4(col, 1.0);
        }
      `;

      function compile(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
      }

      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (vs && fs) {
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          gl.useProgram(prog);
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
          const loc = gl.getAttribLocation(prog, 'a_pos');
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

          const uRes = gl.getUniformLocation(prog, 'u_res');
          const uMouse = gl.getUniformLocation(prog, 'u_mouse');
          const uTime = gl.getUniformLocation(prog, 'u_time');
          const uHover = gl.getUniformLocation(prog, 'u_hover');

          const targetMouse = { x: 0.5, y: 0.65 };
          const smoothMouse = { x: 0.5, y: 0.65 };
          let hoverTarget = 0.35;
          let hoverVal = 0.35;
          let start = performance.now();

          function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            const w = Math.max(1, Math.floor(window.innerWidth * dpr * 0.75));
            const h = Math.max(1, Math.floor(window.innerHeight * dpr * 0.75));
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
              gl.viewport(0, 0, w, h);
            }
          }

          window.addEventListener('pointermove', (e) => {
            targetMouse.x = e.clientX / Math.max(window.innerWidth, 1);
            targetMouse.y = 1 - e.clientY / Math.max(window.innerHeight, 1);
            hoverTarget = 1.0;
          }, { passive: true });

          window.addEventListener('resize', resize, { passive: true });
          resize();

          function render(now) {
            if (!document.hidden) {
              smoothMouse.x += (targetMouse.x - smoothMouse.x) * 0.06;
              smoothMouse.y += (targetMouse.y - smoothMouse.y) * 0.06;
              hoverVal += (hoverTarget - hoverVal) * 0.05;
              gl.uniform2f(uRes, canvas.width, canvas.height);
              gl.uniform2f(uMouse, smoothMouse.x, smoothMouse.y);
              gl.uniform1f(uTime, (now - start) * 0.001);
              gl.uniform1f(uHover, hoverVal);
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            }
            requestAnimationFrame(render);
          }
          requestAnimationFrame(render);
        }
      }
    }
  }

  /* 2. Cursor-Tracking Specular Glass Sheen on Cards */
  const sheenCards = document.querySelectorAll('.lg-surface, .hub-card');
  if (sheenCards.length && !reduced) {
    window.addEventListener('pointermove', (e) => {
      for (let i = 0; i < sheenCards.length; i++) {
        const el = sheenCards[i];
        const rect = el.getBoundingClientRect();
        if (e.clientY < rect.top - 120 || e.clientY > rect.bottom + 120) continue;
        el.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(1)}px`);
        el.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(1)}px`);
      }
    }, { passive: true });
  }

  /* 3. Interactive Liquid-Glass Before/After Compression Slider */
  const slider = document.getElementById('fg-compare-slider');
  const range = document.getElementById('fg-compare-range');
  if (slider && range) {
    const sync = (val) => {
      const pct = Math.max(8, Math.min(92, Number(val)));
      slider.style.setProperty('--split', `${pct}%`);
    };
    range.addEventListener('input', (e) => sync(e.target.value));
    sync(range.value || 46);
  }
})();

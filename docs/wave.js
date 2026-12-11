// FlawGate Interactive Monochrome Liquid Distortion Wave (zero dependencies, 60fps)
// Inspired by tactile wave distortion fields: turbulent raw AI noise snaps into crisp gated signal.
(() => {
  const canvas = document.getElementById('fg-wave-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const toggleBtn = document.getElementById('fg-wave-toggle');
  const statusEl = document.getElementById('fg-wave-status');

  let gated = true;
  let gateBlend = 1;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let visible = true;
  let rafId = 0;
  let t = 0;

  // Interactive pointer + touch ripples
  const pointer = { x: 0.52, y: 0.5, active: false, vx: 0 };
  const ripples = [];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function addRipple(clientX, clientY, strength = 1) {
    const rect = canvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(rect.width, 1);
    const ny = (clientY - rect.top) / Math.max(rect.height, 1);
    pointer.vx = (nx - pointer.x) * 1.4;
    pointer.x = Math.max(0.08, Math.min(0.92, nx));
    pointer.y = Math.max(0.08, Math.min(0.92, ny));
    pointer.active = true;
    ripples.push({ x: pointer.x * width, y: pointer.y * height, r: 6, life: 1, s: strength });
    if (ripples.length > 8) ripples.shift();
  }

  canvas.addEventListener('pointermove', (e) => {
    addRipple(e.clientX, e.clientY, 0.75);
  }, { passive: true });

  canvas.addEventListener('pointerdown', (e) => {
    addRipple(e.clientX, e.clientY, 1.45);
  }, { passive: true });

  canvas.addEventListener('pointerleave', () => {
    pointer.active = false;
  }, { passive: true });

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      gated = !gated;
      toggleBtn.setAttribute('aria-pressed', String(gated));
      toggleBtn.textContent = gated ? 'Gate: ON' : 'Gate: OFF';
      if (statusEl) {
        statusEl.textContent = gated
          ? 'Raw noise on left · Checked signal on right'
          : 'Unchecked raw AI noise · Tap Gate to snap clean';
      }
      ripples.push({ x: width * pointer.x, y: height * 0.5, r: 10, life: 1, s: 1.6 });
    });
  }

  function smoothstep(edge0, edge1, x) {
    const u = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return u * u * (3 - 2 * u);
  }

  function drawFrame() {
    if (!width || !height) return;
    const targetBlend = gated ? 1 : 0;
    gateBlend += (targetBlend - gateBlend) * 0.08;

    // Deep obsidian canvas with subtle monochrome sheen
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, width, height);

    const gateX = width * (pointer.active ? pointer.x : 0.48 + Math.sin(t * 0.35) * 0.04);

    // Subtle vertical liquid prism glow when gate is active
    if (gateBlend > 0.02) {
      const grad = ctx.createLinearGradient(gateX - 54, 0, gateX + 54, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, `rgba(255,255,255,${(0.11 * gateBlend).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gateX - 54, 0, 108, height);
    }

    // Advance active ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 4.2;
      rp.life *= 0.94;
      if (rp.life < 0.03) ripples.splice(i, 1);
    }

    const rows = width < 480 ? 18 : 24;
    const stepX = width < 480 ? 6 : 5;
    const padY = height * 0.14;
    const usableH = height - padY * 2;

    for (let row = 0; row < rows; row++) {
      const frac = row / (rows - 1);
      const baseY = padY + frac * usableH;
      const distCenter = Math.abs(frac - 0.5) * 2;
      const alpha = 0.22 + (1 - distCenter) * 0.68;

      ctx.beginPath();
      ctx.lineWidth = row % 4 === 0 ? 1.55 : 0.95;
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;

      for (let x = 0; x <= width + stepX; x += stepX) {
        const nx = x / width;
        // Amount of gating applied at this x coordinate
        const gatedMask = gateBlend * smoothstep(gateX - 38, gateX + 42, x);
        const chaos = 1 - gatedMask * 0.88;

        // Layered distortion interference waves
        const w1 = Math.sin(nx * 10.5 + t * 1.4 + row * 0.36) * 14;
        const w2 = Math.sin(nx * 23.0 - t * 2.1 + row * 0.72) * 7.5;
        const w3 = Math.cos(nx * 5.2 + t * 0.8 - frac * 4.5) * 9.0;
        const cleanWave = Math.sin(nx * 6.0 - t * 1.1 + frac * 1.6) * 3.2;

        let dy = (w1 + w2 + w3) * chaos + cleanWave * (1 - chaos * 0.5);

        // Local liquid cursor/touch ripple distortion
        for (let rIdx = 0; rIdx < ripples.length; rIdx++) {
          const rp = ripples[rIdx];
          const dxR = x - rp.x;
          const dyR = baseY - rp.y;
          const d = Math.hypot(dxR, dyR);
          const band = Math.exp(-Math.pow((d - rp.r) / 28, 2));
          dy += Math.sin((d - rp.r) * 0.16) * band * 20 * rp.life * rp.s;
        }

        const y = baseY + dy;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Crisp 1px gate hairline
    if (gateBlend > 0.05) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.55 * gateBlend).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.moveTo(gateX, 0);
      ctx.lineTo(gateX, height);
      ctx.stroke();
    }
  }

  function tick() {
    if (!visible) return;
    t += 0.022;
    drawFrame();
    if (!reduced) rafId = requestAnimationFrame(tick);
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      if (visible && !rafId && !reduced) tick();
      if (!visible && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }, { threshold: 0.05 });
    io.observe(canvas);
  }

  window.addEventListener('resize', () => {
    resize();
    drawFrame();
  }, { passive: true });

  resize();
  drawFrame();
  if (!reduced) tick();
})();

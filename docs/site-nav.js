/* FlawGate v3.6.0 shared interactive runtime:
 * - Responsive native popover navbar (ResizeObserver + conditional polyfill)
 * - Accessible copy buttons (Invoker Commands + click fallback + VoiceOver dedupe)
 * - Cursor-reactive Apple Liquid Glass specular sheen (.lg-surface)
 * - Spring-physics sliding glass thumb on segmented controls (.btn-group)
 * - Compositor-only scroll reveals (.reveal) respecting prefers-reduced-motion
 */
(() => {
  'use strict';

  const reduceMotion = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // 1. Conditional Popover API polyfill (ONLY when native popover is unsupported)
  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js';
    s.defer = true;
    document.head.appendChild(s);
  }

  // 2. Responsive site navigation (one semantic nav tree, native popover when narrow)
  const header = document.querySelector('.topbar');
  const inner = header ? header.querySelector('.topbar__in') : null;
  const menu = document.getElementById('site-menu');
  const toggleBtn = header ? header.querySelector('.nav__toggle') : null;

  if (header && inner && menu) {
    let lastMeasuredWidth = 0;

    const updateNavLayout = () => {
      const currentWidth = header.getBoundingClientRect().width;
      const isCurrentlyWide = header.classList.contains('is-wide');
      if (!isCurrentlyWide && currentWidth <= lastMeasuredWidth && lastMeasuredWidth > 0) {
        return;
      }
      lastMeasuredWidth = currentWidth;

      let wasOpen = false;
      try {
        wasOpen = !isCurrentlyWide && menu.matches(':popover-open');
      } catch {
        wasOpen = false;
      }

      header.classList.add('is-measuring');
      menu.removeAttribute('popover');
      header.classList.add('is-wide');

      const fits = inner.scrollWidth <= inner.clientWidth + 1;

      if (fits) {
        header.classList.add('is-wide');
        menu.removeAttribute('popover');
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
      } else {
        header.classList.remove('is-wide');
        menu.setAttribute('popover', 'auto');
        if (wasOpen && typeof menu.showPopover === 'function') {
          try { menu.showPopover(); } catch {}
        }
      }

      requestAnimationFrame(() => {
        header.classList.remove('is-measuring');
      });
    };

    if (toggleBtn) {
      menu.addEventListener('toggle', (event) => {
        const isOpen = event.newState === 'open';
        toggleBtn.setAttribute('aria-expanded', String(isOpen));
      });
    }

    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(updateNavLayout);
      ro.observe(header);
      ro.observe(menu);
    } else {
      window.addEventListener('resize', updateNavLayout, { passive: true });
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(updateNavLayout).catch(() => {});
    }
    updateNavLayout();
  }

  // 3. Accessible copy buttons (Invoker Commands + fallback click handler)
  const timers = new WeakMap();
  let lastMessage = '';

  function legacyCopy(text) {
    const previousFocus = document.activeElement;
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } finally {
      field.remove();
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    }
  }

  function report(button, ok) {
    const tip = button.nextElementSibling && button.nextElementSibling.getAttribute('role') === 'status'
      ? button.nextElementSibling
      : null;

    clearTimeout(timers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');

    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastMessage) message += '\u00A0';
    lastMessage = message;

    if (tip) tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');

    if (tip) {
      requestAnimationFrame(() => {
        tip.textContent = message;
      });
    }

    timers.set(
      button,
      setTimeout(() => {
        button.removeAttribute('data-copied');
        button.removeAttribute('data-failed');
        if (tip) tip.textContent = '';
      }, 2000)
    );
  }

  async function copy(button, target) {
    if (!button || !target) return;
    const text = target.matches('input, textarea')
      ? target.value
      : (target.innerText || target.textContent || '').trim();
    if (!text) return;

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else if (!legacyCopy(text)) {
        throw new Error('Copy failed');
      }
      report(button, true);
    } catch {
      if (legacyCopy(text)) {
        report(button, true);
      } else {
        report(button, false);
      }
    }
  }

  if ('CommandEvent' in window) {
    document.addEventListener(
      'command',
      (event) => {
        if (typeof event.command === 'string' && event.command.startsWith('--copy')) {
          copy(event.source, event.target);
        }
      },
      true
    );
  } else {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      const button = event.target instanceof Element
        ? event.target.closest('button[command^="--copy"]')
        : null;
      if (!button) return;
      const targetId = button.getAttribute('commandfor');
      const target = targetId ? document.getElementById(targetId) : null;
      if (target) copy(button, target);
    });
  }

  // 4. Cursor-reactive Apple Liquid Glass specular sheen (.lg-surface)
  if (!reduceMotion()) {
    document.addEventListener(
      'pointermove',
      (e) => {
        const el = e.target instanceof Element ? e.target.closest('.lg-surface') : null;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--lg-x', `${(e.clientX - r.left).toFixed(1)}px`);
        el.style.setProperty('--lg-y', `${(e.clientY - r.top).toFixed(1)}px`);
      },
      { passive: true }
    );
  }

  // 5. Spring-physics sliding glass thumb on segmented controls (.btn-group)
  document.querySelectorAll('.btn-group').forEach((group) => {
    const buttons = Array.from(group.querySelectorAll('.seg-btn'));
    if (buttons.length < 2) return;

    const thumb = document.createElement('span');
    thumb.className = 'seg-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    group.prepend(thumb);
    group.classList.add('has-thumb');

    const syncThumb = (explicitBtn) => {
      const active = explicitBtn || group.querySelector('.seg-btn.is-active, .seg-btn[aria-pressed="true"]') || buttons[0];
      if (!active) return;
      thumb.style.width = `${active.offsetWidth}px`;
      thumb.style.transform = `translate3d(${active.offsetLeft}px, 0, 0)`;
    };

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => requestAnimationFrame(() => syncThumb(btn)));
    });

    if ('ResizeObserver' in window) {
      new ResizeObserver(() => syncThumb()).observe(group);
    }
    requestAnimationFrame(() => syncThumb());
  });

  // 6. Compositor-only scroll reveals (.reveal)
  const reveals = Array.from(document.querySelectorAll('.reveal'));
  if (reveals.length) {
    if ('IntersectionObserver' in window && !reduceMotion()) {
      document.documentElement.classList.add('has-reveal');
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
      );
      reveals.forEach((el) => io.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add('is-visible'));
    }
  }
})();

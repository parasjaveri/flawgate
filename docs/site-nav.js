(() => {
  'use strict';

  // 1. Conditionally load Popover polyfill ONLY when native support is missing
  if (typeof HTMLElement !== 'undefined' && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
    import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
  }

  // 2. Responsive Navbar: collapse to native popover only when inline row does not fit
  const header = document.querySelector('.topbar');
  const inner = header ? header.querySelector('.topbar__in') : null;
  const menu = document.getElementById('site-menu');

  if (header && inner && menu) {
    let lastHeaderWidth = 0;

    const updateNavLayout = (force = false) => {
      const currentWidth = header.clientWidth;
      const wasWide = header.classList.contains('is-wide');

      // While collapsed, only remeasure when header width grows (or on forced initial/font check)
      if (!force && !wasWide && currentWidth <= lastHeaderWidth) {
        return;
      }
      lastHeaderWidth = currentWidth;

      let wasOpen = false;
      if (!wasWide) {
        try {
          wasOpen = menu.matches(':popover-open');
        } catch {
          wasOpen = menu.classList.contains(':popover-open');
        }
      }

      header.classList.add('is-measuring');
      header.classList.add('is-wide');
      menu.removeAttribute('popover');

      const fitsInline = inner.scrollWidth <= inner.clientWidth;

      if (!fitsInline) {
        header.classList.remove('is-wide');
        menu.setAttribute('popover', 'auto');
        if (wasOpen && typeof menu.showPopover === 'function') {
          try {
            menu.showPopover();
          } catch {}
        }
      }

      requestAnimationFrame(() => {
        header.classList.remove('is-measuring');
      });
    };

    updateNavLayout(true);

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => updateNavLayout(false));
      ro.observe(header);
      ro.observe(menu);
    } else {
      window.addEventListener('resize', () => updateNavLayout(false), { passive: true });
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => updateNavLayout(true));
    }
  }

  // 3. Accessible Copy Handler (Invoker Commands + click fallback + VoiceOver live region)
  const copyTimers = new WeakMap();
  let lastAnnouncement = '';

  function legacyCopy(text) {
    const previousFocus = document.activeElement;
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    }
  }

  function findTip(button) {
    const next = button.nextElementSibling;
    if (next && next.classList.contains('copy-tip')) return next;
    const wrap = button.closest('.copy-wrap');
    return wrap ? wrap.querySelector('.copy-tip') : null;
  }

  function reportCopy(button, ok) {
    const tip = findTip(button);
    clearTimeout(copyTimers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');

    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastAnnouncement) {
      message += '\u00A0';
    }
    lastAnnouncement = message;

    if (tip) tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');

    requestAnimationFrame(() => {
      if (tip) tip.textContent = message;
    });

    copyTimers.set(button, setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (tip) tip.textContent = '';
    }, 2000));
  }

  async function copyFromTarget(button, target) {
    if (!button || !target) return;
    const raw = target.matches('input, textarea') ? target.value : target.innerText;
    const text = (raw || '').trim();
    if (!text) return;

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else if (!legacyCopy(text)) {
        throw new Error('Copy failed');
      }
      reportCopy(button, true);
    } catch {
      if (legacyCopy(text)) {
        reportCopy(button, true);
      } else {
        reportCopy(button, false);
      }
    }
  }

  document.addEventListener('command', (event) => {
    if (event.command && event.command.startsWith('--copy')) {
      copyFromTarget(event.source, event.target);
    }
  }, true);

  if (!('CommandEvent' in window)) {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      const targetEl = event.target instanceof Element ? event.target : null;
      const button = targetEl ? targetEl.closest('button[command^="--copy"]') : null;
      if (!button) return;
      const targetId = button.getAttribute('commandfor');
      const target = targetId ? document.getElementById(targetId) : null;
      if (target) copyFromTarget(button, target);
    });
  }
})();

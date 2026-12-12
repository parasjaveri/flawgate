(() => {
  const menu = document.querySelector('.nav-open');
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  menu?.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('click', e => {
    if (menu && !menu.contains(e.target)) setMenu(false);
  });
  const list = document.querySelector('.app-list');
  const tabs = Array.from(list?.querySelectorAll('a') || []);
  const tabPanels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  list?.setAttribute('role', 'tablist');
  function choose(active) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(active === i));
      tab.tabIndex = active === i ? 0 : -1;
      const panel = tabPanels[i];
      tab.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.hidden = i !== active;
    });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', e => {
      e.preventDefault();
      choose(i);
      if (location.protocol !== 'file:') history.replaceState(null, '', tab.hash);
    });
    tab.addEventListener('keydown', e => {
      const next = { ArrowRight: (i+1)%tabs.length, ArrowLeft: (i+tabs.length-1)%tabs.length, Home:0, End:tabs.length-1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      tabs[next].focus();
      tabs[next].click();
    });
  });
  function resolveLink() {
    const i = tabs.findIndex(tab => tab.hash === location.hash);
    if (i !== -1) choose(i);
    const dest = document.getElementById(location.hash.slice(1));
    const drawer = dest?.closest('details');
    if (drawer) {
      drawer.open = true;
      requestAnimationFrame(() => dest.scrollIntoView());
    } else if (i !== -1) {
      list.scrollIntoView({ block:'nearest' });
    }
  }
  choose(0);
  resolveLink();
  window.addEventListener('hashchange', resolveLink);
  const timers = new WeakMap();
  document.querySelectorAll('.clip').forEach(button => {
    button.addEventListener('click', async () => {
      const node = button.closest('[data-clip]').querySelector('code');
      const status = button.querySelector('[role=status]');
      const text = node.textContent.trim();
      clearTimeout(timers.get(button));
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        try { ok = document.execCommand('copy'); } catch {}
        if (ok) selection.removeAllRanges();
      }
      button.dataset.state = ok ? 'ok' : 'failed';
      status.textContent = ok ? 'Copied' : 'Select and copy';
      timers.set(button, setTimeout(() => {
        delete button.dataset.state;
        status.textContent = 'Copy';
      }, 1900));
    });
  });
  const renewal = document.getElementById('renewal');
  if (renewal) {
    const map = document.querySelector('.seat-map');
    const readout = document.querySelector('#unused');
    const message = document.querySelector('#proposal');
    function paint() {
      const seats = renewal.querySelector('#paid').valueAsNumber;
      const used = renewal.querySelector('#active').valueAsNumber;
      map.replaceChildren();
      if (readout.parentElement.classList.contains('invalid')) {
        message.textContent = 'Correct the fields to compare plans.';
        return;
      }
      const dots = Math.min(seats, 200);
      for (let i=0; i<dots; ++i) {
        const dot = document.createElement('b');
        dot.classList.toggle('empty', i >= Math.round(used * dots / seats));
        map.append(dot);
      }
      message.textContent = used === seats ? 'Every seat is active. Check renewal terms and price changes next.'
        : used === 0 ? 'Ask about cancellation terms and whether you can keep access to your data.'
        : 'Ask for a quote for ' + used + (used === 1 ? ' seat' : ' seats') + ' and confirm the new unit price. A smaller plan may have a different rate.';
    }
    renewal.addEventListener('input',paint);
    renewal.addEventListener('reset',()=>setTimeout(paint,1));
    paint();
  }
})();

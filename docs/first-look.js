(() => {
  const el = id => document.getElementById(id);
  const mobile = matchMedia('(max-width:700px)');
  const screenImage = el('screen');
  const begin = el('begin');
  const key = 'flawgate:first-look:v4';
  // Assign only inside the study, once per tab. No answers or visitor IDs in storage.
  let arm = crypto.getRandomValues(new Uint8Array(1))[0] % 2 ? 'M7' : 'K4';
  let repeat = false;
  try {
    const saved = sessionStorage.getItem(key);
    if (saved === 'K4' || saved === 'M7') {
      arm = saved;
      repeat = true;
    }
  } catch { /* An in-memory assignment is enough for this visit. */ }
  const variant = arm === 'M7' ? 'foresight' : 'flawgate';
  el('visit').href = './?skill=' + variant;
  let revision = 0, loading = 0, viewing = false, started = false;
  let valid = true, device = '', opened = false;

  async function prepare() {
    if (started) return;
    const request = ++loading;
    begin.disabled = true;
    device = mobile.matches ? 'phone' : 'wide';
    screenImage.src = './assets/test-' + (variant === 'foresight' ? 'gallery-' : '') + device + '.png?v=challenge';
    try {
      await screenImage.decode();
      if (request !== loading) return;
      begin.disabled = false;
      begin.textContent = 'Show me for 5 seconds';
    } catch {
      if (request === loading) begin.textContent = 'Preview unavailable. Reload to retry.';
    }
  }

  function show(step) {
    el(step).hidden = false;
    el(step).querySelector('h2').focus({preventScroll:true});
    window.scrollTo(0, 0);
  }

  begin.addEventListener('click', () => {
    if (started || begin.disabled) return;
    started = viewing = true;
    begin.disabled = true;
    try { sessionStorage.setItem(key, arm); } catch {}
    valid = !document.hidden;
    el('start').hidden = true;
    el('view').hidden = false;
    const end = () => {
      if (!viewing) return;
      viewing = false;
      el('view').hidden = true;
      show('recall');
    };
    // Start after the decoded image has had a chance to paint.
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(end, 5000)));
  });
  document.addEventListener('visibilitychange', () => {
    if (viewing && document.hidden) valid = false;
  });
  mobile.addEventListener('change', () => {
    if (viewing) valid = false;
    else if (!started) prepare();
  });
  el('next').addEventListener('click', () => {
    el('recall').hidden = true;
    show('finish');
  });
  function invalidate() {
    if (el('summary').hidden) return;
    ++revision;
    el('summary').hidden = true;
    el('share').value = '';
    el('message').textContent = 'Your answers changed. Copy them again before sharing.';
  }
  el('visit').addEventListener('click', () => {
    if (!opened) invalidate();
    opened = true;
  });
  el('finish').addEventListener('input', invalidate);

  el('copy').addEventListener('click', async () => {
    const attempt = ++revision;
    const names = ['what', 'when', 'how', 'prior', 'did', 'action', 'help'];
    const answers = names.map(id => {
      const label = el(id).parentNode.firstChild.textContent.trim();
      const value = el(id).value.trim().replace(/\s+/g, ' ') || '(skipped)';
      return label + ' ' + value;
    });
    const text = [
      'First impression • ' + device + (valid ? '' : ' • interrupted'),
      ...answers,
      'Test v4 • ' + arm + (repeat ? ' • repeat' : '') + (opened ? '' : ' • no link click')
    ].join('\n');
    el('summary').hidden = false;
    el('share').value = text;
    try {
      await navigator.clipboard.writeText(text);
      if (attempt === revision) el('message').textContent = 'Copied. Paste this back to the person who sent you the link.';
    } catch {
      if (attempt !== revision) return;
      el('share').select();
      el('message').textContent = 'Copy the selected answers and send them to the person who shared the link.';
    }
  });
  prepare();
})();

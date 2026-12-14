(() => {
  const one = s => document.querySelector(s);
  const tabs = [...document.querySelectorAll('[role=tab]')];
  const editor = one('#editor');
  const dialog = one('#setup');
  const scheme = one('#scheme');
  const install = one('#setup-action');
  const launch = one('#launch');
  const routes = {
    flawgate: ['Try 3 challenges', '#challenge-deal'],
    foresight: ['Try the swipe', './examples.html?example=gallery#swipe'],
    marketing: ['Use Marketing', './install.html#marketing']
  };
  const heading = one('h1');
  const lead = one('.lead');
  const headlines = {
    flawgate: ['Would you ', 'sign ', 'this?', 'AI shortened a $48,000 quote. The total stayed the same. Did the deal?'],
    foresight: [heading.firstChild.data, one('h1 span').firstChild.data, one('h1 em').textContent, lead.textContent],
    marketing: ['Why should ', 'I ', 'care?', 'FlawGate Marketing turns a list of features into a reason to buy.']
  };
  let current;
  const controls = [
    window.SilkglassEclipse?.page(scheme, {mode:'light', key:'flawgate-theme', width:70}),
    window.SilkglassGlide?.mount(one('[role=tablist]')),
    window.SilkglassInk?.mount(one('h1 em'))
  ];
  scheme.hidden = !controls[0];
  window.addEventListener('pagehide', event => {
    if (!event.persisted) controls.forEach(c => c?.destroy());
  });

  const field = one('#brief-text');
  const note = one('#brief-note');
  const picks = [...document.querySelectorAll('[data-pick]')];
  const drafts = new Map();
  let help;
  field.oninput = () => {
    drafts.set(editor.dataset.skill, field.value);
    note.textContent = help;
    one('#copy-brief').disabled = !field.value.trim();
  };
  for (const pick of picks) pick.onclick = () => {
    choose(one('#' + pick.dataset.pick));
    if (location.protocol !== 'file:') history.replaceState(null, '', '?skill=' + pick.dataset.pick);
  };
  one('#copy-brief').onclick = async () => {
    const value = field.value.trim(), selected = current;
    try {
      await navigator.clipboard.writeText(value);
      if (current === selected && field.value.trim() === value) note.textContent = 'Copied. ' + help;
    } catch {
      if (current !== selected) return;
      field.focus();
      field.select();
      note.textContent = 'Copy the selected text manually. ' + help;
    }
  };

  function choose(tab) {
    const id = tab.id;
    const proof = id === 'foresight';
    document.body.dataset.view = proof ? 'proof' : 'example';
    for (const selector of ['#buyer-case','#proof-start','#copy-buyer','#skills-title']) one(selector).hidden = !proof;
    launch.hidden = false;
    (proof ? one('#sample-foresight') : one('.actions')).append(launch);
    for (const button of tabs) {
      const active = button === tab;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
    }
    const [first, middle, last, context] = headlines[id];
    heading.firstChild.data = first;
    one('h1 span').firstChild.data = middle;
    one('h1 em').firstChild.data = last;
    lead.textContent = context;
    if (editor.dataset.skill !== id) controls[2]?.replay();
    current = one('#sample-' + id);
    const skill = current.querySelector('strong').textContent.slice(1);
    editor.dataset.skill = id;
    for (const pick of picks) pick.setAttribute('aria-pressed', String(id === pick.dataset.pick));
    field.value = drafts.get(id) ?? current.querySelector('p span').textContent;
    help = 'Select @' + skill + ' in Codex, then paste.';
    field.oninput();
    one('#brief').hidden = false;
    document.body.dataset.tone = {flawgate:'cobalt', foresight:'iris', marketing:'ember'}[id];
    one('#hint b:last-child').textContent = skill;
    one('#desk').textContent = one('#hint').textContent;
    one('#cli').textContent = 'In the CLI or IDE, use $' + skill.toLowerCase().replaceAll(' ', '-') + '.';
    one('.practice p').textContent = current.querySelector('p span').textContent;
    const [label, href] = routes[id];
    launch.firstChild.textContent = label + ' ';
    launch.href = href;
    for (const button of document.querySelectorAll('.copy')) {
      button.querySelector('span').textContent = button.dataset.copy === 'code' ? 'Copy' : 'Copy prompt';
    }
  }
  const compare = one('#compare-reply');
  const request = one('#request');
  const draft = one('#draft');
  const output = one('#review');
  const fix = one('#try-fix');
  const suggestion = 'What time after 6 pm works for you?';
  let review;
  function refresh() {
    if (!review) return;
    const before = request.value.trim(), after = draft.value.trim();
    const example = before === request.defaultValue;
    fix.hidden = true;
    output.dataset.state = '';
    if (!before || !after) {
      output.textContent = 'Enter both the request and the reply.';
      return;
    }
    const result = review(before, after);
    if (!result.items.length) {
      if (example && after === suggestion && result.checked.includes('deadline wording')) {
        output.dataset.state = 'fixed';
        output.textContent = '“After 6 pm” is back. You’re asking for a time that works for both of you.';
        return;
      }
      output.textContent = result.checked.length
        ? 'No mismatch detected in the terms checked. Confirm the details before sending.'
        : 'No supported terms found. Try a delivery date or a price.';
      return;
    }
    output.dataset.state = 'review';
    const lines = result.items.map(item => {
      const row = document.createElement('div');
      const title = document.createElement('strong');
      if (example && after === draft.defaultValue && item.title === 'Deadline wording changed') {
        title.textContent = '“After 6 pm” became “at 6 pm.”';
        row.append(title, document.createTextNode('They’ll expect you at 6. You only said you were free later.'));
        fix.hidden = false;
        return row;
      }
      title.textContent = item.title;
      row.append(title, document.createTextNode(item.question));
      return row;
    });
    output.replaceChildren(...lines);
  }
  async function openCheck() {
    if (!compare.open) compare.showModal();
    try {
      if (!review) ({review} = await import('./assets/foresight.mjs'));
      refresh();
    } catch {
      output.textContent = 'The local check could not load. Reopen the page online and try again.';
    }
  }
  compare.addEventListener('input', refresh);
  fix.addEventListener('click', () => {
    if (request.value.trim() !== request.defaultValue || draft.value.trim() !== draft.defaultValue) return;
    draft.value = suggestion;
    refresh();
    draft.focus();
  });
  one('#reset-comparison').addEventListener('click', () => {
    request.value = request.defaultValue;
    draft.value = draft.defaultValue;
    refresh();
  });
  one('#compare-reply .close').addEventListener('click', () => compare.close());
  compare.addEventListener('close', () => {
    if (location.hash === '#reply' && location.protocol !== 'file:') history.replaceState(null, '', '#flawgate');
  });
  const lab = one('#lab');
  let revision = 0;
  async function challenge(id) {
    const attempt = ++revision;
    if (!lab.open) lab.showModal();
    try {
      const {show} = await import('./challenge.mjs?v=install1');
      if (attempt === revision && lab.open) show(id);
    } catch {
      one('#lab-intro').textContent = 'The comparison could not load. Refresh the page online and try again.';
    }
  }
  one('#lab .close').addEventListener('click', () => lab.close());
  lab.addEventListener('close', () => {
    if (location.hash.startsWith('#challenge-') && location.protocol !== 'file:') history.replaceState(null, '', '#flawgate');
  });
  launch.addEventListener('click', event => {
    if (editor.dataset.skill !== 'flawgate' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.protocol !== 'file:') history.replaceState(null, '', '#challenge-deal');
    challenge('deal');
  });
  function fromUrl() {
    const named = new URLSearchParams(location.search).get('skill');
    const id = location.hash.slice(1) || named;
    const fallback = id === 'reply' || id?.startsWith('challenge-') ? tabs[0] : one('#foresight');
    choose(tabs.find(t => t.id === id) || fallback);
    if (id === 'answers') {
      one('#answers').open = true;
      one('#answers').scrollIntoView({block:'start'});
    }
    if (!id?.startsWith('challenge-') && lab.open) lab.close();
    if (id !== 'reply' && compare.open) compare.close();
    if (id === 'reply') openCheck();
    if (id?.startsWith('challenge-')) challenge(id.slice(10));
  }
  one('header a[href="#answers"]').addEventListener('click', () => { one('#answers').open = true; });
  fromUrl();
  window.addEventListener('hashchange', fromUrl);
  for (const [i, tab] of tabs.entries()) {
    tab.addEventListener('click', () => {
      const oldY = tab.getBoundingClientRect().top;
      choose(tab);
      window.scrollBy(0, tab.getBoundingClientRect().top - oldY);
      if (location.protocol !== 'file:') history.replaceState(null, '', '#' + tab.id);
    });
    tab.addEventListener('keydown', event => {
      const next = {ArrowLeft:(i+2)%3, ArrowRight:(i+1)%3, Home:0, End:2}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].focus();
      tabs[next].click();
    });
  }

  install.addEventListener('click', event => {
    if (!dialog.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    dialog.showModal();
  });
  const link = one('#send-setup');
  let linkTimer;
  link.addEventListener('click', async () => {
    const guide = one('.phone-link a');
    const status = link.querySelector('span');
    clearTimeout(linkTimer);
    try {
      await navigator.clipboard.writeText(guide.href);
      status.textContent = 'Link copied ✓';
    } catch {
      status.textContent = 'Hold the guide link to copy';
      guide.focus();
    }
    linkTimer = setTimeout(() => { status.textContent = 'Copy link for desktop'; }, 2600);
  });
  one('#setup .close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    const r = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right ||
        e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
  });

  for (const button of document.querySelectorAll('.copy')) {
    const status = button.querySelector('span');
    const label = status.textContent;
    let timer;
    button.addEventListener('click', async () => {
      const active = current;
      const source = {code:one('.command code'), practice:one('.practice p'),
        buyer:one('#sample-foresight p span'), sample:active.querySelector('p span')}[button.dataset.copy];
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(source.textContent);
        if (current !== active) return;
        status.textContent = 'Copied ✓';
        if (button.dataset.copy === 'buyer') one('#compare-steps').hidden = false;
      } catch {
        if (current !== active) return;
        if (button.dataset.copy === 'buyer') source.scrollIntoView({block:'center'});
        const range = document.createRange();
        range.selectNodeContents(source);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Copy manually';
      }
      timer = setTimeout(() => { status.textContent = label; }, 2100);
    });
  }
})();

// Silkglass 1.6.1 (MIT), served locally. The page also works without the effects.
(() => {
  const one = selector => document.querySelector(selector);
  const theme = one('#scheme');
  const headline = one('.summit em, .five-start em');
  const controls = [
    window.SilkglassEclipse?.page(theme, { mode: 'system', key: 'flawgate-theme', width: 68 }),
    window.SilkglassGlide?.mount(one('.ridge-nav'), { trackHash: true }),
    headline && window.SilkglassInk?.mount(headline)
  ];
  theme.hidden = !controls[0];
  window.addEventListener('pagehide', e => {
    if (!e.persisted) controls.forEach(control => control?.destroy());
  });
  const dialog = one('#quick-start');
  if (!dialog) return;

  const shortcuts = ['Codex', 'Codex CLI / IDE', 'Claude Code', 'Cursor', 'Windsurf', 'Antigravity'];
  const action = one('#setup-action');
  const pickers = document.querySelectorAll('.tool-select select, #install-editor');
  const panels = dialog.querySelectorAll('section');
  const people = one('#people');
  const sample = one('#sample-text');
  const mention = one('#mention');
  const practice = one('#practice-text');
  const cost = one('#cost');
  const question = one('#question');
  const hint = one('#hint');
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

  function selectEditor(index) {
    const panel = panels[index];
    pickers.forEach(picker => { picker.selectedIndex = index; });
    panels.forEach(item => { item.hidden = item !== panel; });
    action.href = panel.querySelector('a').href;
    action.querySelector('span').textContent = 'Install for ' + shortcuts[index];
    one('#tool-label').textContent = pickers[0].selectedOptions[0].textContent;
    mention.textContent = panel.dataset.mention;
    const hintCopy = panel.querySelector('.start-hint').cloneNode(true);
    hint.replaceChildren(...hintCopy.childNodes, ' Paste the prompt.');
  }
  for (const picker of pickers) {
    picker.addEventListener('change', () => selectEditor(picker.selectedIndex));
  }
  action.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !dialog.showModal) return;
    e.preventDefault();
    dialog.showModal();
  });
  one('.dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) dialog.close();
  });

  // Fixed example. Only the number of active seats changes. The full checker
  // below accepts arbitrary prompts, including different totals and seat counts.
  function updateExample() {
    const n = people.valueAsNumber;
    const unused = 40 - n;
    const usage = n === 40 ? '40 are active.' : n === 0 ? '0 are active.'
      : n === 1 ? '1 is active.' : 'Only ' + n + ' are active.';
    people.style.setProperty('--level', n / 40 * 100 + '%');
    one('#used').textContent = n;
    practice.textContent = sample.textContent = 'We pay $29,400 a year for 40 seats. ' + usage + ' Should we renew?';
    const amount = document.createElement('b');
    amount.textContent = money.format(unused * 735);
    if (unused) {
      cost.replaceChildren(unused + (unused === 1 ? ' unused seat costs ' : ' unused seats cost '), amount, ' a year.');
    } else {
      cost.textContent = 'All 40 seats are in use.';
    }
    question.textContent = n === 0 ? 'Check the cancellation deadline and how to export your data.'
      : n === 40 ? 'Ask whether the renewal keeps your $735 per-seat price.'
      : 'Ask for a ' + n + '-seat quote. Will the vendor keep the $735 rate?';
  }
  people.addEventListener('input', updateExample);
  selectEditor(0);
  updateExample();

  // The user selects the skill separately, so copy only the request.
  for (const button of document.querySelectorAll('[data-sample-copy]')) {
    const label = button.querySelector('[role=status]');
    const initial = label.textContent;
    let timer;
    button.addEventListener('click', async () => {
      const source = button.dataset.sampleCopy === 'code' ? button.parentNode.querySelector('code')
        : dialog.open ? practice : sample;
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(source.textContent);
        label.textContent = 'Copied ✓';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(source);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        label.textContent = 'Copy manually';
      }
      timer = setTimeout(() => { label.textContent = initial; }, 2400);
    });
  }
})();

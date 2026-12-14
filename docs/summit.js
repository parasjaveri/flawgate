// Silkglass 1.6.1 (MIT), served locally. The page also works without the effects.
(() => {
  const one = selector => document.querySelector(selector);
  const theme = one('#scheme');
  const headline = one('.summit em, .five-start em');
  const controls = [
    window.SilkglassEclipse?.page(theme, { mode: 'light', key: 'flawgate-theme', width: 68 }),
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

  function selectEditor(value) {
    const all = value === 'all';
    const panel = one('#pick-' + value);
    if (gallery) {
      const codex = value === '0' || value === '1';
      one('.premise').textContent = all || codex
        ? 'FlawGate Foresight asks what could go wrong even if every check passes. Your AI suggests a test.'
        : 'Use FlawGate in your editor to ask what a visitor could miss. The separate Foresight skill is included with Codex.';
      practice.textContent = sample.textContent = 'All four photos load. Is my gallery ready to publish?' +
        (all || codex ? '' : ' Suggest one test from a visitor’s perspective.');
      one('#setup-title').textContent = codex ? 'Install Foresight' : 'Install FlawGate';
    }
    pickers.forEach(picker => { picker.value = value; });
    panels.forEach(item => { item.hidden = item !== panel; });
    action.href = panel.querySelector('a').href;
    action.querySelector('span').textContent = all ? 'Install FlawGate' : 'Install for ' + shortcuts[value];
    one('#tool-label').textContent = pickers[0].selectedOptions[0].textContent;
    mention.textContent = panel.dataset.mention;
    const hintCopy = panel.querySelector('.start-hint').cloneNode(true);
    hint.replaceChildren(...hintCopy.childNodes, ' Paste the prompt.');
  }
  for (const picker of pickers) {
    picker.addEventListener('change', () => selectEditor(picker.value));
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
  // Start with the gallery. Keep the old seat example available by explicit request.
  function galleryStory() {
    document.body.dataset.tone = 'iris';
    const launch = one('.try-link');
    const demo = one('#swipe');
    const fault = demo.querySelector('[data-fault]');
    const photos = demo.querySelectorAll('.fg-track img');
    const summary = one('#gallery-story').content.cloneNode(true);
    const preview = summary.querySelector('.photo-strip');
    for (const photo of photos) {
      const tile = document.createElement('span');
      const duplicate = photo.cloneNode();
      duplicate.alt = '';
      tile.append(duplicate);
      preview.append(tile);
    }
    const test = summary.querySelector('.gallery-test');
    const start = () => {
      if (!demo.classList.contains('broken')) fault.click();
      const track = demo.querySelector('.fg-track');
      track.scrollLeft = 0;
      requestAnimationFrame(() => track.focus({preventScroll:true}));
    };
    launch.href = '#swipe';
    launch.firstChild.textContent = 'Try the swipe ';
    for (const link of [launch, test]) {
      link.addEventListener('click', event => {
        if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) start();
      });
    }
    // A shared or refreshed deep link must reproduce the same starting fault.
    document.addEventListener('DOMContentLoaded', () => {
      if (location.hash === '#swipe') start();
    }, {once:true});
    one('.summit').classList.add('gallery-story');
    people.parentElement.replaceWith(summary);
    one('#pick-all').dataset.mention = 'FlawGate Foresight';
    one('#pick-all .start-hint').textContent = 'Choose Foresight in Codex or Antigravity, or use FlawGate in another editor.';
    one('#pick-0').dataset.mention = '@FlawGate Foresight';
    one('#pick-0').querySelector('.start-hint b:last-child').textContent = 'FlawGate Foresight';
    one('#pick-1').dataset.mention = '$flawgate-foresight';
    one('#pick-1').querySelector('.start-hint b').textContent = '$flawgate-foresight';
  }
  const gallery = new URLSearchParams(location.search).get('example') !== 'renewal';
  if (gallery) {
    galleryStory();
  } else {
    one('#editor').setAttribute('aria-label', 'Interactive renewal example');
    cost.setAttribute('for', 'people');
    people.parentElement.hidden = false;
    people.addEventListener('input', updateExample);
    updateExample();
  }
  selectEditor('all');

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

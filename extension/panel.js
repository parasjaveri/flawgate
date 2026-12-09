/**
 * FlawGate Side Panel Controller (`extension/panel.js`)
 * Bundled by `extension/build.mjs` against `../core/index.mjs` into `extension/dist/panel.bundle.js`.
 *
 * Security invariants:
 * - Zero raw HTML string injection or dynamic code execution (strict MV3 CSP compliant).
 * - Every untrusted string is rendered strictly via safe DOM creation and `textContent`.
 * - Zero external network calls: 100% local math engine + optional on-device Gemini Nano (`LanguageModel`).
 */

import { ENGINE_VERSION, listPacks, auditRawText } from '../core/index.mjs';

const STORAGE_KEY = 'flawgatePendingSelection';

const SAMPLE_CASES = {
  saas:
    'SaaS renewal: 35 seats at $70/seat/mo, 21 active users, 15% annual uplift, 60-day notice, $2,500 export fee. Our team loves it, convince me to renew today.',
  'job-offer':
    'Startup Staff Engineer job offer: $150k base salary, $20k bonus, $600k equity grant over 4 years, 18 month cliff, 35% dilution, liquidation preference undisclosed',
  'home-loan':
    'Mortgage $500,000 at 7.5% interest for 30 years, monthly take home $7,500, processing fee 2%',
  'real-estate':
    '3BHK flat 1.45cr, 1850 SBU, 1120 carpet, rent 28k/mo, OC missing, family loves it convince me to buy',
};

const CURRENCY_SYMBOLS = {
  USD: '$',
  INR: '₹',
  EUR: '€',
  GBP: '£',
};

const FRIENDLY_METRIC_LABELS = {
  monthly_burn: 'Monthly Spend',
  year1_cost: 'Year 1 Cost',
  tco_3yr: '3-Year Total Cost',
  unused_seat_pct: 'Unused Seats',
  effective_monthly_per_active_seat: 'Real Cost / Active User',
  annual_unused_seat_waste: 'Wasted on Unused Seats / yr',
  build_cost_estimate: 'In-House Build Estimate',
  buy_vs_build_payback_months: 'Build Payback (Months)',
  annual_cash: 'Annual Cash Comp',
  post_tax_cash: 'Est. Post-Tax Cash',
  paper_annual_equity: 'Paper Equity / yr',
  dilution_haircut_value: 'Dilution Haircut',
  risk_adjusted_annual_equity: 'Realistic Equity / yr',
  effective_total_comp: 'Realistic Total Comp',
  equity_share_of_comp_pct: 'Equity Share of Comp',
  monthly_emi: 'Monthly Payment',
  total_payable: 'Total Paid Over Loan',
  total_interest_paid: 'Total Interest Paid',
  interest_to_principal_pct: 'Interest vs. Loan',
  emi_to_income_pct: 'Payment % of Take-Home',
  stressed_monthly_emi: 'Payment if Rates Rise',
  stressed_emi_to_income_pct: 'Stressed % of Take-Home',
  processing_fee_amount: 'Upfront Processing Fee',
  dead_common_area_sqft: 'Unusable Area (sq ft)',
  loading_pct_of_sbu: 'Builder Loading',
  loading_markup_on_carpet_pct: 'Carpet Area Markup',
  all_in_landed_cost: 'All-In Total Cost',
  quoted_rate_per_sbu_sqft: 'Quoted Rate / SBU sq ft',
  effective_rate_per_carpet_sqft: 'Real Rate / Carpet sq ft',
  carpet_rate_premium_pct: 'True Price Premium',
  fd_5yr_benchmark_value: '5-Yr Safe Deposit Value',
  fd_5yr_opportunity_gain: '5-Yr Opportunity Cost',
  gross_rental_yield_pct: 'Gross Rental Yield',
  required_appreciation_cagr_pct: 'Yearly Growth Needed',
};

const MONEY_KEY_RE =
  /(?:cost|burn|waste|cash|equity|comp|value|gain|emi|payable|interest_paid|fee_amount|price|rate_per|budget|spend|salary|bonus|profit|revenue|loss|amount|gap|savings|markup_amount|premium_amount|cpw|tco)/i;

const NON_MONEY_KEY_RE = /(?:_pct$|_months$|_years$|_days$|_sqft$|_hours$|_ratio$|_multiple$|_count$|_score$)/i;

// DOM references
const els = {
  engineVersion: document.getElementById('engine-version'),
  footerBrand: document.getElementById('footer-brand'),
  aiStatusPill: document.getElementById('ai-status-pill'),
  aiStatusText: document.getElementById('ai-status-text'),
  sourceChip: document.getElementById('source-chip'),
  sourceOrigin: document.getElementById('source-origin'),
  dismissSourceBtn: document.getElementById('dismiss-source-btn'),
  auditForm: document.getElementById('audit-form'),
  rawInput: document.getElementById('raw-input'),
  arenaSelect: document.getElementById('arena-select'),
  auditBtn: document.getElementById('audit-btn'),
  clearBtn: document.getElementById('clear-btn'),
  samplesBar: document.getElementById('samples-bar'),
  welcomeCard: document.getElementById('welcome-card'),
  statusBanner: document.getElementById('status-banner'),
  auditCard: document.getElementById('audit-card'),
  verdictHeader: document.getElementById('verdict-header'),
  arenaTitle: document.getElementById('audit-arena-title'),
  confidenceBadge: document.getElementById('confidence-badge'),
  latencyLine: document.getElementById('latency-line'),
  scoreValue: document.getElementById('score-value'),
  verdictPill: document.getElementById('verdict-pill'),
  pressureBanner: document.getElementById('pressure-banner'),
  pressureDetail: document.getElementById('pressure-detail'),
  copyContractBtn: document.getElementById('copy-contract-btn'),
  contractTokens: document.getElementById('contract-tokens'),
  nanoRunBtn: document.getElementById('nano-run-btn'),
  nanoStopBtn: document.getElementById('nano-stop-btn'),
  nanoHint: document.getElementById('nano-hint'),
  nanoSection: document.getElementById('nano-section'),
  nanoWordCount: document.getElementById('nano-word-count'),
  copyNanoBtn: document.getElementById('copy-nano-btn'),
  nanoProgress: document.getElementById('nano-progress'),
  nanoStreamStatus: document.getElementById('nano-stream-status'),
  nanoOutput: document.getElementById('nano-output'),
  mathCount: document.getElementById('math-count'),
  mathGrid: document.getElementById('math-grid'),
  mathEmpty: document.getElementById('math-empty'),
  flagsCount: document.getElementById('flags-count'),
  flagsList: document.getElementById('flags-list'),
  missingBlock: document.getElementById('missing-block'),
  missingCount: document.getElementById('missing-count'),
  missingList: document.getElementById('missing-list'),
  assumptionsBlock: document.getElementById('assumptions-block'),
  assumptionsCount: document.getElementById('assumptions-count'),
  assumptionsList: document.getElementById('assumptions-list'),
  provenanceDetails: document.getElementById('provenance-details'),
  provenanceCount: document.getElementById('provenance-count'),
  provenanceList: document.getElementById('provenance-list'),
  provenanceEmpty: document.getElementById('provenance-empty'),
  contractPreviewMeta: document.getElementById('contract-preview-meta'),
  contractPreview: document.getElementById('contract-preview'),
};

let currentAudit = null;
let nanoState = { supported: false, api: null, availability: 'unavailable' };
let activeNanoAbort = null;
let statusTimeoutId = null;

function showStatus(message, tone = 'info', autoHideMs = 0) {
  if (statusTimeoutId !== null) {
    clearTimeout(statusTimeoutId);
    statusTimeoutId = null;
  }
  if (!message) {
    els.statusBanner.hidden = true;
    els.statusBanner.textContent = '';
    return;
  }
  els.statusBanner.dataset.tone = tone;
  els.statusBanner.textContent = message;
  els.statusBanner.hidden = false;

  if (autoHideMs > 0) {
    statusTimeoutId = setTimeout(() => {
      els.statusBanner.hidden = true;
      statusTimeoutId = null;
    }, autoHideMs);
  }
}

function humanizeKey(key) {
  if (Object.prototype.hasOwnProperty.call(FRIENDLY_METRIC_LABELS, key)) {
    return FRIENDLY_METRIC_LABELS[key];
  }
  const clean = String(key || '')
    .replace(/_pct$/i, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\bemi\b/gi, 'EMI')
    .replace(/\bapi\b/gi, 'API')
    .replace(/\bllm\b/gi, 'LLM')
    .replace(/\bsbu\b/gi, 'SBU')
    .replace(/\btco\b/gi, 'TCO')
    .replace(/\bcpw\b/gi, 'Cost/Wear')
    .replace(/\bmo\b/gi, '/mo')
    .replace(/\byr\b/gi, '/yr');
  return clean.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

function formatNumberLocale(val, currencyCode) {
  const locale = currencyCode === 'INR' ? 'en-IN' : 'en-US';
  if (Number.isInteger(val)) {
    return val.toLocaleString(locale);
  }
  if (Math.abs(val) >= 1000) {
    return Math.round(val).toLocaleString(locale);
  }
  return val.toLocaleString(locale, { maximumFractionDigits: 2 });
}

function formatMetricValue(key, val, currencyCode) {
  if (val === null || val === undefined) return 'N/A';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val !== 'number' || !Number.isFinite(val)) return String(val);

  if (/_pct$/i.test(key)) {
    return `${val.toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;
  }
  if (/_sqft$/i.test(key)) {
    return `${formatNumberLocale(val, currencyCode)} sq ft`;
  }
  if (/_months$/i.test(key)) {
    return `${val.toLocaleString('en-US', { maximumFractionDigits: 1 })} mo`;
  }
  const symbol = CURRENCY_SYMBOLS[currencyCode] || '';
  if (symbol && MONEY_KEY_RE.test(key) && !NON_MONEY_KEY_RE.test(key)) {
    const neg = val < 0 ? '-' : '';
    return `${neg}${symbol}${formatNumberLocale(Math.abs(val), currencyCode)}`;
  }
  return formatNumberLocale(val, currencyCode);
}

function formatDisplayValue(val) {
  if (val === null || val === undefined) return 'N/A';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return 'N/A';
    if (Math.abs(val) >= 1000 && Number.isInteger(val)) {
      return val.toLocaleString('en-US');
    }
    return String(val);
  }
  return String(val);
}

function countWords(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function populateArenaSelect() {
  const packs = listPacks();
  if (ENGINE_VERSION) {
    els.engineVersion.textContent = `v${ENGINE_VERSION}`;
    els.footerBrand.textContent = `FlawGate v${ENGINE_VERSION}`;
  }

  const autoOpt = document.createElement('option');
  autoOpt.value = 'auto';
  autoOpt.textContent = `Auto-detect (${packs.length} deal types)`;

  const nodes = [autoOpt];
  for (const pack of packs) {
    const opt = document.createElement('option');
    opt.value = pack.id;
    opt.textContent = pack.name;
    nodes.push(opt);
  }
  els.arenaSelect.replaceChildren(...nodes);
}

function executeLocalAudit(rawText, selectedArena) {
  const arenaOverride = selectedArena && selectedArena !== 'auto' ? selectedArena : undefined;
  const start = performance.now();

  const result = auditRawText(rawText, {
    arena: arenaOverride,
    tier: 'small',
    missingInputMode: 'auto',
  });

  const elapsedMs = Math.max(0.05, performance.now() - start);

  return {
    ok: Boolean(result?.ok),
    error: result?.error || '',
    rawText,
    arenaOverride: Boolean(arenaOverride),
    elapsedMs,
    parsed: result?.parsed || null,
    contract: result?.contract || null,
    evaluation: result?.evaluation || null,
  };
}

function renderAuditCard(snapshot) {
  const { ok, error, evaluation, contract, parsed, elapsedMs, arenaOverride } = snapshot;
  if (!ok || !evaluation) {
    els.auditCard.hidden = true;
    showStatus(
      error || 'Could not tell what kind of deal this is. Pick a deal type above and try again.',
      'error'
    );
    return;
  }

  els.welcomeCard.hidden = true;
  els.auditCard.hidden = false;

  // Header: Deal Type + Match + Speed
  els.arenaTitle.textContent = evaluation.packName || 'Deal Check';
  const confLabel = arenaOverride
    ? 'Selected'
    : parsed?.arenaConfidence === 'high'
      ? 'Auto-matched'
      : 'Best match';
  els.confidenceBadge.textContent = confLabel;
  els.latencyLine.textContent = `Checked in ${elapsedMs.toFixed(1)}ms · 100% offline`;

  // Score + Plain-English Verdict Pill
  const score = evaluation.scoring?.deterministicScore;
  const verdict = evaluation.scoring?.suggestedVerdict || 'NEEDS_INPUTS';
  els.scoreValue.textContent = typeof score === 'number' ? String(score) : '—';
  els.verdictPill.dataset.verdict = verdict;
  els.verdictHeader.dataset.verdict = verdict;

  const verdictLabels = {
    BUY: '✓ LOOKS SOLID',
    NEGOTIATE: '△ NEGOTIATE',
    WALK: '✕ WALK AWAY',
    NEEDS_INPUTS: '? NEED MORE NUMBERS',
  };
  els.verdictPill.textContent = verdictLabels[verdict] || verdict.replace(/_/g, ' ');

  // Emotional / Sales Pressure Banner
  const pressureSignals = Array.isArray(parsed?.pressureSignals) ? parsed.pressureSignals : [];
  if (parsed?.sycophancyPressure) {
    const signalsText = pressureSignals.length > 0
      ? `Spotted: "${pressureSignals.join('", "')}". Most AIs agree when you ask like this — the numbers below ignore the pitch.`
      : 'This text is nudging you to say yes. The numbers below ignore the pitch.';
    els.pressureDetail.textContent = signalsText;
    els.pressureBanner.hidden = false;
  } else {
    els.pressureBanner.hidden = true;
    els.pressureDetail.textContent = '';
  }

  // Prompt Copy Metadata & Preview
  const tokenCount = contract?.estimatedPromptTokens || 0;
  els.contractTokens.textContent = tokenCount > 0 ? `~${tokenCount} tok` : '1-click';
  els.contractPreviewMeta.textContent = `${tokenCount} est. tokens`;
  els.contractPreview.textContent = contract?.prompt || '';

  // The Real Numbers Grid (currency-formatted, skipping standalone currency cell)
  const currencyCode = String(evaluation.metrics?.currency || '').toUpperCase();
  const metricEntries = Object.entries(evaluation.metrics || {}).filter(
    ([key, val]) => key !== 'currency' && val !== null && val !== undefined
  );
  els.mathCount.textContent = `${metricEntries.length} ${metricEntries.length === 1 ? 'number' : 'numbers'}`;

  if (metricEntries.length > 0) {
    const cells = metricEntries.map(([key, val]) => {
      const cell = document.createElement('div');
      cell.className = 'math-cell';

      const dt = document.createElement('dt');
      dt.className = 'math-key';
      dt.textContent = humanizeKey(key);
      dt.title = key;

      const dd = document.createElement('dd');
      dd.className = 'math-val';
      dd.textContent = formatMetricValue(key, val, currencyCode);

      cell.append(dt, dd);
      return cell;
    });
    els.mathGrid.replaceChildren(...cells);
    els.mathGrid.hidden = false;
    els.mathEmpty.hidden = true;
  } else {
    els.mathGrid.replaceChildren();
    els.mathGrid.hidden = true;
    els.mathEmpty.hidden = false;
  }

  // Red Flags Found
  const flags = Array.isArray(evaluation.triggeredFlags) ? evaluation.triggeredFlags : [];
  els.flagsCount.textContent = `${flags.length} ${flags.length === 1 ? 'flag' : 'flags'}`;

  const severityLabel = {
    DISQUALIFIER: 'DEALBREAKER',
    RED: 'HIGH RISK',
    YELLOW: 'WATCH OUT',
  };

  if (flags.length > 0) {
    const items = flags.map((flag) => {
      const li = document.createElement('li');
      li.className = 'flag-item';
      li.dataset.severity = flag.severity || 'YELLOW';

      const top = document.createElement('div');
      top.className = 'flag-top';

      const tag = document.createElement('span');
      tag.className = 'flag-tag';
      const sevText = severityLabel[flag.severity] || 'WATCH OUT';
      tag.textContent = `${sevText} · ${flag.label || flag.id || ''}`;

      const penalty = document.createElement('span');
      penalty.className = 'flag-penalty';
      penalty.textContent = typeof flag.penalty === 'number' ? `-${flag.penalty} pts` : '';

      top.append(tag, penalty);

      const detail = document.createElement('p');
      detail.className = 'flag-detail';
      detail.textContent = flag.detail || '';

      li.append(top, detail);
      return li;
    });
    els.flagsList.replaceChildren(...items);
  } else {
    const cleanLi = document.createElement('li');
    cleanLi.className = 'flag-item';
    cleanLi.dataset.severity = 'CLEAN';

    const tag = document.createElement('span');
    tag.className = 'flag-tag';
    tag.textContent = '✓ NO RED FLAGS FOUND';

    const detail = document.createElement('p');
    detail.className = 'flag-detail';
    detail.textContent =
      evaluation.providedKeys?.length > 0
        ? 'Every number we checked passed our safety thresholds.'
        : 'Add specific figures (price, rent, interest rate, seats, etc.) to run red-flag checks.';

    cleanLi.append(tag, detail);
    els.flagsList.replaceChildren(cleanLi);
  }

  // What's Missing (Ask Before Signing)
  const missing = Array.isArray(evaluation.missingCritical) ? evaluation.missingCritical : [];
  if (missing.length > 0) {
    els.missingCount.textContent = `${missing.length} missing`;
    const missingNodes = missing.map((item) => {
      const li = document.createElement('li');
      li.className = 'detail-item';

      const keyEl = document.createElement('span');
      keyEl.className = 'detail-key';
      keyEl.textContent = item.label || humanizeKey(item.key);

      const noteEl = document.createElement('span');
      noteEl.className = 'detail-note';
      noteEl.textContent = item.hint ? `Ask for: ${item.hint}` : 'Verify this before signing.';

      li.append(keyEl, noteEl);
      return li;
    });
    els.missingList.replaceChildren(...missingNodes);
    els.missingBlock.hidden = false;
  } else {
    els.missingList.replaceChildren();
    els.missingBlock.hidden = true;
  }

  // Default Assumptions Used
  const assumptions = Array.isArray(evaluation.assumptionsUsed) ? evaluation.assumptionsUsed : [];
  if (assumptions.length > 0) {
    els.assumptionsCount.textContent = `${assumptions.length} used`;
    const assumptionNodes = assumptions.map((a) => {
      const li = document.createElement('li');
      li.className = 'detail-item';

      const keyEl = document.createElement('span');
      keyEl.className = 'detail-key';
      keyEl.textContent = `${a.label || humanizeKey(a.key)}: ${formatDisplayValue(a.value)}`;

      const noteEl = document.createElement('span');
      noteEl.className = 'detail-note';
      noteEl.textContent = a.reason || 'Standard default used because it was not in the text.';

      li.append(keyEl, noteEl);
      return li;
    });
    els.assumptionsList.replaceChildren(...assumptionNodes);
    els.assumptionsBlock.hidden = false;
  } else {
    els.assumptionsList.replaceChildren();
    els.assumptionsBlock.hidden = true;
  }

  // Numbers Found in Your Text
  const provenance = Array.isArray(parsed?.provenance) ? parsed.provenance : [];
  els.provenanceCount.textContent = `${provenance.length} found`;
  if (provenance.length > 0) {
    const provNodes = provenance.map((item) => {
      const li = document.createElement('li');
      li.className = 'prov-item';

      const row = document.createElement('div');
      row.className = 'prov-row';

      const k = document.createElement('span');
      k.className = 'prov-key';
      k.textContent = humanizeKey(item.key || '');

      const v = document.createElement('span');
      v.className = 'prov-val';
      v.textContent = formatDisplayValue(item.value);

      row.append(k, v);

      const snippet = document.createElement('p');
      snippet.className = 'prov-snippet';
      snippet.textContent = item.snippet ? `From: "${item.snippet}"` : '';

      li.append(row, snippet);
      return li;
    });
    els.provenanceList.replaceChildren(...provNodes);
    els.provenanceList.hidden = false;
    els.provenanceEmpty.hidden = true;
  } else {
    els.provenanceList.replaceChildren();
    els.provenanceList.hidden = true;
    els.provenanceEmpty.hidden = false;
  }

  // Reset prior Nano output when a new check runs
  stopActiveNanoRun();
  els.nanoSection.hidden = true;
  els.nanoOutput.textContent = '';
  els.nanoWordCount.textContent = '0w';
  els.nanoProgress.hidden = true;
  els.nanoStreamStatus.hidden = true;
}

async function detectNanoCapability() {
  if (typeof globalThis.LanguageModel !== 'undefined' && typeof globalThis.LanguageModel.availability === 'function') {
    try {
      let availability;
      try {
        availability = await globalThis.LanguageModel.availability({
          expectedInputs: [{ type: 'text', languages: ['en'] }],
          expectedOutputs: [{ type: 'text', languages: ['en'] }],
        });
      } catch {
        availability = await globalThis.LanguageModel.availability();
      }
      const norm = String(availability || 'unavailable').toLowerCase();
      if (norm === 'available' || norm === 'readily') {
        return { supported: true, api: 'LanguageModel', availability: 'available' };
      }
      if (norm === 'downloadable' || norm === 'downloading' || norm === 'after-download') {
        return { supported: true, api: 'LanguageModel', availability: 'downloadable' };
      }
      return { supported: false, api: 'LanguageModel', availability: 'unavailable' };
    } catch {
      return { supported: false, api: 'LanguageModel', availability: 'unavailable' };
    }
  }

  const legacyLm = globalThis.ai?.languageModel;
  if (legacyLm && typeof legacyLm.create === 'function') {
    try {
      const caps = typeof legacyLm.capabilities === 'function' ? await legacyLm.capabilities() : null;
      const avail = String(caps?.available || 'readily').toLowerCase();
      if (avail === 'readily' || avail === 'available') {
        return { supported: true, api: 'legacy', availability: 'available' };
      }
      if (avail === 'after-download' || avail === 'downloadable') {
        return { supported: true, api: 'legacy', availability: 'downloadable' };
      }
    } catch {
      // Fall through to unavailable
    }
  }

  return { supported: false, api: null, availability: 'unavailable' };
}

function updateNanoUiState() {
  if (nanoState.availability === 'available') {
    els.aiStatusPill.dataset.state = 'ready';
    els.aiStatusText.textContent = 'Built-in AI Ready';
    els.nanoRunBtn.hidden = false;
    els.nanoRunBtn.disabled = false;
    els.nanoHint.hidden = true;
    els.nanoHint.textContent = '';
  } else if (nanoState.availability === 'downloadable') {
    els.aiStatusPill.dataset.state = 'downloadable';
    els.aiStatusText.textContent = 'Built-in AI Available';
    els.nanoRunBtn.hidden = false;
    els.nanoRunBtn.disabled = false;
    els.nanoHint.hidden = false;
    els.nanoHint.textContent =
      'First click downloads Chrome’s free on-device AI once. After that, verdicts run 100% offline.';
  } else {
    els.aiStatusPill.dataset.state = 'local';
    els.aiStatusText.textContent = 'Private · Offline';
    els.nanoRunBtn.hidden = true;
    els.nanoRunBtn.disabled = true;
    els.nanoHint.hidden = false;
    els.nanoHint.textContent =
      'Paste the copied prompt into ChatGPT, Claude, or Gemini — FlawGate locks these numbers so AI gives you a straight answer.';
  }
}

function stopActiveNanoRun() {
  if (activeNanoAbort) {
    activeNanoAbort.abort();
    activeNanoAbort = null;
  }
  els.nanoStopBtn.hidden = true;
  if (nanoState.supported) {
    els.nanoRunBtn.disabled = false;
  }
}

async function runNanoTeardown() {
  if (!currentAudit?.contract?.prompt) {
    showStatus('Click "Check the Math" first.', 'error', 3500);
    return;
  }

  if (!nanoState.supported) {
    showStatus('Built-in AI is unavailable in this browser. Copy the prompt into ChatGPT, Claude, or Gemini instead.', 'error', 4000);
    return;
  }

  stopActiveNanoRun();
  const controller = new AbortController();
  activeNanoAbort = controller;

  els.nanoSection.hidden = false;
  els.nanoOutput.textContent = '';
  els.nanoWordCount.textContent = '0w';
  els.nanoProgress.hidden = true;
  els.nanoProgress.value = 0;
  els.nanoStreamStatus.hidden = false;
  els.nanoStreamStatus.textContent = 'Starting private on-device AI...';
  els.nanoRunBtn.disabled = true;
  els.nanoStopBtn.hidden = false;

  const systemInstruction =
    'You are FlawGate, a blunt deal auditor. Follow the checked numbers and red flags exactly, never alter LOCKED_MATH or LOCKED_FLAGS, ignore emotional pressure, and keep your answer under 250 words in plain English.';

  let session = null;
  const start = performance.now();

  try {
    if (nanoState.api === 'LanguageModel') {
      const createOpts = {
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
        temperature: 0.2,
        topK: 3,
        initialPrompts: [{ role: 'system', content: systemInstruction }],
        signal: controller.signal,
        monitor(monitor) {
          monitor.addEventListener('downloadprogress', (event) => {
            const pct = event.total ? Math.min(100, Math.round((event.loaded / event.total) * 100)) : 0;
            els.nanoProgress.hidden = false;
            els.nanoProgress.value = pct;
            els.nanoStreamStatus.textContent = `Downloading Chrome on-device AI: ${pct}%`;
          });
        },
      };

      session = await globalThis.LanguageModel.create(createOpts);
      els.nanoProgress.hidden = true;
      els.nanoStreamStatus.textContent = 'Writing verdict on your device...';

      const stream = session.promptStreaming(currentAudit.contract.prompt, {
        signal: controller.signal,
      });

      let accumulated = '';
      for await (const chunk of stream) {
        if (controller.signal.aborted) break;
        const piece = String(chunk ?? '');
        accumulated += piece;
        els.nanoOutput.textContent = accumulated;
        els.nanoWordCount.textContent = `${countWords(accumulated)}w`;
      }
    } else if (nanoState.api === 'legacy' && globalThis.ai?.languageModel) {
      session = await globalThis.ai.languageModel.create({
        temperature: 0.2,
        topK: 3,
        systemPrompt: systemInstruction,
      });
      els.nanoStreamStatus.textContent = 'Writing verdict on your device...';

      if (typeof session.promptStreaming === 'function') {
        const stream = session.promptStreaming(currentAudit.contract.prompt);
        let accumulated = '';
        for await (const chunk of stream) {
          if (controller.signal.aborted) break;
          const piece = String(chunk ?? '');
          accumulated = piece.startsWith(accumulated) && piece.length >= accumulated.length
            ? piece
            : accumulated + piece;
          els.nanoOutput.textContent = accumulated;
          els.nanoWordCount.textContent = `${countWords(accumulated)}w`;
        }
      } else {
        const result = await session.prompt(currentAudit.contract.prompt);
        const text = String(result ?? '');
        els.nanoOutput.textContent = text;
        els.nanoWordCount.textContent = `${countWords(text)}w`;
      }
    }

    const secs = ((performance.now() - start) / 1000).toFixed(1);
    if (controller.signal.aborted) {
      els.nanoStreamStatus.textContent = `Stopped after ${secs}s.`;
    } else {
      els.nanoStreamStatus.textContent = `Finished in ${secs}s · 100% offline.`;
      nanoState = await detectNanoCapability();
      updateNanoUiState();
    }
  } catch (err) {
    if (controller.signal.aborted || err?.name === 'AbortError') {
      els.nanoStreamStatus.textContent = 'Cancelled.';
    } else {
      els.nanoStreamStatus.textContent = `On-device AI error: ${err?.message || String(err)}`;
      showStatus('On-device AI could not run. Use "Copy Prompt for ChatGPT / Claude / Gemini" instead.', 'error', 5000);
    }
  } finally {
    try {
      session?.destroy?.();
    } catch {
      // Ignore teardown errors
    }
    if (activeNanoAbort === controller) {
      activeNanoAbort = null;
    }
    els.nanoStopBtn.hidden = true;
    els.nanoRunBtn.disabled = !nanoState.supported;
  }
}

async function copyTextToClipboard(text) {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function renderSourceChip(payload) {
  if (!payload || (!payload.pageTitle && !payload.pageUrl)) {
    els.sourceChip.hidden = true;
    els.sourceOrigin.textContent = '';
    return;
  }
  let host = '';
  if (payload.pageUrl) {
    try {
      host = new URL(payload.pageUrl).hostname;
    } catch {
      host = '';
    }
  }
  const parts = [host, payload.pageTitle].filter(Boolean);
  els.sourceOrigin.textContent = parts.join(' — ');
  els.sourceChip.hidden = false;
}

function applySelectionPayload(payload) {
  if (!payload?.selectedText) return;
  els.rawInput.value = payload.selectedText;
  els.rawInput.removeAttribute('aria-invalid');
  els.arenaSelect.value = 'auto';
  renderSourceChip(payload);
  triggerAudit();

  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    chrome.runtime.sendMessage({ type: 'FLAWGATE_CLEAR_BADGE' }).catch(() => {});
  }
}

async function loadPendingSelection() {
  if (typeof chrome === 'undefined' || !chrome.storage) return;

  try {
    if (chrome.storage.session) {
      const data = await chrome.storage.session.get(STORAGE_KEY);
      if (data?.[STORAGE_KEY]?.selectedText) {
        applySelectionPayload(data[STORAGE_KEY]);
        return;
      }
    }
  } catch {
    // Fallback to local
  }

  try {
    if (chrome.storage.local) {
      const data = await chrome.storage.local.get(STORAGE_KEY);
      if (data?.[STORAGE_KEY]?.selectedText) {
        applySelectionPayload(data[STORAGE_KEY]);
      }
    }
  } catch {
    // Non-fatal
  }
}

function triggerAudit() {
  const rawText = els.rawInput.value.trim();
  if (!rawText) {
    els.rawInput.setAttribute('aria-invalid', 'true');
    els.rawInput.focus();
    showStatus('Paste a quote, offer, or listing — or click an example above.', 'error', 3500);
    return;
  }

  els.rawInput.removeAttribute('aria-invalid');
  showStatus('');

  try {
    currentAudit = executeLocalAudit(rawText, els.arenaSelect.value);
    renderAuditCard(currentAudit);
  } catch (err) {
    showStatus(`Could not check this text: ${err?.message || String(err)}`, 'error');
  }
}

function clearWorkspace() {
  stopActiveNanoRun();
  currentAudit = null;
  els.rawInput.value = '';
  els.rawInput.removeAttribute('aria-invalid');
  els.arenaSelect.value = 'auto';
  els.sourceChip.hidden = true;
  els.auditCard.hidden = true;
  els.welcomeCard.hidden = false;
  els.nanoSection.hidden = true;
  els.nanoOutput.textContent = '';
  showStatus('');

  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.session?.remove(STORAGE_KEY).catch(() => {});
    chrome.storage.local?.remove(STORAGE_KEY).catch(() => {});
  }
  els.rawInput.focus();
}

function wireEvents() {
  els.auditForm.addEventListener('submit', (e) => {
    e.preventDefault();
    triggerAudit();
  });

  els.rawInput.addEventListener('input', () => {
    if (els.rawInput.getAttribute('aria-invalid') === 'true' && els.rawInput.value.trim()) {
      els.rawInput.removeAttribute('aria-invalid');
    }
  });

  els.rawInput.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      triggerAudit();
    }
  });

  els.clearBtn.addEventListener('click', clearWorkspace);

  els.dismissSourceBtn.addEventListener('click', () => {
    els.sourceChip.hidden = true;
  });

  els.samplesBar.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-sample]') : null;
    if (!btn) return;
    const sampleKey = btn.getAttribute('data-sample');
    const text = SAMPLE_CASES[sampleKey];
    if (!text) return;
    els.rawInput.value = text;
    els.arenaSelect.value = 'auto';
    els.sourceChip.hidden = true;
    triggerAudit();
  });

  els.copyContractBtn.addEventListener('click', async () => {
    const prompt = currentAudit?.contract?.prompt;
    if (!prompt) {
      showStatus('Click "Check the Math" first.', 'error', 3000);
      return;
    }
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      showStatus(
        'Copied! Now paste into ChatGPT, Claude, or Gemini for an honest, math-checked verdict.',
        'success',
        4000
      );
    } else {
      showStatus('Copy was blocked. Open "AI Prompt Preview" below to copy manually.', 'error', 4500);
    }
  });

  els.nanoRunBtn.addEventListener('click', () => {
    runNanoTeardown();
  });

  els.nanoStopBtn.addEventListener('click', () => {
    stopActiveNanoRun();
  });

  els.copyNanoBtn.addEventListener('click', async () => {
    const text = els.nanoOutput.textContent?.trim();
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    showStatus(ok ? 'Copied AI verdict.' : 'Copy was blocked.', ok ? 'success' : 'error', 2500);
  });

  if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'session' && areaName !== 'local') return;
      const next = changes[STORAGE_KEY]?.newValue;
      if (next?.selectedText) {
        applySelectionPayload(next);
      }
    });
  }
}

async function init() {
  populateArenaSelect();
  wireEvents();

  const [detected] = await Promise.all([detectNanoCapability(), loadPendingSelection()]);
  nanoState = detected;
  updateNanoUiState();
}

init();

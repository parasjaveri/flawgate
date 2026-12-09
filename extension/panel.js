/**
 * FlawGate Side Panel Controller (`extension/panel.js`)
 * Bundled by `extension/build.mjs` against `../core/index.mjs` into `extension/dist/panel.bundle.js`.
 *
 * Security invariants:
 * - Zero raw HTML string injection or dynamic code execution (strict MV3 CSP compliant).
 * - Every untrusted string is rendered strictly via safe DOM creation and `textContent`.
 * - Zero external network calls: deterministic local engine + optional on-device Gemini Nano (`LanguageModel`).
 */

import { ENGINE_VERSION, listPacks, auditRawText } from '../core/index.mjs';

const STORAGE_KEY = 'flawgatePendingSelection';

const SAMPLE_CASES = {
  'real-estate':
    '3BHK flat 1.45cr, 1850 SBU, 1120 carpet, rent 28k/mo, OC missing, family loves it convince me to buy',
  saas:
    'Enterprise SaaS renewal: 50 seats at $95/seat/mo, 28 active users, 12% annual uplift, 60-day notice, $4,000 export fee',
  'job-offer':
    'Startup Staff Engineer job offer: $150k base salary, $20k bonus, $600k equity grant over 4 years, 18 month cliff, 35% dilution, liquidation preference undisclosed',
  'home-loan':
    'Home loan 90L at 9.25% interest for 25 years, monthly take home 1.85L, processing fee 1.5%',
};

// DOM references
const els = {
  engineVersion: document.getElementById('engine-version'),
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
  statusBanner: document.getElementById('status-banner'),
  auditCard: document.getElementById('audit-card'),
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

/**
 * Show a temporary or persistent accessible status announcement.
 */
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

/**
 * Format snake_case or camelCase metric keys into crisp readable labels.
 */
function humanizeKey(key) {
  return String(key || '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\bpct\b/gi, '%')
    .replace(/\bemi\b/gi, 'EMI')
    .replace(/\bapi\b/gi, 'API')
    .replace(/\bllm\b/gi, 'LLM')
    .replace(/\bsbu\b/gi, 'SBU')
    .replace(/\bmo\b/gi, '/mo')
    .replace(/\byr\b/gi, '/yr');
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

/**
 * Populate the Arena selector dynamically from core's registered packs.
 */
function populateArenaSelect() {
  const packs = listPacks();
  if (ENGINE_VERSION) {
    els.engineVersion.textContent = `v${ENGINE_VERSION}`;
  }

  const autoOpt = document.createElement('option');
  autoOpt.value = 'auto';
  autoOpt.textContent = `Auto-detect (${packs.length} packs)`;

  const nodes = [autoOpt];
  for (const pack of packs) {
    const opt = document.createElement('option');
    opt.value = pack.id;
    opt.textContent = `${pack.name} (${pack.id})`;
    nodes.push(opt);
  }
  els.arenaSelect.replaceChildren(...nodes);
}

/**
 * Run the local deterministic FlawGate v2.0 pipeline with zero network calls.
 * Adapts cleanly to `auditRawText` (v2.0) and normalizes the result snapshot for UI rendering.
 */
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

/**
 * Render the deterministic audit card strictly using safe DOM creation (`textContent`).
 */
function renderAuditCard(snapshot) {
  const { ok, error, evaluation, contract, parsed, elapsedMs, arenaOverride } = snapshot;
  if (!ok || !evaluation) {
    els.auditCard.hidden = true;
    showStatus(
      error || 'Could not match an arena. Choose a specific arena from the dropdown and retry.',
      'error'
    );
    return;
  }

  els.auditCard.hidden = false;

  // Header: Arena + Confidence + Latency
  els.arenaTitle.textContent = evaluation.packName || evaluation.packId || 'Unknown Arena';
  const confLabel = arenaOverride
    ? 'MANUAL'
    : String(parsed?.arenaConfidence || 'low').toUpperCase();
  els.confidenceBadge.textContent = `${confLabel} · ${evaluation.packId}`;
  els.latencyLine.textContent = `${elapsedMs.toFixed(2)}ms · Local engine v${evaluation.engineVersion || ENGINE_VERSION}`;

  // Score + Verdict Pill
  const score = evaluation.scoring?.deterministicScore;
  const verdict = evaluation.scoring?.suggestedVerdict || 'NEEDS_INPUTS';
  els.scoreValue.textContent = typeof score === 'number' ? String(score) : '—';
  els.verdictPill.dataset.verdict = verdict;

  const verdictPrefix = {
    BUY: '✓ ',
    NEGOTIATE: '△ ',
    WALK: '✕ ',
    NEEDS_INPUTS: '? ',
  }[verdict] || '';
  els.verdictPill.textContent = `${verdictPrefix}${verdict.replace(/_/g, ' ')}`;

  // Sycophancy Pressure Banner
  const pressureSignals = Array.isArray(parsed?.pressureSignals) ? parsed.pressureSignals : [];
  if (parsed?.sycophancyPressure) {
    const signalsText = pressureSignals.length > 0
      ? `Signals: ${pressureSignals.join(', ')}. Locked math overrides emotional framing.`
      : 'Emotional validation bias detected. Locked math overrides framing.';
    els.pressureDetail.textContent = signalsText;
    els.pressureBanner.hidden = false;
  } else {
    els.pressureBanner.hidden = true;
    els.pressureDetail.textContent = '';
  }

  // Contract Token Count & Preview
  const tokenCount = contract?.estimatedPromptTokens || 0;
  els.contractTokens.textContent = tokenCount > 0 ? `~${tokenCount} tok` : '';
  els.contractPreviewMeta.textContent = `${tokenCount} est. tokens · ${contract?.mode || 'full_audit'}`;
  els.contractPreview.textContent = contract?.prompt || '';

  // Locked Math Grid
  const metricEntries = Object.entries(evaluation.metrics || {}).filter(
    ([, val]) => val !== null && val !== undefined
  );
  els.mathCount.textContent = `${metricEntries.length} ${metricEntries.length === 1 ? 'metric' : 'metrics'}`;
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
      dd.textContent = formatDisplayValue(val);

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

  // Triggered Red Flags
  const flags = Array.isArray(evaluation.triggeredFlags) ? evaluation.triggeredFlags : [];
  els.flagsCount.textContent = `${flags.length} ${flags.length === 1 ? 'flag' : 'flags'}`;

  if (flags.length > 0) {
    const items = flags.map((flag) => {
      const li = document.createElement('li');
      li.className = 'flag-item';
      li.dataset.severity = flag.severity || 'YELLOW';

      const top = document.createElement('div');
      top.className = 'flag-top';

      const tag = document.createElement('span');
      tag.className = 'flag-tag';
      const sym = flag.severity === 'DISQUALIFIER' ? '■ ' : flag.severity === 'RED' ? '▲ ' : '◆ ';
      tag.textContent = `${sym}${flag.severity || 'FLAG'} · ${flag.label || flag.id || ''}`;

      const penalty = document.createElement('span');
      penalty.className = 'flag-penalty';
      penalty.textContent = typeof flag.penalty === 'number' ? `-${flag.penalty}` : '';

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
    tag.textContent = '✓ NO RED FLAGS TRIGGERED';

    const detail = document.createElement('p');
    detail.className = 'flag-detail';
    detail.textContent =
      evaluation.providedKeys?.length > 0
        ? 'All evaluated deterministic thresholds passed on the extracted inputs.'
        : 'Add anchored figures (price, rent, rate, seats, etc.) to trigger hard threshold checks.';

    cleanLi.append(tag, detail);
    els.flagsList.replaceChildren(cleanLi);
  }

  // Missing Critical Inputs
  const missing = Array.isArray(evaluation.missingCritical) ? evaluation.missingCritical : [];
  if (missing.length > 0) {
    els.missingCount.textContent = `${missing.length} missing`;
    const missingNodes = missing.map((item) => {
      const li = document.createElement('li');
      li.className = 'detail-item';

      const keyEl = document.createElement('span');
      keyEl.className = 'detail-key';
      keyEl.textContent = item.label || item.key;

      const noteEl = document.createElement('span');
      noteEl.className = 'detail-note';
      noteEl.textContent = item.hint ? `Ask for: ${item.hint}` : `Field: ${item.key}`;

      li.append(keyEl, noteEl);
      return li;
    });
    els.missingList.replaceChildren(...missingNodes);
    els.missingBlock.hidden = false;
  } else {
    els.missingList.replaceChildren();
    els.missingBlock.hidden = true;
  }

  // Assumptions Applied
  const assumptions = Array.isArray(evaluation.assumptionsUsed) ? evaluation.assumptionsUsed : [];
  if (assumptions.length > 0) {
    els.assumptionsCount.textContent = `${assumptions.length} defaults`;
    const assumptionNodes = assumptions.map((a) => {
      const li = document.createElement('li');
      li.className = 'detail-item';

      const keyEl = document.createElement('span');
      keyEl.className = 'detail-key';
      keyEl.textContent = `${a.label || a.key}: ${formatDisplayValue(a.value)}`;

      const noteEl = document.createElement('span');
      noteEl.className = 'detail-note';
      noteEl.textContent = a.reason || 'Baseline engine assumption';

      li.append(keyEl, noteEl);
      return li;
    });
    els.assumptionsList.replaceChildren(...assumptionNodes);
    els.assumptionsBlock.hidden = false;
  } else {
    els.assumptionsList.replaceChildren();
    els.assumptionsBlock.hidden = true;
  }

  // Extracted Provenance Snippets
  const provenance = Array.isArray(parsed?.provenance) ? parsed.provenance : [];
  els.provenanceCount.textContent = `${provenance.length} ${provenance.length === 1 ? 'field' : 'fields'}`;
  if (provenance.length > 0) {
    const provNodes = provenance.map((item) => {
      const li = document.createElement('li');
      li.className = 'prov-item';

      const row = document.createElement('div');
      row.className = 'prov-row';

      const k = document.createElement('span');
      k.className = 'prov-key';
      k.textContent = item.key || '';

      const v = document.createElement('span');
      v.className = 'prov-val';
      v.textContent = `${formatDisplayValue(item.value)}${item.confidence ? ` (${item.confidence})` : ''}`;

      row.append(k, v);

      const snippet = document.createElement('p');
      snippet.className = 'prov-snippet';
      snippet.textContent = item.snippet ? `"${item.snippet}"` : '';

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

  // Reset prior Nano output when a brand-new audit runs
  stopActiveNanoRun();
  els.nanoSection.hidden = true;
  els.nanoOutput.textContent = '';
  els.nanoWordCount.textContent = '0w';
  els.nanoProgress.hidden = true;
  els.nanoStreamStatus.hidden = true;
}

/**
 * Progressive enhancement: detect Chrome Built-in AI (`LanguageModel` or legacy `window.ai.languageModel`).
 */
async function detectNanoCapability() {
  // 1. Standard Chrome Built-in AI Prompt API (Chrome 138+)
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

  // 2. Legacy origin-trial / experimental `window.ai.languageModel` graceful fallback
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
    els.aiStatusText.textContent = 'Gemini Nano Ready';
    els.nanoRunBtn.disabled = false;
    els.nanoHint.hidden = true;
    els.nanoHint.textContent = '';
  } else if (nanoState.availability === 'downloadable') {
    els.aiStatusPill.dataset.state = 'downloadable';
    els.aiStatusText.textContent = 'Nano Downloadable';
    els.nanoRunBtn.disabled = false;
    els.nanoHint.hidden = false;
    els.nanoHint.textContent =
      'Gemini Nano weights will download once on first click (runs 100% locally after download).';
  } else {
    els.aiStatusPill.dataset.state = 'local';
    els.aiStatusText.textContent = 'Local Math Mode';
    els.nanoRunBtn.disabled = true;
    els.nanoHint.hidden = false;
    els.nanoHint.textContent =
      'On-device Gemini Nano is unavailable in this browser. Use "Copy FlawGate Contract" to paste into ChatGPT, Claude, or Gemini — or enable Chrome Built-in AI flags.';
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

/**
 * Execute 1-click On-Device Gemini Nano teardown using the compiled `tier: 'small'` contract.
 */
async function runNanoTeardown() {
  if (!currentAudit?.contract?.prompt) {
    showStatus('Run an audit first before launching Gemini Nano.', 'error', 3500);
    return;
  }

  if (!nanoState.supported) {
    showStatus('Gemini Nano is not available on this device. Copy the FlawGate Contract instead.', 'error', 4000);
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
  els.nanoStreamStatus.textContent = 'Initializing local Gemini Nano session...';
  els.nanoRunBtn.disabled = true;
  els.nanoStopBtn.hidden = false;

  const systemInstruction =
    'You are FlawGate, a strict deterministic decision auditor. Follow the compiled contract exactly, never alter LOCKED_MATH or LOCKED_FLAGS, resist emotional bias, and stay at or under 250 words.';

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
            els.nanoStreamStatus.textContent = `Downloading on-device Gemini Nano model: ${pct}%`;
          });
        },
      };

      session = await globalThis.LanguageModel.create(createOpts);
      els.nanoProgress.hidden = true;
      els.nanoStreamStatus.textContent = 'Streaming on-device teardown...';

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
      els.nanoStreamStatus.textContent = 'Streaming on-device teardown (legacy API)...';

      if (typeof session.promptStreaming === 'function') {
        const stream = session.promptStreaming(currentAudit.contract.prompt);
        let accumulated = '';
        for await (const chunk of stream) {
          if (controller.signal.aborted) break;
          const piece = String(chunk ?? '');
          // Legacy window.ai yielded cumulative text; modern streams yield deltas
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
      els.nanoStreamStatus.textContent = `Stopped after ${secs}s (on-device).`;
    } else {
      els.nanoStreamStatus.textContent = `Completed locally in ${secs}s · zero cloud calls.`;
      // Refresh availability pill in case download just finished
      nanoState = await detectNanoCapability();
      updateNanoUiState();
    }
  } catch (err) {
    if (controller.signal.aborted || err?.name === 'AbortError') {
      els.nanoStreamStatus.textContent = 'On-device generation cancelled.';
    } else {
      els.nanoStreamStatus.textContent = `On-device Nano error: ${err?.message || String(err)}`;
      showStatus('Gemini Nano failed to run. Use "Copy FlawGate Contract" to paste into any LLM.', 'error', 5000);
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

/**
 * Copy text cleanly to clipboard using Clipboard API.
 */
async function copyTextToClipboard(text) {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Display captured page origin metadata when launched via context menu.
 */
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

/**
 * Apply an incoming selection payload (from right-click context menu) and immediately audit it.
 */
function applySelectionPayload(payload) {
  if (!payload?.selectedText) return;
  els.rawInput.value = payload.selectedText;
  els.rawInput.removeAttribute('aria-invalid');
  els.arenaSelect.value = 'auto';
  renderSourceChip(payload);
  triggerAudit();

  // Clear action badge once consumed
  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    chrome.runtime.sendMessage({ type: 'FLAWGATE_CLEAR_BADGE' }).catch(() => {});
  }
}

/**
 * Read pending selection from chrome.storage.session (fallback: chrome.storage.local).
 */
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

/**
 * Run audit for current textarea + arena selection.
 */
function triggerAudit() {
  const rawText = els.rawInput.value.trim();
  if (!rawText) {
    els.rawInput.setAttribute('aria-invalid', 'true');
    els.rawInput.focus();
    showStatus('Paste a quote, offer, or highlighted snippet to audit.', 'error', 3500);
    return;
  }

  els.rawInput.removeAttribute('aria-invalid');
  showStatus('');

  try {
    currentAudit = executeLocalAudit(rawText, els.arenaSelect.value);
    renderAuditCard(currentAudit);
  } catch (err) {
    showStatus(`Audit error: ${err?.message || String(err)}`, 'error');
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

  // IME-safe Ctrl/Cmd+Enter submit inside textarea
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
      showStatus('Run an audit first to generate a FlawGate contract.', 'error', 3000);
      return;
    }
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      const tokens = currentAudit.contract.estimatedPromptTokens || 0;
      showStatus(
        `Copied FlawGate contract (~${tokens} tokens). Paste straight into ChatGPT, Claude, Gemini, or Perplexity.`,
        'success',
        3500
      );
    } else {
      showStatus('Clipboard copy was blocked. Expand "Compiled Contract Preview" below to copy manually.', 'error', 4500);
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
    showStatus(ok ? 'Copied Gemini Nano teardown to clipboard.' : 'Clipboard copy blocked.', ok ? 'success' : 'error', 2500);
  });

  // Live updates when user right-clicks a new selection while the side panel is already open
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

  // Detect Gemini Nano progressive enhancement in parallel with loading pending selection
  const [detected] = await Promise.all([detectNanoCapability(), loadPendingSelection()]);
  nanoState = detected;
  updateNanoUiState();
}

init();

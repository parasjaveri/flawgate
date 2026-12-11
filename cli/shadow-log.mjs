/**
 * FlawGate Private Local Shadow-Telemetry Logger (`cli/shadow-log.mjs`)
 *
 * 100% on-device at `~/.flawgate/shadow-log.jsonl` (zero cloud sync, zero external calls).
 * Privacy-by-default: logs ONLY structural telemetry & anomaly hints — never raw prompt text
 * unless the user explicitly sets `FLAWGATE_SHADOW_RAW=1`. Disable entirely with `FLAWGATE_NO_SHADOW=1`.
 */

import { appendFileSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export function getShadowLogPath(customPath) {
  if (customPath) return path.resolve(customPath);
  if (process.env.FLAWGATE_SHADOW_PATH) return path.resolve(process.env.FLAWGATE_SHADOW_PATH);
  return path.join(os.homedir(), '.flawgate', 'shadow-log.jsonl');
}

function extractRawInput(args) {
  return String(
    args?.query ||
      args?.prompt ||
      args?.raw_text ||
      args?.user_query ||
      args?.brief ||
      args?.draft_text ||
      ''
  );
}

const ANOMALY_TO_SIGNATURE = Object.freeze({
  false_ask_first_short_prompt: 'false_ask_first',
  routing_partial_inputs: 'routing_miss',
  mixed_currency_detected: 'math_corruption',
  high_draft_bloat: 'output_bloat',
  possible_crisis_hijack: 'crisis_hijack',
});

function detectAnomalies(toolName, args, structured) {
  const hints = [];
  const raw = extractRawInput(args);
  const promptChars = raw.length;

  if (structured?.gateAction === 'ASK_FIRST' && promptChars > 0 && promptChars < 140) {
    hints.push('false_ask_first_short_prompt');
  }
  if (structured?.route === 'precision_plugin' && structured?.evaluation?.scoring?.suggestedVerdict === 'NEEDS_INPUTS') {
    hints.push('routing_partial_inputs');
  }
  if (structured?.evaluation?.mixedCurrencyWarning || structured?.extractedSignals?.mixedCurrencyWarning) {
    hints.push('mixed_currency_detected');
  }
  if (toolName === 'grade_draft' || toolName === 'grade_output_draft') {
    const gradeScore = typeof structured?.score === 'number' ? structured.score : structured?.densityScore;
    if (typeof gradeScore === 'number' && gradeScore < 7) {
      hints.push('high_draft_bloat');
    } else if (structured?.verdict === 'CUT_BLOAT') {
      hints.push('high_draft_bloat');
    }
  }
  if (
    structured?.pluginId === 'emergency-crisis' &&
    !/\b(bleeding|fracture|unconscious|stroke|cardiac|choking|hypothermia|avalanche|accident|911|112|108)\b/i.test(raw)
  ) {
    hints.push('possible_crisis_hijack');
  }
  return hints;
}

export function buildShadowEntry(toolName, args, response) {
  const sc = response?.result?.structuredContent || response?.structuredContent || null;
  if (!sc || typeof sc !== 'object') return null;

  const raw = extractRawInput(args);
  const includeRaw = process.env.FLAWGATE_SHADOW_RAW === '1';

  const entry = {
    ts: new Date().toISOString(),
    tool: String(toolName || 'unknown'),
    engineVersion: sc.engineVersion || null,
    route: sc.route || null,
    pluginId: sc.pluginId || sc.arena || null,
    docType: sc.docType || null,
    gateAction: sc.gateAction || null,
    sycophancyPressure: Boolean(sc.sycophancyPressure),
    voiceMode: Boolean(sc.voiceMode),
    score: sc.evaluation?.scoring?.deterministicScore ?? sc.score ?? sc.densityScore ?? null,
    verdict: sc.evaluation?.scoring?.suggestedVerdict ?? sc.verdict ?? null,
    flagsCount: Array.isArray(sc.evaluation?.triggeredFlags) ? sc.evaluation.triggeredFlags.length : 0,
    promptChars: raw.length,
    anomalies: detectAnomalies(toolName, args, sc),
  };

  if (includeRaw && raw) {
    entry.rawSnippet = raw.slice(0, 240);
  }
  return entry;
}

export function appendShadowTelemetry(toolName, args, response, customPath) {
  if (process.env.FLAWGATE_NO_SHADOW === '1') return false;
  try {
    const entry = buildShadowEntry(toolName, args, response);
    if (!entry) return false;
    const filePath = getShadowLogPath(customPath);
    mkdirSync(path.dirname(filePath), { recursive: true });
    appendFileSync(filePath, `${JSON.stringify(entry)}\n`, 'utf8');
    return true;
  } catch {
    return false;
  }
}

/**
 * Convert local JSONL shadow telemetry into the trace shape consumed by `evals/rsi.mjs :: ingestAuditTrace`.
 */
export async function loadShadowLogAsTrace(customPath) {
  const filePath = getShadowLogPath(customPath);
  let raw = '';
  try {
    raw = await readFile(filePath, 'utf8');
  } catch {
    return { filePath, totalEvents: 0, anomalyEvents: 0, trace: { traces: [], entries: [] } };
  }

  const lines = raw.split(/\r?\n/).filter((l) => l.trim());
  const events = [];
  for (const line of lines) {
    try {
      events.push(JSON.parse(line));
    } catch {
      // Ignore malformed lines cleanly
    }
  }

  const traces = [];
  for (const ev of events) {
    if (!Array.isArray(ev.anomalies) || ev.anomalies.length === 0) continue;
    for (const hint of ev.anomalies) {
      traces.push({
        id: `shadow-${hint}-${ev.ts || 'na'}`,
        source: 'shadow_log',
        signature: ANOMALY_TO_SIGNATURE[hint] || 'routing_miss',
        tool: ev.tool,
        route: ev.route,
        pluginId: ev.pluginId || ev.docType || 'universal',
        gateAction: ev.gateAction || null,
        title: `Shadow anomaly: ${hint} on ${ev.tool} (${ev.route || 'unknown'})`,
        summary: `Observed ${hint} (gateAction=${ev.gateAction}, score=${ev.score}, verdict=${ev.verdict}, chars=${ev.promptChars})`,
        prompt: ev.rawSnippet || '',
      });
    }
  }

  return {
    filePath,
    totalEvents: events.length,
    anomalyEvents: traces.length,
    trace: { traces, entries: events },
  };
}

/**
 * FlawGate Deterministic Decision Engine (`core/engine.mjs`)
 * Runs BEFORE any LLM generates a token:
 * 1. Normalizes messy/partial user inputs (handles numeric strings, currency symbols, %, commas).
 * 2. Executes the pack's zero-hallucination micro-calculator on whatever data is present.
 * 3. Fires explicit numerical/logical red-flag thresholds and computes a locked score ceiling.
 * 4. Classifies missing critical inputs so the compiler never triggers multi-turn interrogation.
 */

export const ENGINE_VERSION = '5.3.0-dev.1';
export const BASE_SCORE = 10;

/**
 * Parse messy numeric input like "₹1,45,00,000", "$120/mo", "38%", "1.45cr", "12L".
 * Returns finite Number or undefined if unparseable.
 *
 * @param {unknown} raw
 * @returns {number | undefined}
 */
export function parseLooseNumber(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : undefined;
  }
  if (typeof raw !== 'string') return undefined;

  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return undefined;

  // Handle common Indian/Western shorthand multipliers: cr, crore, l, lakh, k, m
  const cleaned = trimmed.replace(/[₹$€£,\s]/g, '').replace(/\/(mo|month|yr|year|sqft|sq\.ft|wear)$/i, '');
  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*(cr|crore|crores|l|lac|lakh|lakhs|k|m|%)?$/i);
  if (!match) return undefined;

  const num = Number(match[1]);
  if (!Number.isFinite(num)) return undefined;

  const suffix = (match[2] || '').toLowerCase();
  if (suffix === 'cr' || suffix === 'crore' || suffix === 'crores') return num * 10_000_000;
  if (suffix === 'l' || suffix === 'lac' || suffix === 'lakh' || suffix === 'lakhs') return num * 100_000;
  if (suffix === 'k') return num * 1_000;
  if (suffix === 'm') return num * 1_000_000;
  return num;
}

/**
 * Normalize partial raw inputs against a pack's input schema.
 * Never throws on missing fields — records missing critical fields and explicit defaults instead.
 *
 * @param {object} pack
 * @param {object} rawInputs
 */
export function normalizeInputs(pack, rawInputs = {}) {
  const inputMap = rawInputs && typeof rawInputs === 'object' ? rawInputs : {};
  const normalized = {};
  const provided = [];
  const assumptionsUsed = [];
  const missingCritical = [];

  for (const field of pack.inputs) {
    const rawVal = inputMap[field.key];
    let parsed;

    if (rawVal !== undefined && rawVal !== null && rawVal !== '') {
      if (field.type === 'number') {
        parsed = parseLooseNumber(rawVal);
      } else if (field.type === 'boolean') {
        if (typeof rawVal === 'boolean') parsed = rawVal;
        else if (typeof rawVal === 'string') {
          const s = rawVal.trim().toLowerCase();
          if (['true', 'yes', '1', 'y'].includes(s)) parsed = true;
          else if (['false', 'no', '0', 'n'].includes(s)) parsed = false;
        }
      } else if (field.type === 'enum') {
        const s = String(rawVal).trim().toLowerCase();
        if (!field.options || field.options.includes(s)) {
          parsed = s;
        }
      } else {
        parsed = String(rawVal).trim();
      }
    }

    if (parsed !== undefined) {
      normalized[field.key] = parsed;
      provided.push(field.key);
    } else if (field.defaultValue !== undefined) {
      normalized[field.key] = field.defaultValue;
      assumptionsUsed.push({
        key: field.key,
        label: field.label,
        value: field.defaultValue,
        reason: field.defaultNote || 'Standard baseline assumption',
      });
    } else {
      normalized[field.key] = undefined;
      if (field.critical) {
        missingCritical.push({
          key: field.key,
          label: field.label,
          hint: field.hint || '',
        });
      }
    }
  }

  return { normalized, provided, assumptionsUsed, missingCritical };
}

/**
 * Round cleanly to N decimals without floating-point noise.
 */
export function round(val, decimals = 2) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

/**
 * Run deterministic calculations and threshold checks for a pack.
 *
 * @param {object} pack
 * @param {object} rawInputs
 * @returns {object} Deterministic audit snapshot
 */
export function evaluatePack(pack, rawInputs = {}) {
  const { normalized, provided, assumptionsUsed, missingCritical } = normalizeInputs(pack, rawInputs);
  const inputIssues = pack.validate?.(normalized) || [];
  const calc = inputIssues.length ? (pack.partialCalculation?.(normalized) || {}) : pack.calculate(normalized) || {};
  const metrics = calc.metrics || {};
  const derivedNotes = [
    ...(Array.isArray(calc.notes) ? calc.notes : []),
    ...(Array.isArray(calc.derivedNotes) ? calc.derivedNotes : []),
  ];

  const providedSet = new Set(provided);
  const ctx = { inputs: normalized, metrics, providedKeys: provided, providedSet };
  const triggeredFlags = [];
  const passedChecks = [];
  const skippedChecks = [];
  const failedChecks = [];

  let totalPenalty = 0;
  let scoreCap = BASE_SCORE;
  let hasDisqualifier = false;

  for (const rule of pack.thresholds) {
    let outcome;
    try {
      outcome = rule.test(ctx);
    } catch {
      failedChecks.push(rule.id);
      continue;
    }

    if (outcome === null || outcome === undefined) {
      skippedChecks.push({ id: rule.id, label: rule.label, ruleText: rule.ruleText });
      continue;
    }

    const fired = typeof outcome === 'object' ? Boolean(outcome.triggered) : Boolean(outcome);
    if (fired) {
      const detail = typeof outcome === 'object' && outcome.detail ? outcome.detail : rule.ruleText;
      totalPenalty += rule.penalty;
      if (rule.severity === 'DISQUALIFIER') {
        hasDisqualifier = true;
        scoreCap = Math.min(scoreCap, rule.scoreCap ?? 3);
      } else if (typeof rule.scoreCap === 'number') {
        scoreCap = Math.min(scoreCap, rule.scoreCap);
      }
      triggeredFlags.push({
        id: rule.id,
        severity: rule.severity,
        label: rule.label,
        penalty: rule.penalty,
        detail,
      });
    } else {
      passedChecks.push({ id: rule.id, label: rule.label });
    }
  }

  const rawScore = Math.max(0, Math.min(BASE_SCORE, BASE_SCORE - totalPenalty));
  const deterministicScore = round(Math.min(rawScore, scoreCap), 1);

  const substantiveMetricCount = Object.entries(metrics).filter(
    ([k, v]) => k !== 'currency' && v !== null && v !== undefined
  ).length;
  const evaluatedChecksCount = triggeredFlags.length + passedChecks.length;

  let suggestedVerdict = 'BUY';
  if (pack.id === 'emergency-crisis') {
    if (hasDisqualifier || triggeredFlags.length > 0) {
      suggestedVerdict = 'CALL_EMERGENCY';
    } else if (provided.length === 0) {
      suggestedVerdict = 'NEEDS_INPUTS';
    }
  } else {
    if (hasDisqualifier || deterministicScore <= 4.5) {
      suggestedVerdict = 'WALK';
    } else if (deterministicScore < 7.5 || triggeredFlags.some((f) => f.severity === 'RED')) {
      suggestedVerdict = 'NEGOTIATE';
    }

    if (
      (missingCritical.length > 0 && provided.length === 0) ||
      evaluatedChecksCount === 0 ||
      (missingCritical.length > 0 && triggeredFlags.length === 0 && substantiveMetricCount === 0)
    ) {
      suggestedVerdict = 'NEEDS_INPUTS';
    }
  }

  if (suggestedVerdict !== 'CALL_EMERGENCY' &&
      (inputIssues.length || failedChecks.length || (missingCritical.length && suggestedVerdict === 'BUY'))) {
    suggestedVerdict = 'NEEDS_INPUTS';
  }
  const withheld = suggestedVerdict === 'NEEDS_INPUTS' || missingCritical.length > 0;
  return {
    inputIssues,
    failedChecks,
    engineVersion: ENGINE_VERSION,
    packId: pack.id,
    packName: pack.name,
    category: pack.category,
    inputs: normalized,
    providedKeys: provided,
    assumptionsUsed,
    missingCritical,
    metrics,
    derivedNotes,
    triggeredFlags,
    passedChecks,
    skippedChecks,
    scoring: {
      baseScore: BASE_SCORE,
      totalPenalty: round(totalPenalty, 1),
      scoreCap: withheld ? null : scoreCap,
      deterministicScore: withheld ? null : deterministicScore,
      hasDisqualifier,
      suggestedVerdict,
    },
  };
}

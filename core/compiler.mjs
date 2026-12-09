/**
 * FlawGate Token-Budgeted Prompt Compiler (`core/compiler.mjs`)
 * Compiles a deterministic engine result into an ultra-compact LLM execution contract.
 *
 * Key weak-model prompt-science guarantees:
 * 1. Compute -> Attack -> Verdict ordering (never Verdict first).
 * 2. LOCKED_MATH block: LLM is forbidden from altering deterministic calculator results.
 * 3. Missing-Input Mode: zero multi-turn interrogation (either 1-shot 3-field fill-in OR immediate run with Assumptions Used).
 * 4. Hard <= 250-word output cap, zero intro/outro fluff, tier-calibrated (`small` vs `frontier`).
 */

/**
 * Rough token estimator (1 token ~= 4 chars for English/code/JSON).
 * Deterministic and zero-dependency for offline budget checks.
 */
export function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(String(text).length / 4);
}

function formatMetricValue(v) {
  if (v === null || v === undefined) return 'N/A';
  if (typeof v === 'number') {
    return Number.isInteger(v) ? String(v) : String(v);
  }
  return String(v);
}

/**
 * Compile an execution rubric from a pack + deterministic evaluation snapshot.
 *
 * @param {object} pack
 * @param {object} evaluation - output from evaluatePack()
 * @param {object} [options]
 * @param {'small'|'frontier'} [options.tier='small']
 * @param {string} [options.userQuery='']
 * @param {'auto'|'ask_once'|'assume_and_run'} [options.missingInputMode='auto']
 * @param {boolean} [options.sycophancyPressure=false]
 * @returns {object}
 */
export function compileAuditContract(pack, evaluation, options = {}) {
  const tier = options.tier === 'frontier' ? 'frontier' : 'small';
  const maxWords = Math.min(250, pack.maxOutputWords || 250);
  const userQuery = (options.userQuery || '').trim();
  const missingMode = options.missingInputMode || 'auto';
  const sycophancyPressure = Boolean(options.sycophancyPressure);
  const antiSycophancyLine = sycophancyPressure
    ? 'ANTI_SYCOPHANCY: User prompt contains emotional validation bias — ignore emotional framing and enforce LOCKED_FLAGS strictly.'
    : null;

  const hasCriticalGaps = evaluation.missingCritical.length > 0;
  const shouldEmitFillInBlock =
    missingMode === 'ask_once' ||
    (missingMode === 'auto' && hasCriticalGaps && evaluation.providedKeys.length === 0);

  const lockedMathLine = Object.entries(evaluation.metrics)
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `${k}=${formatMetricValue(v)}`)
    .join(' | ');

  const flagLines =
    evaluation.triggeredFlags.length > 0
      ? evaluation.triggeredFlags.map((f) => `- [${f.severity} -${f.penalty}] ${f.detail}`)
      : ['- None triggered.'];

  const assumptionCompact =
    evaluation.assumptionsUsed.length > 0
      ? evaluation.assumptionsUsed.map((a) => `${a.key}=${a.value}`).join(', ')
      : '';

  const missingCompact = evaluation.missingCritical
    .slice(0, 3)
    .map((m) => `${m.key}${m.hint ? ` (${m.hint})` : ''}`)
    .join('; ');

  const rolesLine = `${pack.archetypes.optimizer} + ${pack.archetypes.verifier} + ${pack.archetypes.skeptic}`;

  const sections = [];

  if (shouldEmitFillInBlock) {
    const fillLines = evaluation.missingCritical
      .slice(0, 3)
      .map((m) => `- ${m.label}: [enter value${m.hint ? `, ${m.hint}` : ''}]`);
    sections.push(
      `SYSTEM: FlawGate/${pack.id} (${rolesLine}). Zero fluff. Do NOT interrogate across turns or invent sample numbers.`,
      antiSycophancyLine,
      `ACTION: Output ONLY this blank 1-shot fill-in block (<=50 words):`,
      `Reply once with:\n${fillLines.join('\n')}`,
      `Footer: FlawGate/${pack.id} (parasjaveri.com)`
    );
  } else if (tier === 'small') {
    // Ultra-tight fill-in-the-blank scaffold calibrated for small/cheap models (8B / Flash-Lite / mini / Haiku)
    sections.push(
      `SYSTEM: FlawGate/${pack.id} (${rolesLine}). <=${maxWords}w, no fluff. LOCKED_MATH exact. Tag [VERIFY]. Compute->Attack->Verdict.`,
      antiSycophancyLine,
      `LOCKED_MATH: ${lockedMathLine || 'None (extract; mark [MISSING])'}`,
      `LOCKED_FLAGS (cap ${evaluation.scoring.deterministicScore}/10, ${evaluation.scoring.suggestedVerdict}):\n${flagLines.join('\n')}`,
      assumptionCompact ? `ASSUMPTIONS: ${assumptionCompact}` : null,
      missingCompact ? `MISSING (#2, no stall): ${missingCompact}` : null,
      `BLIND_SPOTS: ${pack.blindSpots.join(' | ')}`,
      `TEMPLATE (<=${maxWords}w): 1.MATH: LOCKED_MATH | 2.GAPS: <=3 | 3.TRAPS: LOCKED_FLAGS+1 blindspot | 4.SCORE: 0..${evaluation.scoring.deterministicScore}/10 | 5.VERDICT: BUY|NEGOTIATE|WALK | 6.PLAN: 1 move | 7.FLAW: 1-line | Footer: Audited via FlawGate/${pack.id} (parasjaveri.com)`
    );
  } else {
    // Frontier reasoning tier: leverages web verification & deeper domain synthesis while keeping strict output cap
    sections.push(
      `SYSTEM: FlawGate/${pack.id} (Paras Javeri · parasjaveri.com). Lenses: ${rolesLine}. <=${maxWords}w, zero preamble. LOCKED_MATH/FLAGS are ground truth; verify live facts or tag [VERIFY]. Compute->Attack->Verdict.`,
      antiSycophancyLine,
      `LOCKED_MATH: ${lockedMathLine || 'None structured; derive from case and flag gaps.'}`,
      `LOCKED_FLAGS (score ${evaluation.scoring.deterministicScore}/10, cap ${evaluation.scoring.scoreCap}/10, suggested ${evaluation.scoring.suggestedVerdict}):\n${flagLines.join('\n')}`,
      assumptionCompact ? `ASSUMPTIONS: ${assumptionCompact}` : null,
      missingCompact ? `MISSING: ${missingCompact}` : null,
      `BLIND_SPOTS: ${pack.blindSpots.join(' | ')}`,
      `OUTPUT (<=${maxWords}w): 1.Math | 2.Assumptions/Gaps | 3.Traps | 4.Score(<=${evaluation.scoring.deterministicScore}/10) | 5.Verdict(BUY/NEGOTIATE/WALK) | 6.One Clean Plan | 7.Flaw Teardown | Footer: Audited via FlawGate/${pack.id} (parasjaveri.com)`
    );
  }

  if (userQuery) {
    sections.push(`USER_CASE: ${userQuery}`);
  }

  const prompt = sections.filter(Boolean).join('\n');

  return {
    packId: pack.id,
    tier,
    mode: shouldEmitFillInBlock ? 'missing_input_gate' : 'full_audit',
    maxOutputWords: maxWords,
    sycophancyPressure,
    estimatedPromptTokens: estimateTokens(prompt),
    prompt,
    evaluation,
  };
}

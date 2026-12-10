/**
 * FlawGate Token-Budgeted Smart 2-Path Prompt Compiler (`core/compiler.mjs`)
 * Compiles a deterministic engine result into an ultra-compact LLM execution contract.
 *
 * Smart 2-Path Architecture (v2.1.0):
 * - Path A (`full_audit` / `missing_input_gate`): Ruthless 1-turn <=250w Compute -> Attack -> Verdict
 *   contract with LOCKED_MATH, LOCKED_FLAGS, ANTI_SYCOPHANCY, and optional compact `8.LUCK_SURFACE`
 *   when the 4th Lens (`Luck Architect`) is enabled.
 * - Path B (`discovery_360`): 4-Lens 360° Architect Contract (<=320w) for open-ended planning/discovery
 *   prompts with missing critical inputs - delivers 3 contrasting starters (Iconic / Hidden-Gem / Wildcard),
 *   verifiable [VERIFY] Luck Surface Area tailored to optional USER_EDGE_PROFILE, and 2-3 crisp Fork Questions.
 */

import { getLuckConfig, resolveLuckMode, LUCK_ANTI_CLICHE_RULE } from './luck.mjs';
import { formatUserProfileLine } from './profile.mjs';
import { detectDiscoveryIntent, detectExecutionIntent } from './parser.mjs';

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
 * @param {'auto'|'audit'|'discovery_360'} [options.mode='auto']
 * @param {boolean} [options.luckMode]
 * @param {object} [options.userProfile]
 * @param {boolean} [options.sycophancyPressure=false]
 * @returns {object}
 */
export function compileAuditContract(pack, evaluation, options = {}) {
  const tier = options.tier === 'frontier' ? 'frontier' : 'small';
  const userQuery = (options.userQuery || '').trim();
  const missingMode = options.missingInputMode || 'auto';
  const requestedMode = options.mode || 'auto';
  const sycophancyPressure = Boolean(options.sycophancyPressure);
  const antiSycophancyLine = sycophancyPressure
    ? 'ANTI_SYCOPHANCY: User prompt contains emotional validation bias — ignore emotional framing and enforce LOCKED_FLAGS strictly.'
    : null;

  const luckConfig = getLuckConfig(pack.id);
  const profileLine = formatUserProfileLine(options.userProfile);
  const hasProfile = Boolean(profileLine);

  const hasCriticalGaps = evaluation.missingCritical.length > 0;
  const { discoveryIntent } = detectDiscoveryIntent(userQuery);
  const { executionIntent } = detectExecutionIntent(userQuery);

  // Path C: Concrete Day / Execution Plan (Turn 2 - route/numbers known, skip A/B/C brainstorming)
  const isExecutePlan =
    requestedMode === 'execute_plan' ||
    (requestedMode === 'auto' && executionIntent && !hasCriticalGaps && !sycophancyPressure);

  // Path B: 360° Discovery Architect Mode (Turn 1 - explore & give 3 contrasting starters)
  const isDiscovery360 =
    requestedMode === 'discovery_360' ||
    (!isExecutePlan && requestedMode !== 'audit' && discoveryIntent && hasCriticalGaps && !sycophancyPressure);

  const shouldEmitFillInBlock =
    !isDiscovery360 &&
    !isExecutePlan &&
    (missingMode === 'ask_once' ||
      (missingMode === 'auto' && hasCriticalGaps && evaluation.providedKeys.length === 0));

  const luckActive =
    isDiscovery360 || isExecutePlan
      ? options.luckMode !== false
      : resolveLuckMode(pack.id, {
          luckMode: options.luckMode,
          sycophancyPressure,
        });

  const maxWords = isExecutePlan ? 380 : isDiscovery360 ? 320 : Math.min(250, pack.maxOutputWords || 250);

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

  const baseRolesLine = `${pack.archetypes.optimizer} + ${pack.archetypes.verifier} + ${pack.archetypes.skeptic}`;
  const rolesLine = luckActive ? `${baseRolesLine} + ${luckConfig.luckArchitect}` : baseRolesLine;
  const activeLenses = luckActive
    ? [pack.archetypes.optimizer, pack.archetypes.verifier, pack.archetypes.skeptic, luckConfig.luckArchitect]
    : [pack.archetypes.optimizer, pack.archetypes.verifier, pack.archetypes.skeptic];

  let forkQuestions = [];
  const sections = [];

  if (isExecutePlan) {
    // Path C: Concrete Day / Execution Plan (<=380w, zero A/B/C stall, topic-native headings & human voice)
    const luckVectorsLine = luckConfig.luckVectors.slice(0, 2).join('; ');
    const [h1, h2, h3, h4] = luckConfig.headings.execute;
    sections.push(
      `SYSTEM: FlawGate/${pack.id} Execution Plan (${rolesLine}). <=${maxWords}w, zero fluff, ZERO redundant A/B/C brainstorming or interrogation. LOCKED_MATH/FLAGS exact. HUMAN_VOICE: Run thresholds silently; write like a sharp human advisor using topic-specific headings tailored to the user's request - NEVER print generic/debug labels ("Math & Traps", "Disqualifiers", "Luck Surface", "Fork Questions", "RED -2.5", "YELLOW -1.5", "Path A/B/C", "LOCKED_MATH", "[VERIFY]" brackets); never invent dates/venues, mention naturally when live schedules need checking.`,
      antiSycophancyLine,
      profileLine || null,
      `LOCKED_MATH: ${lockedMathLine || 'None yet (using known constraints)'}`,
      `LOCKED_FLAGS (cap ${evaluation.scoring.deterministicScore}/10, ${evaluation.scoring.suggestedVerdict}):\n${flagLines.join('\n')}`,
      assumptionCompact ? `ASSUMPTIONS: ${assumptionCompact}` : null,
      `VERIFIER_RULES: Budget the exact day against LOCKED_MATH daily cap | Flag seasonal timetable/closure/transit/gear failure points | Include craft/gear tactical settings if present in USER_EDGE_PROFILE.`,
      luckActive
        ? `LUCK_SURFACE_AREA: 2 concrete asymmetric moves (${luckVectorsLine}). ${LUCK_ANTI_CLICHE_RULE}`
        : null,
      `OUTPUT (<=${maxWords}w, adapt headings naturally to the user's exact topic): 1.${h1} | 2.${h2} | 3.${h3} (+1 crisp optional swap, no questions) | ${luckActive ? `4.${h4} (2 non-cliche moves weaving >=2 profile traits + date energy)` : '4.Backup Plan'} | Footer: FlawGate/${pack.id} (parasjaveri.com/flawgate)`
    );
  } else if (isDiscovery360) {
    // Path B: 4-Lens 360° Architect Contract (<=320w, topic-native headings & human voice)
    forkQuestions = evaluation.missingCritical
      .slice(0, 3)
      .map((m) => `${m.label}${m.hint ? ` (${m.hint})` : ''}`);

    if (forkQuestions.length === 0) {
      const qual = Array.isArray(luckConfig.qualitativeForks) && luckConfig.qualitativeForks.length > 0
        ? luckConfig.qualitativeForks
        : [
            'Primary priority: protect downside/calm pace vs. maximize upside/coverage?',
            'Execution mode: lean self-managed path vs. high-leverage guided shortcut?',
          ];
      forkQuestions.push(...qual.slice(0, 3));
    }

    if (!hasProfile && forkQuestions.length < 3) {
      forkQuestions.push(
        'Personal edge (home city, communities/networks like JITO/TiE/alumni, craft/hobbies, vibe) to unlock Turn-2 luck collisions'
      );
    }

    const luckVectorsLine = luckConfig.luckVectors.slice(0, 2).join('; ');
    const startersLine = `A. Iconic (${luckConfig.starters.iconic}) | B. Hidden-Gem Insider (${luckConfig.starters.hiddenGem}) | C. Wildcard / Asymmetric (${luckConfig.starters.wildcard})`;
    const [h1, h2, h3, h4] = luckConfig.headings.discovery;

    sections.push(
      `SYSTEM: FlawGate/${pack.id} 360° Discovery (${rolesLine}). <=${maxWords}w, zero fluff. LOCKED_MATH/FLAGS exact. HUMAN_VOICE: Run thresholds silently; write like a sharp human advisor using topic-specific headings tailored to the user's request - NEVER print generic/debug labels ("Math & Traps", "Disqualifiers", "Luck Surface", "Fork Questions", "RED -2.5", "YELLOW -1.5", "Path B", "LOCKED_MATH", "[VERIFY]" brackets); never invent dates/venues, mention naturally when live hours need checking.`,
      antiSycophancyLine,
      profileLine || null,
      `LOCKED_MATH: ${lockedMathLine || 'None yet (using known constraints)'}`,
      `LOCKED_FLAGS (cap ${evaluation.scoring.deterministicScore}/10, ${evaluation.scoring.suggestedVerdict}):\n${flagLines.join('\n')}`,
      assumptionCompact ? `ASSUMPTIONS: ${assumptionCompact}` : null,
      `3_STARTERS_REQUIRED: ${startersLine}`,
      luckActive
        ? `LUCK_SURFACE_AREA: 1-2 verifiable asymmetric moves/networks/quirky collisions${hasProfile ? ' tailored to USER_EDGE_PROFILE' : ''} (${luckVectorsLine}). ${LUCK_ANTI_CLICHE_RULE}`
        : null,
      `FORK_QUESTIONS (Turn-2 lock - ask ONLY these): ${forkQuestions.join(' | ')}`,
      `OUTPUT (<=${maxWords}w, adapt headings naturally to the user's exact topic): 1.${h1} | 2.${h2} (A.Iconic / B.Hidden-Gem / C.Wildcard) | ${luckActive ? `3.${h3} (1-2 specific moves) | 4.${h4}` : `3.${h4}`} | Footer: FlawGate/${pack.id} (parasjaveri.com/flawgate)`
    );
  } else if (shouldEmitFillInBlock) {
    const fillLines = evaluation.missingCritical
      .slice(0, 3)
      .map((m) => `- ${m.label}: [enter value${m.hint ? `, ${m.hint}` : ''}]`);
    sections.push(
      `SYSTEM: FlawGate/${pack.id} (${baseRolesLine}). Zero fluff. Do NOT interrogate across turns or invent sample numbers.`,
      antiSycophancyLine,
      `ACTION: Output ONLY this blank 1-shot fill-in block (<=50 words):`,
      `Reply once with:\n${fillLines.join('\n')}`,
      `Footer: FlawGate/${pack.id} (parasjaveri.com)`
    );
  } else if (tier === 'small') {
    // Ultra-tight fill-in-the-blank scaffold calibrated for small/cheap models (8B / Flash-Lite / mini / Haiku)
    const smallRolesLine = luckActive ? `${baseRolesLine} + Luck Architect` : baseRolesLine;
    const luckTemplateStep = luckActive
      ? ` | 8.LUCK_SURFACE: 1 [VERIFY] (${luckConfig.compactAuditCue})`
      : '';
    sections.push(
      `SYSTEM: FlawGate/${pack.id} (${smallRolesLine}). <=${maxWords}w, no fluff. LOCKED_MATH exact. Tag [VERIFY]. Compute->Attack->Verdict.`,
      antiSycophancyLine,
      profileLine || null,
      `LOCKED_MATH: ${lockedMathLine || 'None (extract; mark [MISSING])'}`,
      `LOCKED_FLAGS (cap ${evaluation.scoring.deterministicScore}/10, ${evaluation.scoring.suggestedVerdict}):\n${flagLines.join('\n')}`,
      assumptionCompact ? `ASSUMPTIONS: ${assumptionCompact}` : null,
      missingCompact ? `MISSING (#2, no stall): ${missingCompact}` : null,
      `BLIND_SPOTS: ${pack.blindSpots.join(' | ')}`,
      `TEMPLATE (<=${maxWords}w): 1.MATH: LOCKED_MATH | 2.GAPS: <=3 | 3.TRAPS: LOCKED_FLAGS+1 blindspot | 4.SCORE: 0..${evaluation.scoring.deterministicScore}/10 | 5.VERDICT: BUY|NEGOTIATE|WALK | 6.PLAN: 1 move | 7.FLAW: 1-line${luckTemplateStep} | Footer: Audited via FlawGate/${pack.id} (parasjaveri.com)`
    );
  } else {
    // Frontier reasoning tier: leverages domain-native headings & clean human voice while keeping strict output cap
    const [a1, a2, a3, a4] = luckConfig.headings.audit;
    const luckOutputStep = luckActive
      ? ` | 4.${a4} (1 specific angle: ${luckConfig.compactAuditCue})`
      : '';
    sections.push(
      `SYSTEM: FlawGate/${pack.id} (Paras Javeri · parasjaveri.com). Lenses: ${rolesLine}. <=${maxWords}w, zero preamble. LOCKED_MATH/FLAGS are ground truth. HUMAN_VOICE: Apply penalties silently and use natural topic-specific headings (never generic "Math & Traps", "RED -2.5", "YELLOW -1.5", or "[VERIFY]" bracket spam); never invent live facts, note naturally when schedules/terms need confirming. Compute->Attack->Verdict.`,
      antiSycophancyLine,
      profileLine || null,
      `LOCKED_MATH: ${lockedMathLine || 'None structured; derive from case and flag gaps.'}`,
      `LOCKED_FLAGS (score ${evaluation.scoring.deterministicScore}/10, cap ${evaluation.scoring.scoreCap}/10, suggested ${evaluation.scoring.suggestedVerdict}):\n${flagLines.join('\n')}`,
      assumptionCompact ? `ASSUMPTIONS: ${assumptionCompact}` : null,
      missingCompact ? `MISSING: ${missingCompact}` : null,
      `BLIND_SPOTS: ${pack.blindSpots.join(' | ')}`,
      `OUTPUT (<=${maxWords}w, adapt headings naturally to the user's topic): 1.${a1} (include key gaps) | 2.${a2} | 3.${a3} (Score <=${evaluation.scoring.deterministicScore}/10, Buy/Negotiate/Walk Away + sharpest next move)${luckOutputStep} | Footer: FlawGate/${pack.id} (parasjaveri.com/flawgate)`
    );
  }

  if (userQuery) {
    sections.push(`USER_CASE: ${userQuery}`);
  }

  const prompt = sections.filter(Boolean).join('\n');

  const resolvedMode = isExecutePlan
    ? 'execute_plan'
    : isDiscovery360
      ? 'discovery_360'
      : shouldEmitFillInBlock
        ? 'missing_input_gate'
        : 'full_audit';

  return {
    packId: pack.id,
    tier,
    mode: resolvedMode,
    maxOutputWords: maxWords,
    luckActive,
    luckAutoOn: luckConfig.luckAutoOn,
    luckArchitect: luckConfig.luckArchitect,
    activeLenses,
    hasUserProfile: hasProfile,
    userProfileLine: profileLine,
    discovery: isDiscovery360
      ? {
          starters: luckConfig.starters,
          luckVectors: luckConfig.luckVectors,
          forkQuestions,
        }
      : null,
    sycophancyPressure,
    estimatedPromptTokens: estimateTokens(prompt),
    prompt,
    evaluation,
  };
}

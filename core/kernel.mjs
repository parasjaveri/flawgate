/**
 * FlawGate v3.0.0 Universal First-Principles Kernel (`core/kernel.mjs`)
 * Pure JS, zero dependencies, zero `node:fs` (<2ms).
 *
 * Architectural Inversion (v2 16-Silos -> v3 Universal Kernel + Precision Plugins):
 * - Works on 100% of human & engineering questions with ZERO "Could not detect arena" dead ends.
 * - Pipeline:
 *     1. Lossless Distillation (`distillRawText` on long noisy pastes >700 chars)
 *     2. Universal Signal Extraction (numbers, currencies, percentages, sycophancy pressure)
 *     3. Smart Routing:
 *        - Deliverable Drafting -> `compileOutputGate` (strict or `--no-cap` Density-Only)
 *        - Known High-Stakes Domain -> Precision Domain Plugin (one of 16 exact calculators)
 *        - Everything Else -> Universal First-Principles Kernel (unit economics + inversion + 4th Lens)
 *     4. Pre-Answer Memory-Diff Clarity Gate (`analyzeClarity`): pulls profile/prompt/memory first;
 *        triggers 1-turn `ASK_FIRST` only when >=2 decision-flipping variables are genuinely missing.
 */

import { ENGINE_VERSION, round } from './engine.mjs';
import { estimateTokens } from './compiler.mjs';
import { distillRawText } from './distill.mjs';
import { detectArena, detectSycophancyPressure, parseRawText } from './parser.mjs';
import { compileOutputGate, detectDocType } from './output-gate.mjs';
import { formatUserProfileLine } from './profile.mjs';
import { selectScopedLessons } from './learn.mjs';
import { analyzeClarity } from './clarify.mjs';
import { SIGNATURE_CLOSING_RULE, buildSignatureClosing } from './closing.mjs';
import { getPack, PACKS } from './registry.mjs';
import { evaluatePack } from './engine.mjs';
import { compileAuditContract } from './compiler.mjs';

const DRAFTING_INTENT_RE =
  /\b(write|draft|prepare|compose|generate|create)\s+(?:a|an|me\s+a|me\s+an|the)?\s*(?:\d+(?:\.\d+)?(?:\s*-\s*\d+)?\s*pages?\s+)?(urs|user\s+requirements?\s+specification|rfq|rfp|proposal|sow|statement\s+of\s+work|exec(?:utive)?\s+memo|post[- ]?mortem|email|spec(?:ification)?|prd|brief)\b/i;

const TRANSACTION_INTENT_RE =
  /\b(buy|buying|purchase|renew|renewal|audit|evaluate|offer|quote|loan|emi|mortgage|invest|portfolio|negotiate|salary|equity|esop|trip|itinerary|vacation|shirt|trousers?|blazer|flat|apartment|plot|car|bike|build\s+vs\.?\s+buy)\b/i;

function extractUniversalNumbers(text) {
  const moneyMatches =
    text.match(
      /(?:(?:rs\.?\s*|[₹$€£]\s*)\d+(?:[.,]\d+)?\s*(?:cr|crore|lakh|lakhs|l|k|m)?|\b\d+(?:[.,]\d+)?\s*(?:cr|crore|lakh|lakhs|usd|inr|eur|gbp)\b)/gi
    ) || [];
  const pctMatches = text.match(/\b\d+(?:\.\d+)?\s*%/g) || [];
  const timeMatches = text.match(/\b\d+(?:\.\d+)?\s*(?:hrs?|hours?|days?|weeks?|months?|yrs?|years?)\b/gi) || [];
  return {
    money: moneyMatches.slice(0, 6),
    percentages: pctMatches.slice(0, 6),
    timeframes: timeMatches.slice(0, 6),
    totalSignals: moneyMatches.length + pctMatches.length + timeMatches.length,
  };
}

/**
 * Run the Universal First-Principles Kernel on ANY user question or brief.
 * Guarantees `ok: true` for any non-empty input (zero unknown-arena dead ends).
 */
export function runUniversalKernel(rawText, options = {}) {
  const original = typeof rawText === 'string' ? rawText.trim() : '';
  if (!original) {
    return {
      ok: false,
      engineVersion: ENGINE_VERSION,
      error: 'Input text is empty.',
    };
  }

  // 1. Lossless input distillation for long noisy threads (>700 chars)
  let workingText = original;
  let distillation = null;
  if (original.length > 700 && options.distill !== false) {
    const d = distillRawText(original);
    if (d.savedPct >= 10 && d.numbersPreserved) {
      distillation = d;
      workingText = d.distilledText;
    }
  }

  // 2. Universal emotional pressure & numeric extraction
  const { sycophancyPressure, pressureSignals } = detectSycophancyPressure(workingText);
  const universalNums = extractUniversalNumbers(workingText);
  const profileLine = formatUserProfileLine(options.userProfile);
  const luckEnabled = options.luckMode !== false && !sycophancyPressure;
  const explicitVoiceTrigger =
    options.voiceMode === true ||
    /\b(voice\s+mode|hands[- ]?free|speak\s+(?:short|aloud)|read\s+aloud|on\s+voice|driving|talking\s+on\s+watch|apple\s+watch)\b/i.test(
      workingText
    );
  const VOICE_CONVERSATION_RULE =
    'VOICE_CONVERSATION_MODE: Natural spoken audio cadence ONLY. Zero markdown tables, zero bullet walls, zero URLs, zero chatbot preambles. Keep sentences <=15 words, breath-paced, max 3-4 crisp spoken beats, and ask at most 1 short spoken follow-up if genuinely needed.';
  const VOICE_CRISIS_RULE =
    'VOICE_FLIGHT_DIRECTOR_MODE: Emergency spoken audio cadence ONLY. Zero markdown tables, zero visual bullets, zero empathy rambling. Lead with Action #1 in the first 3 seconds, <=12 words per sentence, max 4 spoken steps.';

  // 3. Check Deliverable Output Gate first when user explicitly asks to draft a document
  const wantsDeliverable = options.route === 'output_gate' || DRAFTING_INTENT_RE.test(workingText);
  if (wantsDeliverable) {
    const detectedDoc = detectDocType(workingText);
    const clarity = analyzeClarity(workingText, {
      docType: options.docType || detectedDoc.id,
      userProfile: options.userProfile,
      assumeAndRun: Boolean(options.assumeAndRun),
      sycophancyPressure,
    });
    const gated = compileOutputGate(workingText, {
      docType: options.docType || detectedDoc.id,
      targetPages: options.targetPages,
      maxWords: options.maxWords,
      noCap: options.noCap,
      audience: options.audience,
      decisionGoal: options.decisionGoal,
      lessonsStore: options.lessonsStore,
    });
    const shouldAskFirst = options.askFirst !== false && clarity.gateAction === 'ASK_FIRST';
    return {
      ok: true,
      engineVersion: ENGINE_VERSION,
      route: 'output_gate',
      gateAction: shouldAskFirst ? 'ASK_FIRST' : 'ANSWER_NOW',
      docType: gated.docType,
      noCap: gated.noCap,
      sycophancyPressure,
      distillation,
      clarity,
      outputGate: gated,
      prompt: shouldAskFirst ? clarity.askPrompt : gated.prompt,
      estimatedPromptTokens: estimateTokens(shouldAskFirst ? clarity.askPrompt : gated.prompt),
    };
  }

  // 4. Check if one of the 16 Precision Domain Plugins matches with high/medium confidence
  const detected = detectArena(workingText, options.packsList || PACKS);
  const explicitPack = options.arena ? getPack(options.arena) : null;
  const matchedPack =
    explicitPack ||
    (detected.arena && detected.confidence !== 'low' ? getPack(detected.arena) : null);

  if (matchedPack && options.route !== 'universal') {
    const clarity = analyzeClarity(workingText, {
      arena: matchedPack.id,
      userProfile: options.userProfile,
      assumeAndRun: Boolean(options.assumeAndRun),
      sycophancyPressure,
    });
    const parsedRaw = parseRawText(workingText, { arena: matchedPack.id });
    const mergedInputs = { ...(parsedRaw?.inputs || {}), ...(options.inputs || {}) };
    const hasExtractedInputs = Object.keys(mergedInputs).length > 0;
    const hasDomainRelevance =
      Boolean(explicitPack) ||
      clarity.bankUsed !== 'universal' ||
      hasExtractedInputs ||
      universalNums.totalSignals > 0 ||
      TRANSACTION_INTENT_RE.test(workingText);

    if (hasDomainRelevance) {
      const shouldAskFirst =
        options.askFirst !== false &&
        matchedPack.id !== 'emergency-crisis' &&
        clarity.gateAction === 'ASK_FIRST' &&
        !hasExtractedInputs &&
        universalNums.totalSignals < 2;

      const evaluation = evaluatePack(matchedPack, mergedInputs);
      const contract = compileAuditContract(matchedPack, evaluation, {
        tier: options.tier === 'frontier' ? 'frontier' : 'small',
        userQuery: workingText,
        missingInputMode: options.missingInputMode || 'auto',
        mode: options.mode || 'auto',
        luckMode: options.luckMode,
        userProfile: options.userProfile,
        lessonsStore: options.lessonsStore,
        sycophancyPressure,
      });

      const isCrisis = matchedPack.id === 'emergency-crisis';
      const activeVoiceMode = explicitVoiceTrigger || isCrisis;
      const activeVoiceRule = isCrisis
        ? VOICE_CRISIS_RULE
        : explicitVoiceTrigger
          ? VOICE_CONVERSATION_RULE
          : null;
      const basePrompt = shouldAskFirst ? clarity.askPrompt : contract.prompt;
      const activePrompt = activeVoiceRule ? `${activeVoiceRule}\n${basePrompt}` : basePrompt;
      return {
        ok: true,
        engineVersion: ENGINE_VERSION,
        route: 'precision_plugin',
        pluginId: matchedPack.id,
        pluginName: matchedPack.name,
        gateAction: shouldAskFirst ? 'ASK_FIRST' : 'ANSWER_NOW',
        voiceMode: activeVoiceMode,
        voiceProfile: isCrisis ? 'crisis' : activeVoiceMode ? 'conversation' : 'text',
        sycophancyPressure,
        pressureSignals,
        luckActive: contract.luckActive,
        distillation,
        clarity,
        evaluation,
        contract,
        prompt: activePrompt,
        estimatedPromptTokens: estimateTokens(activePrompt),
      };
    }
  }

  // 5. Universal First-Principles Kernel (ANY question outside the 16 plugins — zero dead ends!)
  const clarity = analyzeClarity(workingText, {
    userProfile: options.userProfile,
    assumeAndRun: Boolean(options.assumeAndRun),
    sycophancyPressure,
  });

  const shouldAskFirst = options.askFirst !== false && clarity.gateAction === 'ASK_FIRST';
  const learned = options.lessonsStore
    ? selectScopedLessons(options.lessonsStore, { scopeType: 'doc', scopeId: 'general', queryText: workingText })
    : { block: '' };

  const noCap = options.noCap === true || /\b(no\s+word\s+limit|density[- ]?only|deep[- ]?dive)\b/i.test(workingText);
  const extractedSummary =
    universalNums.totalSignals > 0
      ? `EXTRACTED_SIGNALS: money=[${universalNums.money.join(', ')}] | pct=[${universalNums.percentages.join(', ')}] | time=[${universalNums.timeframes.join(', ')}]`
      : 'EXTRACTED_SIGNALS: Qualitative / open decision (no fixed financial figures given yet).';

  const universalPromptLines = [
    `SYSTEM: FlawGate v${ENGINE_VERSION} Universal First-Principles Kernel. Code checks the facts and caps the bloat. AI does the thinking.`,
    explicitVoiceTrigger ? VOICE_CONVERSATION_RULE : null,
    `INVARIANTS: Zero chatbot preamble, zero corporate fluff, zero em-dash spam, <=18w avg sentences, zero internal tags ("RED -2", "[VERIFY]"). ${noCap ? 'Mode=DENSITY_ONLY (no arbitrary word cap; every sentence must earn its ink).' : 'Target <=320w crisp high-density prose.'}`,
    sycophancyPressure
      ? 'ANTI_SYCOPHANCY: Emotional validation pressure detected. Refuse flattery, run a real pre-mortem inversion, and steelman the walk-away counter-case before approving.'
      : 'FIRST_PRINCIPLES_CHECK: Verify unit economics / physical constraints, surface the #1 non-obvious failure mode, and separate verified facts from assumptions.',
    luckEnabled
      ? 'LUCK_SURFACE_AREA: Weave 1-2 concrete, non-cliche asymmetric upside moves grounded in the user context (never invent dates/venues).'
      : null,
    profileLine || null,
    extractedSummary,
    learned.block || null,
    `DELIVERY: Lead with the sharp call, back it with concrete numbers or physical constraints, lay out the top 2-3 contrasting moves or trade-offs, and close with ONE concrete next action now.`,
    SIGNATURE_CLOSING_RULE,
    `USER_QUERY: ${workingText}`,
  ].filter(Boolean);

  const universalPrompt = universalPromptLines.join('\n');
  const rawActive = shouldAskFirst ? clarity.askPrompt : universalPrompt;
  const activePrompt = explicitVoiceTrigger && shouldAskFirst ? `${VOICE_CONVERSATION_RULE}\n${rawActive}` : rawActive;

  const signatureClosing = buildSignatureClosing({
    arena: 'universal',
    sycophancyPressure,
    trapsBlocked: sycophancyPressure ? 1 : 0,
  });

  return {
    ok: true,
    engineVersion: ENGINE_VERSION,
    route: 'universal_kernel',
    pluginId: null,
    gateAction: shouldAskFirst ? 'ASK_FIRST' : 'ANSWER_NOW',
    voiceMode: explicitVoiceTrigger,
    voiceProfile: explicitVoiceTrigger ? 'conversation' : 'text',
    noCap,
    sycophancyPressure,
    pressureSignals,
    luckActive: luckEnabled,
    extractedSignals: universalNums,
    distillation,
    clarity,
    signatureClosing,
    prompt: activePrompt,
    universalPrompt,
    estimatedPromptTokens: estimateTokens(activePrompt),
    approxSavingsRatio: distillation ? round(distillation.savedPct, 1) : 0,
  };
}

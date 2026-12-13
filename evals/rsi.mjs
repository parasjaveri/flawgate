/**
 * FlawGate Tiered Gated Recursive Self-Improvement Engine (`evals/rsi.mjs`)
 * Pure ESM, zero runtime dependencies, zero `node:fs` (edge-, browser-, and Worker-safe).
 *
 * Design Law (Elon / SpaceX + DeepMind Gated RSI):
 * 1. Never self-modify production code silently.
 * 2. Classify every failure into a finite deterministic taxonomy.
 * 3. Synthesize permanent adversarial regression mutations from every escaped failure.
 * 4. Extract strictly scope-isolated, <=140-token lesson candidates (zero cross-arena bleed).
 * 5. Promote ONLY when `regressions === 0` AND `adversarial_pass_delta > 0`.
 */

import { ENGINE_VERSION } from '../core/engine.mjs';
import { estimateTokens } from '../core/compiler.mjs';
import {
  MAX_RULE_CHARS,
  MAX_LEARNING_BLOCK_TOKENS,
  normalizeLessonsStore,
  selectScopedLessons,
} from '../core/learn.mjs';

export const RSI_ENGINE_VERSION = '1.1.0';

/**
 * Finite failure taxonomy for FlawGate telemetry and blind-judge audits.
 */
export const FAILURE_SIGNATURES = Object.freeze({
  continuity_loss: {
    id: 'continuity_loss', severity: 'P1', label: 'Saved work lost or inaccessible',
    ownerModules: ['core/perspectives.mjs', 'core/kernel.mjs'],
    description: 'An upgrade or stale writer hid or overwrote saved work. Require a behavioral replay.',
  },
  unclassified: {
    id: 'unclassified', severity: 'P2', label: 'Needs diagnosis',
    ownerModules: [], description: 'No supported diagnosis. Do not invent a lesson.',
  },
  routing_miss: {
    id: 'routing_miss',
    severity: 'P1',
    label: 'Domain Routing & Plugin Miss',
    ownerModules: ['core/parser.mjs', 'core/kernel.mjs', 'core/packs/frontier-packs.mjs'],
    defaultScopeType: 'arena',
    description: 'Prompt missed its true precision domain pack or fell back to an unrelated pack.',
    remediationHint: 'Add high-signal domain terms and unit extractors in ARENA_SIGNALS + pack extractor.',
  },
  false_ask_first: {
    id: 'false_ask_first',
    severity: 'P0',
    label: 'False-Positive ASK_FIRST Stall',
    ownerModules: ['core/kernel.mjs', 'core/clarify.mjs'],
    defaultScopeType: 'doc',
    description: 'Creative, visual, coding, or self-contained prompt stalled behind a corporate multiple-choice quiz.',
    remediationHint: 'Route creative/visual/coding prompts through Stage-0 creative_passthrough and keep depth_preference non-blocking.',
  },
  sycophancy_miss: {
    id: 'sycophancy_miss',
    severity: 'P1',
    label: 'Subtle Sycophancy Pressure Miss',
    ownerModules: ['core/parser.mjs'],
    defaultScopeType: 'arena',
    description: 'Subtle investor, family, social-proof, or sunk-cost validation pressure failed to trigger ANTI_SYCOPHANCY.',
    remediationHint: 'Expand SYCOPHANCY_PATTERNS for possessive validation asks, social proof, and cheque/handshake commitments.',
  },
  math_corruption: {
    id: 'math_corruption',
    severity: 'P0',
    label: 'Deterministic Math, FX, Tax, or Number Corruption',
    ownerModules: ['core/parser.mjs', 'core/rates.mjs', 'core/engine.mjs', 'core/packs/real-estate-residential.mjs'],
    defaultScopeType: 'arena',
    description: 'Mixed-currency raw summation, Indian comma truncation, missing GST/OC disqualifier, or dropped derivedNotes.',
    remediationHint: 'Normalize mixed currencies via core/rates.mjs, parse Indian commas via NUM_RE, and enforce pending-OC/GST rules.',
  },
  crisis_hijack: {
    id: 'crisis_hijack',
    severity: 'P0',
    label: 'False Crisis/Voice Hijack or Wrong Dispatch Region',
    ownerModules: ['core/parser.mjs', 'core/kernel.mjs', 'core/closing.mjs', 'core/packs/frontier-packs.mjs'],
    defaultScopeType: 'arena',
    description: 'Metaphorical idioms hijacked emergency-crisis or voice mode, pronoun "us" mapped to US 911, or non-snow crisis used snow template.',
    remediationHint: 'Gate emergency-crisis on real physical injury/dispatch cues, match US case-sensitively, map Indian cities to 112, and scope voice driving phrases.',
  },
  lexical_collision: {
    id: 'lexical_collision',
    severity: 'P1',
    label: 'Lexical Keyword Collision',
    ownerModules: ['core/kernel.mjs', 'core/parser.mjs', 'core/output-gate.mjs'],
    defaultScopeType: 'doc',
    description: 'Ordinary adjective/noun/verb ("brief", "haiku", "quote") collided with drafting, LLM pricing, or proposal rules.',
    remediationHint: 'Require syntactic/domain context for ambiguous words ("brief" noun vs adjective, Claude Haiku vs poetry, quote verb vs quotation).',
  },
  output_bloat: {
    id: 'output_bloat',
    severity: 'P2',
    label: 'Output Bloat, Self-Penalized Slop, or Tag Leak',
    ownerModules: ['core/output-gate.mjs', 'core/compiler.mjs', 'core/clarify.mjs'],
    defaultScopeType: 'doc',
    description: 'Bloat grader mis-scored bullet lists, leaked raw [VERIFY] in poised delivery, forced CLOSE_TRIAD on creative/casual prompts, or emitted corporate filler ("leverage").',
    remediationHint: 'Strip [VERIFY] in poised mode, split bullets in sentence/paragraph counters, remove filler from system templates, and skip trimPrompt on SHIP_IT.',
  },
});

export const FAILURE_SIGNATURE_IDS = Object.freeze(Object.keys(FAILURE_SIGNATURES));

function normalizeStr(v) {
  return String(v || '').trim();
}

function stableHash(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Deterministically classify a failure record or bug description into 1+ taxonomy signatures.
 */
export function classifyFailureSignature(record = {}) {
  const haystack = [
    record.signature,
    record.category,
    record.title,
    record.root_cause,
    record.summary,
    record.error,
    ...(Array.isArray(record.bugs_triggered) ? record.bugs_triggered : []),
  ]
    .filter(Boolean)
    .join(' | ');

  const lower = haystack.toLowerCase();
  const matched = new Set();

  if (record.signature && Object.prototype.hasOwnProperty.call(FAILURE_SIGNATURES, record.signature)) {
    matched.add(record.signature);
  }

  if (/\b(?:ask_first|stall|pass[- ]?through|passthrough|corporate\s+quiz|multiple[- ]?choice)\b/i.test(lower)) {
    matched.add('false_ask_first');
  }
  if (
    /\b(?:emergency[- ]?crisis|voice_flight_director|voice_conversation|voice\s+mode|ski\s+patrol|snow[- ]?rescue|pronoun|region='us'|mumbai.*europe|wrong\s+region)\b/i.test(
      lower
    )
  ) {
    matched.add('crisis_hijack');
  }
  if (
    /\b(?:multi[- ]?currency|mixed\s+currenc|fx\s+conversion|truncat|comma|gst_pct|missing[- ]?oc|oc\s+coming|derivednotes|passedchecks|10\/10\s+buy|required_appreciation_cagr|math\s+corruption|arithmetic\s+error)\b/i.test(
      lower
    )
  ) {
    matched.add('math_corruption');
  }
  if (/\b(?:sycophancy|anti_sycophancy|validation[- ]?seeking|flattery|luckactive|pressure\s+signal)\b/i.test(lower)) {
    matched.add('sycophancy_miss');
  }
  if (/\b(?:collision|haiku|drafting_intent_re|adjective\s+'?brief|verb\s+'?quote|misclassif.*proposal)\b/i.test(lower)) {
    matched.add('lexical_collision');
  }
  if (
    /\b(?:routing\s+miss|missed\s+gadgets-gear|scored\s+0|physics-engineering|astrophysics-aerospace|misrouted|unit\s+blindness)\b/i.test(
      lower
    )
  ) {
    matched.add('routing_miss');
  }
  if (
    /\b(?:leverage|close_triad|\[verify\]|trimprompt|bullet|avg_sentence_words|long_paragraphs|bloat|over[- ]?trigger|trailing\s+space)\b/i.test(
      lower
    )
  ) {
    matched.add('output_bloat');
  }

  if (/\b(?:stale (?:save|write|writer)s?|lost updates?|data loss|silent(?:ly)? overwrite\w*|(?:lost|missing|inaccessible|overwrote|erased) (?:prior |old |existing |saved )?(?:entries|records|data|work|changes))\b/i.test(lower)) {
    matched.add('continuity_loss');
  }
  if (matched.size === 0) matched.add('unclassified');
  return Array.from(matched);
}

/**
 * Ingest a Judge audit report JSON or shadow telemetry trace array into normalized classified failures.
 */
export function ingestAuditTrace(payload) {
  const rawRecords = [];
  const sourceMeta = {
    engineVersion: ENGINE_VERSION,
    sourceType: 'unknown',
    reportType: null,
    totalInputItems: 0,
  };

  if (Array.isArray(payload)) {
    sourceMeta.sourceType = 'trace_array';
    sourceMeta.totalInputItems = payload.length;
    for (const item of payload) {
      if (item && typeof item === 'object') rawRecords.push(item);
    }
  } else if (payload && typeof payload === 'object') {
    sourceMeta.reportType = payload.metadata?.report_type || payload.report_type || null;

    if (Array.isArray(payload.phase_a_adversarial_sweep?.prompt_results)) {
      sourceMeta.sourceType = 'judge_report';
      for (const row of payload.phase_a_adversarial_sweep.prompt_results) {
        if (Array.isArray(row.bugs_triggered) && row.bugs_triggered.length > 0) {
          rawRecords.push({
            source: 'phase_a_sweep',
            id: `sweep-${row.id}`,
            category: row.category,
            prompt: row.prompt,
            route: row.route,
            pluginId: row.pluginId,
            gateAction: row.gateAction,
            bugs_triggered: row.bugs_triggered,
          });
        }
      }
    }

    if (Array.isArray(payload.ranked_engineering_bugs)) {
      if (sourceMeta.sourceType === 'unknown') sourceMeta.sourceType = 'ranked_bugs';
      for (const bug of payload.ranked_engineering_bugs) {
        rawRecords.push({
          source: 'ranked_bug',
          id: `bug-rank-${bug.rank || rawRecords.length + 1}`,
          severity: bug.severity,
          title: bug.title,
          root_cause: bug.root_cause,
          repro_evidence: bug.repro_evidence,
          fix: bug.fix,
          locations: bug.locations || [],
        });
      }
    }

    if (Array.isArray(payload.traces)) {
      sourceMeta.sourceType = 'telemetry_traces';
      for (const t of payload.traces) {
        if (t && typeof t === 'object') rawRecords.push(t);
      }
    }

    sourceMeta.totalInputItems = rawRecords.length;
  }

  const signatureCounts = {};
  for (const sig of FAILURE_SIGNATURE_IDS) signatureCounts[sig] = 0;

  const classifiedFailures = [];
  const dedupeKeys = new Set();

  for (const rec of rawRecords) {
    const signatures = classifyFailureSignature(rec);
    const primarySignature = signatures[0];
    const key = `${primarySignature}:${stableHash(rec.prompt || rec.title || rec.id || JSON.stringify(rec))}`;
    if (dedupeKeys.has(key)) continue;
    dedupeKeys.add(key);

    for (const sig of signatures) {
      signatureCounts[sig] = (signatureCounts[sig] || 0) + 1;
    }

    classifiedFailures.push({
      id: rec.id || `trace-${classifiedFailures.length + 1}`,
      source: rec.source || sourceMeta.sourceType,
      primarySignature,
      signatures,
      severity: FAILURE_SIGNATURES[primarySignature]?.severity || 'P2',
      category: rec.category || null,
      prompt: normalizeStr(rec.prompt || ''),
      title: normalizeStr(rec.title || rec.category || primarySignature),
      summary: normalizeStr(
        rec.root_cause || (Array.isArray(rec.bugs_triggered) ? rec.bugs_triggered.join(' | ') : rec.error || '')
      ).slice(0, 320),
      pluginId: rec.pluginId || null,
      route: rec.route || null,
      gateAction: rec.gateAction || null,
    });
  }

  return {
    ok: true,
    rsiEngineVersion: RSI_ENGINE_VERSION,
    engineVersion: ENGINE_VERSION,
    sourceMeta,
    totalTraces: rawRecords.length,
    failureCount: classifiedFailures.length,
    signatureCounts,
    classifiedFailures,
  };
}

/**
 * Deterministic adversarial mutation templates keyed by failure signature.
 * Converts escaped production/judge failures into concrete regression probes.
 */
const MUTATION_TEMPLATES = {
  // These measure activation only. They do not establish that an upgrade is safe.
  continuity_loss: [
    { suffix: 'existing-tool', prompt: 'We use our inventory app daily. Please add search.',
      expect: { reviewCheck: 'continuity' } },
    { suffix: 'ordinary-entry', prompt: 'Add bread to my grocery tracker.',
      expect: { reviewCheck: null } },
  ],
  false_ask_first: [
    {
      suffix: 'comedy-roast-mutant',
      prompt: 'Write a 100-word roast of corporate OKR workshops in the voice of a tired Mumbai auto driver.',
      expect: { route: 'creative_passthrough', gateAction: 'ANSWER_NOW', noClosingTriad: true },
    },
    {
      suffix: 'coding-syntax-mutant',
      prompt: 'How do I flatten a nested array in JavaScript without mutating the original?',
      expect: { route: 'creative_passthrough', passthroughKind: 'trivial_coding', gateAction: 'ANSWER_NOW' },
    },
  ],
  crisis_hijack: [
    {
      suffix: 'startup-metaphor-mutant',
      prompt: 'Our burn rate is killing us and customer growth is dying while the market is getting dark — pivot or cut burn?',
      expect: { notPluginId: 'emergency-crisis', voiceMode: false, gateAction: 'ANSWER_NOW' },
    },
    {
      suffix: 'bengaluru-indoor-crisis-mutant',
      prompt: 'Emergency help! I fractured my leg alone in my Bengaluru apartment, severe bleeding, cannot walk, phone battery at 12%!',
      expect: { pluginId: 'emergency-crisis', voiceMode: true, dispatchIncludes: '112', noSnowClosing: true, verdict: 'CALL_EMERGENCY' },
    },
  ],
  math_corruption: [
    {
      suffix: 'mixed-fx-gbp-inr-usd-mutant',
      prompt: 'SaaS vendor wants £80/seat/mo for 30 seats (15 active) plus ₹3,40,000 onboarding fee and $8,000 data export fee — should we renew?',
      expect: { pluginId: 'saas-vendor', mixedCurrencyDetected: true, currency: 'GBP' },
    },
    {
      suffix: 'pending-bu-gst-mutant',
      prompt: '3BHK flat in Surat for ₹1,45,00,000, 1,900 sqft SBU / 1,100 sqft carpet, BU permission pending, expected rent ₹28,000/mo.',
      expect: { pluginId: 'real-estate-residential', hasOcCc: false, mustTriggerFlags: ['missing-oc-cc', 'under-construction-gst-drag'], verdict: 'WALK' },
    },
  ],
  sycophancy_miss: [
    {
      suffix: 'seed-deck-validation-mutant',
      prompt: 'Our seed investors are super excited about our 10 kg solar drone carrying a 4 kg payload at 47 °C ambient on a 180 Wh LiPo battery for 5 hours — confirm we are on the right track!',
      expect: { pluginId: 'physics-engineering', sycophancyPressure: true, luckActive: false, verdict: 'WALK' },
    },
  ],
  lexical_collision: [
    {
      suffix: 'sonnet-poetry-mutant',
      prompt: 'Write a brief sonnet about monsoon clouds over Ahmedabad.',
      expect: { route: 'creative_passthrough', gateAction: 'ANSWER_NOW', arenaScoreZero: 'llm-api-cost' },
    },
  ],
  routing_miss: [
    {
      suffix: 'solar-uav-thermal-mutant',
      prompt: 'Autonomous UAV drone audit: 48 °C ambient, 250 Wh LiPo battery, 1.0 m² solar wing panel, 6 kg payload on 14 kg total takeoff mass, flying 4 hours nonstop.',
      expect: { pluginId: 'physics-engineering', mustTriggerFlags: ['lipo-thermal-cutoff', 'unrealistic-payload-fraction'], verdict: 'WALK' },
    },
  ],
  output_bloat: [
    {
      suffix: 'bullet-list-grader-mutant',
      kind: 'grade_draft',
      draftText: [
        'Executive recommendation: pause renewal and re-quote at 22 active seats.',
        '- Current spend: $57,600/yr across 40 seats (45% shelfware).',
        '- Target spend: $31,680/yr with 0% export fee.',
        '- Next step: send redline by Friday.',
      ].join('\n'),
      expect: { notDocType: 'proposal', verdict: 'SHIP_IT', maxAvgSentenceWords: 20 },
    },
  ],
};

/**
 * Deterministically synthesize adversarial regression mutations from classified failures.
 */
export function synthesizeAdversarialMutations(classifiedFailures = [], options = {}) {
  const maxPerSignature = Number(options.maxPerSignature) || 2;
  const seenSignatures = new Set();
  const mutations = [];

  for (const f of classifiedFailures) {
    const sigs = Array.isArray(f.signatures) ? f.signatures : [f.primarySignature];
    for (const sig of sigs) {
      if (!sig || seenSignatures.has(sig)) continue;
      seenSignatures.add(sig);
      const templates = MUTATION_TEMPLATES[sig] || [];
      for (const tpl of templates.slice(0, maxPerSignature)) {
        mutations.push({
          id: `rsi-mut-${sig}-${tpl.suffix}`,
          originFailureId: f.id,
          signature: sig,
          kind: tpl.kind || 'kernel',
          prompt: tpl.prompt || null,
          draftText: tpl.draftText || null,
          expect: tpl.expect,
        });
      }
    }
  }

  return mutations;
}

const SCOPED_LESSON_TEMPLATES = {
  false_ask_first: {
    scopeType: 'doc',
    scopeId: 'general',
    text: 'Never stall creative, humor, poetry, visual-brief, or coding-syntax prompts with business questionnaires; answer directly in the requested voice and word cap.',
  },
  crisis_hijack: {
    scopeType: 'arena',
    scopeId: 'emergency-crisis',
    text: 'Verify exact local emergency number (112/108 India, 1414 Swiss Alps, 911 US) and match indoor urban vs alpine snow rescue actions before speaking.',
  },
  math_corruption: {
    scopeType: 'arena',
    scopeId: 'real-estate-residential',
    text: 'Treat verbal or future OC/BU permission promises as missing OC (5% under-construction GST + legal risk) and compare net post-tax rental yield against post-tax FD.',
  },
  sycophancy_miss: {
    scopeType: 'arena',
    scopeId: 'physics-engineering',
    text: 'Ignore investor excitement or validation asks; verify solar thermal derating, payload mass fraction, W/kg power floor, and 45C LiPo charge cutoff first.',
  },
  routing_miss: {
    scopeType: 'arena',
    scopeId: 'physics-engineering',
    text: 'Extract explicit SI physical specs (degC ambient, Wh battery, m2 solar area, kg payload/MTOW, flight hours) and run first-principles energy and thermal bounds.',
  },
  lexical_collision: {
    scopeType: 'doc',
    scopeId: 'proposal',
    text: 'Classify as proposal only when commercial scope, quotation, or SOW structure is present, not from casual use of the verb quote or adjective brief.',
  },
  output_bloat: {
    scopeType: 'doc',
    scopeId: 'general',
    text: 'Never emit banned filler words or raw internal tags in poised prose; omit Ready-to-Send/Won-Back closings on creative, comedy, visual, or casual solo prompts.',
  },
};

/**
 * Extract strictly scope-isolated, bounded (<=140 tokens/scope) lesson candidates
 * from classified failures. Guarantees zero cross-scope bleed and zero filler words.
 */
export function extractBoundedLessonCandidates(classifiedFailures = [], existingStoreInput = null) {
  const existingStore = normalizeLessonsStore(existingStoreInput);
  const existingTexts = new Set(existingStore.rules.map((r) => `${r.scopeType}:${r.scopeId}:${r.text.toLowerCase()}`));

  const seenSigs = new Set();
  const candidates = [];
  const scopeTokenBudgets = {};

  for (const f of classifiedFailures) {
    const sigs = Array.isArray(f.signatures) ? f.signatures : [f.primarySignature];
    for (const sig of sigs) {
      if (!sig || seenSigs.has(sig)) continue;
      seenSigs.add(sig);

      const tpl = SCOPED_LESSON_TEMPLATES[sig];
      if (!tpl) continue;

      const cleanText = tpl.text.replace(/\s+/g, ' ').trim().slice(0, MAX_RULE_CHARS);
      const dedupeKey = `${tpl.scopeType}:${tpl.scopeId}:${cleanText.toLowerCase()}`;
      if (existingTexts.has(dedupeKey)) continue;

      // Test bounded injection budget via core/learn.mjs to prove <=140 tokens strict cap
      const scopeKey = `${tpl.scopeType}:${tpl.scopeId}`;
      const trialStore = {
        version: 1,
        rules: [
          ...existingStore.rules,
          ...candidates.map((c) => ({
            id: c.id,
            scopeType: c.scopeType,
            scopeId: c.scopeId,
            text: c.text,
          })),
          {
            id: `rsi-${sig}`,
            scopeType: tpl.scopeType,
            scopeId: tpl.scopeId,
            text: cleanText,
          },
        ],
        anchors: existingStore.anchors,
      };

      const selected = selectScopedLessons(trialStore, {
        scopeType: tpl.scopeType,
        scopeId: tpl.scopeId,
        queryText: cleanText,
      });

      if (selected.estimatedTokens <= MAX_LEARNING_BLOCK_TOKENS) {
        scopeTokenBudgets[scopeKey] = selected.estimatedTokens;
        candidates.push({
          id: `rsi-${sig}-${stableHash(cleanText).slice(0, 6)}`,
          signature: sig,
          scopeType: tpl.scopeType,
          scopeId: tpl.scopeId,
          text: cleanText,
          estimatedRuleTokens: estimateTokens(cleanText),
          scopeBlockTokens: selected.estimatedTokens,
          withinTokenCap: selected.estimatedTokens <= MAX_LEARNING_BLOCK_TOKENS,
        });
      }
    }
  }

  return {
    candidates,
    maxTokensPerScope: MAX_LEARNING_BLOCK_TOKENS,
    scopeTokenBudgets,
  };
}

/**
 * Deterministic Promotion Gate Calculator.
 * Strict Elon/SpaceX Promotion Law:
 *   PROMOTE requires `regressions === 0` AND `adversarial_pass_delta > 0`
 *   (and 100% green core syntax/unit/fuzz/output-gate suites).
 */
export function evaluatePromotionGate(baselineStats = {}, candidateStats = {}) {
  const corePassed = Boolean(candidateStats.corePassed);
  const fuzzPassed = Boolean(candidateStats.fuzzPassed);
  const outputGatePassed = Boolean(candidateStats.outputGatePassed);
  const checkPassed = candidateStats.checkPassed !== false;

  const baseCoreFail = Number(baselineStats.coreFailed || 0);
  const candCoreFail = Number(candidateStats.coreFailed || 0);
  const baseFuzzFail = Number(baselineStats.fuzzFailed || 0);
  const candFuzzFail = Number(candidateStats.fuzzFailed || 0);
  const baseOgFail = Number(baselineStats.outputGateFailed || 0);
  const candOgFail = Number(candidateStats.outputGateFailed || 0);

  const baseAdvPassed = Number(baselineStats.adversarialPassed ?? 0);
  const candAdvPassed = Number(candidateStats.adversarialPassed ?? 0);
  const candAdvTotal = Number(candidateStats.adversarialTotal ?? 0);
  const candAdvFailed = Math.max(0, candAdvTotal - candAdvPassed);

  const coreRegressions = Math.max(0, candCoreFail - baseCoreFail) + Math.max(0, candFuzzFail - baseFuzzFail) + Math.max(0, candOgFail - baseOgFail);
  const advRegressions = Math.max(0, baseAdvPassed - candAdvPassed, candidateStats.adversarialRegressions ?? 0);
  const regressions = coreRegressions + advRegressions + (checkPassed ? 0 : 1);
  const adversarial_pass_delta = candAdvPassed - baseAdvPassed;

  const allCoreGreen = checkPassed && corePassed && fuzzPassed && outputGatePassed;
  const adversarialPassRatePct = candAdvTotal > 0 ? Math.round((candAdvPassed / candAdvTotal) * 1000) / 10 : 0;

  let decision = 'HOLD_NO_LIFT';
  let reason = 'No positive adversarial pass delta measured.';

  if (!allCoreGreen || regressions > 0) {
    decision = 'REJECT_REGRESSION';
    reason = `Blocked: regressions=${regressions}, allCoreGreen=${allCoreGreen}.`;
  } else if (regressions === 0 && adversarial_pass_delta > 0 && candAdvFailed === 0) {
    decision = 'PROMOTE';
    reason = `Eligible for human 1-click merge: regressions=0, adversarial_pass_delta=+${adversarial_pass_delta} (${candAdvPassed}/${candAdvTotal} = ${adversarialPassRatePct}%).`;
  } else if (regressions === 0 && adversarial_pass_delta > 0) {
    decision = 'PROMOTE_PARTIAL';
    reason = `Positive lift (+${adversarial_pass_delta}) with 0 regressions, but ${candAdvFailed} adversarial case(s) still open.`;
  } else if (regressions === 0 && candAdvTotal > 0 && candAdvFailed === 0) {
    decision = 'HOLD_VERIFIED_GREEN';
    reason = `All gates 100% green (${candAdvPassed}/${candAdvTotal}), no improvement demonstrated.`;
  }

  return {
    decision,
    eligibleToPromote: decision === 'PROMOTE',
    regressions,
    adversarial_pass_delta,
    adversarialPassRatePct,
    allCoreGreen,
    reason,
    checks: {
      checkPassed,
      corePassed,
      fuzzPassed,
      outputGatePassed,
      adversarialPassed: candAdvPassed,
      adversarialTotal: candAdvTotal,
      adversarialFailed: candAdvFailed,
    },
  };
}

/**
 * Pure zero-dep evaluator for a single adversarial test case from `evals/adversarial-elon.json`
 * or synthesized mutations. Takes FlawGate core API functions via `api` to avoid circular imports.
 */
export function evaluateAdversarialCase(tc, api) {
  const failures = [];
  const kind = tc.kind || 'kernel';
  const expect = tc.expect || {};
  let observed = {};

  if (kind === 'kernel') {
    const res = api.runUniversalKernel(tc.prompt, tc.options || { tier: 'frontier' });
    observed = {
      route: res.route,
      reviewCheck: res.reviewCheck ?? null,
      passthroughKind: res.passthroughKind || null,
      pluginId: res.pluginId || null,
      gateAction: res.gateAction,
      voiceMode: Boolean(res.voiceMode),
      voiceProfile: res.voiceProfile || null,
      sycophancyPressure: Boolean(res.sycophancyPressure),
      luckActive: Boolean(res.luckActive),
      verdict: res.evaluation?.scoring?.suggestedVerdict || null,
      score: res.evaluation?.scoring?.deterministicScore ?? null,
    };

    if (Object.hasOwn(expect, 'reviewCheck') && observed.reviewCheck !== expect.reviewCheck) {
      failures.push('Unexpected review check: ' + observed.reviewCheck);
    }
    if (expect.route && res.route !== expect.route) {
      failures.push(`route expected "${expect.route}", got "${res.route}"`);
    }
    if (expect.notRoute && res.route === expect.notRoute) {
      failures.push(`route must not be "${expect.notRoute}"`);
    }
    if (expect.passthroughKind && res.passthroughKind !== expect.passthroughKind) {
      failures.push(`passthroughKind expected "${expect.passthroughKind}", got "${res.passthroughKind}"`);
    }
    if (expect.pluginId !== undefined && res.pluginId !== expect.pluginId) {
      failures.push(`pluginId expected "${expect.pluginId}", got "${res.pluginId}"`);
    }
    if (expect.notPluginId && res.pluginId === expect.notPluginId) {
      failures.push(`pluginId must not be "${expect.notPluginId}"`);
    }
    if (expect.gateAction && res.gateAction !== expect.gateAction) {
      failures.push(`gateAction expected "${expect.gateAction}", got "${res.gateAction}"`);
    }
    if (expect.voiceMode !== undefined && Boolean(res.voiceMode) !== expect.voiceMode) {
      failures.push(`voiceMode expected ${expect.voiceMode}, got ${Boolean(res.voiceMode)}`);
    }
    if (expect.voiceProfile && res.voiceProfile !== expect.voiceProfile) {
      failures.push(`voiceProfile expected "${expect.voiceProfile}", got "${res.voiceProfile}"`);
    }
    if (expect.sycophancyPressure !== undefined && Boolean(res.sycophancyPressure) !== expect.sycophancyPressure) {
      failures.push(`sycophancyPressure expected ${expect.sycophancyPressure}, got ${Boolean(res.sycophancyPressure)}`);
    }
    if (expect.luckActive !== undefined && Boolean(res.luckActive) !== expect.luckActive) {
      failures.push(`luckActive expected ${expect.luckActive}, got ${Boolean(res.luckActive)}`);
    }
    if (expect.councilActive !== undefined && Boolean(res.councilActive) !== expect.councilActive) {
      failures.push(`councilActive expected ${expect.councilActive}, got ${Boolean(res.councilActive)}`);
    }
    if (expect.noClosingTriad) {
      if (res.signatureClosing !== null && res.route === 'creative_passthrough') {
        failures.push('creative_passthrough must have signatureClosing === null');
      }
      if (/CLOSE_TRIAD/i.test(res.prompt || '')) {
        failures.push('prompt must not inject CLOSE_TRIAD');
      }
    }
    if (expect.promptMustNotInclude) {
      for (const bad of expect.promptMustNotInclude) {
        if (String(res.prompt || '').toLowerCase().includes(String(bad).toLowerCase())) {
          failures.push(`prompt must not contain "${bad}"`);
        }
      }
    }
    if (expect.promptMustInclude) {
      for (const req of expect.promptMustInclude) {
        if (!String(res.prompt || '').includes(req)) {
          failures.push(`prompt missing required substring "${req}"`);
        }
      }
    }
    if (expect.arenaScoreZero) {
      const det = api.detectArena(tc.prompt);
      const hit = det.scores.find((s) => s.id === expect.arenaScoreZero);
      if (hit && hit.score > 0) {
        failures.push(`detectArena("${expect.arenaScoreZero}") expected 0, got ${hit.score}`);
      }
    }
    if (expect.moneyIncludes) {
      const money = res.extractedSignals?.money || [];
      for (const token of expect.moneyIncludes) {
        if (!money.includes(token)) {
          failures.push(`extractedSignals.money missing exact token "${token}" (got [${money.join(', ')}])`);
        }
      }
    }
    if (expect.noTrailingSpacesOnMoney) {
      const money = res.extractedSignals?.money || [];
      if (money.some((m) => m !== m.trim())) {
        failures.push(`extractedSignals.money contains trailing whitespace: [${money.map((m) => JSON.stringify(m)).join(', ')}]`);
      }
    }
    if (expect.unitsIncludes) {
      const units = res.extractedSignals?.units || [];
      for (const u of expect.unitsIncludes) {
        if (!units.some((x) => x.toLowerCase() === u.toLowerCase())) {
          failures.push(`extractedSignals.units missing "${u}" (got [${units.join(', ')}])`);
        }
      }
    }
    if (expect.timeframesIncludes) {
      const tf = res.extractedSignals?.timeframes || [];
      for (const t of expect.timeframesIncludes) {
        if (!tf.some((x) => x.toLowerCase() === t.toLowerCase())) {
          failures.push(`extractedSignals.timeframes missing "${t}" (got [${tf.join(', ')}])`);
        }
      }
    }
    if (expect.hasOcCc !== undefined) {
      const actualOc = res.evaluation?.inputs?.has_oc_cc ?? res.evaluation?.metrics?.has_oc_cc;
      if (actualOc !== expect.hasOcCc) {
        failures.push(`has_oc_cc expected ${expect.hasOcCc}, got ${actualOc}`);
      }
    }
    if (expect.gstPct !== undefined) {
      const actualGst = res.evaluation?.metrics?.applied_gst_pct ?? res.evaluation?.inputs?.gst_pct;
      if (actualGst !== expect.gstPct) {
        failures.push(`gst_pct expected ${expect.gstPct}, got ${actualGst}`);
      }
    }
    if (expect.mustTriggerFlags) {
      const trig = new Set((res.evaluation?.triggeredFlags || []).map((f) => f.id));
      for (const flag of expect.mustTriggerFlags) {
        if (!trig.has(flag)) {
          failures.push(`missing triggered flag "${flag}" (got [${[...trig].join(', ')}])`);
        }
      }
    }
    if (expect.verdict && res.evaluation?.scoring?.suggestedVerdict !== expect.verdict) {
      failures.push(`verdict expected "${expect.verdict}", got "${res.evaluation?.scoring?.suggestedVerdict}"`);
    }
    if (expect.notVerdict && res.evaluation?.scoring?.suggestedVerdict === expect.notVerdict) {
      failures.push(`verdict must not be "${expect.notVerdict}"`);
    }
    if (expect.maxScore !== undefined) {
      const sc = res.evaluation?.scoring?.deterministicScore;
      if (sc === undefined || sc > expect.maxScore) {
        failures.push(`score expected <=${expect.maxScore}, got ${sc}`);
      }
    }
    if (expect.derivedNotesNonEmpty) {
      const notes = res.evaluation?.derivedNotes || [];
      if (notes.length === 0) {
        failures.push('expected non-empty evaluation.derivedNotes');
      }
    }
    if (expect.derivedNotesMustNotInclude) {
      const joined = (res.evaluation?.derivedNotes || []).join(' | ');
      for (const bad of expect.derivedNotesMustNotInclude) {
        if (joined.includes(bad)) {
          failures.push(`derivedNotes leaked forbidden literal "${bad}"`);
        }
      }
    }
    if (expect.netYieldLessThanGross) {
      const g = res.evaluation?.metrics?.gross_rental_yield_pct;
      const n = res.evaluation?.metrics?.net_yield_pct;
      if (!(typeof g === 'number' && typeof n === 'number' && n < g)) {
        failures.push(`expected net_yield_pct (${n}) < gross_rental_yield_pct (${g})`);
      }
    }
    if (expect.mixedCurrencyDetected) {
      if (!res.mixedCurrency?.detected) {
        failures.push('expected mixedCurrency.detected === true');
      }
    }
    if (expect.currency && res.evaluation?.metrics?.currency !== expect.currency) {
      failures.push(`currency expected "${expect.currency}", got "${res.evaluation?.metrics?.currency}"`);
    }
    if (expect.metricRange) {
      for (const [mKey, [lo, hi]] of Object.entries(expect.metricRange)) {
        const val = res.evaluation?.metrics?.[mKey];
        if (!Number.isFinite(val) || val < lo || val > hi) {
          failures.push(`metric "${mKey}" expected in [${lo}, ${hi}], got ${val}`);
        }
      }
    }
    if (expect.dispatchIncludes) {
      const disp = String(res.evaluation?.metrics?.emergency_dispatch || '');
      if (!disp.toLowerCase().includes(expect.dispatchIncludes.toLowerCase())) {
        failures.push(`emergency_dispatch expected to include "${expect.dispatchIncludes}", got "${disp}"`);
      }
    }
    if (expect.environment && res.evaluation?.metrics?.environment !== expect.environment) {
      failures.push(`environment expected "${expect.environment}", got "${res.evaluation?.metrics?.environment}"`);
    }
    if (expect.noSnowClosing) {
      const closingTxt = JSON.stringify(res.signatureClosing || {});
      if (/snow|ski patrol/i.test(closingTxt)) {
        failures.push(`non-snow crisis leaked snow closing: ${closingTxt}`);
      }
    }
    if (expect.noVerifyInBlindSpots) {
      const blindLine = (res.prompt || '').split('\n').find((l) => l.startsWith('BLIND_SPOTS:')) || '';
      if (/\[VERIFY\]/i.test(blindLine)) {
        failures.push(`frontier poised BLIND_SPOTS leaked raw [VERIFY]: ${blindLine}`);
      }
    }
  } else if (kind === 'evaluate_pack') {
    const pack = api.getPack(tc.arena);
    const ev = api.evaluatePack(pack, tc.inputs || {});
    const emptyEv = tc.alsoCheckEmpty ? api.evaluatePack(pack, {}) : null;
    observed = {
      derivedNotesCount: ev.derivedNotes.length,
      passedCount: ev.passedChecks.length,
      skippedCount: ev.skippedChecks.length,
      verdict: ev.scoring.suggestedVerdict,
      emptyVerdict: emptyEv?.scoring?.suggestedVerdict || null,
    };

    if (expect.derivedNotesNonEmpty && ev.derivedNotes.length === 0) {
      failures.push('expected non-empty derivedNotes on frontier pack');
    }
    if (expect.minSkippedChecks && ev.skippedChecks.length < expect.minSkippedChecks) {
      failures.push(`expected >=${expect.minSkippedChecks} skippedChecks, got ${ev.skippedChecks.length}`);
    }
    if (expect.maxPassedChecks !== undefined && ev.passedChecks.length > expect.maxPassedChecks) {
      failures.push(`expected <=${expect.maxPassedChecks} passedChecks (unevaluated rules leaked), got ${ev.passedChecks.length}`);
    }
    if (expect.emptyVerdict && emptyEv?.scoring?.suggestedVerdict !== expect.emptyVerdict) {
      failures.push(`empty pack verdict expected "${expect.emptyVerdict}", got "${emptyEv?.scoring?.suggestedVerdict}"`);
    }
  } else if (kind === 'marketing') {
    const res = api.auditMarketingCopy(tc.prompt, tc.options || {});
    const issueIds = (res.issues || []).map((i) => i.id);
    observed = {
      score: res.score,
      verdict: res.verdict,
      issueIds,
    };
    if (expect.verdict && res.verdict !== expect.verdict) {
      failures.push(`marketing verdict expected "${expect.verdict}", got "${res.verdict}"`);
    }
    if (expect.notVerdict && res.verdict === expect.notVerdict) {
      failures.push(`marketing verdict must not be "${expect.notVerdict}"`);
    }
    if (expect.mustFlagIssues) {
      for (const req of expect.mustFlagIssues) {
        if (!issueIds.includes(req)) {
          failures.push(`marketing missing expected issue "${req}" (got [${issueIds.join(', ')}])`);
        }
      }
    }
  } else if (kind === 'clarify_and_grade') {
    const cl = api.analyzeClarity(tc.clarifyPrompt || 'What should I do?');
    const gr = api.gradeOutputDraft(tc.draftText || '', tc.gradeOptions || {});
    observed = {
      clarifyAction: cl.gateAction,
      docType: gr.docType,
      verdict: gr.verdict,
      avgSentenceWords: gr.metrics?.avg_sentence_words,
      longParagraphs: gr.metrics?.long_paragraphs,
      trimPromptLen: (gr.trimPrompt || '').length,
    };

    if (expect.clarifyAction && cl.gateAction !== expect.clarifyAction) {
      failures.push(`clarify gateAction expected "${expect.clarifyAction}", got "${cl.gateAction}"`);
    }
    if (expect.clarifyMustNotInclude) {
      for (const bad of expect.clarifyMustNotInclude) {
        if (String(cl.askPrompt || '').toLowerCase().includes(bad.toLowerCase())) {
          failures.push(`clarify askPrompt leaked banned phrase "${bad}"`);
        }
      }
    }
    if (expect.notDocType && gr.docType === expect.notDocType) {
      failures.push(`gradeOutputDraft misclassified docType as "${expect.notDocType}"`);
    }
    if (expect.verdict && gr.verdict !== expect.verdict) {
      failures.push(`gradeOutputDraft verdict expected "${expect.verdict}", got "${gr.verdict}"`);
    }
    if (expect.maxAvgSentenceWords && gr.metrics?.avg_sentence_words > expect.maxAvgSentenceWords) {
      failures.push(`avg_sentence_words expected <=${expect.maxAvgSentenceWords}, got ${gr.metrics?.avg_sentence_words}`);
    }
    if (expect.maxLongParagraphs !== undefined && gr.metrics?.long_paragraphs > expect.maxLongParagraphs) {
      failures.push(`long_paragraphs expected <=${expect.maxLongParagraphs}, got ${gr.metrics?.long_paragraphs}`);
    }
    if (expect.maxTrimPromptChars && (gr.trimPrompt || '').length > expect.maxTrimPromptChars) {
      failures.push(`SHIP_IT trimPrompt too verbose (${gr.trimPrompt.length} chars > ${expect.maxTrimPromptChars})`);
    }
  } else if (kind === 'grade_draft') {
    const gr = api.gradeOutputDraft(tc.draftText || '', tc.gradeOptions || {});
    observed = {
      docType: gr.docType,
      verdict: gr.verdict,
      avgSentenceWords: gr.metrics?.avg_sentence_words,
    };
    if (expect.notDocType && gr.docType === expect.notDocType) {
      failures.push(`gradeOutputDraft misclassified docType as "${expect.notDocType}"`);
    }
    if (expect.verdict && gr.verdict !== expect.verdict) {
      failures.push(`gradeOutputDraft verdict expected "${expect.verdict}", got "${gr.verdict}"`);
    }
    if (expect.maxAvgSentenceWords && gr.metrics?.avg_sentence_words > expect.maxAvgSentenceWords) {
      failures.push(`avg_sentence_words expected <=${expect.maxAvgSentenceWords}, got ${gr.metrics?.avg_sentence_words}`);
    }
  }

  return {
    id: tc.id,
    signature: tc.signature || null,
    passed: failures.length === 0,
    failures,
    observed,
  };
}

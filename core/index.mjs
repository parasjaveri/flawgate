/**
 * FlawGate Public Core API (`core/index.mjs`)
 * Author: Paras Javeri (https://parasjaveri.com)
 */

import { getPack, listPacks, searchPacks, PACKS } from './registry.mjs';
import { evaluatePack, normalizeInputs, parseLooseNumber, ENGINE_VERSION } from './engine.mjs';
import { compileAuditContract, estimateTokens } from './compiler.mjs';
import {
  parseRawText,
  detectArena,
  detectSycophancyPressure,
  detectDiscoveryIntent,
  detectExecutionIntent,
} from './parser.mjs';
import { LUCK_AUTO_ON_PACKS, LUCK_PACKS, LUCK_ANTI_CLICHE_RULE, getLuckConfig, resolveLuckMode } from './luck.mjs';
import {
  PROFILE_FIELDS,
  normalizeUserProfile,
  hasUserProfile,
  formatUserProfileLine,
} from './profile.mjs';
import {
  DSL_VERSION,
  ALLOWED_FUNCTIONS,
  parseExpression,
  evaluateExpression,
  interpolateTemplate,
  validateDeclarativePack,
  compileDeclarativePack,
} from './dsl.mjs';
import { DECLARATIVE_PACKS, DECLARATIVE_PACK_SOURCES } from './packs/declarative/index.mjs';
import {
  WORDS_PER_PAGE,
  DOC_TYPES,
  listDocTypes,
  getDocType,
  detectDocType,
  parseLengthBudget,
  compileOutputGate,
  gradeOutputDraft,
} from './output-gate.mjs';
import { distillRawText } from './distill.mjs';
import {
  MAX_LESSONS_INJECTED,
  MAX_LEARNING_BLOCK_TOKENS,
  normalizeLessonsStore,
  selectScopedLessons,
} from './learn.mjs';
import {
  DEFAULT_RATES,
  mergeLiveRates,
  getModelPrice,
  normalizeCurrencyCode,
  getFxRate,
  convertCurrency,
} from './rates.mjs';
import { analyzeClarity } from './clarify.mjs';
import { runUniversalKernel, compactResult } from './kernel.mjs';
import {
  SIGNATURE_CLOSING_RULE,
  translateLifeCurrency,
  buildSignatureClosing,
  normalizeLedger,
  recordLedgerEvent,
  formatLedgerBadge,
} from './closing.mjs';
import {
  BANNED_MARKETING_JARGON,
  auditMarketingCopy,
  getMarketingGuide,
} from './marketing.mjs';

/**
 * End-to-end deterministic audit pipeline:
 * lookup pack -> calculate math + fire thresholds -> compile weak/frontier LLM contract.
 *
 * @param {string} arenaId
 * @param {object} [inputs]
 * @param {object} [options]
 */
export function runAudit(arenaId, inputs = {}, options = {}) {
  const pack = options.pack || getPack(arenaId);
  if (!pack) {
    const available = listPacks().map((p) => p.id).join(', ');
    throw new Error(`Unknown arena "${arenaId}". Available packs: ${available}`);
  }
  const evaluation = evaluatePack(pack, inputs);
  return compileAuditContract(pack, evaluation, options);
}

/**
 * Zero-LLM raw-text deterministic audit pipeline:
 * parse messy text (auto-detect arena + extract anchored inputs with provenance + detect sycophancy & discovery intent)
 * -> run deterministic calculator & thresholds
 * -> compile token-budgeted contract (Path A: full_audit | Path B: discovery_360) with Luck Architect & User Edge Profile.
 *
 * @param {string} rawText
 * @param {object} [options]
 * @param {string} [options.arena]
 * @param {'small'|'frontier'} [options.tier='small']
 * @param {'auto'|'ask_once'|'assume_and_run'} [options.missingInputMode='auto']
 * @param {'auto'|'audit'|'discovery_360'} [options.mode='auto']
 * @param {boolean} [options.luckMode]
 * @param {object} [options.userProfile]
 * @param {object} [options.inputs] - optional manual overrides merged on top of parsed inputs
 * @param {object} [options.pack] - optional pre-compiled custom pack object
 * @param {Array<object>} [options.packsList]
 * @param {boolean} [options.sycophancyPressure] - optional override
 */
export function auditRawText(rawText, options = {}) {
  const text = typeof rawText === 'string' ? rawText : String(rawText ?? '');
  const packsList = options.packsList || PACKS;
  const parsed = parseRawText(text, {
    arena: options.arena || options.pack?.id,
    packsList,
  });

  const pack = options.pack || (parsed.arena ? getPack(parsed.arena) : null);
  const sycophancyPressure =
    options.sycophancyPressure !== undefined
      ? Boolean(options.sycophancyPressure)
      : Boolean(parsed.sycophancyPressure);

  if (!pack) {
    const availableArenas = listPacks().map((p) => p.id);
    return {
      ok: false,
      engineVersion: ENGINE_VERSION,
      packId: null,
      arena: parsed.arena,
      arenaConfidence: parsed.arenaConfidence,
      tier: options.tier === 'frontier' ? 'frontier' : 'small',
      mode: 'unresolved_arena',
      maxOutputWords: 250,
      luckActive: false,
      luckAutoOn: false,
      hasUserProfile: hasUserProfile(options.userProfile),
      estimatedPromptTokens: 0,
      prompt: null,
      parsed,
      provenance: parsed.provenance,
      sycophancyPressure,
      pressureSignals: parsed.pressureSignals,
      discoveryIntent: Boolean(parsed.discoveryIntent),
      discoverySignals: parsed.discoverySignals || [],
      evaluation: null,
      contract: null,
      error: parsed.arena
        ? `Unknown arena "${parsed.arena}". Available packs: ${availableArenas.join(', ')}`
        : `Could not auto-detect an arena from raw text. Specify an arena explicitly (${availableArenas.length} available).`,
      availableArenas,
    };
  }

  const mergedInputs = {
    ...parsed.inputs,
    ...(options.inputs && typeof options.inputs === 'object' ? options.inputs : {}),
  };

  const evaluation = evaluatePack(pack, mergedInputs);
  if (parsed.mixedCurrency?.detected && parsed.mixedCurrency.warning) {
    evaluation.derivedNotes.push(parsed.mixedCurrency.warning);
  }
  const contract = compileAuditContract(pack, evaluation, {
    tier: options.tier === 'frontier' ? 'frontier' : 'small',
    userQuery: text,
    missingInputMode: options.missingInputMode || 'auto',
    mode: options.mode || 'auto',
    luckMode: options.luckMode,
    userProfile: options.userProfile,
    lessonsStore: options.lessonsStore,
    sycophancyPressure,
    mixedCurrency: parsed.mixedCurrency || null,
  });

  return {
    ok: true,
    engineVersion: ENGINE_VERSION,
    packId: pack.id,
    arena: pack.id,
    arenaConfidence: parsed.arenaConfidence,
    tier: contract.tier,
    mode: contract.mode,
    maxOutputWords: contract.maxOutputWords,
    luckActive: contract.luckActive,
    luckAutoOn: contract.luckAutoOn,
    luckArchitect: contract.luckArchitect,
    activeLenses: contract.activeLenses,
    hasUserProfile: contract.hasUserProfile,
    userProfileLine: contract.userProfileLine,
    discovery: contract.discovery,
    estimatedPromptTokens: contract.estimatedPromptTokens,
    prompt: contract.prompt,
    parsed,
    provenance: parsed.provenance,
    sycophancyPressure,
    pressureSignals: parsed.pressureSignals,
    discoveryIntent: Boolean(parsed.discoveryIntent),
    discoverySignals: parsed.discoverySignals || [],
    evaluation,
    contract,
  };
}

export {
  ENGINE_VERSION,
  DSL_VERSION,
  ALLOWED_FUNCTIONS,
  PACKS,
  DECLARATIVE_PACKS,
  DECLARATIVE_PACK_SOURCES,
  LUCK_AUTO_ON_PACKS,
  LUCK_PACKS,
  LUCK_ANTI_CLICHE_RULE,
  PROFILE_FIELDS,
  listPacks,
  getPack,
  searchPacks,
  evaluatePack,
  normalizeInputs,
  parseLooseNumber,
  compileAuditContract,
  estimateTokens,
  parseRawText,
  detectArena,
  detectSycophancyPressure,
  detectDiscoveryIntent,
  detectExecutionIntent,
  getLuckConfig,
  resolveLuckMode,
  normalizeUserProfile,
  hasUserProfile,
  formatUserProfileLine,
  parseExpression,
  evaluateExpression,
  interpolateTemplate,
  validateDeclarativePack,
  compileDeclarativePack,
  WORDS_PER_PAGE,
  DOC_TYPES,
  listDocTypes,
  getDocType,
  detectDocType,
  parseLengthBudget,
  compileOutputGate,
  gradeOutputDraft,
  distillRawText,
  MAX_LESSONS_INJECTED,
  MAX_LEARNING_BLOCK_TOKENS,
  normalizeLessonsStore,
  selectScopedLessons,
  DEFAULT_RATES,
  mergeLiveRates,
  getModelPrice,
  normalizeCurrencyCode,
  getFxRate,
  convertCurrency,
  analyzeClarity,
  runUniversalKernel,
  compactResult,
  SIGNATURE_CLOSING_RULE,
  translateLifeCurrency,
  buildSignatureClosing,
  normalizeLedger,
  recordLedgerEvent,
  formatLedgerBadge,
  BANNED_MARKETING_JARGON,
  auditMarketingCopy,
  getMarketingGuide,
};

export { projectKind, projectContext, projectGuidance, assessDelivery } from './project.mjs';
export { runUniversalKernel as understand } from './kernel.mjs';
export { deriveRequirements, replayRequirements, preserve, verifyRequirements, verifyRequirements as verify } from './requirements.mjs';

export { verifyContinuity } from './continuity.mjs';

export { verifyOutcome, outcomeExample } from './outcome.mjs';

/**
 * FlawGate Public Core API (`core/index.mjs`)
 * Author: Paras Javeri (https://parasjaveri.com)
 */

import { getPack, listPacks, searchPacks, PACKS } from './registry.mjs';
import { evaluatePack, normalizeInputs, parseLooseNumber, ENGINE_VERSION } from './engine.mjs';
import { compileAuditContract, estimateTokens } from './compiler.mjs';
import { parseRawText, detectArena, detectSycophancyPressure } from './parser.mjs';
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
 * parse messy text (auto-detect arena + extract anchored inputs with provenance + detect sycophancy bias)
 * -> run deterministic calculator & thresholds
 * -> compile token-budgeted contract with ANTI_SYCOPHANCY directive when bias is detected.
 *
 * @param {string} rawText
 * @param {object} [options]
 * @param {string} [options.arena]
 * @param {'small'|'frontier'} [options.tier='small']
 * @param {'auto'|'ask_once'|'assume_and_run'} [options.missingInputMode='auto']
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
      estimatedPromptTokens: 0,
      prompt: null,
      parsed,
      provenance: parsed.provenance,
      sycophancyPressure,
      pressureSignals: parsed.pressureSignals,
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
  const contract = compileAuditContract(pack, evaluation, {
    tier: options.tier === 'frontier' ? 'frontier' : 'small',
    userQuery: text,
    missingInputMode: options.missingInputMode || 'auto',
    sycophancyPressure,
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
    estimatedPromptTokens: contract.estimatedPromptTokens,
    prompt: contract.prompt,
    parsed,
    provenance: parsed.provenance,
    sycophancyPressure,
    pressureSignals: parsed.pressureSignals,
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
  parseExpression,
  evaluateExpression,
  interpolateTemplate,
  validateDeclarativePack,
  compileDeclarativePack,
};

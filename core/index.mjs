/**
 * FlawGate Public Core API (`core/index.mjs`)
 * Author: Paras Javeri (https://parasjaveri.com)
 */

import { getPack, listPacks, searchPacks, PACKS } from './registry.mjs';
import { evaluatePack, normalizeInputs, parseLooseNumber, ENGINE_VERSION } from './engine.mjs';
import { compileAuditContract, estimateTokens } from './compiler.mjs';

/**
 * End-to-end deterministic audit pipeline:
 * lookup pack -> calculate math + fire thresholds -> compile weak/frontier LLM contract.
 *
 * @param {string} arenaId
 * @param {object} [inputs]
 * @param {object} [options]
 */
export function runAudit(arenaId, inputs = {}, options = {}) {
  const pack = getPack(arenaId);
  if (!pack) {
    const available = listPacks().map((p) => p.id).join(', ');
    throw new Error(`Unknown arena "${arenaId}". Available packs: ${available}`);
  }
  const evaluation = evaluatePack(pack, inputs);
  return compileAuditContract(pack, evaluation, options);
}

export {
  ENGINE_VERSION,
  PACKS,
  listPacks,
  getPack,
  searchPacks,
  evaluatePack,
  normalizeInputs,
  parseLooseNumber,
  compileAuditContract,
  estimateTokens,
};

/**
 * FlawGate Rubric Schema Validator (`core/schema.mjs`)
 * Ensures every domain pack defines deterministic thresholds, a pure calculator,
 * partial-input handling, and strict <=250-word weak-model output discipline.
 * Zero runtime dependencies.
 */

export const VALID_CATEGORIES = new Set(['high-stakes', 'dev-founder', 'money-assets', 'consumer-life']);
export const VALID_SEVERITIES = new Set(['YELLOW', 'RED', 'DISQUALIFIER']);

/**
 * Validate a domain pack object at load time.
 * Throws descriptive errors so broken packs never reach CLI, MCP, or Wiki outputs.
 *
 * @param {object} pack
 * @returns {object}
 */
export function validatePack(pack) {
  if (!pack || typeof pack !== 'object') {
    throw new Error('Pack must be a non-null object.');
  }

  const requiredStrings = ['id', 'version', 'name', 'category', 'tagline', 'summary'];
  for (const key of requiredStrings) {
    if (typeof pack[key] !== 'string' || !pack[key].trim()) {
      throw new Error(`Pack "${pack.id || 'unknown'}" is missing required string field "${key}".`);
    }
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(pack.id)) {
    throw new Error(`Pack id "${pack.id}" must be lowercase kebab-case.`);
  }

  if (!VALID_CATEGORIES.has(pack.category)) {
    throw new Error(`Pack "${pack.id}" has invalid category "${pack.category}".`);
  }

  if (!Array.isArray(pack.keywords) || pack.keywords.length < 3) {
    throw new Error(`Pack "${pack.id}" must define at least 3 search keywords.`);
  }

  if (!pack.archetypes || typeof pack.archetypes !== 'object') {
    throw new Error(`Pack "${pack.id}" must define archetypes { optimizer, verifier, skeptic }.`);
  }
  for (const role of ['optimizer', 'verifier', 'skeptic']) {
    if (typeof pack.archetypes[role] !== 'string' || !pack.archetypes[role].trim()) {
      throw new Error(`Pack "${pack.id}" missing archetypes.${role}.`);
    }
  }

  if (!Array.isArray(pack.inputs) || pack.inputs.length < 2) {
    throw new Error(`Pack "${pack.id}" must declare structured inputs.`);
  }

  for (const field of pack.inputs) {
    if (!field.key || !field.label || !field.type) {
      throw new Error(`Pack "${pack.id}" has an input missing key, label, or type.`);
    }
  }

  if (!Array.isArray(pack.thresholds) || pack.thresholds.length < 3) {
    throw new Error(`Pack "${pack.id}" must define at least 3 explicit red-flag thresholds.`);
  }

  for (const rule of pack.thresholds) {
    if (!rule.id || !rule.label || !VALID_SEVERITIES.has(rule.severity)) {
      throw new Error(`Pack "${pack.id}" has invalid threshold definition (${rule.id || 'unnamed'}).`);
    }
    if (typeof rule.penalty !== 'number' || rule.penalty < 0 || rule.penalty > 10) {
      throw new Error(`Pack "${pack.id}" threshold "${rule.id}" must have numeric penalty in [0, 10].`);
    }
    if (typeof rule.test !== 'function') {
      throw new Error(`Pack "${pack.id}" threshold "${rule.id}" must provide a pure test(ctx) function.`);
    }
    if (typeof rule.ruleText !== 'string' || !rule.ruleText.trim()) {
      throw new Error(`Pack "${pack.id}" threshold "${rule.id}" must provide explicit ruleText.`);
    }
  }

  if (typeof pack.calculate !== 'function') {
    throw new Error(`Pack "${pack.id}" must implement calculate(normalizedInputs).`);
  }

  if (!Array.isArray(pack.blindSpots) || pack.blindSpots.length < 2) {
    throw new Error(`Pack "${pack.id}" must define at least 2 domain blindSpots for the skeptic pass.`);
  }

  if (pack.maxOutputWords != null && (typeof pack.maxOutputWords !== 'number' || pack.maxOutputWords > 250)) {
    throw new Error(`Pack "${pack.id}" maxOutputWords must be <= 250.`);
  }

  return pack;
}

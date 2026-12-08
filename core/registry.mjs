/**
 * FlawGate Pack Registry (`core/registry.mjs`)
 * Single source of truth for all validated domain packs.
 * Pure ESM with zero filesystem reads so it runs identically in Node, CLI, MCP, and Cloudflare Workers.
 */

import { validatePack } from './schema.mjs';
import { saasVendorPack } from './packs/saas-vendor.mjs';
import { realEstateResidentialPack } from './packs/real-estate-residential.mjs';
import { mensShoppingPack } from './packs/mens-shopping.mjs';

const RAW_PACKS = [saasVendorPack, realEstateResidentialPack, mensShoppingPack];

const PACKS = RAW_PACKS.map((p) => Object.freeze(validatePack(p)));
const PACK_MAP = new Map(PACKS.map((p) => [p.id, p]));

/**
 * Return lightweight metadata for all packs (keeps discovery token cost minimal).
 */
export function listPacks() {
  return PACKS.map((p) => ({
    id: p.id,
    version: p.version,
    name: p.name,
    category: p.category,
    tagline: p.tagline,
    archetypes: p.archetypes,
    requiredInputs: p.inputs.filter((f) => f.critical).map((f) => f.key),
    thresholdsCount: p.thresholds.length,
  }));
}

/**
 * Retrieve a single validated pack by id (or close alias).
 *
 * @param {string} idOrAlias
 */
export function getPack(idOrAlias) {
  const key = String(idOrAlias || '').trim().toLowerCase();
  if (!key) return null;
  if (PACK_MAP.has(key)) return PACK_MAP.get(key);

  const aliases = {
    saas: 'saas-vendor',
    vendor: 'saas-vendor',
    software: 'saas-vendor',
    'real-estate': 'real-estate-residential',
    property: 'real-estate-residential',
    flat: 'real-estate-residential',
    house: 'real-estate-residential',
    shopping: 'mens-shopping',
    wardrobe: 'mens-shopping',
    clothes: 'mens-shopping',
    menswear: 'mens-shopping',
  };
  const resolved = aliases[key];
  return resolved ? PACK_MAP.get(resolved) || null : null;
}

/**
 * Search packs by natural-language query (matches id, name, tagline, keywords).
 * Returns scored lightweight matches for progressive disclosure.
 *
 * @param {string} query
 */
export function searchPacks(query) {
  const tokens = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) {
    return listPacks();
  }

  const scored = [];
  for (const pack of PACKS) {
    const haystack = [
      pack.id,
      pack.name,
      pack.category,
      pack.tagline,
      pack.summary,
      ...pack.keywords,
    ]
      .join(' ')
      .toLowerCase();

    let score = 0;
    for (const tok of tokens) {
      if (pack.id.includes(tok)) score += 5;
      if (pack.keywords.some((kw) => kw.toLowerCase().includes(tok))) score += 4;
      if (haystack.includes(tok)) score += 2;
    }

    if (score > 0) {
      scored.push({
        score,
        id: pack.id,
        name: pack.name,
        category: pack.category,
        tagline: pack.tagline,
        requiredInputs: pack.inputs.filter((f) => f.critical).map((f) => f.key),
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map(({ score: _s, ...rest }) => rest);
}

export { PACKS };

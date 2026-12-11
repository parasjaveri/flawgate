/**
 * FlawGate Pack Registry (`core/registry.mjs`)
 * Single source of truth for all 24 validated domain packs (8 High-Stakes Frontier + 16 Everyday: 13 JS + 3 declarative JSON DSL packs).
 * Pure ESM with zero filesystem reads so it runs identically in Node, CLI, MCP, browsers, and Cloudflare Workers.
 */

import { validatePack } from './schema.mjs';
import { getLuckConfig } from './luck.mjs';
import { saasVendorPack } from './packs/saas-vendor.mjs';
import { realEstateResidentialPack } from './packs/real-estate-residential.mjs';
import { landPlotsPack } from './packs/land-plots.mjs';
import { realEstateCommercialPack } from './packs/real-estate-commercial.mjs';
import { investingPortfolioPack } from './packs/investing-portfolio.mjs';
import { mensShoppingPack } from './packs/mens-shopping.mjs';
import { travelPlanningPack } from './packs/travel-planning.mjs';
import { gadgetsGearPack } from './packs/gadgets-gear.mjs';
import { carsMotorcyclesPack } from './packs/cars-motorcycles.mjs';
import { negotiationWarRoomPack } from './packs/negotiation-war-room.mjs';
import { healthFitnessPack } from './packs/health-fitness.mjs';
import { careerBusinessBetPack } from './packs/career-business-bet.mjs';
import { deepResearchPack } from './packs/deep-research.mjs';
import { FRONTIER_PACKS } from './packs/frontier-packs.mjs';
import {
  jobOfferEquityPack,
  llmApiCostPack,
  homeLoanEmiPack,
} from './packs/declarative/index.mjs';

const RAW_PACKS = [
  // Tier 1: High-Stakes Frontier Packs (8)
  ...FRONTIER_PACKS,
  // Tier 2: Everyday, Work & Money Packs (16)
  saasVendorPack,
  jobOfferEquityPack,
  llmApiCostPack,
  negotiationWarRoomPack,
  careerBusinessBetPack,
  deepResearchPack,
  realEstateResidentialPack,
  homeLoanEmiPack,
  landPlotsPack,
  realEstateCommercialPack,
  investingPortfolioPack,
  mensShoppingPack,
  travelPlanningPack,
  gadgetsGearPack,
  carsMotorcyclesPack,
  healthFitnessPack,
];

const PACKS = RAW_PACKS.map((p) => Object.freeze(validatePack(p)));
const PACK_MAP = new Map(PACKS.map((p) => [p.id, p]));

/**
 * Return lightweight metadata for all packs (keeps discovery token cost minimal).
 */
export function listPacks() {
  return PACKS.map((p) => {
    const luck = getLuckConfig(p.id);
    return {
      id: p.id,
      version: p.version,
      name: p.name,
      category: p.category,
      tagline: p.tagline,
      archetypes: {
        ...p.archetypes,
        luckArchitect: luck.luckArchitect,
      },
      luckAutoOn: luck.luckAutoOn,
      requiredInputs: p.inputs.filter((f) => f.critical).map((f) => f.key),
      thresholdsCount: p.thresholds.length,
    };
  });
}

/**
 * Retrieve a single validated pack by id (or common alias).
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
    residential: 'real-estate-residential',
    property: 'real-estate-residential',
    flat: 'real-estate-residential',
    house: 'real-estate-residential',
    apartment: 'real-estate-residential',
    land: 'land-plots',
    plot: 'land-plots',
    plots: 'land-plots',
    commercial: 'real-estate-commercial',
    cre: 'real-estate-commercial',
    office: 'real-estate-commercial',
    investing: 'investing-portfolio',
    invest: 'investing-portfolio',
    stock: 'investing-portfolio',
    portfolio: 'investing-portfolio',
    shopping: 'mens-shopping',
    wardrobe: 'mens-shopping',
    clothes: 'mens-shopping',
    menswear: 'mens-shopping',
    travel: 'travel-planning',
    trip: 'travel-planning',
    gadgets: 'gadgets-gear',
    gadget: 'gadgets-gear',
    gear: 'gadgets-gear',
    tech: 'gadgets-gear',
    cars: 'cars-motorcycles',
    car: 'cars-motorcycles',
    bike: 'cars-motorcycles',
    vehicle: 'cars-motorcycles',
    negotiation: 'negotiation-war-room',
    negotiate: 'negotiation-war-room',
    salary: 'negotiation-war-room',
    deal: 'negotiation-war-room',
    health: 'health-fitness',
    fitness: 'health-fitness',
    bloodwork: 'health-fitness',
    career: 'career-business-bet',
    startup: 'career-business-bet',
    business: 'career-business-bet',
    venture: 'career-business-bet',
    research: 'deep-research',
    factcheck: 'deep-research',
    equity: 'job-offer-equity',
    'job-offer': 'job-offer-equity',
    job: 'job-offer-equity',
    esop: 'job-offer-equity',
    rsu: 'job-offer-equity',
    options: 'job-offer-equity',
    'llm-cost': 'llm-api-cost',
    'api-cost': 'llm-api-cost',
    llm: 'llm-api-cost',
    tokens: 'llm-api-cost',
    inference: 'llm-api-cost',
    'home-loan': 'home-loan-emi',
    mortgage: 'home-loan-emi',
    emi: 'home-loan-emi',
    'housing-loan': 'home-loan-emi',
    loan: 'home-loan-emi',
    physics: 'physics-engineering',
    quantum: 'physics-engineering',
    engineering: 'physics-engineering',
    medicine: 'clinical-medicine',
    clinical: 'clinical-medicine',
    medical: 'clinical-medicine',
    capex: 'industrial-capex-qa',
    manufacturing: 'industrial-capex-qa',
    pharma: 'industrial-capex-qa',
    cnc: 'industrial-capex-qa',
    science: 'scientific-rigor',
    statistics: 'scientific-rigor',
    trial: 'scientific-rigor',
    legal: 'legal-contracts',
    contract: 'legal-contracts',
    msa: 'legal-contracts',
    security: 'security-architecture',
    sre: 'security-architecture',
    cloud: 'security-architecture',
    emergency: 'emergency-crisis',
    sos: 'emergency-crisis',
    crisis: 'emergency-crisis',
    rescue: 'emergency-crisis',
    ski: 'emergency-crisis',
    astrophysics: 'astrophysics-aerospace',
    astro: 'astrophysics-aerospace',
    aerospace: 'astrophysics-aerospace',
    orbital: 'astrophysics-aerospace',
    space: 'astrophysics-aerospace',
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

/**
 * Flagship Pack 03 (Consumer / Life): Men's Shopping & Wardrobe Audit
 * Computes true landed cost (price + tailoring), cost-per-wear, tailoring ratio,
 * and fires explicit climate/synthetic/logo-tax red flags before the LLM replies.
 */

import { round } from '../engine.mjs';

export const mensShoppingPack = {
  id: 'mens-shopping',
  version: '1.0.0',
  name: "Men's Wardrobe & Value-Per-Wear Audit",
  category: 'consumer-life',
  tagline: 'Cost-per-wear math, fabric/GSM climate checks, tailoring drag, and logo-tax teardown.',
  summary:
    'Ruthless garment buyer audit cutting through brand-logo markup, hot-climate synthetic traps, and unworn closet regret.',
  keywords: [
    'shopping',
    'wardrobe',
    'clothes',
    'menswear',
    'shirt',
    'linen',
    'trouser',
    'jacket',
    'fabric',
    'gsm',
    'tailor',
    'fashion',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Textile Mill Engineer',
    verifier: 'Master Tailor',
    skeptic: 'Anti-Logo-Tax Wardrobe Editor',
  },
  inputs: [
    {
      key: 'price',
      label: 'Quoted garment price',
      type: 'number',
      critical: true,
      hint: 'e.g. 6500',
    },
    {
      key: 'tailoring_cost',
      label: 'Expected alteration / tailoring cost',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Assumed 0 unless alterations needed',
    },
    {
      key: 'expected_wears_per_year',
      label: 'Realistic wears per year',
      type: 'number',
      defaultValue: 20,
      defaultNote: 'Default 20 wears/yr for a regular staple',
    },
    {
      key: 'expected_years',
      label: 'Expected usable lifespan (years)',
      type: 'number',
      defaultValue: 3,
      defaultNote: 'Default 3-year lifespan',
    },
    {
      key: 'synthetic_pct',
      label: 'Synthetic fiber % (polyester/nylon/viscose/elastane)',
      type: 'number',
      critical: true,
      hint: 'e.g. 35 (0 for 100% linen/cotton/wool)',
    },
    {
      key: 'fabric_gsm',
      label: 'Fabric weight (GSM)',
      type: 'number',
      critical: false,
      hint: 'Optional: e.g. 145 for summer linen shirt',
    },
    {
      key: 'climate',
      label: 'Primary wearing climate',
      type: 'enum',
      options: ['hot_humid', 'temperate', 'cold'],
      defaultValue: 'hot_humid',
      defaultNote: 'Default hot_humid climate',
    },
    {
      key: 'garment_type',
      label: 'Garment category',
      type: 'enum',
      options: ['shirt', 'trouser', 'jacket', 'tee', 'footwear', 'knit'],
      defaultValue: 'shirt',
      defaultNote: 'Default shirt',
    },
    {
      key: 'brand_tier',
      label: 'Brand positioning tier',
      type: 'enum',
      options: ['craft_quiet', 'mid_retail', 'hyped_logo'],
      defaultValue: 'mid_retail',
      defaultNote: 'Assumed mid_retail unless specified',
    },
    {
      key: 'target_cpw_cap',
      label: 'Max acceptable cost per wear',
      type: 'number',
      defaultValue: 250,
      defaultNote: 'Default 250/wear cap (adjust for currency)',
    },
    {
      key: 'currency',
      label: 'Currency code',
      type: 'string',
      defaultValue: 'INR',
      defaultNote: 'Default INR',
    },
  ],
  calculate(inputs) {
    const {
      price,
      tailoring_cost,
      expected_wears_per_year,
      expected_years,
      synthetic_pct,
      fabric_gsm,
      climate,
      currency,
    } = inputs;

    const metrics = { currency, climate };
    const notes = [];

    if (price !== undefined && price > 0) {
      const landed = price + (tailoring_cost || 0);
      const totalWears = Math.max(1, (expected_wears_per_year || 20) * (expected_years || 3));
      const cpw = landed / totalWears;
      const tailoringRatio = ((tailoring_cost || 0) / price) * 100;

      metrics.landed_cost = round(landed, 2);
      metrics.total_expected_wears = round(totalWears, 0);
      metrics.cost_per_wear = round(cpw, 2);
      metrics.tailoring_ratio_pct = round(tailoringRatio, 1);
    }

    if (synthetic_pct !== undefined) {
      metrics.synthetic_pct = round(synthetic_pct, 1);
      metrics.natural_fiber_pct = round(Math.max(0, 100 - synthetic_pct), 1);
    }

    if (fabric_gsm !== undefined) {
      metrics.fabric_gsm = round(fabric_gsm, 0);
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'hot-climate-synthetic-trap',
      severity: 'RED',
      label: 'Hot-Climate Synthetic Sweat Trap',
      penalty: 3.0,
      ruleText: 'If climate == hot_humid and synthetic_pct > 20%, deduct 3.0 pts (traps heat & odor).',
      test: ({ inputs }) => {
        if (inputs.synthetic_pct == null) return null;
        return {
          triggered: inputs.climate === 'hot_humid' && inputs.synthetic_pct > 20,
          detail: `${inputs.synthetic_pct}% synthetic in hot/humid climate traps heat, pills early, and smells fast.`,
        };
      },
    },
    {
      id: 'logo-tax-cheap-blend',
      severity: 'RED',
      label: 'Hyped Logo Tax on Blended Fabric',
      penalty: 2.5,
      ruleText: 'If brand_tier == hyped_logo and synthetic_pct > 15%, deduct 2.5 pts (paying luxury money for plastic).',
      test: ({ inputs }) => {
        if (inputs.synthetic_pct == null || !inputs.brand_tier) return null;
        return {
          triggered: inputs.brand_tier === 'hyped_logo' && inputs.synthetic_pct > 15,
          detail: `Hyped-logo markup paired with ${inputs.synthetic_pct}% synthetic fiber — classic brand tax.`,
        };
      },
    },
    {
      id: 'high-cost-per-wear',
      severity: 'RED',
      label: 'Poor Cost-Per-Wear Economics',
      penalty: 2.0,
      ruleText: 'If cost_per_wear > target_cpw_cap, deduct 2.0 pts (closet trophy risk).',
      test: ({ inputs, metrics }) => {
        if (metrics.cost_per_wear == null || inputs.target_cpw_cap == null) return null;
        return {
          triggered: metrics.cost_per_wear > inputs.target_cpw_cap,
          detail: `${metrics.currency} ${metrics.cost_per_wear}/wear exceeds ${metrics.currency} ${inputs.target_cpw_cap}/wear cap across ${metrics.total_expected_wears} wears.`,
        };
      },
    },
    {
      id: 'tailoring-cost-drag',
      severity: 'YELLOW',
      label: 'Excessive Tailoring Drag',
      penalty: 1.5,
      ruleText: 'If tailoring_ratio_pct > 35%, deduct 1.5 pts (wrong block/cut for your build).',
      test: ({ metrics }) => {
        if (metrics.tailoring_ratio_pct == null) return null;
        return {
          triggered: metrics.tailoring_ratio_pct > 35,
          detail: `Alterations add ${metrics.tailoring_ratio_pct}% on top of retail price — start with a better base block.`,
        };
      },
    },
    {
      id: 'heavy-summer-shirting',
      severity: 'YELLOW',
      label: 'Overweight Summer Fabric GSM',
      penalty: 1.5,
      ruleText: 'If climate == hot_humid and garment_type == shirt and fabric_gsm > 190, deduct 1.5 pts.',
      test: ({ inputs }) => {
        if (inputs.fabric_gsm == null) return null;
        return {
          triggered:
            inputs.climate === 'hot_humid' &&
            inputs.garment_type === 'shirt' &&
            inputs.fabric_gsm > 190,
          detail: `${inputs.fabric_gsm} GSM shirt wears like armor in humid heat; aim for 115-165 GSM.`,
        };
      },
    },
  ],
  blindSpots: [
    'Check pre-washed shrinkage rate (unwashed linen/cotton shrinks 3-6% on wash 1)',
    'Inspect shoulder seam drop, collar roll, and button/stitching density — tailoring cannot fix bad shoulders cheaply',
    'Ask: does this pair cleanly with >=3 staples already in the closet, or force extra purchases?',
  ],
};

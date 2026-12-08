/**
 * Pack 04 (Money / Assets): Land & Plots Due Diligence Audit
 * Computes total landed cost, circle-rate vs. cash gap %, 5-year FD opportunity hurdle,
 * and triggers hard title/NA/zoning/road-width disqualifiers before the LLM writes a word.
 */

import { round } from '../engine.mjs';

export const landPlotsPack = {
  id: 'land-plots',
  version: '1.1.0',
  name: 'Land & Plots Due Diligence Audit',
  category: 'money-assets',
  tagline: 'NA/zoning disqualifiers, 30-yr title gate, road access, cash-vs-circle gap, and exit liquidity.',
  summary:
    'Skeptical revenue-lawyer and surveyor audit for land and plots that flags capital traps, illegal conversions, and liquidity lockups.',
  keywords: [
    'land',
    'plot',
    'na',
    'zoning',
    'fsi',
    'agricultural',
    'revenue',
    'title',
    'tp scheme',
    'acre',
    'sq yd',
    'circle rate',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Skeptical Local Developer',
    verifier: 'Revenue Lawyer & Town-Planning Surveyor',
    skeptic: 'Illiquidity & Title Risk Auditor',
  },
  inputs: [
    {
      key: 'plot_area',
      label: 'Plot area (sq yd / sq ft / acres)',
      type: 'number',
      critical: true,
      hint: 'e.g. 500',
    },
    {
      key: 'quoted_rate_per_unit',
      label: 'Quoted market rate per unit',
      type: 'number',
      critical: true,
      hint: 'e.g. 45000',
    },
    {
      key: 'circle_rate_per_unit',
      label: 'Official circle / jantri rate per unit',
      type: 'number',
      critical: false,
      hint: 'Optional: e.g. 22000',
    },
    {
      key: 'zoning_status',
      label: 'Land conversion & zoning status',
      type: 'enum',
      options: ['na_approved', 'tp_finalized', 'agricultural_unconverted', 'green_belt'],
      defaultValue: 'agricultural_unconverted',
      defaultNote: 'Assumed unconverted until NA/TP order verified',
    },
    {
      key: 'title_chain_years',
      label: 'Verified unbroken title / EC chain (years)',
      type: 'number',
      critical: false,
      hint: 'Target >= 30 years',
    },
    {
      key: 'access_road_ft',
      label: 'Legal paved access road width (feet)',
      type: 'number',
      critical: false,
      hint: 'e.g. 30 or 60',
    },
    {
      key: 'holding_years',
      label: 'Planned holding horizon (years)',
      type: 'number',
      defaultValue: 5,
      defaultNote: 'Default 5-year holding horizon',
    },
    {
      key: 'fd_post_tax_pct',
      label: 'Post-tax risk-free hurdle %',
      type: 'number',
      defaultValue: 6.5,
      defaultNote: '6.5% post-tax baseline',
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
      plot_area,
      quoted_rate_per_unit,
      circle_rate_per_unit,
      holding_years,
      fd_post_tax_pct,
      currency,
    } = inputs;

    const metrics = { currency };
    const notes = [];

    if (plot_area > 0 && quoted_rate_per_unit > 0) {
      const grossPrice = plot_area * quoted_rate_per_unit;
      // Estimate 7% stamp/reg + 2% legal/boundary/fencing overhead
      const landedCost = grossPrice * 1.09;
      const yrs = Math.max(1, holding_years || 5);
      const fdTarget = landedCost * (1 + (fd_post_tax_pct || 6.5) / 100) ** yrs;
      const requiredExitRate = fdTarget / plot_area;

      metrics.gross_plot_price = round(grossPrice, 0);
      metrics.est_landed_cost_incl_reg = round(landedCost, 0);
      metrics.fd_hurdle_exit_value = round(fdTarget, 0);
      metrics.required_exit_rate_per_unit = round(requiredExitRate, 0);

      if (circle_rate_per_unit > 0) {
        const cashGapPct = Math.max(
          0,
          ((quoted_rate_per_unit - circle_rate_per_unit) / quoted_rate_per_unit) * 100
        );
        metrics.cash_vs_circle_gap_pct = round(cashGapPct, 1);
      }
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'non-na-or-green-belt',
      severity: 'DISQUALIFIER',
      label: 'Unconverted Agricultural / Green-Belt Trap',
      penalty: 4.0,
      scoreCap: 3,
      ruleText: 'If zoning_status is agricultural_unconverted or green_belt, DISQUALIFY (cap 3/10).',
      test: ({ inputs }) => {
        if (!inputs.zoning_status) return null;
        return {
          triggered:
            inputs.zoning_status === 'agricultural_unconverted' ||
            inputs.zoning_status === 'green_belt',
          detail: `Status "${inputs.zoning_status}" traps capital in uncertain conversion/zoning approvals.`,
        };
      },
    },
    {
      id: 'short-title-chain',
      severity: 'DISQUALIFIER',
      label: 'Incomplete 30-Year Title Chain',
      penalty: 3.5,
      scoreCap: 3.5,
      ruleText: 'If title_chain_years < 30, DISQUALIFY (cap 3.5/10 until full 30-yr EC/revenue search).',
      test: ({ inputs }) => {
        if (inputs.title_chain_years == null) return null;
        return {
          triggered: inputs.title_chain_years < 30,
          detail: `Only ${inputs.title_chain_years} yrs verified; demand unbroken 30-year title, EC, and 7/12 revenue chain.`,
        };
      },
    },
    {
      id: 'narrow-access-road',
      severity: 'RED',
      label: 'Narrow / Encroached Access Road',
      penalty: 2.5,
      ruleText: 'If access_road_ft < 30, deduct 2.5 pts (FSI restriction & weak resale liquidity).',
      test: ({ inputs }) => {
        if (inputs.access_road_ft == null) return null;
        return {
          triggered: inputs.access_road_ft < 30,
          detail: `${inputs.access_road_ft} ft road restricts permissible FSI, fire NOC, and buyer pool.`,
        };
      },
    },
    {
      id: 'heavy-cash-component',
      severity: 'RED',
      label: 'Severe Circle-Rate vs. Cash Component Gap',
      penalty: 2.5,
      ruleText: 'If cash_vs_circle_gap_pct > 35%, deduct 2.5 pts (tax/legal exposure & white-money exit drag).',
      test: ({ metrics }) => {
        if (metrics.cash_vs_circle_gap_pct == null) return null;
        return {
          triggered: metrics.cash_vs_circle_gap_pct > 35,
          detail: `${metrics.cash_vs_circle_gap_pct}% gap above circle rate creates severe capital-gains and white-money exit friction.`,
        };
      },
    },
  ],
  blindSpots: [
    'Never trust broker assurances: verify physical boundary survey, road-widening setback, and high-tension wire easements [VERIFY]',
    'Check local revenue records (7/12, mutation entries, heirship claims, bank lien/EC) via an independent local lawyer [VERIFY]',
    'Stress-test exit liquidity: how many clean white-money resale transactions closed in this exact village/TP scheme in the last 12 months?',
  ],
};

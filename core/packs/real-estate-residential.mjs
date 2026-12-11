/**
 * Flagship Pack 02 (Money / Assets): Residential Real Estate Audit
 * Computes true builder loading %, all-in landed cost, effective rate per carpet sqft,
 * gross rental yield, and 5-year FD opportunity hurdle before the LLM responds.
 */

import { round } from '../engine.mjs';

export const realEstateResidentialPack = {
  id: 'real-estate-residential',
  version: '1.0.0',
  name: 'Residential Real Estate & Flat Audit',
  category: 'money-assets',
  tagline: 'True carpet-area loading %, landed cost, OC/CC gate, yield, and 5-yr FD hurdle.',
  summary:
    'Zero-brochure residential property audit exposing builder loading math, legal title disqualifiers, and opportunity cost.',
  keywords: [
    'real estate',
    'flat',
    'house',
    'apartment',
    'property',
    'carpet area',
    'loading',
    'rera',
    'home buying',
    '3bhk',
    '2bhk',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Veteran Local Resale Broker',
    verifier: 'Structural Engineer & Property Lawyer',
    skeptic: 'Cynical Cash-Flow Underwriter',
  },
  inputs: [
    {
      key: 'quoted_price',
      label: 'Quoted base property price',
      type: 'number',
      critical: true,
      hint: 'e.g. 14500000 or 1.45cr',
    },
    {
      key: 'super_built_up_sqft',
      label: 'Super built-up area (sq ft)',
      type: 'number',
      critical: true,
      hint: 'e.g. 1850',
    },
    {
      key: 'carpet_sqft',
      label: 'RERA carpet area (sq ft)',
      type: 'number',
      critical: true,
      hint: 'e.g. 1120',
    },
    {
      key: 'stamp_duty_reg_pct',
      label: 'Stamp duty + registration %',
      type: 'number',
      defaultValue: 7,
      defaultNote: 'Typical 7% combined stamp duty + registration',
    },
    {
      key: 'gst_pct',
      label: 'GST % (0 if OC received, 5 if under-construction / OC pending)',
      type: 'number',
      critical: false,
      hint: '0 for ready-to-move with OC; 5 for under-construction / pending OC',
    },
    {
      key: 'extras_cost',
      label: 'Parking, club, corpus & maintenance deposit',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Assumed 0 unless quoted',
    },
    {
      key: 'monthly_rent_est',
      label: 'Realistic current monthly rent for similar flat',
      type: 'number',
      critical: false,
      hint: 'Optional: e.g. 32000',
    },
    {
      key: 'oc_cc_status',
      label: 'Occupancy / Completion Certificate status',
      type: 'enum',
      options: ['received', 'pending', 'missing', 'unverified'],
      defaultValue: 'unverified',
      defaultNote: 'Unverified — confirm physical OC / BU permission before booking',
    },
    {
      key: 'has_oc_cc',
      label: 'Has verified Occupancy Certificate / BU Permission in hand?',
      type: 'boolean',
      critical: false,
      hint: 'true if OC/BU received; false if pending or missing',
    },
    {
      key: 'fd_post_tax_pct',
      label: 'Post-tax risk-free FD / debt benchmark %',
      type: 'number',
      defaultValue: 6.5,
      defaultNote: '6.5% post-tax baseline hurdle',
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
      quoted_price,
      super_built_up_sqft,
      carpet_sqft,
      stamp_duty_reg_pct,
      gst_pct,
      extras_cost,
      monthly_rent_est,
      oc_cc_status,
      has_oc_cc,
      fd_post_tax_pct,
      currency,
    } = inputs;

    const effectiveHasOc =
      has_oc_cc !== undefined
        ? has_oc_cc
        : oc_cc_status === 'received'
          ? true
          : oc_cc_status === 'missing' || oc_cc_status === 'pending'
            ? false
            : undefined;

    const effectiveGstPct =
      gst_pct !== undefined
        ? gst_pct
        : oc_cc_status === 'pending'
          ? 5
          : 0;

    const metrics = { currency };
    if (effectiveHasOc !== undefined) {
      metrics.has_oc_cc = effectiveHasOc;
    }
    if (effectiveGstPct > 0 || gst_pct !== undefined) {
      metrics.applied_gst_pct = round(effectiveGstPct, 2);
    }
    const notes = [];

    if (super_built_up_sqft > 0 && carpet_sqft > 0 && carpet_sqft <= super_built_up_sqft) {
      const deadSpace = super_built_up_sqft - carpet_sqft;
      const loadingPctSbu = (deadSpace / super_built_up_sqft) * 100;
      const loadingMarkupCarpet = (deadSpace / carpet_sqft) * 100;

      metrics.dead_common_area_sqft = round(deadSpace, 1);
      metrics.loading_pct_of_sbu = round(loadingPctSbu, 1);
      metrics.loading_markup_on_carpet_pct = round(loadingMarkupCarpet, 1);
    }

    if (quoted_price > 0) {
      const taxFactor = 1 + ((stamp_duty_reg_pct || 0) + effectiveGstPct) / 100;
      const landedCost = quoted_price * taxFactor + (extras_cost || 0);
      metrics.all_in_landed_cost = round(landedCost, 0);
      if (effectiveGstPct > 0) {
        metrics.gst_amount = round((quoted_price * effectiveGstPct) / 100, 0);
        notes.push(`Includes ${effectiveGstPct}% non-recoverable GST (${currency} ${metrics.gst_amount}) because OC/BU is not yet received.`);
      }

      if (super_built_up_sqft > 0) {
        metrics.quoted_rate_per_sbu_sqft = round(quoted_price / super_built_up_sqft, 0);
      }

      if (carpet_sqft > 0) {
        metrics.effective_rate_per_carpet_sqft = round(landedCost / carpet_sqft, 0);
      }

      if (metrics.quoted_rate_per_sbu_sqft > 0 && metrics.effective_rate_per_carpet_sqft > 0) {
        metrics.carpet_rate_premium_pct = round(
          ((metrics.effective_rate_per_carpet_sqft - metrics.quoted_rate_per_sbu_sqft) /
            metrics.quoted_rate_per_sbu_sqft) *
            100,
          1
        );
      }

      const fdRate = (fd_post_tax_pct || 6.5) / 100;
      const fd5yrValue = landedCost * (1 + fdRate) ** 5;
      metrics.fd_5yr_benchmark_value = round(fd5yrValue, 0);
      metrics.fd_5yr_opportunity_gain = round(fd5yrValue - landedCost, 0);

      if (monthly_rent_est > 0) {
        const grossYield = ((monthly_rent_est * 12) / landedCost) * 100;
        // Deduct ~25% maintenance, property tax, vacancy & income-tax drag before comparing against post-tax FD
        const netPostTaxYield = grossYield * 0.75;
        const requiredAppreciationCagr = Math.max(0, (fd_post_tax_pct || 6.5) - netPostTaxYield);
        metrics.gross_rental_yield_pct = round(grossYield, 2);
        metrics.net_yield_pct = round(netPostTaxYield, 2);
        metrics.required_appreciation_cagr_pct = round(requiredAppreciationCagr, 2);
        notes.push(
          `Property must appreciate at ${metrics.required_appreciation_cagr_pct}%/yr (after ~25% rental maintenance/tax drag -> ${metrics.net_yield_pct}% net yield) just to match ${fd_post_tax_pct || 6.5}% post-tax FD.`
        );
      }
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'missing-oc-cc',
      severity: 'DISQUALIFIER',
      label: 'Missing OC / CC Legal Disqualifier',
      penalty: 4.0,
      scoreCap: 3,
      ruleText: 'If oc_cc_status == missing or pending (has_oc_cc == false), DISQUALIFY (cap score at 3/10).',
      test: ({ inputs, metrics }) => {
        if (metrics.has_oc_cc === undefined && (!inputs.oc_cc_status || inputs.oc_cc_status === 'unverified')) {
          return null;
        }
        const noOc =
          metrics.has_oc_cc === false ||
          inputs.oc_cc_status === 'missing' ||
          inputs.oc_cc_status === 'pending';
        return {
          triggered: noOc,
          detail:
            inputs.oc_cc_status === 'pending'
              ? 'OC/BU pending/verbal: exposes buyer to 5% GST, municipal penalty & loan/resale block.'
              : 'No OC/CC/BU exposes buyer to municipal penalty and bank resale rejection.',
        };
      },
    },
    {
      id: 'excessive-loading',
      severity: 'RED',
      label: 'Excessive Builder Loading',
      penalty: 3.0,
      ruleText: 'If loading_pct_of_sbu > 35%, deduct 3.0 pts (paying heavily for dead space).',
      test: ({ metrics }) => {
        if (metrics.loading_pct_of_sbu == null) return null;
        return {
          triggered: metrics.loading_pct_of_sbu > 35,
          detail: `${metrics.loading_pct_of_sbu}% of SBU is non-usable loading (${metrics.dead_common_area_sqft} sq ft dead space).`,
        };
      },
    },
    {
      id: 'carpet-cost-inflation',
      severity: 'RED',
      label: 'All-In Carpet Rate Inflation',
      penalty: 2.0,
      ruleText: 'If carpet_rate_premium_pct > 55%, deduct 2.0 pts (true rate dwarfs brochure headline).',
      test: ({ metrics }) => {
        if (metrics.carpet_rate_premium_pct == null) return null;
        return {
          triggered: metrics.carpet_rate_premium_pct > 55,
          detail: `True carpet rate (${metrics.currency} ${metrics.effective_rate_per_carpet_sqft}/sqft) is +${metrics.carpet_rate_premium_pct}% above headline SBU rate.`,
        };
      },
    },
    {
      id: 'weak-rental-yield',
      severity: 'YELLOW',
      label: 'Sub-2.5% Gross Rental Yield',
      penalty: 1.5,
      ruleText: 'If gross_rental_yield_pct < 2.5%, deduct 1.5 pts (heavy appreciation dependence).',
      test: ({ metrics }) => {
        if (metrics.gross_rental_yield_pct == null) return null;
        return {
          triggered: metrics.gross_rental_yield_pct < 2.5,
          detail: `${metrics.gross_rental_yield_pct}% gross yield forces >=${metrics.required_appreciation_cagr_pct}%/yr appreciation just to match FD.`,
        };
      },
    },
    {
      id: 'under-construction-gst-drag',
      severity: 'YELLOW',
      label: 'Under-Construction GST & Delay Exposure',
      penalty: 1.5,
      ruleText: 'If applied_gst_pct > 0 and oc_cc_status != received, deduct 1.5 pts (sunk tax + possession delay risk).',
      test: ({ inputs, metrics }) => {
        const effGst = metrics.applied_gst_pct ?? inputs.gst_pct;
        if (effGst == null && inputs.oc_cc_status === 'unverified') return null;
        const gstVal = effGst || 0;
        if (gstVal === 0 && inputs.oc_cc_status !== 'received' && inputs.gst_pct === undefined) return null;
        return {
          triggered: gstVal > 0 && inputs.oc_cc_status !== 'received',
          detail: `${gstVal}% non-recoverable GST${metrics.gst_amount ? ` (${metrics.currency} ${metrics.gst_amount})` : ''} plus builder delay risk before OC/BU issuance.`,
        };
      },
    },
  ],
  blindSpots: [
    'Verify state RERA registration, progress, and builder delay record [VERIFY]',
    'Check UDS land share, waterlogging/drainage history, and sunlight/ventilation',
    'Compare 5-yr resale liquidity vs 2-4yr ready resale flats in the same micro-market',
  ],
};

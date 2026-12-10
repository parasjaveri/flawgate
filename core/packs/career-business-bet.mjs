/**
 * Pack 12 (Dev / Founder): Career, Side-Bet & Venture Pre-Mortem Audit
 * Computes true 12-month capital + foregone time-value at risk, 10-customer proof revenue,
 * payback months, and distribution-edge red flags before committing calendar or cash.
 */

import { round } from '../engine.mjs';

export const careerBusinessBetPack = {
  id: 'career-business-bet',
  version: '1.1.0',
  name: 'Side-Bet, Venture & Career Pre-Mortem',
  category: 'dev-founder',
  tagline: '12-mo cash + time-value at risk, first-10-buyer math, distribution edge, and 14-day proof test.',
  summary:
    'Battle-scarred operator and tight-fisted capital allocator pre-mortem cutting startup motivational talk.',
  keywords: [
    'career',
    'startup',
    'business',
    'side project',
    'venture',
    'idea',
    'saas idea',
    'pre-mortem',
    'founder',
    'pivot',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Battle-Scarred Operator',
    verifier: 'Tight-Fisted Capital Allocator',
    skeptic: '12-Month Autopsy Pre-Mortem Skeptic',
  },
  inputs: [
    {
      key: 'upfront_cash_risk',
      label: 'Cash capital required over next 12 months',
      type: 'number',
      critical: true,
      hint: 'e.g. 5000',
    },
    {
      key: 'weekly_hours_required',
      label: 'Weekly hours you must dedicate',
      type: 'number',
      critical: true,
      hint: 'e.g. 15',
    },
    {
      key: 'hourly_opportunity_cost',
      label: 'Realistic foregone hourly value of your time',
      type: 'number',
      defaultValue: 50,
      defaultNote: 'Default 50/hr opportunity cost',
    },
    {
      key: 'price_per_customer',
      label: 'Realistic first-year price per paying customer',
      type: 'number',
      critical: true,
      hint: 'e.g. 500',
    },
    {
      key: 'warm_reachable_buyers',
      label: 'Warm target buyers you can personally message today',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Assumed 0 warm buyers unless stated',
    },
    {
      key: 'paid_ads_dependent',
      label: 'Does customer acquisition depend on paid ads from day 1?',
      type: 'boolean',
      defaultValue: false,
      defaultNote: 'Assumed organic/direct unless flagged',
    },
    {
      key: 'is_free_or_oss',
      label: 'Is this a free or open-source distribution wedge rather than a paid ticket?',
      type: 'boolean',
      defaultValue: false,
      defaultNote: 'Assumed paid offer unless open-source/free stated',
    },
    {
      key: 'currency',
      label: 'Currency code',
      type: 'string',
      defaultValue: 'USD',
      defaultNote: 'Default USD',
    },
  ],
  calculate(inputs) {
    const {
      upfront_cash_risk,
      weekly_hours_required,
      hourly_opportunity_cost,
      price_per_customer,
      currency,
    } = inputs;

    const metrics = { currency };
    const notes = [];

    if (upfront_cash_risk !== undefined && weekly_hours_required !== undefined) {
      const annualHours = weekly_hours_required * 50;
      const timeValueAtRisk = annualHours * (hourly_opportunity_cost || 50);
      const total12mAtRisk = upfront_cash_risk + timeValueAtRisk;

      metrics.annual_hours_committed = round(annualHours, 0);
      metrics.time_value_at_risk_12m = round(timeValueAtRisk, 0);
      metrics.total_12m_capital_plus_time_risk = round(total12mAtRisk, 0);

      if (inputs.is_free_or_oss) {
        notes.push('Free/open-source model: judge ROI by repeat active users and inbound leverage, not ticket revenue.');
      } else if (price_per_customer > 0) {
        metrics.first_10_buyers_revenue = round(price_per_customer * 10, 0);
        metrics.buyers_needed_to_break_even_cash = round(upfront_cash_risk / price_per_customer, 1);
        metrics.buyers_needed_to_cover_full_risk = round(total12mAtRisk / price_per_customer, 1);
      }
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'zero-distribution-ad-trap',
      severity: 'RED',
      label: 'Zero Warm Distribution + Paid-Ad Dependence',
      penalty: 3.0,
      ruleText: 'If warm_reachable_buyers < 10 and paid_ads_dependent == true, deduct 3.0 pts (CAC furnace).',
      test: ({ inputs }) => ({
        triggered: (inputs.warm_reachable_buyers || 0) < 10 && inputs.paid_ads_dependent === true,
        detail: `Only ${inputs.warm_reachable_buyers || 0} warm buyers while relying on paid ads — classic CAC cash-burn trap.`,
      }),
    },
    {
      id: 'cold-distribution-blindness',
      severity: 'RED',
      label: 'No Direct Access to First 10 Buyers / Users',
      penalty: 2.0,
      ruleText: 'If warm_reachable_buyers < 10 and paid_ads_dependent == false, deduct 2.0 pts.',
      test: ({ inputs }) => ({
        triggered: (inputs.warm_reachable_buyers || 0) < 10 && inputs.paid_ads_dependent !== true,
        detail: `Fewer than 10 directly reachable buyers or early users (${inputs.warm_reachable_buyers || 0}); earn real user friction logs and distribution before building vNext features.`,
      }),
    },
    {
      id: 'tiny-ticket-volume-trap',
      severity: 'RED',
      label: 'Low Ticket Requires Unrealistic Customer Volume',
      penalty: 2.5,
      ruleText: 'If buyers_needed_to_cover_full_risk > 200, deduct 2.5 pts (grinding for pennies).',
      test: ({ metrics }) => {
        if (metrics.buyers_needed_to_cover_full_risk == null) return null;
        return {
          triggered: metrics.buyers_needed_to_cover_full_risk > 200,
          detail: `Needs ${metrics.buyers_needed_to_cover_full_risk} paying buyers just to cover cash+time risk — raise price or cut scope.`,
        };
      },
    },
    {
      id: 'calendar-overload',
      severity: 'YELLOW',
      label: 'Side-Bet Calendar Burnout (>25 hrs/wk)',
      penalty: 1.5,
      ruleText: 'If weekly_hours_required > 25, deduct 1.5 pts (cannibalizes core income/health).',
      test: ({ inputs }) => {
        if (inputs.weekly_hours_required == null) return null;
        return {
          triggered: inputs.weekly_hours_required > 25,
          detail: `${inputs.weekly_hours_required} hrs/wk (${inputs.weekly_hours_required * 50} hrs/yr) threatens core business or burnout.`,
        };
      },
    },
  ],
  blindSpots: [
    'Design a 14-day proof test costing <$200 that gets 3 paid deposits or LOIs before building',
    'Name explicitly what high-value activity you must say NO to in order to fund these weekly hours',
    'Write the 12-month autopsy: assume it died quietly with 2 users — what exact bottleneck killed it?',
  ],
};

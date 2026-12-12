/**
 * Flagship Pack 01 (Dev / Founder): SaaS & Vendor Buy-vs-Build Audit
 * Computes 3-year TCO with annual uplift, unused-seat waste, build payback months,
 * and triggers explicit contract/lock-in red flags before the LLM writes a word.
 */

import { round } from '../engine.mjs';

export const saasVendorPack = {
  id: 'saas-vendor',
  version: '1.0.0',
  name: 'SaaS & Vendor Buy-vs-Build Audit',
  category: 'dev-founder',
  tagline: '3-year TCO, seat-waste math, auto-renewal traps, and build-vs-buy payback.',
  summary:
    'Deterministic procurement and engineering audit for SaaS subscriptions, enterprise tools, and vendor renewals.',
  keywords: [
    'saas',
    'vendor',
    'software',
    'buy vs build',
    'contract',
    'renewal',
    'pricing',
    'seats',
    'tco',
    'enterprise',
    'procurement',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Ex-Procurement Negotiator',
    verifier: 'Staff Systems Architect',
    skeptic: 'CFO Cost Auditor',
  },
  validate(inputs) {
    const { seats, active_seats: active, monthly_price_per_seat: rate } = inputs;
    const issues = [];
    if (seats != null && (!Number.isSafeInteger(seats) || seats <= 0)) issues.push('Confirm the positive whole number of contracted seats.');
    if (active != null && (!Number.isSafeInteger(active) || active < 0 || active > seats)) {
      issues.push('Confirm active users and contracted seats. Check for shared licenses or overages.');
    }
    const idle = inputs.inactive_seats;
    if (idle != null && (!Number.isSafeInteger(idle) || idle < 0 || active == null || active + idle !== seats)) {
      issues.push('Confirm how many seats are active and how many are unused for the same period.');
    }
    if (rate != null && rate < 0) issues.push('Confirm a nonnegative monthly seat rate.');
    return issues;
  },
  inputs: [
    {
      key: 'seats',
      label: 'Total contracted seats',
      type: 'number',
      critical: true,
      hint: 'e.g. 50',
    },
    {
      key: 'active_seats',
      label: 'Weekly active seats',
      type: 'number',
      critical: false,
      hint: 'e.g. 32',
    },
    {
      key: 'inactive_seats',
      label: 'Inactive seats',
      type: 'number',
      critical: false,
      hint: 'Use the same period as active seats',
    },
    {
      key: 'monthly_price_per_seat',
      label: 'Quoted monthly price per seat',
      type: 'number',
      critical: true,
      hint: 'e.g. 49',
    },
    {
      key: 'annual_uplift_pct',
      label: 'Contracted annual renewal uplift %',
      type: 'number',
      defaultValue: 7,
      defaultNote: 'Standard SaaS renewal uplift if uncapped',
    },
    {
      key: 'onboarding_fee',
      label: 'One-time onboarding / implementation fee',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Assumed 0 unless quoted',
    },
    {
      key: 'auto_renewal_notice_days',
      label: 'Auto-renewal opt-out notice window (days)',
      type: 'number',
      defaultValue: 30,
      defaultNote: 'Standard 30-day notice assumption',
    },
    {
      key: 'export_lock_in_fee',
      label: 'Data export / offboarding penalty fee',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Assumed 0 unless stated in MSA',
    },
    {
      key: 'build_eng_weeks',
      label: 'Estimated engineering weeks to build 80% in-house',
      type: 'number',
      critical: false,
      hint: 'Optional: e.g. 6',
    },
    {
      key: 'eng_weekly_cost',
      label: 'Loaded engineering cost per week',
      type: 'number',
      defaultValue: 2500,
      defaultNote: 'Default $2,500/wk loaded dev cost',
    },
    {
      key: 'currency',
      label: 'Currency code',
      type: 'string',
      defaultValue: 'USD',
      defaultNote: 'Default USD',
    },
  ],
  // A disputed user count prevents a recommendation, but a quoted base can still be checked.
  partialCalculation({ seats, active_seats: active, monthly_price_per_seat: rate, currency }) {
    if (!Number.isSafeInteger(seats) || seats <= 0 || !Number.isFinite(rate) || rate < 0 ||
        !Number.isSafeInteger(active) || active <= seats) return {};
    const monthly = seats * rate;
    if (!Number.isFinite(monthly * 12)) return {};
    return { metrics: { currency, quoted_monthly_base: round(monthly, 2), quoted_annual_base: round(monthly * 12, 2) } };
  },
  calculate(inputs) {
    const {
      seats,
      active_seats,
      monthly_price_per_seat,
      annual_uplift_pct,
      onboarding_fee,
      export_lock_in_fee,
      build_eng_weeks,
      eng_weekly_cost,
      currency,
    } = inputs;

    const metrics = { currency };
    const notes = [];

    if (seats > 0 && monthly_price_per_seat >= 0) {
      const r = (annual_uplift_pct || 0) / 100;
      const monthlyBurn = seats * monthly_price_per_seat;
      const year1 = monthlyBurn * 12 + (onboarding_fee || 0);
      const year2 = monthlyBurn * 12 * (1 + r);
      const year3 = monthlyBurn * 12 * (1 + r) ** 2;
      const tco3yr = year1 + year2 + year3 + (export_lock_in_fee || 0);

      metrics.monthly_burn = round(monthlyBurn, 2);
      metrics.year1_cost = round(year1, 2);
      metrics.tco_3yr = round(tco3yr, 2);

      if (active_seats !== undefined && active_seats >= 0 && active_seats <= seats) {
        const unusedPct = Math.max(0, ((seats - active_seats) / seats) * 100);
        const annualWaste = Math.max(0, seats - active_seats) * monthly_price_per_seat * 12;

        metrics.unused_seat_pct = round(unusedPct, 1);
        if (active_seats > 0) metrics.effective_monthly_per_active_seat = round(monthlyBurn / active_seats, 2);
        metrics.annual_unused_seat_waste = round(annualWaste, 2);
      }

      if (build_eng_weeks !== undefined && build_eng_weeks > 0 && monthlyBurn > 0) {
        const buildInitial = build_eng_weeks * (eng_weekly_cost || 2500);
        // Assume 20%/yr maintenance across years 2 and 3
        const build3yrTco = buildInitial * 1.4;
        const paybackMonths = buildInitial / monthlyBurn;

        metrics.build_initial_cost = round(buildInitial, 2);
        metrics.build_3yr_tco_with_maint = round(build3yrTco, 2);
        metrics.build_payback_months = round(paybackMonths, 1);
        metrics.buy_minus_build_3yr_delta = round(tco3yr - build3yrTco, 2);
        notes.push('In-house 3yr TCO includes 20%/yr ongoing maintenance overhead.');
      }
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'unused-seat-waste',
      severity: 'RED',
      label: 'Unused Seat Shelfware',
      penalty: 2.0,
      ruleText: 'If unused_seat_pct > 25%, deduct 2.0 pts (paying for shelfware).',
      test: ({ metrics }) => {
        if (metrics.unused_seat_pct == null) return null;
        return {
          triggered: metrics.unused_seat_pct > 25,
          detail: `${metrics.unused_seat_pct}% seats inactive (${metrics.currency} ${metrics.annual_unused_seat_waste}/yr burned on shelfware).`,
        };
      },
    },
    {
      id: 'uplift-escalator-trap',
      severity: 'RED',
      label: 'Renewal Uplift Trap',
      penalty: 2.5,
      ruleText: 'If annual_uplift_pct > 7%, deduct 2.5 pts (compounding renewal tax).',
      test: ({ inputs }) => {
        if (inputs.annual_uplift_pct == null) return null;
        return {
          triggered: inputs.annual_uplift_pct > 7,
          detail: `${inputs.annual_uplift_pct}%/yr uplift exceeds 7% cap; demand <=5% CPI cap in writing.`,
        };
      },
    },
    {
      id: 'auto-renewal-lock',
      severity: 'YELLOW',
      label: 'Long Auto-Renewal Notice Trap',
      penalty: 1.5,
      ruleText: 'If auto_renewal_notice_days > 30, deduct 1.5 pts (silent renewal risk).',
      test: ({ inputs }) => {
        if (inputs.auto_renewal_notice_days == null) return null;
        return {
          triggered: inputs.auto_renewal_notice_days > 30,
          detail: `${inputs.auto_renewal_notice_days}-day notice window traps teams into accidental renewals.`,
        };
      },
    },
    {
      id: 'data-export-hostage',
      severity: 'RED',
      label: 'Data Lock-In / Export Fee',
      penalty: 2.0,
      ruleText: 'If export_lock_in_fee > 0, deduct 2.0 pts (vendor holds data hostage).',
      test: ({ inputs }) => {
        if (inputs.export_lock_in_fee == null) return null;
        return {
          triggered: inputs.export_lock_in_fee > 0,
          detail: `${inputs.currency} ${inputs.export_lock_in_fee} offboarding/export fee kills exit leverage.`,
        };
      },
    },
    {
      id: 'fast-build-payback',
      severity: 'YELLOW',
      label: 'Build-vs-Buy Leverage Alert',
      penalty: 1.5,
      ruleText: 'If build_payback_months <= 6, deduct 1.5 pts (overpaying vs. building).',
      test: ({ metrics }) => {
        if (metrics.build_payback_months == null) return null;
        return {
          triggered: metrics.build_payback_months <= 6,
          detail: `In-house build pays back in ${metrics.build_payback_months} months (3yr delta: ${metrics.currency} ${metrics.buy_minus_build_3yr_delta}).`,
        };
      },
    },
  ],
  blindSpots: [
    'SSO / SAML / Audit-Log enterprise tier paywall ("SSO tax")',
    'Seat true-up clauses that bill peak seats retroactively without down-scaling',
    'API rate limits or overage multipliers hidden in Order Form footnotes',
  ],
};

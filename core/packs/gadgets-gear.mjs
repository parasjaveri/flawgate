/**
 * Pack 08 (Consumer / Life): Gadgets & Big-Ticket Gear Audit
 * Computes 3-year total ownership cost (purchase + subscription lock-in - resale),
 * previous-generation savings %, and monthly net ownership burn before the LLM replies.
 */

import { round } from '../engine.mjs';

export const gadgetsGearPack = {
  id: 'gadgets-gear',
  version: '1.1.0',
  name: 'Tech & Gear Purchase Filter (Anti-Hype)',
  category: 'consumer-life',
  tagline: '3-yr net TCO after resale, subscription lock-in bleed, prev-gen savings %, and repair traps.',
  summary:
    'Hardware teardown engineer and resale flipper audit cutting through sponsored YouTube launch hype.',
  keywords: [
    'gadget',
    'tech',
    'laptop',
    'phone',
    'camera',
    'watch',
    'headphones',
    'gear',
    'hardware',
    'electronics',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Secondary-Market Resale Flipper',
    verifier: 'Hardware Teardown Engineer',
    skeptic: 'Minimalist Consumer Watchdog',
  },
  inputs: [
    {
      key: 'quoted_price',
      label: 'Quoted retail / street price',
      type: 'number',
      critical: true,
      hint: 'e.g. 120000',
    },
    {
      key: 'prev_gen_price',
      label: 'Previous-generation model street price',
      type: 'number',
      critical: false,
      hint: 'Optional: e.g. 82000',
    },
    {
      key: 'monthly_sub_lock_in',
      label: 'Required or upsold monthly subscription fee',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Assumed 0 subscription lock-in',
    },
    {
      key: 'est_3yr_resale_pct',
      label: 'Realistic 3-year resale value (% of purchase price)',
      type: 'number',
      defaultValue: 35,
      defaultNote: 'Default 35% 3-yr electronics resale value',
    },
    {
      key: 'sealed_unrepairable_battery',
      label: 'Glued/sealed battery or proprietary parts lock-in?',
      type: 'boolean',
      defaultValue: false,
      defaultNote: 'Assumed repairable unless flagged',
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
      prev_gen_price,
      monthly_sub_lock_in,
      est_3yr_resale_pct,
      currency,
    } = inputs;

    const metrics = { currency };
    const notes = [];

    if (quoted_price > 0) {
      const sub3yr = (monthly_sub_lock_in || 0) * 36;
      const gross3yr = quoted_price + sub3yr;
      const resaleVal = quoted_price * ((est_3yr_resale_pct || 0) / 100);
      const net3yrCost = gross3yr - resaleVal;

      metrics.sub_3yr_bleed = round(sub3yr, 0);
      metrics.gross_3yr_outlay = round(gross3yr, 0);
      metrics.est_3yr_resale_value = round(resaleVal, 0);
      metrics.net_3yr_ownership_cost = round(net3yrCost, 0);
      metrics.net_monthly_burn = round(net3yrCost / 36, 0);

      if (prev_gen_price > 0 && prev_gen_price < quoted_price) {
        const savings = quoted_price - prev_gen_price;
        metrics.prev_gen_savings_amount = round(savings, 0);
        metrics.prev_gen_savings_pct = round((savings / quoted_price) * 100, 1);
      }
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'prev-gen-value-crusher',
      severity: 'RED',
      label: 'Previous Gen Saves >=25% for ~90% Capability',
      penalty: 2.5,
      ruleText: 'If prev_gen_savings_pct >= 25%, deduct 2.5 pts (paying early-adopter tax).',
      test: ({ metrics }) => {
        if (metrics.prev_gen_savings_pct == null) return null;
        return {
          triggered: metrics.prev_gen_savings_pct >= 25,
          detail: `Prev-gen model saves ${metrics.prev_gen_savings_pct}% (${metrics.currency} ${metrics.prev_gen_savings_amount}) with minimal real-world downgrade.`,
        };
      },
    },
    {
      id: 'subscription-lock-in',
      severity: 'RED',
      label: 'Hidden 3-Year Subscription Bleed',
      penalty: 2.5,
      ruleText: 'If sub_3yr_bleed > 15% of quoted_price, deduct 2.5 pts (hardware-as-a-rental trap).',
      test: ({ inputs, metrics }) => {
        if (!inputs.quoted_price || metrics.sub_3yr_bleed == null) return null;
        const subShare = (metrics.sub_3yr_bleed / inputs.quoted_price) * 100;
        return {
          triggered: subShare > 15,
          detail: `3-year subscription adds ${metrics.currency} ${metrics.sub_3yr_bleed} (+${round(subShare, 1)}% of hardware cost).`,
        };
      },
    },
    {
      id: 'steep-depreciation-cliff',
      severity: 'YELLOW',
      label: 'Heavy 3-Year Resale Collapse (<25%)',
      penalty: 1.5,
      ruleText: 'If est_3yr_resale_pct < 25%, deduct 1.5 pts (poor exit value).',
      test: ({ inputs }) => {
        if (inputs.est_3yr_resale_pct == null) return null;
        return {
          triggered: inputs.est_3yr_resale_pct < 25,
          detail: `Only ${inputs.est_3yr_resale_pct}% resale after 3 yrs makes net ownership cost steep.`,
        };
      },
    },
    {
      id: 'disposable-battery-trap',
      severity: 'YELLOW',
      label: 'Sealed / Non-Repairable Battery Trap',
      penalty: 1.5,
      ruleText: 'If sealed_unrepairable_battery == true, deduct 1.5 pts (planned obsolescence after 24-30 months).',
      test: ({ inputs }) => ({
        triggered: inputs.sealed_unrepairable_battery === true,
        detail: 'Sealed battery turns a healthy device into e-waste or an expensive swap in year 3.',
      }),
    },
  ],
  blindSpots: [
    'Check live street pricing vs. MRP and upcoming product-cycle refresh dates within 90 days [VERIFY]',
    'Identify daily annoyances reviewers skip: thermal throttling, weight, proprietary dongles, warranty exclusions',
    'Verify if your existing gear already solves 85%+ of the actual daily use case',
  ],
};

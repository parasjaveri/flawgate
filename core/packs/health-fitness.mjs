/**
 * Pack 11 (Consumer / Life): Health, Bloodwork & Fitness Signal Audit
 * Computes protein g/kg, sleep deficit, Liebig "supplement-on-cracked-floor" trap,
 * and forces immediate physician escalation for concerning labs/symptoms.
 */

import { round } from '../engine.mjs';

export const healthFitnessPack = {
  id: 'health-fitness',
  version: '1.1.0',
  name: 'Training, Nutrition & Bloodwork Signal Audit',
  category: 'consumer-life',
  tagline: 'Protein g/kg, sleep floor, lifting/steps fundamentals, supplement skepticism, and doctor escalation.',
  summary:
    'Strength coach, evidence-based clinician, and supplement skeptic audit cutting biohacker fluff.',
  keywords: [
    'health',
    'fitness',
    'bloodwork',
    'protein',
    'sleep',
    'gym',
    'lifting',
    'supplements',
    'workout',
    'diet',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Strength & Conditioning Coach',
    verifier: 'Evidence-Based Clinician',
    skeptic: 'Anti-Biohacker Supplement Skeptic',
  },
  inputs: [
    {
      key: 'weight_kg',
      label: 'Current body weight (kg)',
      type: 'number',
      critical: true,
      hint: 'e.g. 76',
    },
    {
      key: 'daily_protein_g',
      label: 'Actual average daily protein intake (g)',
      type: 'number',
      critical: true,
      hint: 'e.g. 90',
    },
    {
      key: 'avg_sleep_hours',
      label: 'Actual average sleep per night (hours)',
      type: 'number',
      critical: true,
      hint: 'e.g. 6.0',
    },
    {
      key: 'weekly_lifting_sessions',
      label: 'Progressive resistance training sessions per week',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Assumed 0 if omitted',
    },
    {
      key: 'daily_steps',
      label: 'Average daily steps',
      type: 'number',
      defaultValue: 5000,
      defaultNote: 'Default 5,000 steps if untracked',
    },
    {
      key: 'monthly_supplement_spend',
      label: 'Monthly spend on supplements / gadgets',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Default 0',
    },
    {
      key: 'concerning_labs_or_symptoms',
      label: 'Any out-of-range bloodwork markers or red-flag symptoms?',
      type: 'boolean',
      defaultValue: false,
      defaultNote: 'Assumed false unless reported',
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
      weight_kg,
      daily_protein_g,
      avg_sleep_hours,
      weekly_lifting_sessions,
      daily_steps,
      monthly_supplement_spend,
      currency,
    } = inputs;

    const metrics = { currency };
    const notes = [];

    if (weight_kg > 0 && daily_protein_g !== undefined) {
      metrics.protein_g_per_kg = round(daily_protein_g / weight_kg, 2);
      metrics.target_protein_floor_g = round(weight_kg * 1.6, 0);
      metrics.daily_protein_gap_g = round(Math.max(0, weight_kg * 1.6 - daily_protein_g), 0);
    }

    if (avg_sleep_hours !== undefined) {
      metrics.avg_sleep_hours = round(avg_sleep_hours, 1);
      metrics.weekly_sleep_debt_hrs = round(Math.max(0, (7.5 - avg_sleep_hours) * 7), 1);
    }

    if (weekly_lifting_sessions !== undefined) metrics.weekly_lifting_sessions = weekly_lifting_sessions;
    if (daily_steps !== undefined) metrics.daily_steps = daily_steps;
    if (monthly_supplement_spend > 0) metrics.annual_supplement_burn = round(monthly_supplement_spend * 12, 0);

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'physician-escalation-required',
      severity: 'DISQUALIFIER',
      label: 'Medical / Lab Red Flag — Physician Review Required',
      penalty: 4.0,
      scoreCap: 3,
      ruleText: 'If concerning_labs_or_symptoms == true, flag DISQUALIFIER (take straight to a licensed physician).',
      test: ({ inputs }) => ({
        triggered: inputs.concerning_labs_or_symptoms === true,
        detail: 'Out-of-range labs or symptoms require a licensed physician diagnosis — never self-treat with AI or supplements.',
      }),
    },
    {
      id: 'sleep-floor-deficit',
      severity: 'RED',
      label: 'Cracked Sleep Floor (<6.5 hrs/night)',
      penalty: 3.0,
      ruleText: 'If avg_sleep_hours < 6.5, deduct 3.0 pts (rate-limiting bottleneck ruining hormones & recovery).',
      test: ({ metrics }) => {
        if (metrics.avg_sleep_hours == null) return null;
        return {
          triggered: metrics.avg_sleep_hours < 6.5,
          detail: `${metrics.avg_sleep_hours}h sleep creates ~${metrics.weekly_sleep_debt_hrs}h/wk debt — fixes beat every supplement.`,
        };
      },
    },
    {
      id: 'protein-deficit',
      severity: 'RED',
      label: 'Sub-Optimal Protein Intake (<1.4 g/kg)',
      penalty: 2.5,
      ruleText: 'If protein_g_per_kg < 1.4, deduct 2.5 pts (undermines muscle retention & satiety).',
      test: ({ metrics }) => {
        if (metrics.protein_g_per_kg == null) return null;
        return {
          triggered: metrics.protein_g_per_kg < 1.4,
          detail: `${metrics.protein_g_per_kg} g/kg leaves a ${metrics.daily_protein_gap_g}g/day gap vs 1.6 g/kg target.`,
        };
      },
    },
    {
      id: 'supplement-on-cracked-floor',
      severity: 'RED',
      label: 'Expensive Supplements on Weak Basics',
      penalty: 2.5,
      ruleText: 'If monthly_supplement_spend > 3000 while sleep < 7h or protein < 1.4 g/kg, deduct 2.5 pts.',
      test: ({ inputs, metrics }) => {
        if (!inputs.monthly_supplement_spend) return null;
        const weakBase =
          (metrics.avg_sleep_hours != null && metrics.avg_sleep_hours < 7) ||
          (metrics.protein_g_per_kg != null && metrics.protein_g_per_kg < 1.4);
        return {
          triggered: inputs.monthly_supplement_spend > 3000 && weakBase,
          detail: `Spending ${metrics.currency} ${metrics.annual_supplement_burn}/yr on supplements while sleep/protein basics are broken.`,
        };
      },
    },
    {
      id: 'low-resistance-or-steps',
      severity: 'YELLOW',
      label: 'Missing Resistance / Daily Movement Floor',
      penalty: 1.5,
      ruleText: 'If weekly_lifting_sessions < 2 or daily_steps < 6000, deduct 1.5 pts.',
      test: ({ inputs }) => {
        if (inputs.weekly_lifting_sessions == null && inputs.daily_steps == null) return null;
        const lowLift = inputs.weekly_lifting_sessions != null && inputs.weekly_lifting_sessions < 2;
        const lowSteps = inputs.daily_steps != null && inputs.daily_steps < 6000;
        return {
          triggered: lowLift || lowSteps,
          detail: `Training (${inputs.weekly_lifting_sessions}x/wk) or steps (${inputs.daily_steps}/day) below minimum effective floor.`,
        };
      },
    },
  ],
  blindSpots: [
    'Design for your busiest travel/work week — any routine needing >45 min/day fails by week 3',
    'Verify baseline labs (HbA1c, lipid panel/ApoB, Vitamin D, B12, ferritin, thyroid) with a physician [VERIFY]',
    'Not medical advice: confirm any protocol change or lab trend directly with your doctor',
  ],
};

/**
 * Pack 10 (Dev / Founder & Strategy): High-Stakes Negotiation War Room
 * Computes offer vs. BATNA spread, opening anchor gap %, payment-term cash drag,
 * and urgency asymmetry penalties before drafting exact negotiation scripts.
 */

import { round } from '../engine.mjs';

export const negotiationWarRoomPack = {
  id: 'negotiation-war-room',
  version: '1.1.0',
  name: 'B2B, Vendor, Salary & Deal Negotiation War Room',
  category: 'dev-founder',
  tagline: 'Offer-vs-BATNA gap %, urgency asymmetry, payment/scope traps, and exact anchor script.',
  summary:
    'Ex-procurement shark, veteran closer, and commercial litigator prep exposing leverage and contract traps.',
  keywords: [
    'negotiation',
    'salary',
    'deal',
    'contract',
    'b2b',
    'pricing',
    'offer',
    'batna',
    'closer',
    'procurement',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Veteran Deal Closer',
    verifier: 'Commercial Contract Litigator',
    skeptic: 'Ex-Procurement Shark',
  },
  inputs: [
    {
      key: 'current_offer',
      label: 'Current offer on the table',
      type: 'number',
      critical: true,
      hint: 'e.g. 100000',
    },
    {
      key: 'target_outcome',
      label: 'Your target close number',
      type: 'number',
      critical: true,
      hint: 'e.g. 125000 (selling/salary) or 80000 (buying)',
    },
    {
      key: 'walk_away_batna',
      label: 'Hard walk-away / BATNA number',
      type: 'number',
      critical: true,
      hint: 'e.g. 105000',
    },
    {
      key: 'side',
      label: 'Are you selling (want higher) or buying (want lower)?',
      type: 'enum',
      options: ['selling', 'buying'],
      defaultValue: 'selling',
      defaultNote: 'Assumed selling/salary (higher is better)',
    },
    {
      key: 'who_needs_it_faster',
      label: 'Who feels more deadline pressure?',
      type: 'enum',
      options: ['them', 'balanced', 'me'],
      defaultValue: 'balanced',
      defaultNote: 'Assumed balanced urgency',
    },
    {
      key: 'net_payment_days',
      label: 'Payment terms (Net days, e.g. 30/60/90)',
      type: 'number',
      defaultValue: 30,
      defaultNote: 'Default Net-30 terms',
    },
    {
      key: 'unlimited_scope_or_auto_renew',
      label: 'Contains uncapped revisions, unlimited liability, or sneaky auto-renewal?',
      type: 'boolean',
      defaultValue: false,
      defaultNote: 'Assumed clean scope unless flagged',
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
    const { current_offer, target_outcome, walk_away_batna, side, currency } = inputs;
    const metrics = { currency, side };
    const notes = [];

    if (current_offer > 0 && target_outcome > 0) {
      const gap = Math.abs(target_outcome - current_offer);
      const gapPct = (gap / current_offer) * 100;
      metrics.offer_to_target_gap = round(gap, 2);
      metrics.offer_to_target_gap_pct = round(gapPct, 1);

      // Recommended extreme-yet-defensible opening anchor (35% beyond target gap)
      const anchor =
        side === 'buying'
          ? Math.max(0, target_outcome - gap * 0.35)
          : target_outcome + gap * 0.35;
      metrics.suggested_opening_anchor = round(anchor, 0);
    }

    if (current_offer > 0 && walk_away_batna > 0) {
      const belowBatna =
        side === 'buying' ? current_offer > walk_away_batna : current_offer < walk_away_batna;
      const batnaDeltaPct = ((current_offer - walk_away_batna) / walk_away_batna) * 100;
      metrics.offer_violates_walk_away = belowBatna;
      metrics.vs_batna_pct = round(batnaDeltaPct, 1);
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'violates-walk-away',
      severity: 'RED',
      label: 'Current Offer Worse Than Walk-Away BATNA',
      penalty: 3.0,
      ruleText: 'If offer_violates_walk_away == true, deduct 3.0 pts (do NOT sign without movement).',
      test: ({ metrics }) => {
        if (metrics.offer_violates_walk_away == null) return null;
        return {
          triggered: metrics.offer_violates_walk_away === true,
          detail: `Current offer sits outside your BATNA (${metrics.vs_batna_pct}% vs walk-away) — stay ready to walk.`,
        };
      },
    },
    {
      id: 'urgency-disadvantage',
      severity: 'RED',
      label: 'Desperation / Urgency Asymmetry',
      penalty: 2.0,
      ruleText: 'If who_needs_it_faster == me, deduct 2.0 pts (counterparty can stall to extract concessions).',
      test: ({ inputs }) => ({
        triggered: inputs.who_needs_it_faster === 'me',
        detail: 'You need the deal faster than they do — hide timeline pressure and build a real parallel option.',
      }),
    },
    {
      id: 'scope-or-liability-trap',
      severity: 'RED',
      label: 'Uncapped Scope / Liability / Auto-Renewal Clause',
      penalty: 2.5,
      ruleText: 'If unlimited_scope_or_auto_renew == true, deduct 2.5 pts (contract eats deal margin).',
      test: ({ inputs }) => ({
        triggered: inputs.unlimited_scope_or_auto_renew === true,
        detail: 'Headline price means nothing if uncapped scope, liability, or auto-renewal bleeds you later.',
      }),
    },
    {
      id: 'slow-payment-float',
      severity: 'YELLOW',
      label: 'Extended Payment Float (>Net-45)',
      penalty: 1.5,
      ruleText: 'If net_payment_days > 45, deduct 1.5 pts (financing counterparty working capital for free).',
      test: ({ inputs }) => {
        if (inputs.net_payment_days == null) return null;
        return {
          triggered: inputs.net_payment_days > 45,
          detail: `Net-${inputs.net_payment_days} turns you into an interest-free lender; trade price only for faster cash.`,
        };
      },
    },
  ],
  blindSpots: [
    'Trade non-cash levers (term length, milestone prepay, case-study rights) instead of slashing headline rate',
    'Pre-script your exact calm response to their nastiest pushback ("budget is frozen" / "take it or leave it")',
    'Never concede unilaterally: every concession must extract a written counter-concession',
  ],
};

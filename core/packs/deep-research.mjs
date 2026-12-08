/**
 * Pack 13 (Dev / Founder & Strategy): Primary-Source Deep Research & Consensus Teardown
 * Computes primary-source ratio %, unverified-claim exposure, data staleness,
 * and funding/incentive conflict penalties before summarizing consensus.
 */

import { round } from '../engine.mjs';

export const deepResearchPack = {
  id: 'deep-research',
  version: '1.1.0',
  name: 'Primary-Source Research & Consensus Teardown',
  category: 'dev-founder',
  tagline: 'Primary-vs-secondary source ratio, funding conflicts, data staleness, and steelman counter-case.',
  summary:
    'Investigative reporter, primary-source researcher, and devil\'s advocate tearing down recycled blog consensus.',
  keywords: [
    'research',
    'fact check',
    'truth',
    'study',
    'claim',
    'primary source',
    'report',
    'consensus',
    'evidence',
    'due diligence',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Investigative Reporter',
    verifier: 'Primary-Source Data Researcher',
    skeptic: 'Steelman Devil\'s Advocate',
  },
  inputs: [
    {
      key: 'primary_sources_count',
      label: 'Primary sources cited (filings, raw datasets, peer-reviewed papers, statutes)',
      type: 'number',
      critical: true,
      hint: 'e.g. 2',
    },
    {
      key: 'secondary_sources_count',
      label: 'Secondary sources cited (blogs, PR releases, social threads)',
      type: 'number',
      critical: true,
      hint: 'e.g. 8',
    },
    {
      key: 'data_age_months',
      label: 'Age of the newest core dataset/filing (months)',
      type: 'number',
      defaultValue: 6,
      defaultNote: 'Assumed 6 months old unless specified',
    },
    {
      key: 'unverified_claims_pct',
      label: 'Share of load-bearing claims not directly verified (%)',
      type: 'number',
      defaultValue: 20,
      defaultNote: 'Default 20% unverified baseline',
    },
    {
      key: 'funding_or_sales_conflict',
      label: 'Are the loudest proponents paid if this narrative wins?',
      type: 'boolean',
      defaultValue: false,
      defaultNote: 'Assumed neutral unless conflict flagged',
    },
  ],
  calculate(inputs) {
    const {
      primary_sources_count,
      secondary_sources_count,
      data_age_months,
      unverified_claims_pct,
    } = inputs;

    const metrics = {};
    const notes = [];

    if (primary_sources_count !== undefined && secondary_sources_count !== undefined) {
      const total = primary_sources_count + secondary_sources_count;
      metrics.total_sources = total;
      metrics.primary_source_ratio_pct = total > 0 ? round((primary_sources_count / total) * 100, 1) : 0;
    }

    if (data_age_months !== undefined) metrics.data_age_months = round(data_age_months, 0);
    if (unverified_claims_pct !== undefined) metrics.unverified_claims_pct = round(unverified_claims_pct, 1);

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'zero-primary-evidence',
      severity: 'DISQUALIFIER',
      label: 'Zero Primary Evidence (Pure Echo-Chamber)',
      penalty: 4.0,
      scoreCap: 3,
      ruleText: 'If primary_sources_count == 0, DISQUALIFY (cap 3/10 — recycled opinion only).',
      test: ({ inputs }) => {
        if (inputs.primary_sources_count == null) return null;
        return {
          triggered: inputs.primary_sources_count === 0,
          detail: 'Zero primary filings/datasets cited — conclusions rest entirely on recycled secondary commentary.',
        };
      },
    },
    {
      id: 'weak-primary-ratio',
      severity: 'RED',
      label: 'Low Primary-Source Ratio (<30%)',
      penalty: 2.5,
      ruleText: 'If primary_sources_count > 0 and primary_source_ratio_pct < 30%, deduct 2.5 pts.',
      test: ({ inputs, metrics }) => {
        if (!inputs.primary_sources_count || metrics.primary_source_ratio_pct == null) return null;
        return {
          triggered: metrics.primary_source_ratio_pct < 30,
          detail: `Only ${metrics.primary_source_ratio_pct}% primary sources (${inputs.primary_sources_count}/${metrics.total_sources}) — narrative outweighs raw data.`,
        };
      },
    },
    {
      id: 'incentive-conflict',
      severity: 'RED',
      label: 'Sponsor / Incentive Conflict of Interest',
      penalty: 2.5,
      ruleText: 'If funding_or_sales_conflict == true, deduct 2.5 pts (follow who gets paid if narrative wins).',
      test: ({ inputs }) => ({
        triggered: inputs.funding_or_sales_conflict === true,
        detail: 'Primary proponents profit directly from selling this consensus — treat headline claims as marketing.',
      }),
    },
    {
      id: 'high-unverified-load',
      severity: 'RED',
      label: 'High Unverified-Claim Exposure (>30%)',
      penalty: 2.0,
      ruleText: 'If unverified_claims_pct > 30%, deduct 2.0 pts (too many unverified assumptions).',
      test: ({ inputs }) => {
        if (inputs.unverified_claims_pct == null) return null;
        return {
          triggered: inputs.unverified_claims_pct > 30,
          detail: `${inputs.unverified_claims_pct}% of core claims remain unverified — tag every gap [VERIFY].`,
        };
      },
    },
    {
      id: 'stale-dataset',
      severity: 'YELLOW',
      label: 'Stale Core Data (>18 months old)',
      penalty: 1.5,
      ruleText: 'If data_age_months > 18, deduct 1.5 pts (regime/pricing may have shifted).',
      test: ({ inputs }) => {
        if (inputs.data_age_months == null) return null;
        return {
          triggered: inputs.data_age_months > 18,
          detail: `Core data is ${inputs.data_age_months} months old — check latest quarter/year primary filings.`,
        };
      },
    },
  ],
  blindSpots: [
    'Separate dated primary filings/datasets from recycled analyst commentary — tag unverifiable facts [VERIFY]',
    'Follow the money: name the exact actor who gets paid if the mainstream consensus is believed',
    'Steelman the single strongest counter-argument that would prove your own conclusion wrong',
  ],
};

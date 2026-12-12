/**
 * Pack 06 (Money / Assets): Investing, Stock & Portfolio Red-Team Audit
 * Computes post-fee, post-tax net CAGR, alpha spread vs. boring index/FD baseline,
 * concentration risk, and drawdown tolerance mismatch before the LLM responds.
 */

import { round } from '../engine.mjs';

export const investingPortfolioPack = {
  id: 'investing-portfolio',
  version: '1.1.0',
  name: 'Stock, Fund & Portfolio Red-Team Audit',
  category: 'money-assets',
  tagline: 'Post-tax/post-fee CAGR vs. boring index/FD, concentration risk, and short-seller bear case.',
  summary:
    'Forensic accountant and short-seller audit stripping hype out of stocks, funds, PMS, and alternative bets.',
  keywords: [
    'investing',
    'stock',
    'fund',
    'portfolio',
    'cagr',
    'mutual fund',
    'pms',
    'equity',
    'allocation',
    'crypto',
    'fd',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Disciplined Capital Allocator',
    verifier: 'Forensic Accountant',
    skeptic: 'Short-Seller & Risk Manager',
  },
  inputs: [
    {
      key: 'expected_gross_cagr_pct',
      label: 'Expected gross annual return (CAGR %)',
      type: 'number',
      critical: true,
      hint: 'e.g. 14',
    },
    {
      key: 'annual_fee_pct',
      label: 'Annual expense ratio / management + perf fee %',
      type: 'number',
      defaultValue: 0.5,
      defaultNote: 'Default 0.5% annual fee drag',
    },
    {
      key: 'tax_rate_pct',
      label: 'Applicable capital gains / income tax rate %',
      type: 'number',
      defaultValue: 15,
      defaultNote: 'Default 15% effective tax drag',
    },
    {
      key: 'benchmark_net_cagr_pct',
      label: 'Boring passive index / FD post-tax benchmark %',
      type: 'number',
      defaultValue: 10,
      defaultNote: 'Default 10% passive index post-tax hurdle',
    },
    {
      key: 'position_size_pct_net_worth',
      label: 'Position size as % of investable net worth',
      type: 'number',
      critical: true,
      hint: 'e.g. 15',
    },
    {
      key: 'max_drawdown_stomach_pct',
      label: 'Max drawdown % you can actually hold without panic-selling',
      type: 'number',
      defaultValue: 25,
      defaultNote: 'Default 25% drawdown tolerance',
    },
    {
      key: 'est_asset_drawdown_pct',
      label: 'Realistic crash-time drawdown % for this asset',
      type: 'number',
      critical: false,
      hint: 'e.g. 45 for small-cap/single stock',
    },
    {
      key: 'lock_in_years',
      label: 'Hard lock-in / illiquidity period (years)',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Default 0 (liquid)',
    },
  ],
  calculate(inputs) {
    const {
      expected_gross_cagr_pct,
      annual_fee_pct,
      tax_rate_pct,
      benchmark_net_cagr_pct,
      position_size_pct_net_worth,
      max_drawdown_stomach_pct,
      est_asset_drawdown_pct,
    } = inputs;

    const metrics = {};
    const notes = [];

    if (expected_gross_cagr_pct !== undefined) {
      const postFee = expected_gross_cagr_pct - (annual_fee_pct || 0);
      const netCagr = postFee > 0 ? postFee * (100 - (tax_rate_pct || 0)) / 100 : postFee;
      const alphaSpread = netCagr - (benchmark_net_cagr_pct || 10);

      metrics.post_fee_cagr_pct = round(postFee, 2);
      metrics.est_post_tax_net_cagr_pct = round(netCagr, 2);
      metrics.alpha_vs_benchmark_pct = round(alphaSpread, 2);
      metrics.fee_share_of_gross_pct =
        expected_gross_cagr_pct > 0
          ? round(((annual_fee_pct || 0) / expected_gross_cagr_pct) * 100, 1)
          : null;
    }

    if (position_size_pct_net_worth !== undefined && est_asset_drawdown_pct !== undefined) {
      metrics.portfolio_hit_in_crash_pct = round(
        (position_size_pct_net_worth * est_asset_drawdown_pct) / 100,
        2
      );
      metrics.drawdown_mismatch_pct = round(
        est_asset_drawdown_pct - (max_drawdown_stomach_pct || 25),
        1
      );
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'negative-alpha-vs-index',
      severity: 'RED',
      label: 'Negative Net Alpha vs. Boring Benchmark',
      penalty: 3.0,
      ruleText: 'If alpha_vs_benchmark_pct <= 0, deduct 3.0 pts (taking extra risk for zero net outperformance).',
      test: ({ metrics }) => {
        if (metrics.alpha_vs_benchmark_pct == null) return null;
        return {
          triggered: metrics.alpha_vs_benchmark_pct <= 0,
          detail: `Est. net CAGR (${metrics.est_post_tax_net_cagr_pct}%) trails/matches boring benchmark by ${metrics.alpha_vs_benchmark_pct}%.`,
        };
      },
    },
    {
      id: 'fee-drag-excessive',
      severity: 'RED',
      label: 'High Fee Drag (>1.5%/yr)',
      penalty: 2.0,
      ruleText: 'If annual_fee_pct > 1.5%, deduct 2.0 pts (guaranteed compounding drag).',
      test: ({ inputs, metrics }) => {
        if (inputs.annual_fee_pct == null) return null;
        return {
          triggered: inputs.annual_fee_pct > 1.5,
          detail: `${inputs.annual_fee_pct}%/yr fee eats ${metrics.fee_share_of_gross_pct ?? '?'}% of gross return regardless of performance.`,
        };
      },
    },
    {
      id: 'concentration-risk',
      severity: 'RED',
      label: 'Single-Bet Concentration Risk (>20%)',
      penalty: 2.5,
      ruleText: 'If position_size_pct_net_worth > 20%, deduct 2.5 pts (blowup exposure).',
      test: ({ inputs }) => {
        if (inputs.position_size_pct_net_worth == null) return null;
        return {
          triggered: inputs.position_size_pct_net_worth > 20,
          detail: `${inputs.position_size_pct_net_worth}% of net worth in one bet invites unrecoverable impairment.`,
        };
      },
    },
    {
      id: 'drawdown-panic-mismatch',
      severity: 'YELLOW',
      label: 'Drawdown Exceeds Risk Stomach',
      penalty: 2.0,
      ruleText: 'If drawdown_mismatch_pct > 10%, deduct 2.0 pts (likely to panic-sell at the bottom).',
      test: ({ metrics }) => {
        if (metrics.drawdown_mismatch_pct == null) return null;
        return {
          triggered: metrics.drawdown_mismatch_pct > 10,
          detail: `Expected crash drawdown exceeds tolerance by +${metrics.drawdown_mismatch_pct}% (portfolio hit: -${metrics.portfolio_hit_in_crash_pct}%).`,
        };
      },
    },
    {
      id: 'illiquidity-lock-in',
      severity: 'YELLOW',
      label: 'Multi-Year Illiquidity Lock-In',
      penalty: 1.5,
      ruleText: 'If lock_in_years >= 3, deduct 1.5 pts (zero exit option if thesis breaks).',
      test: ({ inputs }) => {
        if (inputs.lock_in_years == null) return null;
        return {
          triggered: inputs.lock_in_years >= 3,
          detail: `${inputs.lock_in_years}-year lock-in removes exit optionality when fundamentals deteriorate.`,
        };
      },
    },
  ],
  blindSpots: [
    'Check hidden crash-time correlation with your existing holdings and primary career/business income',
    'Forensic check: operating cash flow vs. reported net profit, promoter pledging, and dilution [VERIFY]',
    'Not financial advice: verify latest filings, tax rules, and liquidity terms independently [VERIFY]',
  ],
};

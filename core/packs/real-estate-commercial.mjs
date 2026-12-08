/**
 * Pack 05 (Money / Assets): Commercial Real Estate & Net Rental Yield Audit
 * Computes real net rental yield after vacancy, rent-free fit-out bleed, brokerage, CAM,
 * and property tax — then benchmarks against risk-free FD and debt cost.
 */

import { round } from '../engine.mjs';

export const realEstateCommercialPack = {
  id: 'real-estate-commercial',
  version: '1.1.0',
  name: 'Commercial Property & Net Rental Yield Audit',
  category: 'money-assets',
  tagline: 'True net yield after vacancy, fit-out bleed, brokerage, tax vs. risk-free FD/debt.',
  summary:
    'Distressed-asset underwriter stress-test tearing apart "assured return" and gross-yield commercial pitches.',
  keywords: [
    'commercial',
    'office',
    'retail',
    'warehouse',
    'rental yield',
    'lease',
    'cre',
    'shop',
    'assured return',
    'cap rate',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Commercial Leasing Broker',
    verifier: 'CRE Deal Underwriter',
    skeptic: 'Distressed-Asset Buyer',
  },
  inputs: [
    {
      key: 'purchase_price',
      label: 'All-in purchase price (incl. stamp duty/GST)',
      type: 'number',
      critical: true,
      hint: 'e.g. 2cr or 20000000',
    },
    {
      key: 'monthly_gross_rent',
      label: 'Realistic current monthly gross rent',
      type: 'number',
      critical: true,
      hint: 'e.g. 125000',
    },
    {
      key: 'vacancy_months_per_yr',
      label: 'Expected vacancy + re-leasing bleed (months/yr)',
      type: 'number',
      defaultValue: 1.5,
      defaultNote: '1.5 mo/yr realistic re-leasing + downtime buffer',
    },
    {
      key: 'annual_opex_pct_of_rent',
      label: 'Annual property tax, brokerage amortized, CAM & repairs (% of rent)',
      type: 'number',
      defaultValue: 15,
      defaultNote: 'Default 15% opex/tax/brokerage drag',
    },
    {
      key: 'loan_interest_pct',
      label: 'Commercial mortgage interest rate % (0 if all-cash)',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Assumed all-cash unless loan rate supplied',
    },
    {
      key: 'risk_free_fd_pct',
      label: 'Pre-tax risk-free FD / G-Sec benchmark %',
      type: 'number',
      defaultValue: 7.25,
      defaultNote: '7.25% safe yield hurdle',
    },
    {
      key: 'assured_return_pitch',
      label: 'Is the developer pitching an "assured return" / lease-back scheme?',
      type: 'boolean',
      defaultValue: false,
      defaultNote: 'Assumed false unless stated',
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
      purchase_price,
      monthly_gross_rent,
      vacancy_months_per_yr,
      annual_opex_pct_of_rent,
      loan_interest_pct,
      risk_free_fd_pct,
      currency,
    } = inputs;

    const metrics = { currency };
    const notes = [];

    if (purchase_price > 0 && monthly_gross_rent >= 0) {
      const grossAnnual = monthly_gross_rent * 12;
      const effectiveMonths = Math.max(0, 12 - (vacancy_months_per_yr || 0));
      const collectedAnnual = monthly_gross_rent * effectiveMonths;
      const netOperatingIncome = collectedAnnual * (1 - (annual_opex_pct_of_rent || 0) / 100);

      const grossYieldPct = (grossAnnual / purchase_price) * 100;
      const netYieldPct = (netOperatingIncome / purchase_price) * 100;
      const spreadVsFd = netYieldPct - (risk_free_fd_pct || 7.25);

      metrics.gross_annual_rent = round(grossAnnual, 0);
      metrics.net_operating_income = round(netOperatingIncome, 0);
      metrics.gross_yield_pct = round(grossYieldPct, 2);
      metrics.true_net_yield_pct = round(netYieldPct, 2);
      metrics.spread_vs_risk_free_pct = round(spreadVsFd, 2);

      if (loan_interest_pct > 0) {
        metrics.leverage_spread_pct = round(netYieldPct - loan_interest_pct, 2);
        notes.push('Negative leverage_spread_pct means debt bleeds cash flow every month.');
      }
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'assured-return-scheme',
      severity: 'RED',
      label: '"Assured Return" Price-Inflation Trap',
      penalty: 3.0,
      scoreCap: 4,
      ruleText: 'If assured_return_pitch == true, deduct 3.0 pts & cap at 4/10 (usually your own inflated purchase price paid back).',
      test: ({ inputs }) => ({
        triggered: inputs.assured_return_pitch === true,
        detail: 'Developer "assured return" typically hides a 25-40% price markup paid back from your own capital.',
      }),
    },
    {
      id: 'sub-fd-net-yield',
      severity: 'RED',
      label: 'Net Yield Below Risk-Free FD',
      penalty: 2.5,
      ruleText: 'If spread_vs_risk_free_pct < 0, deduct 2.5 pts (taking illiquid tenant risk for less than FD).',
      test: ({ metrics }) => {
        if (metrics.spread_vs_risk_free_pct == null) return null;
        return {
          triggered: metrics.spread_vs_risk_free_pct < 0,
          detail: `True net yield (${metrics.true_net_yield_pct}%) trails risk-free FD by ${Math.abs(metrics.spread_vs_risk_free_pct)}%.`,
        };
      },
    },
    {
      id: 'negative-leverage',
      severity: 'RED',
      label: 'Negative Debt Leverage Bleed',
      penalty: 2.5,
      ruleText: 'If loan_interest_pct > 0 and leverage_spread_pct < 0, deduct 2.5 pts (borrowing above cap rate).',
      test: ({ inputs, metrics }) => {
        if (!inputs.loan_interest_pct || metrics.leverage_spread_pct == null) return null;
        return {
          triggered: metrics.leverage_spread_pct < 0,
          detail: `Net yield trails loan rate (${inputs.loan_interest_pct}%) by ${Math.abs(metrics.leverage_spread_pct)}% — cash-flow negative.`,
        };
      },
    },
    {
      id: 'thin-risk-premium',
      severity: 'YELLOW',
      label: 'Thin Illiquidity Risk Premium',
      penalty: 1.5,
      ruleText: 'If spread_vs_risk_free_pct >= 0 and < 1.5%, deduct 1.5 pts (insufficient cushion for tenant default).',
      test: ({ metrics }) => {
        if (metrics.spread_vs_risk_free_pct == null) return null;
        return {
          triggered: metrics.spread_vs_risk_free_pct >= 0 && metrics.spread_vs_risk_free_pct < 1.5,
          detail: `Only +${metrics.spread_vs_risk_free_pct}% over FD leaves thin cushion for fit-out or tenant churn.`,
        };
      },
    },
  ],
  blindSpots: [
    'Check upcoming Grade-A/retail supply pipeline within 3 km that can cap rents on renewal [VERIFY]',
    'Audit anchor-tenant exit risk, lock-in period enforceability, and rent-free fit-out months',
    'Inspect strata/mall CAM charges and sinking fund liabilities when the unit sits vacant',
  ],
};

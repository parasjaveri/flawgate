/**
 * Pack 09 (Consumer / Life): Cars & Motorcycles TCO & Mechanic Audit
 * Computes 5-year all-in TCO (depreciation + real city fuel + service + dealer insurance bloat),
 * true cost per km, and loan interest bleed before the LLM recommends a vehicle.
 */

import { round } from '../engine.mjs';

export const carsMotorcyclesPack = {
  id: 'cars-motorcycles',
  version: '1.1.0',
  name: 'Buying a Car or Bike (Mechanic + TCO Audit)',
  category: 'consumer-life',
  tagline: '5-yr all-in TCO, true cost/km, dealer insurance bloat, loan bleed, and known failure points.',
  summary:
    'Workshop master mechanic, finance auditor, and high-volume used-car dealer teardown ignoring showroom brochures.',
  keywords: [
    'car',
    'bike',
    'motorcycle',
    'suv',
    'ev',
    'vehicle',
    'auto',
    'dealer',
    'mileage',
    'used car',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'High-Volume Used-Car Dealer',
    verifier: 'Workshop Master Mechanic',
    skeptic: 'Auto-Finance TCO Auditor',
  },
  inputs: [
    {
      key: 'on_road_price',
      label: 'Quoted on-road price',
      type: 'number',
      critical: true,
      hint: 'e.g. 18L or 1800000',
    },
    {
      key: 'monthly_km',
      label: 'Realistic monthly km driven',
      type: 'number',
      critical: true,
      hint: 'e.g. 1000',
    },
    {
      key: 'real_city_kmpl',
      label: 'Real-world city mileage (km/l or km/kWh)',
      type: 'number',
      defaultValue: 12,
      defaultNote: 'Default 12 km/l realistic city economy',
    },
    {
      key: 'fuel_price_per_unit',
      label: 'Fuel price per litre (or ₹/kWh for EV)',
      type: 'number',
      defaultValue: 100,
      defaultNote: 'Default ₹100/L petrol baseline',
    },
    {
      key: 'est_5yr_depreciation_pct',
      label: 'Expected 5-year depreciation %',
      type: 'number',
      defaultValue: 45,
      defaultNote: 'Default 45% 5-year new-car depreciation',
    },
    {
      key: 'annual_service_ins_cost',
      label: 'Annual service, tyres, and market insurance cost',
      type: 'number',
      defaultValue: 35000,
      defaultNote: 'Default ₹35,000/yr maintenance + insurance',
    },
    {
      key: 'dealer_insurance_quote',
      label: 'Dealer-quoted first-year insurance',
      type: 'number',
      critical: false,
      hint: 'Optional: e.g. 78000',
    },
    {
      key: 'market_insurance_quote',
      label: 'Direct online market insurance quote (same zero-dep cover)',
      type: 'number',
      critical: false,
      hint: 'Optional: e.g. 42000',
    },
    {
      key: 'loan_amount',
      label: 'Auto loan principal (0 if cash)',
      type: 'number',
      defaultValue: 0,
      defaultNote: 'Assumed cash purchase unless loan entered',
    },
    {
      key: 'loan_rate_pct',
      label: 'Auto loan interest rate % (5-yr tenure)',
      type: 'number',
      defaultValue: 9.25,
      defaultNote: 'Default 9.25% 5-yr auto loan rate',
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
      on_road_price,
      monthly_km,
      real_city_kmpl,
      fuel_price_per_unit,
      est_5yr_depreciation_pct,
      annual_service_ins_cost,
      dealer_insurance_quote,
      market_insurance_quote,
      loan_amount,
      loan_rate_pct,
      currency,
    } = inputs;

    const metrics = { currency };
    const notes = [];

    if (on_road_price > 0 && monthly_km > 0) {
      const total5yrKm = monthly_km * 60;
      const fuel5yr = (total5yrKm / Math.max(1, real_city_kmpl || 12)) * (fuel_price_per_unit || 100);
      const depreciation5yr = on_road_price * ((est_5yr_depreciation_pct || 45) / 100);
      const maint5yr = (annual_service_ins_cost || 35000) * 5;

      let interest5yr = 0;
      if (loan_amount > 0 && loan_rate_pct > 0) {
        const r = loan_rate_pct / 100 / 12;
        const n = 60;
        const emi = (loan_amount * r * (1 + r) ** n) / ((1 + r) ** n - 1);
        interest5yr = emi * n - loan_amount;
        metrics.monthly_emi_5yr = round(emi, 0);
        metrics.loan_interest_bleed_5yr = round(interest5yr, 0);
      }

      const tco5yr = depreciation5yr + fuel5yr + maint5yr + interest5yr;
      metrics.total_5yr_km = round(total5yrKm, 0);
      metrics.depreciation_5yr = round(depreciation5yr, 0);
      metrics.fuel_cost_5yr = round(fuel5yr, 0);
      metrics.all_in_5yr_tco = round(tco5yr, 0);
      metrics.true_cost_per_km = round(tco5yr / total5yrKm, 2);

      if (dealer_insurance_quote > 0 && market_insurance_quote > 0) {
        const bloat = Math.max(0, dealer_insurance_quote - market_insurance_quote);
        metrics.dealer_insurance_bloat = round(bloat, 0);
        metrics.dealer_insurance_markup_pct = round((bloat / market_insurance_quote) * 100, 1);
      }
    }

    return { metrics, notes };
  },
  thresholds: [
    {
      id: 'dealer-insurance-bloat',
      severity: 'RED',
      label: 'Dealer Insurance Bloat (>30% Markup)',
      penalty: 2.0,
      ruleText: 'If dealer_insurance_markup_pct > 30%, deduct 2.0 pts (pure dealer margin padding).',
      test: ({ metrics }) => {
        if (metrics.dealer_insurance_markup_pct == null) return null;
        return {
          triggered: metrics.dealer_insurance_markup_pct > 30,
          detail: `Dealer insurance is +${metrics.dealer_insurance_markup_pct}% over market (${metrics.currency} ${metrics.dealer_insurance_bloat} easy cut).`,
        };
      },
    },
    {
      id: 'low-km-depreciation-burn',
      severity: 'RED',
      label: 'High Cost/Km on Low-Usage New Vehicle',
      penalty: 2.5,
      ruleText: 'If monthly_km < 600 and est_5yr_depreciation_pct >= 45%, deduct 2.5 pts (buy 2-3yr used instead).',
      test: ({ inputs, metrics }) => {
        if (inputs.monthly_km == null || inputs.est_5yr_depreciation_pct == null) return null;
        return {
          triggered: inputs.monthly_km < 600 && inputs.est_5yr_depreciation_pct >= 45,
          detail: `At ${inputs.monthly_km} km/mo, true cost hits ${metrics.currency} ${metrics.true_cost_per_km}/km — 2-3yr used sweet spot saves massive depreciation.`,
        };
      },
    },
    {
      id: 'heavy-depreciation-model',
      severity: 'RED',
      label: 'Steep 5-Year Depreciation (>50%)',
      penalty: 2.5,
      ruleText: 'If est_5yr_depreciation_pct > 50%, deduct 2.5 pts (weak resale brand/model).',
      test: ({ inputs }) => {
        if (inputs.est_5yr_depreciation_pct == null) return null;
        return {
          triggered: inputs.est_5yr_depreciation_pct > 50,
          detail: `${inputs.est_5yr_depreciation_pct}% 5-yr depreciation destroys ownership value on resale.`,
        };
      },
    },
    {
      id: 'loan-interest-drag',
      severity: 'YELLOW',
      label: 'Auto Loan Interest Bleed on Depreciating Asset',
      penalty: 1.5,
      ruleText: 'If loan_interest_bleed_5yr > 15% of on_road_price, deduct 1.5 pts.',
      test: ({ inputs, metrics }) => {
        if (!inputs.on_road_price || !metrics.loan_interest_bleed_5yr) return null;
        const ratio = (metrics.loan_interest_bleed_5yr / inputs.on_road_price) * 100;
        return {
          triggered: ratio > 15,
          detail: `Loan adds ${metrics.currency} ${metrics.loan_interest_bleed_5yr} (+${round(ratio, 1)}% of price) in sunk interest.`,
        };
      },
    },
  ],
  blindSpots: [
    'Check model-year gearbox (DCT/DSG), DPF/emission, or electronics horror stories & out-of-warranty part costs [VERIFY]',
    'Strip dealer handling charges, forced accessory kits, and extended-warranty padding via written competing quotes',
    'Compare against a clean 2-to-3-year-old single-owner example with full authorized service history',
  ],
};

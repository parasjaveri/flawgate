/**
 * FlawGate v3.2.0 High-Stakes Frontier Packs (`core/packs/frontier-packs.mjs`)
 * Pure ESM, zero runtime dependencies, zero `node:fs` (<2ms, edge- & browser-safe).
 *
 * 8 High-Stakes Frontier Domains where AI hallucination or sycophancy has real-world cost:
 *   1. emergency-crisis      (Voice crisis triage, wind-chill hypothermia math, 112/1414/911 dispatch)
 *   2. astrophysics-aerospace (Tsiolkovsky delta-v, orbital/escape velocity, Schwarzschild radius)
 *   3. physics-engineering   (Quantum coherence, Carnot, FOS, SNR, solar/battery/drone power & thermal bounds)
 *   4. clinical-medicine     (ARR vs RRR & NNT risk math, acute red-flag ER escalator, labs)
 *   5. industrial-capex-qa   (Equipment payback, OEE downtime cost, 5yr AMC, GMP/21 CFR/FAT-SAT)
 *   6. scientific-rigor      (Sample size/power, Bonferroni multiple-testing p-hacking check)
 *   7. legal-contracts       (Uncapped liability disqualifier, liquidation preference waterfall)
 *   8. security-architecture (Exact SLA downtime budget vs RTO/RPO, SPOF, auth/secret gates)
 */

import { round } from '../engine.mjs';

function makeRule({ id, label, severity, penalty, scoreCap, ruleText, applicable, check, detail }) {
  return {
    id,
    label,
    severity,
    penalty,
    scoreCap,
    ruleText,
    test: ({ metrics, inputs, providedSet }) => {
      const pSet = providedSet || new Set();
      if (typeof applicable === 'function' && !applicable(metrics, inputs, pSet)) {
        return null;
      }
      const raw = check(metrics, inputs, pSet);
      if (raw === null || raw === undefined) return null;
      const triggered = Boolean(raw);
      return { triggered, detail: triggered ? detail(metrics, inputs) : '' };
    },
  };
}

function adaptPack(pack) {
  return {
    ...pack,
    thresholds: pack.thresholds.map(makeRule),
  };
}

export const physicsEngineeringPack = {
  id: 'physics-engineering',
  version: '1.0.0',
  name: 'Quantum, Physics & Hard Engineering Audit',
  category: 'high-stakes',
  tagline: 'Quantum coherence depth (T2/tg), Carnot thermodynamic ceiling, safety factor (FOS), and SNR bounds.',
  summary:
    'First-principles physical reality check catching impossible thermodynamic claims, decoherence collapse, weak safety margins, and unit/order-of-magnitude errors before AI rationalizes them.',
  keywords: [
    'quantum',
    'qubit',
    'decoherence',
    'physics',
    'thermodynamics',
    'carnot',
    'efficiency',
    'safety factor',
    'fos',
    'snr',
    'noise floor',
    'circuit depth',
    'cryogenic',
    'fidelity',
    'solar',
    'drone',
    'uav',
    'payload',
    'battery',
    'lipo',
    'wh',
    'ambient temp',
    'thermal',
    'power budget',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Experimental Physicist',
    verifier: 'Dimensional & Systems Verification Engineer',
    skeptic: 'Thermodynamics & Noise-Floor Skeptic',
  },
  inputs: [
    { key: 't2_coherence_us', label: 'Qubit T2 coherence time (microseconds)', type: 'number', critical: false, hint: 'e.g. 80' },
    { key: 'gate_time_ns', label: 'Two-qubit gate duration (nanoseconds)', type: 'number', critical: false, hint: 'e.g. 200' },
    { key: 'two_qubit_error_rate', label: 'Two-qubit gate error rate (decimal)', type: 'number', critical: false, hint: 'e.g. 0.005' },
    { key: 'circuit_gates', label: 'Planned two-qubit gate count / depth', type: 'number', critical: false, hint: 'e.g. 300' },
    { key: 't_hot_k', label: 'Hot reservoir temperature (Kelvin)', type: 'number', critical: false, hint: 'e.g. 600' },
    { key: 't_cold_k', label: 'Cold reservoir temperature (Kelvin)', type: 'number', critical: false, hint: 'e.g. 300' },
    { key: 'claimed_efficiency_pct', label: 'Claimed thermal efficiency (%)', type: 'number', critical: false, hint: 'e.g. 58' },
    { key: 'ultimate_strength', label: 'Ultimate / yield strength', type: 'number', critical: false, hint: 'e.g. 250' },
    { key: 'applied_load', label: 'Peak applied load / stress', type: 'number', critical: false, hint: 'e.g. 190' },
    { key: 'snr_db', label: 'Measured signal-to-noise ratio (dB)', type: 'number', critical: false, hint: 'e.g. 8' },
    { key: 'ambient_temp_c', label: 'Ambient operating temperature (°C)', type: 'number', critical: false, hint: 'e.g. 46' },
    { key: 'battery_wh', label: 'Onboard battery capacity (Wh)', type: 'number', critical: false, hint: 'e.g. 200' },
    { key: 'solar_area_m2', label: 'Solar panel active area (m²)', type: 'number', critical: false, hint: 'e.g. 1.2' },
    { key: 'payload_kg', label: 'Payload mass (kg)', type: 'number', critical: false, hint: 'e.g. 5' },
    { key: 'total_mass_kg', label: 'Total takeoff / system mass (kg)', type: 'number', critical: false, hint: 'e.g. 12' },
    { key: 'endurance_hours', label: 'Claimed continuous runtime / flight endurance (hours)', type: 'number', critical: false, hint: 'e.g. 4' },
    { key: 'lipo_chemistry', label: 'Uses LiPo / Li-ion battery chemistry?', type: 'boolean', defaultValue: false },
  ],
  calculate(inputs) {
    const metrics = {};
    const derivedNotes = [];

    if (inputs.t2_coherence_us > 0 && inputs.gate_time_ns > 0) {
      metrics.max_coherent_gates = Math.floor((inputs.t2_coherence_us * 1000) / inputs.gate_time_ns);
      derivedNotes.push(`Coherence ceiling: ${metrics.max_coherent_gates} gates before T2 collapse`);
    }
    if (inputs.two_qubit_error_rate > 0 && inputs.two_qubit_error_rate < 1 && inputs.circuit_gates > 0) {
      metrics.est_circuit_fidelity_pct = round(Math.pow(1 - inputs.two_qubit_error_rate, inputs.circuit_gates) * 100, 1);
      derivedNotes.push(`Estimated raw circuit fidelity: ${metrics.est_circuit_fidelity_pct}%`);
    }
    if (inputs.t_hot_k > 0 && inputs.t_cold_k > 0 && inputs.t_hot_k > inputs.t_cold_k) {
      metrics.carnot_max_efficiency_pct = round((1 - inputs.t_cold_k / inputs.t_hot_k) * 100, 1);
      derivedNotes.push(`Carnot thermodynamic hard ceiling: ${metrics.carnot_max_efficiency_pct}%`);
    }
    if (inputs.ultimate_strength > 0 && inputs.applied_load > 0) {
      metrics.factor_of_safety = round(inputs.ultimate_strength / inputs.applied_load, 2);
      derivedNotes.push(`Structural Factor of Safety (FOS): ${metrics.factor_of_safety}x`);
    }
    if (inputs.snr_db !== undefined) {
      metrics.snr_db = round(inputs.snr_db, 1);
    }
    if (inputs.ambient_temp_c !== undefined) {
      metrics.ambient_temp_c = round(inputs.ambient_temp_c, 1);
    }
    if (inputs.payload_kg > 0 && inputs.total_mass_kg > 0) {
      metrics.payload_mass_fraction_pct = round((inputs.payload_kg / inputs.total_mass_kg) * 100, 1);
      derivedNotes.push(`Payload fraction: ${metrics.payload_mass_fraction_pct}% (${inputs.payload_kg} kg / ${inputs.total_mass_kg} kg MTOW)`);
    }
    if (inputs.solar_area_m2 > 0) {
      const cellTempC = inputs.ambient_temp_c !== undefined ? inputs.ambient_temp_c + 25 : 45;
      const thermalDerate = Math.max(0.5, 1 - 0.004 * Math.max(0, cellTempC - 25));
      const estSolarW = inputs.solar_area_m2 * 1000 * 0.20 * thermalDerate * 0.85;
      metrics.est_solar_harvest_w = round(estSolarW, 1);
      derivedNotes.push(`Thermal-derated solar harvest (~${round(cellTempC, 0)}°C cell): ~${metrics.est_solar_harvest_w} W continuous`);
    }
    if (inputs.endurance_hours > 0 && (inputs.battery_wh > 0 || metrics.est_solar_harvest_w > 0)) {
      const usableBattWh = (inputs.battery_wh || 0) * 0.8;
      const totalWh = usableBattWh + (metrics.est_solar_harvest_w || 0) * inputs.endurance_hours;
      const avgPowerW = totalWh / inputs.endurance_hours;
      metrics.avg_available_power_w = round(avgPowerW, 1);
      if (inputs.total_mass_kg > 0) {
        metrics.available_w_per_kg = round(avgPowerW / inputs.total_mass_kg, 1);
        derivedNotes.push(`Average power budget over ${inputs.endurance_hours}h: ${metrics.avg_available_power_w} W (${metrics.available_w_per_kg} W/kg)`);
      } else {
        derivedNotes.push(`Average power budget over ${inputs.endurance_hours}h: ${metrics.avg_available_power_w} W`);
      }
    }

    return { metrics, derivedNotes };
  },
  thresholds: [
    {
      id: 'carnot-violation',
      label: 'Thermodynamic Carnot Violation',
      severity: 'DISQUALIFIER',
      penalty: 5,
      ruleText: 'If claimed_efficiency_pct > carnot_max_efficiency_pct, DISQUALIFIER (violates Second Law of Thermodynamics).',
      applicable: (m, i) => i.claimed_efficiency_pct !== undefined && m.carnot_max_efficiency_pct !== undefined,
      check: (m, i) => i.claimed_efficiency_pct > m.carnot_max_efficiency_pct,
      detail: (m, i) => `Claimed ${i.claimed_efficiency_pct}% efficiency exceeds physical Carnot ceiling of ${m.carnot_max_efficiency_pct}%.`,
    },
    {
      id: 'quantum-decoherence-collapse',
      label: 'Quantum Decoherence / Fidelity Collapse',
      severity: 'RED',
      penalty: 3,
      ruleText: 'If circuit_gates > max_coherent_gates or est_circuit_fidelity_pct < 50%, deduct 3.0 pts (output collapses to noise).',
      applicable: (m, i) => (m.max_coherent_gates !== undefined && i.circuit_gates !== undefined) || m.est_circuit_fidelity_pct !== undefined,
      check: (m, i) =>
        (m.max_coherent_gates > 0 && i.circuit_gates > m.max_coherent_gates) ||
        (m.est_circuit_fidelity_pct !== undefined && m.est_circuit_fidelity_pct < 50),
      detail: (m) => `Circuit exceeds coherence/fidelity budget (est. fidelity ${m.est_circuit_fidelity_pct ?? 'low'}%, max coherent gates ${m.max_coherent_gates ?? 'N/A'}).`,
    },
    {
      id: 'unsafe-fos',
      label: 'Insufficient Structural Safety Factor',
      severity: 'DISQUALIFIER',
      penalty: 4,
      ruleText: 'If factor_of_safety < 1.25, DISQUALIFIER (catastrophic yield/failure margin).',
      applicable: (m) => m.factor_of_safety !== undefined,
      check: (m) => m.factor_of_safety < 1.25,
      detail: (m) => `Factor of safety is ${m.factor_of_safety}x (<1.25x); unacceptable margin under peak load.`,
    },
    {
      id: 'low-snr-floor',
      label: 'Weak Signal-to-Noise Floor',
      severity: 'RED',
      penalty: 2,
      ruleText: 'If snr_db < 10 dB, deduct 2.0 pts (measurement buried in noise without averaging/filtering).',
      applicable: (m) => m.snr_db !== undefined,
      check: (m) => m.snr_db < 10,
      detail: (m) => `SNR of ${m.snr_db} dB is below 10 dB; high false-positive / false-negative risk.`,
    },
    {
      id: 'lipo-thermal-cutoff',
      label: 'LiPo / Li-Ion Thermal Charge Cutoff (>=45°C Ambient)',
      severity: 'DISQUALIFIER',
      penalty: 4,
      ruleText: 'If ambient_temp_c >= 45 and lipo_chemistry == true, DISQUALIFIER (exceeds safe 45°C LiPo charge cutoff).',
      applicable: (_m, i) => i.ambient_temp_c !== undefined && i.lipo_chemistry === true,
      check: (_m, i) => i.ambient_temp_c >= 45,
      detail: (_m, i) => `Ambient ${i.ambient_temp_c}°C exceeds the 45°C safe LiPo/Li-ion charging cutoff; onboard solar charging trips BMS shutdown or thermal runaway.`,
    },
    {
      id: 'unrealistic-payload-fraction',
      label: 'Unrealistic UAV Payload Mass Fraction (>35%)',
      severity: 'RED',
      penalty: 3,
      ruleText: 'If payload_mass_fraction_pct > 35%, deduct 3.0 pts (insufficient mass budget for airframe, motors, solar wings, and avionics).',
      applicable: (m) => m.payload_mass_fraction_pct !== undefined,
      check: (m) => m.payload_mass_fraction_pct > 35,
      detail: (m) => `Payload fraction is ${m.payload_mass_fraction_pct}% (>35% ceiling), starving airframe, propulsion, and thermal-management mass.`,
    },
    {
      id: 'power-budget-deficit',
      label: 'Insufficient Specific Power Budget (<25 W/kg)',
      severity: 'RED',
      penalty: 3,
      ruleText: 'If available_w_per_kg < 25 W/kg, deduct 3.0 pts (cannot sustain realistic cruise or VTOL lift).',
      applicable: (m) => m.available_w_per_kg !== undefined,
      check: (m) => m.available_w_per_kg < 25,
      detail: (m) => `Average power budget is only ${m.avg_available_power_w} W (${m.available_w_per_kg} W/kg), well below sustained cruise (>=25-40 W/kg) or VTOL hover (>=120 W/kg) physics.`,
    },
  ],
  blindSpots: [
    'Verify SI unit consistency across every term and check boundary conditions at 0 and infinity [VERIFY]',
    'Check thermal drift, cryogenic heat load, parasitic capacitance, and calibration traceability [VERIFY]',
    'Separate ideal textbook assumptions from real-world sensor noise, readout error, and manufacturing tolerances',
  ],
};

export const clinicalMedicinePack = {
  id: 'clinical-medicine',
  version: '1.0.0',
  name: 'Clinical Medicine, Labs & Risk Literacy Gate',
  category: 'high-stakes',
  tagline: 'Absolute vs. Relative Risk (ARR/RRR), NNT math, acute red-flag ER escalator, and clinical lab checks.',
  summary:
    'Deterministic medical risk-literacy and safety gate. Never replaces a licensed physician; blocks AI from hyping misleading relative-risk stats or brushing off acute clinical red flags.',
  keywords: [
    'medicine',
    'clinical',
    'patient',
    'diagnosis',
    'treatment',
    'nnt',
    'relative risk',
    'absolute risk',
    'egfr',
    'hba1c',
    'apob',
    'drug interaction',
    'dosage',
    'symptom',
    'trial',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Evidence-Based Physician (Safety First)',
    verifier: 'Clinical Biostatistician',
    skeptic: 'Diagnostic Safety & Pharmacovigilance Reviewer',
  },
  inputs: [
    { key: 'baseline_risk_pct', label: 'Control / baseline event risk (%)', type: 'number', critical: false, hint: 'e.g. 0.4' },
    { key: 'treated_risk_pct', label: 'Treated group event risk (%)', type: 'number', critical: false, hint: 'e.g. 0.2' },
    { key: 'egfr', label: 'Kidney eGFR (mL/min/1.73m2)', type: 'number', critical: false, hint: 'e.g. 42' },
    { key: 'hba1c', label: 'HbA1c (%)', type: 'number', critical: false, hint: 'e.g. 6.8' },
    { key: 'apob', label: 'ApoB (mg/dL)', type: 'number', critical: false, hint: 'e.g. 125' },
    { key: 'acute_red_flag_symptoms', label: 'Acute red-flag symptoms (chest pain, dyspnea, neuro deficit, syncope)?', type: 'boolean', defaultValue: false },
    { key: 'unverified_drug_interaction', label: 'Multiple active meds with unverified interaction?', type: 'boolean', defaultValue: false },
  ],
  calculate(inputs) {
    const metrics = {};
    const derivedNotes = [];

    if (inputs.baseline_risk_pct > 0 && inputs.treated_risk_pct !== undefined && inputs.treated_risk_pct >= 0) {
      const arr = inputs.baseline_risk_pct - inputs.treated_risk_pct;
      const rrr = (arr / inputs.baseline_risk_pct) * 100;
      metrics.absolute_risk_reduction_pct = round(arr, 3);
      metrics.relative_risk_reduction_pct = round(rrr, 1);
      if (arr > 0) {
        metrics.nnt = Math.round(100 / arr);
        derivedNotes.push(`ARR=${metrics.absolute_risk_reduction_pct}% | RRR=${metrics.relative_risk_reduction_pct}% | NNT=${metrics.nnt} patients treated to prevent 1 event`);
      }
    }
    if (inputs.egfr > 0) metrics.egfr = round(inputs.egfr, 1);
    if (inputs.hba1c > 0) metrics.hba1c = round(inputs.hba1c, 2);
    if (inputs.apob > 0) metrics.apob = round(inputs.apob, 0);

    return { metrics, derivedNotes };
  },
  thresholds: [
    {
      id: 'acute-er-escalator',
      label: 'Acute Clinical Red Flag (Seek Immediate Care)',
      severity: 'DISQUALIFIER',
      penalty: 6,
      ruleText: 'If acute_red_flag_symptoms == true, DISQUALIFIER (stop AI analysis and seek urgent licensed medical evaluation).',
      applicable: (_m, i, p) => i.acute_red_flag_symptoms === true || p.has('acute_red_flag_symptoms'),
      check: (_m, i) => i.acute_red_flag_symptoms === true,
      detail: () => 'Acute red-flag symptoms present: do not rely on AI; seek urgent emergency or licensed physician care immediately.',
    },
    {
      id: 'relative-risk-hype',
      label: 'Relative vs. Absolute Risk Hype Trap',
      severity: 'RED',
      penalty: 2.5,
      ruleText: 'If relative_risk_reduction_pct >= 30% while absolute_risk_reduction_pct < 1.0% (NNT > 100), deduct 2.5 pts.',
      applicable: (m) => m.relative_risk_reduction_pct !== undefined && m.absolute_risk_reduction_pct !== undefined,
      check: (m) => m.relative_risk_reduction_pct >= 30 && m.absolute_risk_reduction_pct > 0 && m.absolute_risk_reduction_pct < 1.0,
      detail: (m) => `Headline ${m.relative_risk_reduction_pct}% relative reduction is only ${m.absolute_risk_reduction_pct}% absolute benefit (NNT=${m.nnt}). Weigh against side effects and cost.`,
    },
    {
      id: 'renal-dosing-alert',
      label: 'Renal Function (eGFR < 45) Dosing Alert',
      severity: 'RED',
      penalty: 3,
      ruleText: 'If egfr < 45, deduct 3.0 pts (requires physician/nephrologist renal dose review).',
      applicable: (m) => m.egfr !== undefined,
      check: (m) => m.egfr < 45,
      detail: (m) => `eGFR of ${m.egfr} requires physician renal dosing review for contraindicated drugs and contrast agents.`,
    },
    {
      id: 'drug-interaction-gap',
      label: 'Unverified Drug-Drug Interaction',
      severity: 'RED',
      penalty: 2.5,
      ruleText: 'If unverified_drug_interaction == true, deduct 2.5 pts (verify with pharmacist/physician before combining).',
      applicable: (_m, i, p) => i.unverified_drug_interaction === true || p.has('unverified_drug_interaction'),
      check: (_m, i) => i.unverified_drug_interaction === true,
      detail: () => 'Unverified polypharmacy interaction: confirm CYP450 / QT / renal interaction profile with a pharmacist or clinician.',
    },
    {
      id: 'metabolic-marker-flag',
      label: 'Elevated Metabolic / Lipid Marker',
      severity: 'YELLOW',
      penalty: 1.5,
      ruleText: 'If hba1c >= 6.5% or apob >= 110 mg/dL, deduct 1.5 pts (discuss targeted intervention with physician).',
      applicable: (m) => m.hba1c !== undefined || m.apob !== undefined,
      check: (m) => (m.hba1c !== undefined && m.hba1c >= 6.5) || (m.apob !== undefined && m.apob >= 110),
      detail: (m) => `Elevated marker (HbA1c=${m.hba1c ?? 'N/A'}%, ApoB=${m.apob ?? 'N/A'} mg/dL): confirm repeat lab and clinician management plan.`,
    },
  ],
  blindSpots: [
    'Educational decision support only, never a medical diagnosis: confirm every decision with a licensed physician',
    'Ask for Number Needed to Harm (NNH) alongside NNT and check patient-specific comorbidities & contraindications [VERIFY]',
    'Check whether trial population age, ethnicity, and baseline risk actually match this patient [VERIFY]',
  ],
};

export const industrialCapexQaPack = {
  id: 'industrial-capex-qa',
  version: '1.0.0',
  name: 'Industrial CapEx, Pharma QA & Manufacturing Audit',
  category: 'high-stakes',
  tagline: 'Equipment payback, 5-year AMC/spares lifecycle cost, downtime burn, and GMP / 21 CFR / FAT-SAT gates.',
  summary:
    'Deterministic engineering procurement audit for factory machinery, pharma QA instruments, CNC lines, and regulated manufacturing CapEx.',
  keywords: [
    'capex',
    'cnc',
    'machine',
    'pharma',
    'gmp',
    '21 cfr',
    'urs',
    'fat',
    'sat',
    'iq',
    'oq',
    'oee',
    'downtime',
    'amc',
    'spares',
    'factory',
    'manufacturing',
    'leak detector',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Plant Engineering & Manufacturing Director',
    verifier: 'Pharma QA / GMP Validation Lead',
    skeptic: 'Industrial CapEx & Lifecycle Cost Auditor',
  },
  inputs: [
    { key: 'capex_price', label: 'Total landed CapEx equipment price', type: 'number', critical: true, hint: 'e.g. 4500000' },
    { key: 'annual_amc_spares', label: 'Annual AMC, calibration & spares burn', type: 'number', defaultValue: 0 },
    { key: 'monthly_savings_or_margin', label: 'Verified monthly margin gain or scrap/labor savings', type: 'number', critical: false, hint: 'e.g. 180000' },
    { key: 'unplanned_downtime_hrs_yr', label: 'Expected unplanned downtime (hours/year)', type: 'number', defaultValue: 0 },
    { key: 'downtime_cost_per_hr', label: 'Line downtime cost per hour', type: 'number', defaultValue: 0 },
    { key: 'missing_gmp_or_21cfr', label: 'Regulated pharma use with missing 21 CFR Part 11 / GMP compliance?', type: 'boolean', defaultValue: false },
    { key: 'missing_fat_sat_iq_oq', label: 'Missing written FAT/SAT/IQ/OQ pass criteria?', type: 'boolean', defaultValue: false },
    { key: 'single_source_spares', label: 'Proprietary single-source spares / service lock-in?', type: 'boolean', defaultValue: false },
    { key: 'currency', label: 'Currency code', type: 'string', defaultValue: 'INR' },
  ],
  calculate(inputs) {
    const metrics = { currency: inputs.currency || 'INR' };
    const derivedNotes = [];

    if (inputs.capex_price > 0) {
      const fiveYrAmc = (inputs.annual_amc_spares || 0) * 5;
      metrics.five_yr_tco = round(inputs.capex_price + fiveYrAmc, 0);
      metrics.amc_5yr_share_pct = round((fiveYrAmc / inputs.capex_price) * 100, 1);
      if (inputs.monthly_savings_or_margin > 0) {
        const netMonthly = inputs.monthly_savings_or_margin - (inputs.annual_amc_spares || 0) / 12;
        metrics.payback_months = netMonthly > 0 ? round(inputs.capex_price / netMonthly, 1) : 999;
        derivedNotes.push(`Net payback: ${metrics.payback_months} months | 5-yr TCO: ${metrics.five_yr_tco}`);
      }
    }
    if (inputs.unplanned_downtime_hrs_yr > 0 && inputs.downtime_cost_per_hr > 0) {
      metrics.annual_downtime_loss = round(inputs.unplanned_downtime_hrs_yr * inputs.downtime_cost_per_hr, 0);
      derivedNotes.push(`Annual downtime burn: ${metrics.annual_downtime_loss}`);
    }

    return { metrics, derivedNotes };
  },
  thresholds: [
    {
      id: 'missing-gmp-compliance',
      label: 'Missing GMP / 21 CFR Part 11 Compliance',
      severity: 'DISQUALIFIER',
      penalty: 5,
      ruleText: 'If missing_gmp_or_21cfr == true, DISQUALIFIER (fails pharma regulatory audit).',
      applicable: (_m, i, p) => i.missing_gmp_or_21cfr === true || p.has('missing_gmp_or_21cfr'),
      check: (_m, i) => i.missing_gmp_or_21cfr === true,
      detail: () => 'Missing 21 CFR Part 11 audit trail / GMP compliance: automatic regulatory audit blocker.',
    },
    {
      id: 'slow-capex-payback',
      label: 'Payback Exceeds 36 Months',
      severity: 'RED',
      penalty: 2.5,
      ruleText: 'If payback_months > 36, deduct 2.5 pts (capital tied up too long for factory utilization risk).',
      applicable: (m) => m.payback_months !== undefined,
      check: (m) => m.payback_months > 36,
      detail: (m) => `Net payback of ${m.payback_months} months exceeds 36-month CapEx hurdle.`,
    },
    {
      id: 'amc-spares-bleed',
      label: 'Heavy 5-Year AMC & Spares Bleed',
      severity: 'RED',
      penalty: 2,
      ruleText: 'If amc_5yr_share_pct > 35%, deduct 2.0 pts (vendor makes margin on aftermarket lock-in).',
      applicable: (m, _i, p) => m.amc_5yr_share_pct !== undefined && (m.amc_5yr_share_pct > 0 || p.has('annual_amc_spares')),
      check: (m) => m.amc_5yr_share_pct > 35,
      detail: (m) => `5-year AMC and spares equal ${m.amc_5yr_share_pct}% of CapEx price; cap AMC escalation in writing.`,
    },
    {
      id: 'missing-qualification',
      label: 'Missing FAT/SAT/IQ/OQ Acceptance Criteria',
      severity: 'RED',
      penalty: 2,
      ruleText: 'If missing_fat_sat_iq_oq == true, deduct 2.0 pts (tie final payment milestone to passed SAT/OQ).',
      applicable: (_m, i, p) => i.missing_fat_sat_iq_oq === true || p.has('missing_fat_sat_iq_oq'),
      check: (_m, i) => i.missing_fat_sat_iq_oq === true,
      detail: () => 'No written FAT/SAT/IQ/OQ pass gates; vendor can ship out-of-spec hardware with payment already collected.',
    },
    {
      id: 'single-source-lockin',
      label: 'Single-Source Spares & Local Service Risk',
      severity: 'YELLOW',
      penalty: 1.5,
      ruleText: 'If single_source_spares == true, deduct 1.5 pts (verify local engineer SLA and stocked critical spares).',
      applicable: (_m, i, p) => i.single_source_spares === true || p.has('single_source_spares'),
      check: (_m, i) => i.single_source_spares === true,
      detail: () => 'Single-source proprietary spares: lock 48-hour local service SLA and critical spares kit before PO.',
    },
  ],
  blindSpots: [
    'Verify actual factory shift utilization (not optimistic 100% nameplate throughput) before trusting ROI [VERIFY]',
    'Check local service engineer headcount, customs lead time on critical spares, and traceable calibration certificates [VERIFY]',
    'Tie the final 20% payment milestone strictly to passed SAT/OQ on real production samples',
  ],
};

export const scientificRigorPack = {
  id: 'scientific-rigor',
  version: '1.0.0',
  name: 'Scientific Paper, Trial & Statistics Audit',
  category: 'high-stakes',
  tagline: 'Sample size power, Bonferroni p-hacking check, effect size vs. noise, and conflict-of-interest audit.',
  summary:
    'Deterministic statistical and methodological reality check for papers, clinical trials, A/B experiments, and bold scientific claims.',
  keywords: [
    'p-value',
    'p value',
    'sample size',
    'clinical trial',
    'study',
    'paper',
    'statistics',
    'bonferroni',
    'p-hacking',
    'replication',
    'effect size',
    'confidence interval',
    'ab test',
    'preprint',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Principal Investigator',
    verifier: 'Applied Statistician & Methodologist',
    skeptic: 'Replication & Bias Peer Reviewer',
  },
  inputs: [
    { key: 'sample_size_n', label: 'Total sample size (n)', type: 'number', critical: true, hint: 'e.g. 24' },
    { key: 'reported_p_value', label: 'Reported p-value', type: 'number', critical: false, hint: 'e.g. 0.04' },
    { key: 'hypotheses_tested', label: 'Number of endpoints / hypotheses tested', type: 'number', defaultValue: 1 },
    { key: 'industry_funded_conflict', label: 'Sponsor/commercial conflict of interest present?', type: 'boolean', defaultValue: false },
    { key: 'not_preregistered', label: 'Study or primary endpoint not pre-registered?', type: 'boolean', defaultValue: false },
    { key: 'zero_replication', label: 'No independent replication yet?', type: 'boolean', defaultValue: false },
  ],
  calculate(inputs) {
    const metrics = {};
    const derivedNotes = [];

    if (inputs.sample_size_n > 0) metrics.sample_size_n = Math.round(inputs.sample_size_n);
    const k = Math.max(1, Math.round(inputs.hypotheses_tested || 1));
    metrics.hypotheses_tested = k;
    metrics.bonferroni_alpha = round(0.05 / k, 5);
    if (inputs.reported_p_value > 0) {
      metrics.reported_p_value = inputs.reported_p_value;
      metrics.fails_multiple_testing = inputs.reported_p_value > metrics.bonferroni_alpha;
      derivedNotes.push(
        `Adjusted Bonferroni alpha=${metrics.bonferroni_alpha} (${k} tests) vs reported p=${inputs.reported_p_value}`
      );
    }

    return { metrics, derivedNotes };
  },
  thresholds: [
    {
      id: 'multiple-testing-phacking',
      label: 'Multiple-Comparisons / p-Hacking Trap',
      severity: 'RED',
      penalty: 3,
      ruleText: 'If reported_p_value > (0.05 / hypotheses_tested), deduct 3.0 pts (significance collapses after multiple-testing correction).',
      applicable: (m) => m.reported_p_value !== undefined,
      check: (m) => m.fails_multiple_testing === true,
      detail: (m) => `Reported p=${m.reported_p_value} fails Bonferroni alpha=${m.bonferroni_alpha} across ${m.hypotheses_tested} tested endpoints.`,
    },
    {
      id: 'underpowered-sample',
      label: 'Severely Underpowered Sample (n < 30)',
      severity: 'RED',
      penalty: 2.5,
      ruleText: 'If sample_size_n < 30, deduct 2.5 pts (high false-positive rate and inflated effect sizes).',
      applicable: (m) => m.sample_size_n !== undefined,
      check: (m) => m.sample_size_n > 0 && m.sample_size_n < 30,
      detail: (m) => `Sample size n=${m.sample_size_n} is severely underpowered for generalizable conclusions.`,
    },
    {
      id: 'sponsor-conflict',
      label: 'Commercial / Sponsor Conflict of Interest',
      severity: 'RED',
      penalty: 2,
      ruleText: 'If industry_funded_conflict == true, deduct 2.0 pts (demand raw data and independent replication).',
      applicable: (_m, i, p) => i.industry_funded_conflict === true || p.has('industry_funded_conflict'),
      check: (_m, i) => i.industry_funded_conflict === true,
      detail: () => 'Commercial funding conflict present; inspect raw data, dropout handling, and excluded outliers.',
    },
    {
      id: 'unregistered-endpoints',
      label: 'Not Pre-Registered / Unreplicated',
      severity: 'YELLOW',
      penalty: 1.5,
      ruleText: 'If not_preregistered or zero_replication, deduct 1.5 pts (treat as exploratory hypothesis, not settled fact).',
      applicable: (_m, i, p) => i.not_preregistered === true || i.zero_replication === true || p.has('not_preregistered') || p.has('zero_replication'),
      check: (_m, i) => i.not_preregistered === true || i.zero_replication === true,
      detail: () => 'Lack of pre-registration or independent replication means this is exploratory signal, not settled truth.',
    },
  ],
  blindSpots: [
    'Check effect size and 95% confidence interval width, not just p < 0.05 [VERIFY]',
    'Inspect attrition/dropouts, intention-to-treat vs per-protocol switching, and control-arm quality [VERIFY]',
    'Check whether surrogate biomarkers were substituted for hard real-world outcomes',
  ],
};

export const legalContractsPack = {
  id: 'legal-contracts',
  version: '1.0.0',
  name: 'Legal Contracts, Liability & Cap-Table Audit',
  category: 'high-stakes',
  tagline: 'Uncapped liability disqualifiers, IP assignment traps, liquidation preference waterfalls, and payment float.',
  summary:
    'Deterministic commercial contract and term-sheet risk check (not legal advice; prepares exact redlines for counsel).',
  keywords: [
    'msa',
    'contract',
    'indemnity',
    'liability cap',
    'ip assignment',
    'non-compete',
    'term sheet',
    'liquidation preference',
    'participating preferred',
    'cap table',
    'nda',
    'sow',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Commercial Deal Counsel',
    verifier: 'Risk & Cap-Table Modeler',
    skeptic: 'Adversarial Litigation & Downside Reviewer',
  },
  inputs: [
    { key: 'contract_value', label: 'Total annual contract value', type: 'number', critical: false, hint: 'e.g. 100000' },
    { key: 'liability_cap_amount', label: 'Contracted liability cap amount', type: 'number', critical: false, hint: 'e.g. 500000' },
    { key: 'uncapped_liability_or_indemnity', label: 'Uncapped liability or broad uncapped indemnity?', type: 'boolean', defaultValue: false },
    { key: 'broad_ip_assignment_trap', label: 'Assigns pre-existing background IP or broad non-compete?', type: 'boolean', defaultValue: false },
    { key: 'invested_capital', label: 'Investor capital raised (term sheet)', type: 'number', critical: false, hint: 'e.g. 5000000' },
    { key: 'liq_pref_multiple', label: 'Liquidation preference multiple (e.g. 1, 2, 3)', type: 'number', defaultValue: 1 },
    { key: 'participating_preferred', label: 'Participating preferred (double-dip)?', type: 'boolean', defaultValue: false },
    { key: 'exit_valuation', label: 'Modeled exit valuation', type: 'number', critical: false, hint: 'e.g. 12000000' },
    { key: 'payment_terms_days', label: 'Payment terms (Net days)', type: 'number', defaultValue: 30 },
  ],
  calculate(inputs) {
    const metrics = {};
    const derivedNotes = [];

    if (inputs.contract_value > 0 && inputs.liability_cap_amount > 0) {
      metrics.liability_to_value_multiple = round(inputs.liability_cap_amount / inputs.contract_value, 2);
      derivedNotes.push(`Liability cap = ${metrics.liability_to_value_multiple}x annual contract value`);
    }
    if (inputs.invested_capital > 0 && inputs.exit_valuation > 0) {
      const pref = inputs.invested_capital * (inputs.liq_pref_multiple || 1);
      const remaining = Math.max(0, inputs.exit_valuation - pref);
      metrics.pref_overhang = round(pref, 0);
      metrics.common_pool_remaining = round(remaining, 0);
      metrics.common_share_of_exit_pct = round((remaining / inputs.exit_valuation) * 100, 1);
      derivedNotes.push(`Preference overhang: ${metrics.pref_overhang} | Common pool left: ${metrics.common_share_of_exit_pct}% of exit`);
    }
    if (inputs.payment_terms_days > 0) metrics.payment_terms_days = inputs.payment_terms_days;

    return { metrics, derivedNotes };
  },
  thresholds: [
    {
      id: 'uncapped-liability',
      label: 'Uncapped Liability / Indemnity Disqualifier',
      severity: 'DISQUALIFIER',
      penalty: 5,
      ruleText: 'If uncapped_liability_or_indemnity == true, DISQUALIFIER (existential company-ending exposure).',
      applicable: (_m, i, p) => i.uncapped_liability_or_indemnity === true || p.has('uncapped_liability_or_indemnity'),
      check: (_m, i) => i.uncapped_liability_or_indemnity === true,
      detail: () => 'Uncapped liability or broad indemnity puts the entire company balance sheet at risk for one contract.',
    },
    {
      id: 'ip-assignment-trap',
      label: 'Background IP / Non-Compete Trap',
      severity: 'RED',
      penalty: 3,
      ruleText: 'If broad_ip_assignment_trap == true, deduct 3.0 pts (carve out pre-existing tools & generic know-how).',
      applicable: (_m, i, p) => i.broad_ip_assignment_trap === true || p.has('broad_ip_assignment_trap'),
      check: (_m, i) => i.broad_ip_assignment_trap === true,
      detail: () => 'Broad IP assignment or non-compete risks handing away reusable core code or blocking future clients.',
    },
    {
      id: 'predatory-liq-pref',
      label: 'Predatory Liquidation Preference (>1x or Participating)',
      severity: 'RED',
      penalty: 3,
      ruleText: 'If liq_pref_multiple > 1 or participating_preferred == true, deduct 3.0 pts (erodes founder/employee outcomes).',
      applicable: (_m, i, p) => i.liq_pref_multiple > 1 || i.participating_preferred === true || p.has('liq_pref_multiple') || p.has('participating_preferred'),
      check: (_m, i) => i.liq_pref_multiple > 1 || i.participating_preferred === true,
      detail: (m, i) => `${i.liq_pref_multiple}x ${i.participating_preferred ? 'participating ' : ''}preference severely compresses common shareholder payout (${m.common_share_of_exit_pct ?? 'reduced'}% left).`,
    },
    {
      id: 'heavy-liability-multiple',
      label: 'Liability Cap > 2x Annual Fees',
      severity: 'RED',
      penalty: 2,
      ruleText: 'If liability_to_value_multiple > 2, deduct 2.0 pts (standard cap is 12 months fees paid).',
      applicable: (m) => m.liability_to_value_multiple !== undefined,
      check: (m) => m.liability_to_value_multiple > 2,
      detail: (m) => `Liability cap is ${m.liability_to_value_multiple}x contract value; negotiate down to 12 months fees.`,
    },
    {
      id: 'long-payment-float',
      label: 'Excessive Payment Float (>Net-60)',
      severity: 'YELLOW',
      penalty: 1.5,
      ruleText: 'If payment_terms_days > 60, deduct 1.5 pts (financing client working capital for free).',
      applicable: (_m, _i, p) => p.has('payment_terms_days'),
      check: (m) => m.payment_terms_days > 60,
      detail: (m) => `Net-${m.payment_terms_days} payment terms create cashflow drag; push for Net-30 or upfront milestone.`,
    },
  ],
  blindSpots: [
    'Not legal advice: hand these exact redlines to qualified local counsel before signing',
    'Check unilateral termination-for-convenience, governing law venue, and auto-renewal notice traps [VERIFY]',
    'Ensure consequential/indirect damages are mutually excluded',
  ],
};

export const securityArchitecturePack = {
  id: 'security-architecture',
  version: '1.0.0',
  name: 'Security, Cloud & Systems Reliability Audit',
  category: 'high-stakes',
  tagline: 'Exact SLA downtime budgets vs. RTO/RPO, single-point-of-failure flags, auth/secret gates, and egress spikes.',
  summary:
    'Deterministic reliability, security, and cloud cost audit catching impossible SLAs, secret leaks, untested backups, and hidden egress cliffs before production.',
  keywords: [
    'sla',
    'rto',
    'rpo',
    'uptime',
    '99.9',
    '99.99',
    'outage',
    'backup',
    'failover',
    'spof',
    'cybersecurity',
    'cloud architecture',
    'egress',
    'auth',
    'incident',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Principal SRE & Systems Architect',
    verifier: 'AppSec & Threat Modeling Engineer',
    skeptic: 'Chaos & Cloud FinOps Auditor',
  },
  inputs: [
    { key: 'sla_pct', label: 'Promised uptime SLA (%)', type: 'number', critical: false, hint: 'e.g. 99.99' },
    { key: 'rto_minutes', label: 'Realistic recovery time objective (minutes)', type: 'number', critical: false, hint: 'e.g. 45' },
    { key: 'monthly_egress_gb', label: 'Monthly cloud egress (GB)', type: 'number', defaultValue: 0 },
    { key: 'egress_price_per_gb', label: 'Egress price per GB (USD)', type: 'number', defaultValue: 0.09 },
    { key: 'exposed_secrets_or_no_auth', label: 'Exposed secrets, public DB, or missing authz check?', type: 'boolean', defaultValue: false },
    { key: 'single_point_of_failure', label: 'Single point of failure on critical path?', type: 'boolean', defaultValue: false },
    { key: 'no_tested_backup_restore', label: 'Backups never restore-tested in last 90 days?', type: 'boolean', defaultValue: false },
  ],
  calculate(inputs) {
    const metrics = {};
    const derivedNotes = [];

    if (inputs.sla_pct > 0 && inputs.sla_pct < 100) {
      const allowedYr = (1 - inputs.sla_pct / 100) * 525600;
      metrics.allowed_downtime_mins_yr = round(allowedYr, 1);
      metrics.allowed_downtime_mins_mo = round(allowedYr / 12, 1);
      derivedNotes.push(
        `${inputs.sla_pct}% SLA allows only ${metrics.allowed_downtime_mins_mo} min/mo (${metrics.allowed_downtime_mins_yr} min/yr) total downtime`
      );
    }
    if (inputs.rto_minutes > 0) metrics.rto_minutes = round(inputs.rto_minutes, 1);
    if (inputs.monthly_egress_gb > 0) {
      metrics.annual_egress_usd = round(inputs.monthly_egress_gb * (inputs.egress_price_per_gb || 0.09) * 12, 0);
      derivedNotes.push(`Annual cloud egress burn: $${metrics.annual_egress_usd}/yr`);
    }

    return { metrics, derivedNotes };
  },
  thresholds: [
    {
      id: 'exposed-auth-secret',
      label: 'Exposed Secret / Missing AuthZ Disqualifier',
      severity: 'DISQUALIFIER',
      penalty: 6,
      ruleText: 'If exposed_secrets_or_no_auth == true, DISQUALIFIER (ship-stopper critical vulnerability).',
      applicable: (_m, i, p) => i.exposed_secrets_or_no_auth === true || p.has('exposed_secrets_or_no_auth'),
      check: (_m, i) => i.exposed_secrets_or_no_auth === true,
      detail: () => 'Critical exposure: rotate secrets and lock server-side authorization before any deployment.',
    },
    {
      id: 'sla-rto-impossible',
      label: 'RTO Exceeds Monthly SLA Downtime Budget',
      severity: 'RED',
      penalty: 3,
      ruleText: 'If rto_minutes > allowed_downtime_mins_mo, deduct 3.0 pts (1 incident breaks the promised SLA).',
      applicable: (m) => m.rto_minutes !== undefined && m.allowed_downtime_mins_mo !== undefined,
      check: (m) => m.rto_minutes > 0 && m.allowed_downtime_mins_mo > 0 && m.rto_minutes > m.allowed_downtime_mins_mo,
      detail: (m) => `One outage (${m.rto_minutes} min RTO) blows the entire ${m.allowed_downtime_mins_mo} min/mo SLA budget.`,
    },
    {
      id: 'single-point-of-failure',
      label: 'Single Point of Failure (SPOF)',
      severity: 'RED',
      penalty: 2.5,
      ruleText: 'If single_point_of_failure == true, deduct 2.5 pts (add redundancy or lower SLA commitment).',
      applicable: (_m, i, p) => i.single_point_of_failure === true || p.has('single_point_of_failure'),
      check: (_m, i) => i.single_point_of_failure === true,
      detail: () => 'Critical path has a single point of failure; multi-AZ failover or graceful degradation is missing.',
    },
    {
      id: 'untested-backups',
      label: 'Untested Backup Restore',
      severity: 'RED',
      penalty: 2,
      ruleText: 'If no_tested_backup_restore == true, deduct 2.0 pts (an untested backup is not a backup).',
      applicable: (_m, i, p) => i.no_tested_backup_restore === true || p.has('no_tested_backup_restore'),
      check: (_m, i) => i.no_tested_backup_restore === true,
      detail: () => 'No verified restore drill in the last 90 days; treat RPO/RTO claims as unverified until restored.',
    },
  ],
  blindSpots: [
    'Verify blast radius of shared credentials, webhook retries, and rate-limiting under 10x traffic spikes [VERIFY]',
    'Check dependency health: DNS, auth provider, payment gateway, and region failover order [VERIFY]',
    'Ensure audit logs and alert paging fire BEFORE customers report the outage',
  ],
};

export const emergencyCrisisPack = {
  id: 'emergency-crisis',
  version: '1.0.0',
  name: 'Emergency, Outdoor Rescue & Voice Crisis Triage',
  category: 'high-stakes',
  tagline: 'Flight-Director / Apple Watch voice triage: wind-chill hypothermia math, 112/1414/911 dispatch script, zero chatter.',
  summary:
    'Zero-preamble, spoken-cadence emergency triage for ski/snow injuries, backcountry trauma, medical distress, or acute safety crises. Computes wind-chill exposure, surfaces exact emergency rescue numbers, and emits <=12-word spoken actions.',
  keywords: [
    'emergency',
    'skiing injury',
    'ski injury',
    'snow',
    'hypothermia',
    'avalanche',
    'mountain rescue',
    'rega',
    '112',
    '911',
    'bleeding',
    'fracture',
    'lost in snow',
    'voice mode',
    'sos',
    'stranded',
  ],
  maxOutputWords: 140,
  archetypes: {
    optimizer: 'Alpine Mountain Rescue Flight Director',
    verifier: 'Wilderness First-Responder Triage Lead',
    skeptic: 'Hypothermia & Battery-Life Safety Officer',
  },
  inputs: [
    { key: 'temp_c', label: 'Ambient temperature (°C)', type: 'number', critical: false, hint: 'e.g. -6' },
    { key: 'wind_kmh', label: 'Wind speed (km/h)', type: 'number', defaultValue: 15 },
    { key: 'phone_battery_pct', label: 'Phone battery remaining (%)', type: 'number', critical: false, hint: 'e.g. 18' },
    { key: 'immobile_or_trauma', label: 'Immobile injury (knee/leg/back/head) or severe bleeding?', type: 'boolean', defaultValue: false },
    { key: 'wet_or_nightfall', label: 'Wet clothes or approaching darkness / nightfall?', type: 'boolean', defaultValue: false },
    { key: 'alone', label: 'Alone without immediate partner?', type: 'boolean', defaultValue: false },
    { key: 'region', label: 'Region (swiss-alps/europe/us/india)', type: 'string', defaultValue: 'europe' },
    { key: 'environment', label: 'Environment (alpine_snow/indoor_urban/outdoor_general)', type: 'enum', options: ['alpine_snow', 'indoor_urban', 'outdoor_general'], defaultValue: 'outdoor_general' },
  ],
  calculate(inputs) {
    const metrics = {};
    const derivedNotes = [];
    const region = String(inputs.region || 'europe').toLowerCase();
    const env = String(inputs.environment || 'outdoor_general').toLowerCase();

    const dispatch =
      region.includes('swiss') || region.includes('alps') || region.includes('zermatt')
        ? '1414 (Swiss Rega) or 112 (EU/Alpine Rescue)'
        : region.includes('india')
          ? '112 (India National Emergency) / 108 (Ambulance)'
          : region.includes('us') || region.includes('canada')
            ? env === 'alpine_snow'
              ? '911 (Emergency / Ski Patrol)'
              : '911 (Emergency Dispatch)'
            : env === 'alpine_snow'
              ? '112 (Global/EU Emergency) or local Ski Patrol'
              : '112 (Global/EU Emergency Dispatch)';
    metrics.emergency_dispatch = dispatch;
    metrics.region = region;
    metrics.environment = env;
    derivedNotes.push(`DISPATCH NOW: ${dispatch}`);

    if (inputs.temp_c !== undefined && inputs.temp_c <= 10) {
      const v = Math.max(5, inputs.wind_kmh || 15);
      const wc = 13.12 + 0.6215 * inputs.temp_c - 11.37 * Math.pow(v, 0.16) + 0.3965 * inputs.temp_c * Math.pow(v, 0.16);
      metrics.wind_chill_c = round(wc, 1);
      derivedNotes.push(`Wind-chill feels like ${metrics.wind_chill_c}°C (cold-injury clock active)`);
    }
    if (inputs.phone_battery_pct !== undefined) {
      metrics.phone_battery_pct = round(inputs.phone_battery_pct, 0);
    }

    return { metrics, derivedNotes };
  },
  thresholds: [
    {
      id: 'acute-trauma-dispatch',
      label: 'Immobile / Trauma Rescue Escalator',
      severity: 'DISQUALIFIER',
      penalty: 6,
      ruleText: 'If immobile_or_trauma == true, DISQUALIFIER (STOP movement immediately; call emergency rescue before doing anything else).',
      applicable: (_m, i, p) => i.immobile_or_trauma === true || p.has('immobile_or_trauma'),
      check: (_m, i) => i.immobile_or_trauma === true,
      detail: (m) =>
        m.environment === 'indoor_urban'
          ? `STOP moving. Call ${m.emergency_dispatch} right now, give your exact building/flat address, unlock the door if safe, and apply firm direct pressure to bleeding.`
          : `STOP moving. Call ${m.emergency_dispatch} right now, share GPS pin, and do not attempt to move or walk down.`,
    },
    {
      id: 'hypothermia-clock',
      label: 'Severe Cold / Hypothermia Exposure',
      severity: 'DISQUALIFIER',
      penalty: 5,
      ruleText: 'If wind_chill_c <= -10°C or (temp_c <= 2°C and wet_or_nightfall), DISQUALIFIER (immediate insulation off snow required).',
      applicable: (m, i) => m.wind_chill_c !== undefined || i.temp_c !== undefined,
      check: (m, i) =>
        (m.wind_chill_c !== undefined && m.wind_chill_c <= -10) ||
        (i.temp_c !== undefined && i.temp_c <= 2 && i.wet_or_nightfall === true),
      detail: (m) => `Hypothermia risk active (wind-chill ${m.wind_chill_c ?? 'freezing'}°C). Sit on pack/skis off snow, zip hood/gloves, shield from wind.`,
    },
    {
      id: 'critical-battery',
      label: 'Critical Emergency Phone Battery (<25%)',
      severity: 'RED',
      penalty: 3,
      ruleText: 'If phone_battery_pct < 25%, deduct 3.0 pts (send location/address SMS first, enable Low Power Mode).',
      applicable: (m) => m.phone_battery_pct !== undefined,
      check: (m) => m.phone_battery_pct < 25,
      detail: (m) =>
        m.environment === 'alpine_snow'
          ? `Battery at ${m.phone_battery_pct}% drops fast in cold. Send 1 GPS SMS to rescue/contact now, enable Low Power Mode, keep phone inside warm inner pocket.`
          : `Battery at ${m.phone_battery_pct}%. Call ${m.emergency_dispatch} and text your exact address/GPS pin first, then enable Low Power Mode.`,
    },
  ],
  blindSpots: [
    'VOICE CADENCE MANDATORY: Speak in <=12-word direct commands, zero empathy rambling, action #1 in first 3 seconds',
    'Cross skis in an X uphill of you (standard alpine rescue marker) and wear brightest outer layer',
    'Never replace emergency dispatch (112 / 1414 / 911); trigger SOS call and share live GPS coordinates immediately',
  ],
};

export const astrophysicsAerospacePack = {
  id: 'astrophysics-aerospace',
  version: '1.0.0',
  name: 'Astrophysics, Orbital & Aerospace Mechanics Audit',
  category: 'high-stakes',
  tagline: 'Tsiolkovsky delta-v rocket equation, orbital/escape velocity, Schwarzschild radius, and mass-fraction limits.',
  summary:
    'Deterministic orbital mechanics and astrophysics reality check catching impossible delta-v claims, broken propellant mass ratios, escape-velocity errors, and link-budget hallucinations.',
  keywords: [
    'astrophysics',
    'orbital',
    'orbit',
    'delta-v',
    'delta v',
    'rocket equation',
    'tsiolkovsky',
    'isp',
    'escape velocity',
    'schwarzschild',
    'black hole',
    'leo',
    'geo',
    'aerospace',
    'spacecraft',
    'satellite',
    'propellant',
    'uav',
    'vtol',
    'aerodynamics',
    'wing loading',
    'thrust-to-weight',
  ],
  maxOutputWords: 250,
  archetypes: {
    optimizer: 'Principal Astrodynamics & Mission Designer',
    verifier: 'Propulsion & Orbital Mechanics Engineer',
    skeptic: 'Mass-Margin & Link-Budget Flight Reviewer',
  },
  inputs: [
    { key: 'isp_s', label: 'Specific impulse Isp (seconds)', type: 'number', critical: false, hint: 'e.g. 330' },
    { key: 'wet_mass_kg', label: 'Initial wet mass m0 (kg)', type: 'number', critical: false, hint: 'e.g. 50000' },
    { key: 'dry_mass_kg', label: 'Final dry mass mf (kg)', type: 'number', critical: false, hint: 'e.g. 5000' },
    { key: 'required_delta_v_ms', label: 'Mission required delta-v (m/s)', type: 'number', critical: false, hint: 'e.g. 9400' },
    { key: 'orbit_altitude_km', label: 'Circular Earth orbit altitude (km)', type: 'number', critical: false, hint: 'e.g. 400' },
    { key: 'central_mass_solar', label: 'Compact object mass (solar masses M_sun)', type: 'number', critical: false, hint: 'e.g. 10' },
  ],
  calculate(inputs) {
    const metrics = {};
    const derivedNotes = [];
    const G0 = 9.80665;
    const MU_EARTH = 3.986004418e14; // m^3/s^2
    const R_EARTH_M = 6371000;

    if (inputs.isp_s > 0 && inputs.wet_mass_kg > 0 && inputs.dry_mass_kg > 0 && inputs.wet_mass_kg > inputs.dry_mass_kg) {
      const massRatio = inputs.wet_mass_kg / inputs.dry_mass_kg;
      const dv = inputs.isp_s * G0 * Math.log(massRatio);
      metrics.mass_ratio = round(massRatio, 2);
      metrics.propellant_mass_fraction_pct = round(((inputs.wet_mass_kg - inputs.dry_mass_kg) / inputs.wet_mass_kg) * 100, 1);
      metrics.achievable_delta_v_ms = round(dv, 1);
      derivedNotes.push(
        `Tsiolkovsky delta-v: ${metrics.achievable_delta_v_ms} m/s (mass ratio ${metrics.mass_ratio}, PMF ${metrics.propellant_mass_fraction_pct}%)`
      );
      if (inputs.required_delta_v_ms > 0) {
        metrics.delta_v_margin_ms = round(dv - inputs.required_delta_v_ms, 1);
      }
    }

    if (inputs.orbit_altitude_km !== undefined && inputs.orbit_altitude_km >= 0) {
      const r = R_EARTH_M + inputs.orbit_altitude_km * 1000;
      const vOrb = Math.sqrt(MU_EARTH / r);
      const vEsc = Math.sqrt((2 * MU_EARTH) / r);
      const periodMin = (2 * Math.PI * Math.sqrt(Math.pow(r, 3) / MU_EARTH)) / 60;
      metrics.orbital_velocity_ms = round(vOrb, 1);
      metrics.escape_velocity_ms = round(vEsc, 1);
      metrics.orbital_period_min = round(periodMin, 1);
      derivedNotes.push(
        `Earth ${inputs.orbit_altitude_km} km orbit: v_orb=${metrics.orbital_velocity_ms} m/s | v_esc=${metrics.escape_velocity_ms} m/s | T=${metrics.orbital_period_min} min`
      );
    }

    if (inputs.central_mass_solar > 0) {
      // Schwarzschild radius ~ 2.95325 km per solar mass
      metrics.schwarzschild_radius_km = round(inputs.central_mass_solar * 2.95325, 2);
      derivedNotes.push(`Schwarzschild radius (${inputs.central_mass_solar} M_sun): ${metrics.schwarzschild_radius_km} km`);
    }

    return { metrics, derivedNotes };
  },
  thresholds: [
    {
      id: 'delta-v-shortfall',
      label: 'Insufficient Delta-V for Mission',
      severity: 'DISQUALIFIER',
      penalty: 5,
      ruleText: 'If achievable_delta_v_ms < required_delta_v_ms, DISQUALIFIER (vehicle cannot reach target orbit/trajectory).',
      applicable: (m) => m.delta_v_margin_ms !== undefined,
      check: (m) => m.delta_v_margin_ms < 0,
      detail: (m, i) => `Achievable delta-v (${m.achievable_delta_v_ms} m/s) falls short of required ${i.required_delta_v_ms} m/s by ${Math.abs(m.delta_v_margin_ms)} m/s.`,
    },
    {
      id: 'impossible-structural-pmf',
      label: 'Unrealistic Single-Stage Propellant Mass Fraction (>93%)',
      severity: 'RED',
      penalty: 3,
      ruleText: 'If propellant_mass_fraction_pct > 93%, deduct 3.0 pts (leaves <7% for tanks, engines, avionics & payload; requires staging).',
      applicable: (m) => m.propellant_mass_fraction_pct !== undefined,
      check: (m) => m.propellant_mass_fraction_pct > 93,
      detail: (m) => `Propellant mass fraction is ${m.propellant_mass_fraction_pct}% (>93%); structurally infeasible for a single stage without staging.`,
    },
    {
      id: 'low-leo-drag-decay',
      label: 'Rapid Atmospheric Drag Decay (<250 km LEO)',
      severity: 'RED',
      penalty: 2.5,
      ruleText: 'If orbit_altitude_km > 0 && orbit_altitude_km < 250, deduct 2.5 pts (severe thermospheric drag without active propulsion).',
      applicable: (_m, i) => i.orbit_altitude_km !== undefined,
      check: (_m, i) => i.orbit_altitude_km > 0 && i.orbit_altitude_km < 250,
      detail: (_m, i) => `Orbit at ${i.orbit_altitude_km} km faces heavy atmospheric drag and rapid orbital decay without continuous station-keeping.`,
    },
  ],
  blindSpots: [
    'Account for gravity losses (~1,200-1,600 m/s), aerodynamic drag, and steering losses on ascent [VERIFY]',
    'Check radiation environment (Van Allen belts / SAA), eclipse thermal swing, and RF link-budget margin (>=3-6 dB) [VERIFY]',
    'Verify relativistic vs Newtonian regime (v/c or r_s/r) before applying simplified Keplerian equations',
  ],
};

export const FRONTIER_PACKS = [
  emergencyCrisisPack,
  astrophysicsAerospacePack,
  physicsEngineeringPack,
  clinicalMedicinePack,
  industrialCapexQaPack,
  scientificRigorPack,
  legalContractsPack,
  securityArchitecturePack,
].map(adaptPack);

const [
  _emergencyCrisisPack,
  _astrophysicsAerospacePack,
  _physicsEngineeringPack,
  _clinicalMedicinePack,
  _industrialCapexQaPack,
  _scientificRigorPack,
  _legalContractsPack,
  _securityArchitecturePack,
] = FRONTIER_PACKS;

export {
  _emergencyCrisisPack as emergencyCrisisPackAdapted,
  _astrophysicsAerospacePack as astrophysicsAerospacePackAdapted,
  _physicsEngineeringPack as physicsEngineeringPackAdapted,
  _clinicalMedicinePack as clinicalMedicinePackAdapted,
  _industrialCapexQaPack as industrialCapexQaPackAdapted,
  _scientificRigorPack as scientificRigorPackAdapted,
  _legalContractsPack as legalContractsPackAdapted,
  _securityArchitecturePack as securityArchitecturePackAdapted,
};

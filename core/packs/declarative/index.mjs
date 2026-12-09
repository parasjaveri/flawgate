/**
 * FlawGate Declarative Packs Static Loader (`core/packs/declarative/index.mjs`)
 * Pure ESM with zero filesystem imports and zero experimental JSON import attributes,
 * keeping Node >=18, Cloudflare Workers, esbuild, and browsers 100% warning-free.
 * Canonical JSON sources live alongside this file as *.flawgate.json.
 */

import { compileDeclarativePack } from '../../dsl.mjs';

export const jobOfferEquityJson = {
  "$schema": "../../../schemas/flawgate-pack.schema.json",
  "schemaVersion": "1.0",
  "id": "job-offer-equity",
  "version": "1.0.0",
  "name": "Startup Job Offer & Equity Audit",
  "category": "dev-founder",
  "tagline": "Post-tax cash, dilution- & exit-adjusted equity reality check, option spread, and cliff traps.",
  "summary": "Deterministic compensation audit separating guaranteed post-tax cash from illiquid paper equity, dilution haircuts, and underwater option spreads.",
  "keywords": [
    "job offer",
    "equity",
    "startup offer",
    "stock options",
    "rsu",
    "iso",
    "nso",
    "409a",
    "vesting",
    "cliff",
    "dilution",
    "compensation",
    "total comp",
    "strike price"
  ],
  "maxOutputWords": 250,
  "archetypes": {
    "optimizer": "Ex-Staff Recruiter & Comp Negotiator",
    "verifier": "Startup Equity & Tax Attorney",
    "skeptic": "Venture Portfolio Risk Underwriter"
  },
  "inputs": [
    {
      "key": "base_salary",
      "label": "Annual base salary",
      "type": "number",
      "critical": true,
      "hint": "e.g. 180000"
    },
    {
      "key": "bonus",
      "label": "Annual cash bonus",
      "type": "number",
      "defaultValue": 0,
      "defaultNote": "Assumed 0 unless guaranteed or target bonus stated"
    },
    {
      "key": "grant_value",
      "label": "Headline total equity grant value",
      "type": "number",
      "critical": false,
      "hint": "e.g. 400000 (or supply grant_shares + preferred_price)"
    },
    {
      "key": "grant_shares",
      "label": "Total options or shares granted",
      "type": "number",
      "critical": false,
      "hint": "e.g. 50000"
    },
    {
      "key": "company_valuation",
      "label": "Latest post-money company valuation",
      "type": "number",
      "critical": false,
      "hint": "e.g. 100000000 or 100m"
    },
    {
      "key": "strike_price",
      "label": "409A option strike price per share",
      "type": "number",
      "critical": false,
      "hint": "e.g. 3.50"
    },
    {
      "key": "preferred_price",
      "label": "Latest investor preferred share price",
      "type": "number",
      "critical": false,
      "hint": "e.g. 8.00"
    },
    {
      "key": "vesting_years",
      "label": "Vesting schedule duration (years)",
      "type": "number",
      "defaultValue": 4,
      "defaultNote": "Standard 4-year vesting schedule"
    },
    {
      "key": "cliff_months",
      "label": "Initial vesting cliff (months)",
      "type": "number",
      "defaultValue": 12,
      "defaultNote": "Standard 12-month cliff"
    },
    {
      "key": "est_dilution_pct",
      "label": "Estimated future funding dilution %",
      "type": "number",
      "defaultValue": 25,
      "defaultNote": "Conservative 25% future dilution assumption"
    },
    {
      "key": "tax_rate_pct",
      "label": "Effective cash income tax rate %",
      "type": "number",
      "defaultValue": 30,
      "defaultNote": "Default 30% effective income tax rate"
    },
    {
      "key": "exit_probability_pct",
      "label": "Probability of meaningful liquidity exit %",
      "type": "number",
      "defaultValue": 25,
      "defaultNote": "25% venture base-rate liquidity probability"
    },
    {
      "key": "liquidation_pref_disclosed",
      "label": "Liquidation preference & cap table disclosed?",
      "type": "boolean",
      "critical": false,
      "hint": "true or false"
    },
    {
      "key": "currency",
      "label": "Currency code",
      "type": "string",
      "defaultValue": "USD",
      "defaultNote": "Default USD"
    }
  ],
  "metrics": [
    {
      "key": "currency",
      "expr": "inputs.currency"
    },
    {
      "key": "annual_cash",
      "when": "base_salary != null && base_salary >= 0",
      "expr": "base_salary + (bonus != null ? bonus : 0)",
      "round": 0
    },
    {
      "key": "post_tax_cash",
      "when": "annual_cash != null",
      "expr": "annual_cash * (1 - clamp(tax_rate_pct, 0, 70) / 100)",
      "round": 0
    },
    {
      "key": "total_paper_grant",
      "hidden": true,
      "expr": "grant_value != null && grant_value >= 0 ? grant_value : (grant_shares != null && grant_shares > 0 && preferred_price != null && preferred_price >= 0 ? grant_shares * preferred_price : null)"
    },
    {
      "key": "option_spread_pct",
      "when": "preferred_price != null && preferred_price > 0 && strike_price != null && strike_price >= 0",
      "expr": "((preferred_price - strike_price) / preferred_price) * 100",
      "round": 1
    },
    {
      "key": "spread_factor",
      "hidden": true,
      "expr": "option_spread_pct != null ? clamp(option_spread_pct / 100, 0, 1) : 1"
    },
    {
      "key": "paper_annual_equity",
      "when": "total_paper_grant != null && vesting_years != null && vesting_years > 0",
      "expr": "total_paper_grant / vesting_years",
      "round": 0
    },
    {
      "key": "dilution_haircut_value",
      "when": "total_paper_grant != null",
      "expr": "total_paper_grant * (clamp(est_dilution_pct, 0, 95) / 100)",
      "round": 0
    },
    {
      "key": "risk_adjusted_annual_equity",
      "when": "paper_annual_equity != null",
      "expr": "paper_annual_equity * spread_factor * (1 - clamp(est_dilution_pct, 0, 95) / 100) * (clamp(exit_probability_pct, 0, 100) / 100)",
      "round": 0
    },
    {
      "key": "effective_total_comp",
      "when": "annual_cash != null",
      "expr": "annual_cash + (risk_adjusted_annual_equity != null ? risk_adjusted_annual_equity : 0)",
      "round": 0
    },
    {
      "key": "headline_total_comp",
      "hidden": true,
      "when": "annual_cash != null",
      "expr": "annual_cash + (paper_annual_equity != null ? paper_annual_equity : 0)"
    },
    {
      "key": "equity_share_of_comp_pct",
      "when": "annual_cash != null && paper_annual_equity != null && headline_total_comp > 0",
      "expr": "(paper_annual_equity / headline_total_comp) * 100",
      "round": 1
    },
    {
      "key": "ownership_pct",
      "when": "total_paper_grant != null && company_valuation != null && company_valuation > 0",
      "expr": "(total_paper_grant / company_valuation) * 100",
      "round": 4
    }
  ],
  "notes": [
    {
      "when": "risk_adjusted_annual_equity != null",
      "text": "Risk-adjusted equity applies spread, {{est_dilution_pct}}% dilution, and {{exit_probability_pct}}% exit probability."
    }
  ],
  "thresholds": [
    {
      "id": "underwater-or-narrow-spread",
      "severity": "RED",
      "label": "Underwater or Razor-Thin Option Spread",
      "penalty": 3,
      "scoreCap": 5,
      "ruleText": "If option_spread_pct <= 15% (or strike_price >= preferred_price), deduct 3.0 pts (minimal/zero intrinsic spread).",
      "condition": "option_spread_pct <= 15",
      "detail": "Spread {{option_spread_pct}}% (strike {{currency}} {{strike_price}} vs pref {{currency}} {{preferred_price}})."
    },
    {
      "id": "high-paper-equity-gamble",
      "severity": "RED",
      "label": "High Paper-Equity Concentration",
      "penalty": 2.5,
      "ruleText": "If equity_share_of_comp_pct > 40%, deduct 2.5 pts (over-reliant on illiquid paper comp).",
      "condition": "equity_share_of_comp_pct > 40",
      "detail": "{{equity_share_of_comp_pct}}% comp in paper equity ({{currency}} {{paper_annual_equity}}/yr -> {{currency}} {{risk_adjusted_annual_equity}}/yr adj)."
    },
    {
      "id": "high-dilution-exposure",
      "severity": "YELLOW",
      "label": "Severe Future Dilution Haircut",
      "penalty": 1.5,
      "ruleText": "If est_dilution_pct > 30%, deduct 1.5 pts (heavy downstream dilution drag).",
      "when": "paper_annual_equity != null && paper_annual_equity > 0",
      "condition": "est_dilution_pct > 30",
      "detail": "{{est_dilution_pct}}% dilution cuts {{currency}} {{dilution_haircut_value}} off grant."
    },
    {
      "id": "excessive-cliff-trap",
      "severity": "YELLOW",
      "label": "Extended Vesting Cliff Trap",
      "penalty": 1.5,
      "ruleText": "If cliff_months > 12, deduct 1.5 pts (non-standard cliff raises zero-vest exit risk).",
      "condition": "cliff_months > 12",
      "detail": "{{cliff_months}}-mo cliff (>12mo norm) forfeits 100% on early exit."
    },
    {
      "id": "missing-409a-or-liq-pref",
      "severity": "YELLOW",
      "label": "Missing 409A / Liquidation Pref Disclosure",
      "penalty": 1.5,
      "ruleText": "If equity grant omits 409A strike price, preferred price, or liquidation pref terms, deduct 1.5 pts (blind valuation risk).",
      "when": "paper_annual_equity != null && paper_annual_equity > 0",
      "condition": "strike_price == null || preferred_price == null || (liquidation_pref_disclosed != null && liquidation_pref_disclosed == false)",
      "detail": "Missing 409A strike, preferred price, or liquidation pref terms."
    }
  ],
  "blindSpots": [
    "90-day post-termination exercise window (PTEW) vs 7-10 yr window & AMT exercise tax",
    "Participating preferred or >1x liquidation pref stack wiping out common shares",
    "ROFR transfer blocks & single vs double-trigger acquisition acceleration"
  ]
};
export const llmApiCostJson = {
  "$schema": "../../../schemas/flawgate-pack.schema.json",
  "schemaVersion": "1.0",
  "id": "llm-api-cost",
  "version": "1.0.0",
  "name": "LLM API Cost & Token Unit-Economics Audit",
  "category": "dev-founder",
  "tagline": "Monthly/annual inference burn, reasoning-token blowups, retry tax, cache gaps, and budget share.",
  "summary": "Deterministic FinOps calculator exposing hidden LLM output-token dominance, retry waste, uncached prompt spend, and AI gross-margin erosion.",
  "keywords": [
    "llm",
    "api cost",
    "tokens",
    "openai",
    "anthropic",
    "gemini",
    "inference",
    "prompt caching",
    "ai budget",
    "unit economics",
    "reasoning tokens",
    "retries"
  ],
  "maxOutputWords": 250,
  "archetypes": {
    "optimizer": "Principal AI Infrastructure Architect",
    "verifier": "FinOps & Token Economics Engineer",
    "skeptic": "Unit-Economics Margin Auditor"
  },
  "inputs": [
    {
      "key": "daily_requests",
      "label": "Daily LLM API requests",
      "type": "number",
      "critical": true,
      "hint": "e.g. 50000"
    },
    {
      "key": "avg_input_tokens",
      "label": "Average input tokens per request",
      "type": "number",
      "critical": true,
      "hint": "e.g. 3000"
    },
    {
      "key": "avg_output_tokens",
      "label": "Average output tokens per request",
      "type": "number",
      "critical": true,
      "hint": "e.g. 800"
    },
    {
      "key": "input_price_per_1m",
      "label": "Input token price per 1M tokens",
      "type": "number",
      "critical": true,
      "hint": "e.g. 2.50"
    },
    {
      "key": "output_price_per_1m",
      "label": "Output token price per 1M tokens",
      "type": "number",
      "critical": true,
      "hint": "e.g. 10.00"
    },
    {
      "key": "cache_hit_pct",
      "label": "Prompt cache hit rate %",
      "type": "number",
      "defaultValue": 0,
      "defaultNote": "Assumed 0% prompt caching unless configured"
    },
    {
      "key": "retry_rate_pct",
      "label": "Retry / fallback / malformed-output overhead %",
      "type": "number",
      "defaultValue": 10,
      "defaultNote": "Baseline 10% retry/fallback token overhead"
    },
    {
      "key": "reasoning_multiplier",
      "label": "Reasoning / thinking token output multiplier",
      "type": "number",
      "defaultValue": 1,
      "defaultNote": "1x for standard models; 3x-8x for reasoning models"
    },
    {
      "key": "monthly_revenue_or_budget",
      "label": "Monthly product revenue or AI budget cap",
      "type": "number",
      "critical": false,
      "hint": "Optional: e.g. 15000"
    },
    {
      "key": "currency",
      "label": "Currency code",
      "type": "string",
      "defaultValue": "USD",
      "defaultNote": "Default USD"
    }
  ],
  "metrics": [
    {
      "key": "currency",
      "expr": "inputs.currency"
    },
    {
      "key": "monthly_requests",
      "hidden": true,
      "when": "daily_requests != null && daily_requests > 0",
      "expr": "daily_requests * 30"
    },
    {
      "key": "retry_factor",
      "hidden": true,
      "expr": "1 + clamp(retry_rate_pct, 0, 200) / 100"
    },
    {
      "key": "eff_reasoning_mult",
      "hidden": true,
      "expr": "max(1, reasoning_multiplier)"
    },
    {
      "key": "monthly_input_tokens_m",
      "when": "monthly_requests != null && avg_input_tokens != null && avg_input_tokens >= 0",
      "expr": "(monthly_requests * avg_input_tokens * retry_factor) / 1000000",
      "round": 2
    },
    {
      "key": "monthly_output_tokens_m",
      "when": "monthly_requests != null && avg_output_tokens != null && avg_output_tokens >= 0",
      "expr": "(monthly_requests * avg_output_tokens * eff_reasoning_mult * retry_factor) / 1000000",
      "round": 2
    },
    {
      "key": "monthly_input_cost",
      "hidden": true,
      "when": "monthly_input_tokens_m != null && input_price_per_1m != null && input_price_per_1m >= 0",
      "expr": "monthly_input_tokens_m * input_price_per_1m * (1 - (clamp(cache_hit_pct, 0, 100) / 100) * 0.75)"
    },
    {
      "key": "monthly_output_cost",
      "hidden": true,
      "when": "monthly_output_tokens_m != null && output_price_per_1m != null && output_price_per_1m >= 0",
      "expr": "monthly_output_tokens_m * output_price_per_1m"
    },
    {
      "key": "monthly_api_cost",
      "when": "monthly_input_cost != null && monthly_output_cost != null",
      "expr": "monthly_input_cost + monthly_output_cost",
      "round": 2
    },
    {
      "key": "annual_api_cost",
      "when": "monthly_api_cost != null",
      "expr": "monthly_api_cost * 12",
      "round": 2
    },
    {
      "key": "cost_per_1k_requests",
      "when": "monthly_api_cost != null && monthly_requests > 0",
      "expr": "(monthly_api_cost / monthly_requests) * 1000",
      "round": 3
    },
    {
      "key": "output_cost_share_pct",
      "when": "monthly_api_cost != null && monthly_api_cost > 0",
      "expr": "(monthly_output_cost / monthly_api_cost) * 100",
      "round": 1
    },
    {
      "key": "api_cost_pct_of_budget",
      "when": "monthly_api_cost != null && monthly_revenue_or_budget != null && monthly_revenue_or_budget > 0",
      "expr": "(monthly_api_cost / monthly_revenue_or_budget) * 100",
      "round": 1
    }
  ],
  "notes": [
    {
      "when": "monthly_api_cost != null",
      "text": "Models 30-day volume, {{retry_rate_pct}}% retry overhead, {{reasoning_multiplier}}x output multiplier, and 75% discount on cached input tokens."
    }
  ],
  "thresholds": [
    {
      "id": "budget-margin-killer",
      "severity": "RED",
      "label": "API Spend Exceeds 25% of Revenue/Budget",
      "penalty": 3,
      "scoreCap": 4.5,
      "ruleText": "If api_cost_pct_of_budget > 25%, deduct 3.0 pts (inference bill destroys gross margin or blows budget).",
      "condition": "api_cost_pct_of_budget > 25",
      "detail": "API bill ({{currency}} {{monthly_api_cost}}/mo) eats {{api_cost_pct_of_budget}}% of {{currency}} {{monthly_revenue_or_budget}} budget."
    },
    {
      "id": "output-token-dominance",
      "severity": "RED",
      "label": "Runaway Output-Token Cost Dominance",
      "penalty": 2,
      "ruleText": "If output_cost_share_pct > 70%, deduct 2.0 pts (verbose outputs or reasoning tokens dominate bill).",
      "condition": "output_cost_share_pct > 70",
      "detail": "Outputs drive {{output_cost_share_pct}}% of spend ({{monthly_output_tokens_m}}M out/mo at {{reasoning_multiplier}}x)."
    },
    {
      "id": "high-retry-waste",
      "severity": "RED",
      "label": "Excessive Retry & Fallback Waste",
      "penalty": 2,
      "ruleText": "If retry_rate_pct > 15%, deduct 2.0 pts (retries and schema failures burn silent token tax).",
      "when": "daily_requests != null && daily_requests > 0",
      "condition": "retry_rate_pct > 15",
      "detail": "{{retry_rate_pct}}% retry rate burns silent token tax on failed calls."
    },
    {
      "id": "uncached-prompt-spend",
      "severity": "YELLOW",
      "label": "Uncached Repeated Prompt Spend",
      "penalty": 1.5,
      "ruleText": "If cache_hit_pct < 20% with avg_input_tokens >= 1500 and >= 50M input tokens/mo, deduct 1.5 pts (missed prompt caching).",
      "when": "monthly_input_tokens_m != null && monthly_api_cost != null",
      "condition": "cache_hit_pct < 20 && avg_input_tokens >= 1500 && monthly_input_tokens_m >= 50",
      "detail": "{{cache_hit_pct}}% cache hits on {{monthly_input_tokens_m}}M input tokens/mo ({{avg_input_tokens}} tok/req)."
    },
    {
      "id": "high-reasoning-multiplier",
      "severity": "YELLOW",
      "label": "Hidden Reasoning-Token Multiplier",
      "penalty": 1.5,
      "ruleText": "If reasoning_multiplier > 3, deduct 1.5 pts (hidden thinking tokens multiply bill and latency).",
      "when": "daily_requests != null && daily_requests > 0",
      "condition": "reasoning_multiplier > 3",
      "detail": "{{reasoning_multiplier}}x reasoning multiplier inflates output to {{monthly_output_tokens_m}}M tok/mo."
    }
  ],
  "blindSpots": [
    "Multi-turn chat history causes quadratic input-token bloat without compaction",
    "Long-context >128k/200k pricing cliffs and autonomous agent tool-call loops",
    "Peak 429/529 fallbacks silently routing traffic to pricier backup models"
  ]
};
export const homeLoanEmiJson = {
  "$schema": "../../../schemas/flawgate-pack.schema.json",
  "schemaVersion": "1.0",
  "id": "home-loan-emi",
  "version": "1.0.0",
  "name": "Home Loan & Mortgage EMI Stress Test",
  "category": "money-assets",
  "tagline": "Exact EMI amortization, +rate-hike stress test, interest-to-principal multiplier, and tenure/fee traps.",
  "summary": "Deterministic home-loan and mortgage audit exposing true interest-to-principal burden, household EMI overload, and floating-rate shock vulnerability.",
  "keywords": [
    "home loan",
    "mortgage",
    "emi",
    "housing loan",
    "interest rate",
    "loan tenure",
    "floating rate",
    "amortization",
    "processing fee",
    "bank loan",
    "refinance"
  ],
  "maxOutputWords": 250,
  "archetypes": {
    "optimizer": "Independent Mortgage & Refinance Broker",
    "verifier": "Actuarial Amortization Analyst",
    "skeptic": "Household Cash-Flow Stress Auditor"
  },
  "inputs": [
    {
      "key": "loan_principal",
      "label": "Total loan principal amount",
      "type": "number",
      "critical": true,
      "hint": "e.g. 7500000 or 75L"
    },
    {
      "key": "annual_interest_pct",
      "label": "Quoted annual interest rate %",
      "type": "number",
      "critical": true,
      "hint": "e.g. 8.75"
    },
    {
      "key": "tenure_years",
      "label": "Loan tenure (years)",
      "type": "number",
      "defaultValue": 20,
      "defaultNote": "Standard 20-year mortgage tenure"
    },
    {
      "key": "monthly_take_home_income",
      "label": "Monthly net take-home household income",
      "type": "number",
      "critical": false,
      "hint": "e.g. 180000 or 1.8L"
    },
    {
      "key": "rate_hike_stress_pct",
      "label": "Floating-rate hike stress test (+%)",
      "type": "number",
      "defaultValue": 1.5,
      "defaultNote": "Standard +1.5% rate-cycle stress test"
    },
    {
      "key": "processing_fee_pct",
      "label": "Processing & origination fee %",
      "type": "number",
      "defaultValue": 0.5,
      "defaultNote": "Typical 0.5% upfront processing fee"
    },
    {
      "key": "currency",
      "label": "Currency code",
      "type": "string",
      "defaultValue": "INR",
      "defaultNote": "Default INR"
    }
  ],
  "metrics": [
    {
      "key": "currency",
      "expr": "inputs.currency"
    },
    {
      "key": "tenure_months",
      "hidden": true,
      "when": "tenure_years != null && tenure_years > 0",
      "expr": "tenure_years * 12"
    },
    {
      "key": "monthly_rate",
      "hidden": true,
      "when": "annual_interest_pct != null && annual_interest_pct >= 0",
      "expr": "annual_interest_pct / 1200"
    },
    {
      "key": "pow_base",
      "hidden": true,
      "when": "monthly_rate != null && tenure_months != null",
      "expr": "pow(1 + monthly_rate, tenure_months)"
    },
    {
      "key": "raw_monthly_emi",
      "hidden": true,
      "when": "loan_principal != null && loan_principal > 0 && monthly_rate != null && tenure_months != null && tenure_months > 0",
      "expr": "annual_interest_pct > 0 ? (loan_principal * monthly_rate * pow_base) / (pow_base - 1) : loan_principal / tenure_months"
    },
    {
      "key": "monthly_emi",
      "when": "raw_monthly_emi != null",
      "expr": "raw_monthly_emi",
      "round": 0
    },
    {
      "key": "total_payable",
      "when": "raw_monthly_emi != null && tenure_months != null",
      "expr": "raw_monthly_emi * tenure_months",
      "round": 0
    },
    {
      "key": "total_interest_paid",
      "when": "total_payable != null",
      "expr": "total_payable - loan_principal",
      "round": 0
    },
    {
      "key": "interest_to_principal_pct",
      "when": "total_interest_paid != null && loan_principal > 0",
      "expr": "(total_interest_paid / loan_principal) * 100",
      "round": 1
    },
    {
      "key": "emi_to_income_pct",
      "when": "raw_monthly_emi != null && monthly_take_home_income != null && monthly_take_home_income > 0",
      "expr": "(raw_monthly_emi / monthly_take_home_income) * 100",
      "round": 1
    },
    {
      "key": "stressed_rate_pct",
      "hidden": true,
      "when": "annual_interest_pct != null && rate_hike_stress_pct != null",
      "expr": "annual_interest_pct + max(0, rate_hike_stress_pct)"
    },
    {
      "key": "stressed_monthly_rate",
      "hidden": true,
      "when": "stressed_rate_pct != null",
      "expr": "stressed_rate_pct / 1200"
    },
    {
      "key": "pow_stressed",
      "hidden": true,
      "when": "stressed_monthly_rate != null && tenure_months != null",
      "expr": "pow(1 + stressed_monthly_rate, tenure_months)"
    },
    {
      "key": "raw_stressed_emi",
      "hidden": true,
      "when": "loan_principal != null && loan_principal > 0 && stressed_monthly_rate != null && tenure_months != null && tenure_months > 0",
      "expr": "stressed_rate_pct > 0 ? (loan_principal * stressed_monthly_rate * pow_stressed) / (pow_stressed - 1) : loan_principal / tenure_months"
    },
    {
      "key": "stressed_monthly_emi",
      "when": "raw_stressed_emi != null",
      "expr": "raw_stressed_emi",
      "round": 0
    },
    {
      "key": "stressed_emi_to_income_pct",
      "when": "raw_stressed_emi != null && monthly_take_home_income != null && monthly_take_home_income > 0",
      "expr": "(raw_stressed_emi / monthly_take_home_income) * 100",
      "round": 1
    },
    {
      "key": "processing_fee_amount",
      "when": "loan_principal != null && loan_principal > 0 && processing_fee_pct != null",
      "expr": "loan_principal * (max(0, processing_fee_pct) / 100)",
      "round": 0
    }
  ],
  "notes": [
    {
      "when": "stressed_monthly_emi != null",
      "text": "Stress test models a +{{rate_hike_stress_pct}}% rate hike to {{round(stressed_rate_pct, 2)}}%."
    }
  ],
  "thresholds": [
    {
      "id": "emi-exceeds-40pct-income",
      "severity": "RED",
      "label": "EMI Exceeds 40% of Take-Home Income",
      "penalty": 3,
      "scoreCap": 5,
      "ruleText": "If emi_to_income_pct > 40%, deduct 3.0 pts (unsafe monthly cash-flow squeeze).",
      "condition": "emi_to_income_pct > 40",
      "detail": "EMI {{currency}} {{monthly_emi}}/mo = {{emi_to_income_pct}}% of income (>40% cap)."
    },
    {
      "id": "stressed-emi-exceeds-50pct",
      "severity": "RED",
      "label": "Stressed EMI Exceeds 50% of Income",
      "penalty": 2.5,
      "scoreCap": 4,
      "ruleText": "If stressed_emi_to_income_pct > 50% after rate hike, deduct 2.5 pts (rate-shock insolvency risk).",
      "condition": "stressed_emi_to_income_pct > 50",
      "detail": "+{{rate_hike_stress_pct}}% hike pushes EMI to {{currency}} {{stressed_monthly_emi}}/mo ({{stressed_emi_to_income_pct}}% of income)."
    },
    {
      "id": "interest-exceeds-principal",
      "severity": "RED",
      "label": "Total Interest Exceeds 100% of Principal",
      "penalty": 2,
      "ruleText": "If interest_to_principal_pct > 100%, deduct 2.0 pts (paying >2x the borrowed principal).",
      "condition": "interest_to_principal_pct > 100",
      "detail": "Total interest {{currency}} {{total_interest_paid}} ({{interest_to_principal_pct}}% of principal — >2x cost)."
    },
    {
      "id": "long-tenure-drag",
      "severity": "YELLOW",
      "label": "Ultra-Long Loan Tenure (>25 Years)",
      "penalty": 1.5,
      "ruleText": "If tenure_years > 25, deduct 1.5 pts (excessive tenure explodes compounding interest).",
      "when": "loan_principal != null && loan_principal > 0",
      "condition": "tenure_years > 25",
      "detail": "{{tenure_years}}-yr tenure explodes interest for minimal EMI relief."
    },
    {
      "id": "high-processing-fee",
      "severity": "YELLOW",
      "label": "Inflated Loan Processing Fee (>1%)",
      "penalty": 1,
      "ruleText": "If processing_fee_pct > 1%, deduct 1.0 pt (above-market upfront origination fee).",
      "when": "loan_principal != null && loan_principal > 0",
      "condition": "processing_fee_pct > 1",
      "detail": "{{processing_fee_pct}}% fee ({{currency}} {{processing_fee_amount}}) exceeds 1%; negotiate waiver."
    }
  ],
  "blindSpots": [
    "Silent tenure extension on rate hikes causes compounding / negative amortization",
    "Bundled HLPP loan insurance financed into principal adds decades of interest",
    "Benchmark reset lag (EBLR/RLLR), foreclosure fees & MODT/stamp charges [VERIFY]"
  ]
};

export const DECLARATIVE_PACK_SOURCES = Object.freeze({
  'job-offer-equity': jobOfferEquityJson,
  'llm-api-cost': llmApiCostJson,
  'home-loan-emi': homeLoanEmiJson,
});

export const jobOfferEquityPack = compileDeclarativePack(jobOfferEquityJson);
export const llmApiCostPack = compileDeclarativePack(llmApiCostJson);
export const homeLoanEmiPack = compileDeclarativePack(homeLoanEmiJson);

export const DECLARATIVE_PACKS = [
  jobOfferEquityPack,
  llmApiCostPack,
  homeLoanEmiPack,
];

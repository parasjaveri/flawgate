/**
 * FlawGate Live-Refreshable World-State Reference Rates (`core/rates.mjs`, v2.3.0)
 * Pure JS, zero dependencies, zero `node:fs`.
 * Eliminates hardcoded stale pricing & macro benchmarks by exposing a single structured
 * manifest that CLI, Worker `/api/rates`, and evals can read or refresh at runtime.
 */

export const DEFAULT_RATES = {
  version: '5.3.0-dev.1',
  updatedAt: '2026-12-11',
  source: 'FlawGate verified baseline manifest (official provider & central-bank benchmarks)',
  macro: {
    india_fd_hurdle_pct: 7.0,
    india_home_loan_benchmark_pct: 8.65,
    us_treasury_hurdle_pct: 4.35,
    us_30yr_mortgage_benchmark_pct: 6.45,
  },
  fxToUsd: {
    USD: 1.0,
    EUR: 1.08,
    GBP: 1.27,
    INR: 0.011765, // ~85 INR per 1 USD reference rate
    CHF: 1.12,
    AED: 0.2723,
    SGD: 0.74,
    CAD: 0.72,
    AUD: 0.65,
  },
  llmPricingPer1MTokensUsd: {
    'gemini-3.5-flash-lite': { input: 0.30, output: 2.50, provider: 'google' },
    'gemini-2.5-flash': { input: 0.30, output: 2.50, provider: 'google' },
    'gemini-2.5-flash-lite': { input: 0.10, output: 0.40, provider: 'google' },
    'gemini-4-hydrogen': { input: 1.50, output: 7.50, provider: 'google' },
    'gemini-4-neon': { input: 3.00, output: 15.00, provider: 'google' },
    'gemini-4-carbon': { input: 4.00, output: 20.00, provider: 'google' },
    'grok-3-mini': { input: 0.30, output: 0.50, provider: 'xai' },
    'grok-3': { input: 3.00, output: 15.00, provider: 'xai' },
    'gpt-4o-mini': { input: 0.15, output: 0.60, provider: 'openai' },
    'gpt-5': { input: 2.50, output: 10.00, provider: 'openai' },
    'claude-sonnet-4': { input: 3.00, output: 15.00, provider: 'anthropic' },
    'claude-opus-4': { input: 15.00, output: 75.00, provider: 'anthropic' },
    'amazon-ergo': { input: 1.00, cachedInput: 0.03, output: 3.00, provider: 'aws-bedrock' },
    'deepseek-chat': { input: 0.27, output: 1.10, provider: 'deepseek' },
    'deepseek-reasoner': { input: 0.55, output: 2.19, provider: 'deepseek' },
    'qwen-2.5-72b-instruct': { input: 0.35, output: 0.40, provider: 'alibaba' },
    'llama-3.3-70b-versatile': { input: 0.0, output: 0.0, provider: 'groq-free' },
    'llama-3.1-8b-instant': { input: 0.0, output: 0.0, provider: 'groq-free' },
  },
};

export function mergeLiveRates(override = null) {
  if (!override || typeof override !== 'object') return DEFAULT_RATES;
  return {
    ...DEFAULT_RATES,
    updatedAt: typeof override.updatedAt === 'string' ? override.updatedAt : DEFAULT_RATES.updatedAt,
    macro: { ...DEFAULT_RATES.macro, ...(override.macro || {}) },
    fxToUsd: { ...DEFAULT_RATES.fxToUsd, ...(override.fxToUsd || {}) },
    llmPricingPer1MTokensUsd: {
      ...DEFAULT_RATES.llmPricingPer1MTokensUsd,
      ...(override.llmPricingPer1MTokensUsd || {}),
    },
  };
}

export function normalizeCurrencyCode(code) {
  const s = String(code || '').trim().toUpperCase();
  if (!s) return null;
  if (s === '₹' || s === 'RS' || s === 'RS.' || s === 'INR') return 'INR';
  if (s === '$' || s === 'US$' || s === 'USD') return 'USD';
  if (s === '€' || s === 'EUR') return 'EUR';
  if (s === '£' || s === 'GBP') return 'GBP';
  return s;
}

export function getFxRate(fromCurrency, toCurrency, rates = DEFAULT_RATES) {
  const from = normalizeCurrencyCode(fromCurrency);
  const to = normalizeCurrencyCode(toCurrency);
  if (!from || !to) return null;
  if (from === to) return 1;
  const table = rates?.fxToUsd || DEFAULT_RATES.fxToUsd;
  const fromUsd = table[from];
  const toUsd = table[to];
  if (!Number.isFinite(fromUsd) || !Number.isFinite(toUsd) || toUsd <= 0) return null;
  return fromUsd / toUsd;
}

export function convertCurrency(amount, fromCurrency, toCurrency, rates = DEFAULT_RATES) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null;
  const rate = getFxRate(fromCurrency, toCurrency, rates);
  if (rate === null) return null;
  return Math.round(amount * rate * 100) / 100;
}

export function getModelPrice(modelId, rates = DEFAULT_RATES) {
  const key = String(modelId || '').trim().toLowerCase();
  const table = rates?.llmPricingPer1MTokensUsd || DEFAULT_RATES.llmPricingPer1MTokensUsd;
  if (table[key]) return table[key];
  if (key.includes(':free') || key.includes('ollama') || key.startsWith('qwen2.5:') || key.startsWith('llama3')) {
    return { input: 0, output: 0, provider: 'free-local' };
  }
  return { input: 0, output: 0, provider: 'unknown' };
}

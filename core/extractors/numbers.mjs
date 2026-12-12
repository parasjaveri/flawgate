export const NUM_RE = '(?:\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)';
export const CURR_PREFIX_RE = '(?:₹|rs\\.?\\s*|inr\\s*|\\$|usd\\s*|€|eur\\s*|£|gbp\\s*)';
// Multiplier suffixes guarded so "50 l" (litres), "10 mo", "76 kg", "450 km" are never misread
export const MULT_RE = '(?:cr(?:ores?)?|lakhs?|lacs?|l(?!(?:itres?|iters?|tr|bs?\\b|[a-z]))|mn|million|m(?!(?:o|onths?|in|ins?|s|b|g|[a-z]))|bn|billion|b(?!(?:hk|ytes?|[a-z]))|k(?!(?:g|gs|m|ms|mpl|wh|cal|[a-z])))';

// Amount with either currency prefix OR shorthand multiplier (or plain number when explicitly labeled)
export const MONEY_OR_NUM_RE = `(?:${CURR_PREFIX_RE})?(${NUM_RE})\\s*(${MULT_RE})?`;
export const ANCHORED_MONEY_RE = `(?:(?:${CURR_PREFIX_RE})(${NUM_RE})\\s*(${MULT_RE})?|(${NUM_RE})\\s*(${MULT_RE}))`;

/**
 * Convert numeric string + optional shorthand multiplier into a finite JS number.
 */
export function parseNumberWithSuffix(numStr, suffixStr = '') {
  if (!numStr) return undefined;
  const cleaned = String(numStr).replace(/[,\s]/g, '');
  const base = Number(cleaned);
  if (!Number.isFinite(base)) return undefined;

  const s = String(suffixStr || '').trim().toLowerCase();
  if (!s) return base;
  if (s === 'cr' || s === 'crore' || s === 'crores') return Math.round(base * 10_000_000 * 100) / 100;
  if (s === 'l' || s === 'lac' || s === 'lacs' || s === 'lakh' || s === 'lakhs') {
    return Math.round(base * 100_000 * 100) / 100;
  }
  if (s === 'k') return Math.round(base * 1_000 * 100) / 100;
  if (s === 'm' || s === 'mn' || s === 'million') return Math.round(base * 1_000_000 * 100) / 100;
  if (s === 'b' || s === 'bn' || s === 'billion') return Math.round(base * 1_000_000_000 * 100) / 100;
  return base;
}

export function detectSnippetCurrency(snippet) {
  const s = String(snippet || '');
  if (!s) return null;
  if (/₹|\brs\.?\s*\d|\binr\b|\b\d+(?:\.\d+)?\s*(?:cr(?:ores?)?|lakhs?|lacs?)\b|\b\d+(?:\.\d+)?L\b/i.test(s)) {
    // Verify uppercase L for bare L shorthand so e.g. "50l" doesn't falsely tag INR
    if (/₹|\brs\.?\s*\d|\binr\b|\b\d+(?:\.\d+)?\s*(?:cr(?:ores?)?|lakhs?|lacs?)\b/i.test(s) || /\b\d+(?:\.\d+)?L\b/.test(s)) {
      return 'INR';
    }
  }
  if (/\$|\busd\b/i.test(s)) return 'USD';
  if (/€|\beur\b/i.test(s)) return 'EUR';
  if (/£|\bgbp\b/i.test(s)) return 'GBP';
  return null;
}

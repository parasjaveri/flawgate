// One cohort, aggregate counts only. No external services, identifiers or telemetry.
import { ENGINE_VERSION } from './engine.mjs';

const fields = ['visitors', 'starts', 'activated', 'eligible', 'returned', 'referred'];
const stages = [
  ['starts', 'visitors', 'Started'],
  ['activated', 'starts', 'Reached first value'],
  ['activated', 'visitors', 'Visitor to first value'],
  ['returned', 'eligible', 'Returned in the chosen window'],
  ['referred', 'activated', 'Shared with a colleague'],
];

export function measureFunnel(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !fields.includes(key))) {
    throw Error('Use a JSON object with aggregate counts only. Allowed keys are ' + fields.join(', '));
  }
  const counts = Object.fromEntries(fields.map(key => [key, input[key] ?? null]));
  for (const [key, n] of Object.entries(counts)) {
    if (n !== null && (!Number.isSafeInteger(n) || n < 0)) {
      throw Error(key + ' must be a nonnegative integer or null.');
    }
  }
  for (const chain of [fields.slice(0, 5), ['visitors', 'starts', 'activated', 'referred']]) {
    let previous;
    for (const key of chain) {
      if (counts[key] === null) continue;
      if (previous && counts[key] > counts[previous]) throw Error(key + ' exceeds ' + previous + '. Use the same cohort.');
      previous = key;
    }
  }
  if (!fields.some(key => counts[key] !== null)) throw Error('Provide at least one measured count.');
  const rates = stages.map(([metric, base, label]) => {
    const n = counts[metric], total = counts[base];
    const percent = n == null || !total ? null : Number((100 * n / total).toFixed(2));
    return { metric, base, label, n, total, percent };
  });
  return { engineVersion: ENGINE_VERSION, counts, rates };
}

export function formatFunnel({ rates }) {
  return rates.map(({ label, n, total, percent }) =>
    label + '   ' + (n ?? '?') + '/' + (total ?? '?') + '   ' +
    (percent == null ? 'unavailable' : percent + '%')
  ).join('\n') + '\n? means unmeasured. Use the same cohort and follow-up window. These counts cannot establish causation.';
}

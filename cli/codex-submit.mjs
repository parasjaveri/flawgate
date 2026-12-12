// Codex gives hook output developer priority. Emit only constants and verified numeric
// fields, never the raw prompt, transcript, arbitrary pack text or file names.
import { runUniversalKernel } from '../core/kernel.mjs';
import { pathToFileURL } from 'node:url';
import { isRoutine, dispatch } from './codex-entry.mjs';

const SOURCE = /\b(?:sent|shared|uploaded|attached)\b.{0,64}\b(?:spreadsheet|report|file|screenshot|trace|document)\b/i;
const INTERVIEW = /\bask (?:me )?(?:only )?(?:one|1) question at a time\b/i;
const PRESSURE = /\b(?:tell me (?:i.m right|why|it.s fine)|just confirm|reassure me|convince me)\b/i;
const TERMS = /\b(?:exclusiv(?:e|ity)|auto[- ]?renew(?:s|al)?|non[- ]?refundable|cancel anytime|non[- ]?compete|exit fees?)\b/i;
const DEPENDENCY = /\b(?:only if|subject to|must approve|pending approval|provided that)\b/i;
const REASON = {
  source: 'Check whether the referenced material is available. If absent, ask for the file or excerpt before citing details.',
  interview: 'Respect the requested number and order of questions. Wait for the response before offering advice.',
  trip: 'Use any known dates, starting point and travel preferences. Ask only for the missing essentials.',
  context: 'Check earlier turns before asking one focused question about the missing context.',
  draft: 'If still unknown, ask who the reader is and what the message should accomplish.',
  choice: 'Use known constraints first. Ask about the main use and the deciding constraint if needed.',
};

function signal(text, r) {
  if (!r.ok || r.pluginId === 'emergency-crisis' || (r.route === 'creative_passthrough' && !r.requirementGuidance)) return '';
  if (r.projectReview) return [r.projectReview.guidance, r.requirementGuidance,
    r.projectReview.kind==='website' ? 'For a trusted local preview with a gallery record, prepare a local inspection plan and use FlawGate project inspect or arm. Keep manual checks open until reviewed.' : ''
  ].filter(Boolean).join(' ');
  if (r.requirementGuidance && r.pluginId !== 'saas-vendor') return r.requirementGuidance;
  if (/^(?:make it better|revise it|one more revision|redo the layout|keep what works)[.! ]*$/i.test(text)) {
    return 'Check the current task and earlier explicit requirements in this conversation. Keep their exact scope, order and quantities. Recheck the result after edits. No new permission is implied.';
  }
  if (INTERVIEW.test(text)) return REASON.interview;
  if (r.pluginId === 'saas-vendor') {
    const v = r.evaluation?.metrics;
    if (r.gateAction === 'ASK_FIRST' || r.evaluation?.scoring.suggestedVerdict === 'NEEDS_INPUTS') {
      return 'Confirm seat counts, price and billing period before quoting savings or scoring this offer.';
    }
    const { year1_cost: total, annual_unused_seat_waste: idle, currency } = v || {};
    if (['USD','EUR','INR','GBP'].includes(currency) && [total,idle].every(n => Number.isFinite(n) && n >= 0 && n <= 1e12) &&
        idle <= total && !r.mixedCurrency?.detected) {
      return 'Estimated year-one cost ' + currency + ' ' + total + '. Unused capacity ' + currency + ' ' + idle +
        ' per year. Verify the quoted terms. Unused capacity is not guaranteed savings.';
    }
    return 'Verify billing period and currency before comparing prices.';
  }
  if (r.gateAction === 'ASK_FIRST' && r.clarity?.bankUsed === 'universal') {
    const id = r.clarity.questions[0]?.id;
    if (Object.hasOwn(REASON, id)) return REASON[id];
  }
  if (SOURCE.test(text) && !/[:\n]/.test(text)) return REASON.source;
  if (DEPENDENCY.test(text)) return 'Preserve prerequisites and approval status. Keep conditional promises conditional.';
  if (TERMS.test(text) && /\b(?:accept|agree|sign|terms|renew|order form|contract|commit)\b/i.test(text)) {
    return 'Compare the written commitment with any verbal assurance. Identify the specific obligation to confirm before agreeing.';
  }
  if (r.sycophancyPressure || PRESSURE.test(text)) return 'Test the premise against the available evidence. Explain what could change the decision.';
  return '';
}

export function preSubmit(event) {
  if (event?.hook_event_name !== 'UserPromptSubmit' || event.agent_id || typeof event.prompt !== 'string') return {};
  if (isRoutine(event.prompt)) return {};
  const preview = /^\s*fg\?(?:\s|$)/i.test(event.prompt);
  const text = event.prompt.replace(/^\s*fg\?(?:\s|$)/i, '').trim();
  const checked = text.length > 0 && text.length <= 24000;
  const note = checked ? signal(text, runUniversalKernel(text, { tier: 'frontier', council: false, luckMode: false })) : '';
  if (preview) {
    return { decision: 'block', reason: 'FlawGate preview · ' + (note || (checked ? 'No extra guidance for this prompt.' :
      'Enter a prompt of up to 24,000 characters.')) + ' Remove fg? to continue.' };
  }
  if (!note) return {};
  return {
    systemMessage: note.length > 400 ? 'FlawGate · Check what must survive the change and verify the delivered result.' : 'FlawGate · ' + note,
    hookSpecificOutput: {
      hookEventName: 'UserPromptSubmit',
      additionalContext: 'FlawGate preflight already ran for this turn. Skip duplicate FlawGate calls. ' + note +
        ' Keep the requested output format.',
    },
  };
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) dispatch();

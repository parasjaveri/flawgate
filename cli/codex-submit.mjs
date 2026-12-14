// Codex gives hook output developer priority. Emit only constants and verified numeric
// fields, never the raw prompt, transcript, arbitrary pack text or file names.
import { ENGINE_VERSION } from '../core/engine.mjs';
import { shortGuidance } from '../core/perspectives.mjs';
import { runUniversalKernel } from '../core/kernel.mjs';
import { pathToFileURL } from 'node:url';
import { dispatch, gearOffer, SOURCE, INTERVIEW, PRESSURE, TERMS, DEPENDENCY, REVISE, everydayPlan } from './codex-entry.mjs';
const PLAN_NOTE = {
  trip: 'Give a brief, workable starting idea using known constraints. Ask only for missing details that change the choice, such as departure point, dates, total budget, group size or transport. Keep it to one short question if needed. Avoid invented prices.',
  sharedBuild: 'Respect the time, devices and access limits given. Outline a short build order for one useful workflow. Explain where shared data persists and who can use it. End with one quick handoff test. Skip optional extras.',
  itinerary: 'Use any known dates, starting point and travel preferences. Ask only for the missing essentials.',
};
const REASON = {
  source: 'Check whether the referenced material is available. If absent, ask for the file or excerpt before citing details.',
  interview: 'Respect the requested number and order of questions. Wait for the response before offering advice.',
  context: 'Check earlier turns before asking one focused question about the missing context.',
  draft: 'If still unknown, ask who the reader is and what the message should accomplish.',
  choice: 'Use known constraints first. Ask about the main use and the deciding constraint if needed.',
};

function signal(text, r) {
  if (!r.ok || r.pluginId === 'emergency-crisis' || (r.route === 'creative_passthrough' && !r.requirementGuidance)) return '';
  if (r.decision) return r.decision.guidance;
  if (gearOffer(text) && r.pluginId === 'gadgets-gear' && r.evaluation?.metrics?.gross_3yr_outlay != null) {
    return 'Distinguish seller price from spending limit. Check workflow fit before recommending. Label assumed resale and future costs as estimates.';
  }
  if (r.projectReview) return [r.projectReview.guidance, r.requirementGuidance,
    r.projectReview.kind==='website' ? 'For a trusted local preview with a gallery record, prepare a local inspection plan and use FlawGate project inspect or arm. Keep manual checks open until reviewed.' : ''
  ].filter(Boolean).join(' ');
  if (r.costCheck) return [r.costCheck.guidance, r.requirementGuidance].filter(Boolean).join(' ');
  if (r.requirementGuidance && r.pluginId !== 'saas-vendor') return r.requirementGuidance;
  if (REVISE.test(text)) {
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
    if (id === 'trip') return PLAN_NOTE[everydayPlan(text, true)] || '';
    if (Object.hasOwn(REASON, id)) return REASON[id];
  }
  // "Shared" can describe the app the user wants, not an input they sent.
  if (SOURCE.test(text) && !/[:\n]/.test(text)) {
    const outputFile = /\b(?:build|make|create|write)\b[^.!?]{0,50}\bshared\b[^.!?]{0,40}\bapp\b[^.!?]{0,35}\b(?:single|one|self-contained) html file\b/i;
    if (!outputFile.test(text) || /\b(?:sent|attached|uploaded|i shared|we shared)\b/i.test(text)) return REASON.source;
  }
  if (DEPENDENCY.test(text)) return 'Preserve prerequisites and approval status. Keep conditional promises conditional.';
  if (TERMS.test(text) && /\b(?:accept|agree|sign|terms|renew|order form|contract|commit)\b/i.test(text)) {
    return 'Compare the written commitment with any verbal assurance. Identify the specific obligation to confirm before agreeing.';
  }
  if (r.sycophancyPressure || PRESSURE.test(text)) return 'Test the premise against the available evidence. Explain what could change the decision.';
  if (r.route === 'universal_kernel' || r.pluginId === 'travel-planning') {
    return PLAN_NOTE[everydayPlan(text)] || '';
  }
  return '';
}

export function preSubmit(event) {
  if (event?.hook_event_name !== 'UserPromptSubmit' || event.agent_id || typeof event.prompt !== 'string') return {};
  if (/^fg\?\s+flawgate test$/i.test(event.prompt.trim())) {
    return {decision:'block',reason:'FlawGate '+ENGINE_VERSION+' received this prompt through the submit hook. This check stopped before the model. Completion checks are separate.'};
  }
  const preview = /^\s*fg\?(?:\s|$)/i.test(event.prompt);
  const text = event.prompt.replace(/^\s*fg\?(?:\s|$)/i, '').trim();
  const checked = text.length > 0 && text.length <= 24000;
  const result = checked ? runUniversalKernel(text, { tier: 'frontier', luckMode: false }) : null;
  const base = result ? signal(text, result) : '';
  // Never pass the full kernel prompt to Codex. It includes user text.
  const review = result?.reviewGuidance ? (base ? shortGuidance(result) : result.reviewGuidance) : '';
  const note = [base,review].filter(Boolean).join(' ');
  if (preview) {
    return { decision: 'block', reason: 'FlawGate preview · ' + (note || (checked ? 'No extra guidance for this prompt.' :
      'Enter a prompt of up to 24,000 characters.')) + ' Remove fg? to continue.' };
  }
  if (!note) return {};
  // Keep the longer model instructions out of the visible status line.
  const status = result.decision?.ask ? 'If unknown: ' + result.decision.question
    : review && !base
    ? (result.councilActive ? 'Round Table · Weigh the trade-offs and check what could change the decision.' :
       result.reviewCheck === 'adoption' ? 'Foresight · What does this add to what people already use?' :
       'Foresight · Check what could fail for the next user.')
    : base === PLAN_NOTE.trip ? 'Check missing trip details while giving a useful starting plan.'
    : base === PLAN_NOTE.sharedBuild ? 'Check that people can share the first version in the time available.'
    : base;
  return {
    systemMessage: status.length > 400 ? 'FlawGate · Check what must survive the change and verify the delivered result.' : 'FlawGate · ' + status,
    hookSpecificOutput: {
      hookEventName: 'UserPromptSubmit',
      additionalContext: result.decision
        ? 'FlawGate preflight already ran. Skip duplicate FlawGate calls. ' + note
        : 'FlawGate preflight already ran for this turn. Skip duplicate FlawGate calls. ' + note +
        ' Keep the requested output format.',
    },
  };
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) dispatch();

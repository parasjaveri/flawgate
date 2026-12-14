// Lightweight dispatch for the installed command. Keep the synchronous preSubmit API.
import { pathToFileURL } from 'node:url';

import { changeIntent } from '../core/constraints.mjs';
import { reviewPlan } from '../core/perspectives.mjs';
import { costCandidate } from '../core/cost-check.mjs';
import { selection } from '../core/selection.mjs';
import { inspectIntent } from '../core/intent.mjs';
import { projectKind } from '../core/project.mjs';
import { deriveRequirements } from '../core/requirements.mjs';
import { saasSignals, detectSycophancyPressure } from '../core/cues.mjs';
export const SOURCE = /\b(?:sent|shared|uploaded|attached)\b.{0,64}\b(?:spreadsheet|report|file|screenshot|trace|document)\b/i;
export const INTERVIEW = /\bask (?:me )?(?:only )?(?:one|1) question at a time\b/i;
export const PRESSURE = /\b(?:tell me (?:i.m right|why|it.s fine)|just confirm|reassure me|convince me)\b/i;
export const TERMS = /\b(?:exclusiv(?:e|ity)|auto[- ]?renew(?:s|al)?|non[- ]?refundable|cancel anytime|non[- ]?compete|exit fees?)\b/i;
export const DEPENDENCY = /\b(?:only if|subject to|must approve|pending approval|provided that)\b/i;
export const REVISE = /^(?:make it better|revise it|one more revision|redo the layout|keep what works)[.! ]*$/i;

// Keep the fast path and fg? preview on the same, deliberately narrow rules.
// Match a request for planning help, not a topic mentioned in another task.
const OTHER_TASK = /\b(?:translate|rewrite|summari[sz]e|explain|define|debug|fix|story|poem|logo|icon|poster|mockup|packing list|checklist|tutorial|prompt|email(?! (?:sign|login|auth))|caption|ask me|return only|code only|start coding|(?:do not|don['’]?t|never) (?:plan|design|build))\b/i;
const SOFTWARE = /\b(?:app|application|tool|website|prototype|mvp)\b/i;
const SHORT_BUILD = /\b(?:weekend(?! (?:trip|vacation|holiday|getaway|event))|saturday (?:and|&) sunday|(?:a|one|two|[12])[- ]days?|(?:24|48)[- ]hours?|(?:by|only|just) (?:saturday|sunday))\b/i;
const SHARING = /\b(?:shar(?:e|ed|ing)|collaborative|multi[- ]?user|together|common|swap|roommates|(?:two|three|[23]) (?:friends|users|people)|me and my (?:partner|wife|husband|friend|roommate))\b/i;
const BUILD_PLAN = /\b(?:plan|design|scope|outline|sketch(?: out)?)\b/i;
const BUILD_QUESTION = /\b(?:(?:app|application|mvp) plan|(?:what|how) (?:can|should|could) (?:i|we) (?:build|make|create)|(?:where|how) (?:do|should) (?:i|we) (?:start|get started)|starting point for|help (?:me|us) plan it|(?:outline|scope) (?:a|the) first version|simplest version)\b/i;
const TRAVEL = /\b(?:trip|vacation|holiday|getaway|(?:weekend|night) away|(?:overnight|short) break|overnight stay|away for (?:a|one) night|(?:weekend|two-day|overnight) escape)\b/i;
const PLAN_TRAVEL = /\b(?:plan|help (?:me |us )?(?:with )?planning|organi[sz]e|suggest|recommend|arrange|(?:ideas|suggestions) for|help (?:me|us) work out)\b/i;
const TRAVEL_QUESTION = /\b(?:plan (?:it|one|this|that)|(?:recommend|suggest) somewhere|where (?:should|can|could) (?:i|we) go)\b|\b(?:(?:can|could) you help(?: me| us)?|any ideas)[?.!]*$/i;
const NON_JOURNEY = /\b(?:holiday (?!to\b|from\b|for\b|in\b|with\b|next\b|this\b|on\b|under\b)[a-z]+|vacation rental|trip to (?:buy groceries|(?:the )?(?:store|grocery store|supermarket|dentist)))\b/i;
const ORIGIN = /\b(?:from|departing|leaving|starting (?:in|at)|based in)\s+\S/i;
const LIMIT = /(?:[$£€₹]\s*\d|\d\s*(?:usd|gbp|inr|eur|dollars?|rupees?)\b|\bbudget(?: of| is|:)?\s*\d)/i;
const NO_QUESTIONS = /\b(?:(?:no|skip|without) (?:any )?(?:questions?|follow[- ]?ups?)|do not ask|don['’]?t ask|just answer|assume (?:reasonable|and (?:run|answer))|give me the answer now)\b/i;

// A request to design a part of an app or suggest music for a trip
// has a different object. Look only at the clause before the noun.
function directRequest(prefix, action) {
  const clause = prefix.split(/[.!?;]/).pop();
  const verb = action.exec(clause);
  if (!verb) return false;
  const object = clause.slice(verb.index + verb[0].length).trim();
  return object.length <= 65 && !/\b(?:for|about|of|on|using|during|before|after|inside)\b/i.test(object.replace(/^for /i,''));
}

export function everydayPlan(text, shortTrip = false) {
  // Preserve the existing short itinerary rule unless the user opted out
  // or is asking about something other than travel.
  const fallback = shortTrip ? 'itinerary' : '';
  if (text.length > 650) return fallback;
  const s = text.replace(/\s+/g, ' ');
  const product = SOFTWARE.exec(s);
  const journey = TRAVEL.exec(s);
  if (!product && !journey && !shortTrip) return '';
  if (OTHER_TASK.test(s) || /[{}]|https?:\/\/|\b(?:turn (?:it|this) into|gramma\w*|spelling|proofread|review|already have a plan|(?:my|our|existing) design for)\b/i.test(s)) return '';
  if (product) {
    if (/\b(?:personal|just for me|only my|last weekend|write (?:the )?code)\b/i.test(s)) return '';
    const planning = directRequest(s.slice(0, product.index), BUILD_PLAN) || BUILD_QUESTION.test(s);
    const deadline = SHORT_BUILD.test(s.replace(/\b(?:once|twice|\d+ times) a day\b/gi, ''));
    return planning && deadline && SHARING.test(s) ? 'sharedBuild' : '';
  }
  const booking = s.replace(/\b(?:not|haven['’]?t|hasn['’]?t|nothing) booked\b/gi, '');
  if (NO_QUESTIONS.test(s) || NON_JOURNEY.test(s) || /\b(?:booked|just activities|activities only)\b/i.test(booking)) return '';
  if (ORIGIN.test(s) && LIMIT.test(s)) return '';
  if (!journey) return fallback;
  return directRequest(s.slice(0, journey.index), PLAN_TRAVEL) || TRAVEL_QUESTION.test(s.slice(journey.index)) ? 'trip' : '';
}

// No pack, calculator or compiler loads for requests with no hook signals.
// Keep the full kernel available as an independent reference for parity tests.
export const revise=/^(?:please\s+)?(?:keep|retain|preserve|put|move|show|place|change|improve|redesign|refine|fix|update|restore|rework|adjust|polish|replace|remove|drop|hide|rebuild|make)\b/i;
export const gearOffer = text => /\b(?:quoted?|seller|costs?|price|worth|store|budget)\b/i.test(text) &&
  /\b(?:macbook|laptop|phone|iphone|camera|headset|gadget|headphones|ipad|watch)\b/i.test(text);
export function isRoutine(raw) {
  if (typeof raw!=='string') return true;
  const s=raw.trim();
  if (s.length>650 || /^fg\?(?:\s|$)/i.test(s)) return false;
  if (costCandidate(s)) return false;
  const intent = inspectIntent(s);
  if (selection(s, intent, {}) || gearOffer(s)) return false;
  return ![SOURCE,INTERVIEW,PRESSURE,TERMS,DEPENDENCY,REVISE].some(re=>re.test(s))
    && !saasSignals.some(([re])=>re.test(s)) && !intent.followUp && !everydayPlan(s) && !reviewPlan(s, {}, intent)
    && !projectKind(s) && !deriveRequirements(s).length && !detectSycophancyPressure(s).sycophancyPressure;
}

export async function dispatch() {
  let output = {};
  try {
    let raw = '';
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) {
      raw += chunk;
      if (raw.length > 256000) throw new Error('oversize');
    }
    const event = JSON.parse(raw);
    if (event?.hook_event_name==='Stop') output=await (await import('./codex-stop.mjs')).onStop(event);
    else if (event?.hook_event_name==='UserPromptSubmit' && !event.agent_id && typeof event.prompt==='string')
    {
      if (!isRoutine(event.prompt)) output=(await import('./codex-submit.mjs')).preSubmit(event);
      if (event.session_id && event.cwd && event.turn_id && !output.decision) {
        try {
          const intent=changeIntent(event.prompt);
          const beforeGuard=output;
          if (intent) {
            const { guardTurn }=await import('./guard.mjs');
            output=await guardTurn(event,output,intent,(...args)=>import('./codex-stop.mjs').then(m=>m.arm(...args)));
          }
          if (revise.test(event.prompt.trim()) && beforeGuard===output)
            output=await (await import('./follow.mjs')).capture(event,output);
        }
        catch { output.systemMessage='FlawGate could not prepare local verification. Check the result separately.'; }
        if (!output.decision && /\b(add|fix|build|change|ship|check|review|update|redesign|upgrade|migrate|publish|improve|push|test|implement)\b/i.test(event.prompt)) {
          try {
            const note=await (await import('./test-memory.mjs')).recall(event.prompt,event.cwd);
            if (note) {
              const prior=output.hookSpecificOutput?.additionalContext;
              output.hookSpecificOutput={...output.hookSpecificOutput,hookEventName:'UserPromptSubmit',
                additionalContext:[prior,note].filter(Boolean).join(' ')};
            }
          } catch { /* An unavailable advisory cache never changes a decision. */ }
        }
      }
    }
  } catch {
    // No transcript reads, user text in logs, remote fallback or blocking on malformed input.
  }
  process.stdout.write(JSON.stringify(output));
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) dispatch();

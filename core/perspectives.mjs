// Shared by the kernel and the lightweight Codex dispatcher. No model calls,
// transcript reads or external experts. Guidance contains only fixed strings.
import { inspectIntent } from './intent.mjs';

const explicitTable = /\b(?:round\s*table of (?:experts|advisors|specialists)|(?:use|give me|bring in|convene|run|ask|show|consult|gather|call|want|need|have|apply) (?:a |the |your |an )?(?:expert )?(?:round\s*table|council|panel)|(?:four|4|multiple|different) (?:expert )?(?:perspectives|viewpoints|experts|angles)|council of (?:experts|advisors)|perspectives? from experts?|expert panel|what would (?!you |i |we |it |this |that |a round table )[a-z0-9 .'-]{2,32} (?:do|think|say)|how would (?!you |i |we |it |this |that )[a-z0-9 .'-]{2,32} (?:think|handle|organize|approach))\b|^round\s*table\s*[:?]/i;
const explicitCheck = /\b(?:(?:use|run|apply|try|with|include) (?:flawgate[- ])?foresight|flawgate[- ]foresight|what (?:could|might) (?:still )?go wrong|what (?:am i|are we) overlooking|what (?:am i|are we) missing before|pressure[- ]test (?:my|our|this|the) (?:plan|decision|launch|strategy))\b/i;
const optOut = /\b(?:skip|without|no|avoid|disable|turn off|do not (?:use|include|run)|don't (?:use|include|run)) (?:any |a |the |your )?(?:flawgate[- ]?)?(?:expert )?(?:round\s*table|council|panel|perspectives?|foresight|review|analysis)\b/i;
const small = /\b(?:translat\w*|rephrase|proofread|grammar|spelling|summari[sz]e|typo|jokes?|haiku|poem|lyrics|captions?|taglines?|synonym|trivia|define|syntax|regex|one[- ]liner|tiny html|short answer|quick answer|just (?:answer|the|tell)|don't overthink|quick help|lol|bhai|yaar|no explanation|no commentary|code only|only (?:code|html|json)|return only|nothing else|[1-3] words?|one (?:word|sentence|line)|yes or no)\b/i;
const writing = /\b(?:rewrite|reword|polish|draft|compose|write)\b[^.!?]{0,48}\b(?:reply|response|note|invitation|paragraph|passage|sentence|text|description|speech|email|mail|announcement|message|essay|post|acceptance|letter|bio|brief|summary)\b/i;
const artifact = /\b(?:write|draft|edit|review|format|fix|change|name|design|suggest|convert|create|add|give me)\b[^.!?]{0,55}\b(?:titles?|invites?|invitation|posters?|names?|messages?|notes?|cards?|buttons?|css|headlines?|logos?|icons?|emails?|subjects?|captions?|fonts?|colou?rs?|copy|wording|commit message|sample|prompts?|definitions?|examples?|sentences?)\b/i;
const strategicAction = /\b(?:start|grow|scale|expand|fund|position|moneti[sz]e|save|turn around|launch)\b[^.!?]{0,44}\b(?:business|company|startup|product|shop|practice|service|firm)\b/i;
const decision = /\b(?:should (?:i|we|our|the)|would (?:you|it)|talk (?:us|me) through whether|do (?:i|we) (?:choose|take|need|launch|ship|accept|buy|hire|renew|switch|go)|what (?:would|should|if)|which (?:one|option|approach|path|strategy|offer|plan|company|vendor|platform)|how (?:can|should|would|do) (?:we|i|you)|help (?:us|me) (?:choose|pick|decide|weigh|prioriti[sz]e)|decid\w*|choosing|worth|weigh\w*|compare|torn between|recommend|trade[- ]?offs?|pros and cons|best (?:way|option|approach)|advise|prioriti[sz]e|strategy for)\b/i;
const stakes = /\b(?:jobs?|job offers?|(?:accept|decline|take) (?:the|this|their) offer|offered (?:me|us) (?:a |the )?(?:role|position)|career|commute|salary|resign|quit|relocat\w*|hiring|hire|outsource|staff|freelanc\w*|business|customers?|clients?|startup|revenue|pricing|profit|launch\w*|releas\w*|rollout|roll out|go live|deploy\w*|ship(?:ping)?|production|rollbacks?|subscriptions?|contract|sign(?:ing)?|renew\w*|vendors?|suppliers?|budget|savings|rent|lease|mortgage|invest\w*|deadlines?|downtime|migrat\w*|backups?|data loss|existing data|records|database|architecture|scale|pay cut|buying|purchase|team|product|roadmap|websites?|monthly plan|annual plan|pay (?:for|monthly|annually)|\d[\d,]* (?:active )?users)\b|[$£€₹]\s*\d/i;
const alternatives = /\b(?:or|vs\.?|versus|instead of|between|rather than|but|trade[- ]?offs?|pros and cons|despite|at the cost of|while keeping|without losing|compared (?:with|to))\b/i;
const commitment = /\b(?:accept|say yes|turn down|decline|quit|leave|take|switch|move|buy|lease|commit|hire|outsource|invest|sign|migrate|ship|launch|deploy|release|renew|roll out|go live|shut down|rebuild|replace|raise|cut|price|rewrite|prioriti[sz]e|expand)\b/i;
const strategy = /\b(?:growth|pricing|product|business|go.to.market|launch|market entry|sales|migration|retention|hiring) strateg(?:y|ies)\b/i;
const actionable = /\b(?:plan|design|build|choose|set up|organize|create|review|help|assess|propose|evaluate|improve|develop|test|check)\b/i;
const goLive = /\b(?:before (?:we |i |our |the )?(?:launch|release|rollout|publishing|deploy\w*|sign\w*|send\w*|ship\w*|go live)|ready (?:for (?:launch|production|release)|to (?:go live|ship|launch|publish|release))|go[ /-]no[ /-]go|roll(?:ing)? out to|launch readiness|release readiness)\b/i;
const dataRisk = /\b(?:two|both|several|multiple|different|\d+) (?:browser )?(?:tabs|devices|people|phones|users|editors)\b|\b(?:concurrent\w*|simultaneous\w*|same time|shared|sync\w*|already saved|old entries|existing (?:entries|records|data)|saved (?:records|data|entries))\b/i;
const storage = /\b(?:sav\w*|edit\w*|expense\w*|records?|entries|overwrite|purchases?|changes|data|orders?|updates?|track\w*|sync\w*|persist\w*|bookings?|balances?)\b/i;
const preservation = /\b(?:keep|without losing|save|retain|preserve|recover)\b[^.!?]{0,60}\b(?:data|entries|records|transactions|history|totals|balances|settings)\b/i;
const transfer = /\b(?:migrat\w*|upgrad\w*|redesign\w*|import\w*|mov(?:e|ing)|replac\w*|los(?:e|ing))\b/i;
const handoff = /\b(?:online ordering|take orders online|handoff|hand (?:it |this )?off|onboard\w*|sign[- ]?up|checkout|invitation link|first[- ]time users?|new users?|first customers?|payment flow|customer journey)\b/i;

// Exclude quotations, examples and descriptions of a feature from automatic
// activation. Resolve the original, undistilled request, not pasted body text.
export function reviewPlan(text, options = {}, intent) {
  if (typeof text !== 'string' || !text.trim() || text.length > 24000) return null;
  const forced = options.council === true || options.foresight === true;
  if (text.length > 3200 && !forced) return null;
  const s = text.replace(/[‘’]/g,"'").replace(/\x60{3}[\s\S]*?\x60{3}|"[^"]*"|“[^”]*”|\x60[^\x60]*\x60/g,' ')
    .replace(/\s+/g,' ').trim();
  const task = s === text && intent ? intent : inspectIntent(s);
  if (task.followUp || (!forced && (!s || task.definition || optOut.test(s) || small.test(s) ||
      artifact.test(s) || writing.test(s) || /^(?:(?:please|can you|could you) )?(?:explain|describe|list|what (?:is|are|does)|how (?:is|does)|what's the meaning)\b/i.test(s) ||
      /\b(?:round table (?:for (?:the )?(?:kitchen|dining|living)|with (?:four|six|eight|\d+) (?:chairs|legs|seats))|dining table|round tablecloth)\b/i.test(s)))) return null;
  const explicit = explicitTable.test(s);
  const askedCheck = explicitCheck.test(s);
  if (!forced && task.output && !explicit && !askedCheck) return null;
  const shared = dataRisk.test(s) && storage.test(s);
  const migration = preservation.test(s) || transfer.test(s) && /\b(?:records|entries|saved|data|database|customers?|accounts?|production|service|users?)\b/i.test(s);
  const launch = goLive.test(s);
  const rollout = /\b(?:go live|launch|ship|deploy|roll out|release)\b/i.test(s);
  const shopTalk = /\b(?:launch|shipping|release|job|price|data|migration|team|client|product) (?:date|time|name|address|title|spelling|icon|button|logo|emoji|number|format|size|label|colour|color|font)\b/i.test(s);
  if (!forced && !explicit && !askedCheck && shopTalk && !launch) return null;
  const journey = handoff.test(s) && (actionable.test(s) || launch || decision.test(s));
  const choice = decision.test(s);
  const consequence = stakes.test(s);
  const fork = alternatives.test(s);
  const highImpact = choice && ((consequence && (fork || commitment.test(s))) ||
    (fork && (shared || migration || journey)) || (launch && consequence));
  const strategic = (strategicAction.test(s) && (choice || actionable.test(s))) ||
    (strategy.test(s) && (choice || actionable.test(s) || /\b(?:where (?:do|should) (?:i|we) (?:start|begin)|need[s]? (?:a|an))\b/i.test(s))) ||
    (choice && consequence && /\b(?:what (?:to|should (?:we|i)) (?:build|focus on|prioriti[sz]e) first|how should (?:we|i) price)\b/i.test(s));
  const requested = explicit || options.council === true;
  const council = typeof options.council === 'boolean' ? options.council : explicit || highImpact || strategic;
  const risk = (shared && (choice || actionable.test(s) || transfer.test(s) || /\b(?:make sure|never|must|prevent|avoid)\b/i.test(s))) ||
    (migration && (choice || actionable.test(s) || /\b(?:keep|preserve|without losing|before)\b/i.test(s))) ||
    (launch && (choice || actionable.test(s) || /\b(?:ready|risk\w*|miss\w*|go[ /-]no[ /-]go)\b/i.test(s))) || journey;
  const foresight = typeof options.foresight === 'boolean' ? options.foresight :
    askedCheck || council || (options.council !== false && risk);
  if (!council && !foresight) return null;
  const check = shared && /\b(?:tabs?|same time|simultaneous\w*|concurrent\w*|two users|multiple users)\b/i.test(s) ? 'concurrent'
    : migration ? 'migration' : shared || journey ? 'handoff' : (launch || (rollout && !/\b(?:initial|first|early) release\b/i.test(s))) ? 'release' : 'decision';
  return { council, foresight, requested, check };
}

const tests = {
  concurrent: 'Open two tabs before editing. Save in each, reopen and verify both edits survive or a conflict is shown.',
  migration: 'Test a copy with existing records before and after the change. Check totals, a new entry and recovery.',
  handoff: 'Try the handoff as the next person. Verify what they can actually access, change and reopen.',
  release: 'Find one failure a passing check could miss. Try the smallest real user journey and identify a fallback.',
  decision: 'Identify the assumption most likely to change the choice and the cheapest way to test it.',
};

export function reviewGuidance(plan) {
  const parts=[];
  if (plan.council) parts.push(
    'Weigh the user’s constraints from four perspectives. Consider a practitioner, a benchmark organization, a specialist team and an outsider. Never imply consultation.',
    plan.requested ? 'Show separate views only if requested, then synthesize.' : 'Give one synthesis. Do not narrate the panel.'
  );
  if (plan.foresight) parts.push(tests[plan.check], 'Respect permissions. Separate proposed checks from verified results.');
  return parts.join(' ');
}

// Preserve the primary warning and keep Codex's secondary advice short.
export function shortGuidance(result) {
  const table = result.councilActive ? 'Weigh practitioner, benchmark, specialist and outsider views. Synthesize unless asked for each.' : '';
  const check = !result.foresightActive ? '' :
    result.reviewCheck === 'decision' ? 'Find the pivotal assumption and cheapest test.' : tests[result.reviewCheck];
  return [table,check].filter(Boolean).join(' ');
}

// This is also a fallback for clients which can only load the installed skill.
export const REVIEW_FALLBACK = 'For consequential choices with real trade-offs, silently weigh the views of a practitioner, a benchmark organization, a specialist team and an outsider. Check risky handoffs and changes for one overlooked failure. Suggest the cheapest useful test. Respect constraints and report only what changes the answer. Show separate views only on request. Skip routine tasks and do not imply other people or models were consulted.';

// Shared by the kernel and the lightweight Codex dispatcher. No model calls,
// transcript reads or external experts. Guidance contains only fixed strings.
import { inspectIntent } from './intent.mjs';
import { projectContext, isCosmeticEdit } from './project.mjs';
import { replayRequirements } from './requirements.mjs';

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
// An existing record-keeping tool may be described by its use rather than
// by a schema or migration. Require both prior use and an actual change.
const recordTool = /\b(?:trackers?|ledgers?|logbooks?|notebooks?|journals?|(?:spending|money|payment|time|workout|food|habit|activity|daily|expense|reading|mileage) logs?|(?:budget|inventory|expense|invoic\w*|booking|checklist|to-do|notes?|recipe) (?:apps?|tools?|lists?|systems?))\b/i;
const trackingUse = /\b(?:i|we) (?:track|log|record|save|store|keep) [^.!?]{1,56}\b(?:in|with|using) (?:this|our|my|the) (?:(?:inventory|booking|expense|budget|recipe|checklist|notes?) )?(?:app|tool|system)\b/i;
const inUse = /\b(?:my|our|existing|current|already|daily|every day|been using|(?:i|we)(?:'ve| have)? (?:still )?use[d]?|for (?:a few )?(?:days|weeks|months|years)|in use)\b/i;
// Distinguish changing the tool from entering data or fixing a device.
const softwareChange = /\b(?:redesign\w*|rework|moderni[zs]e|tidy|revamp|rebuild|clean up|(?:fresh|new) look|easier to (?:read|use)|look (?:better|cleaner|nicer)|cleaner (?:design|layout|interface|look|ui|screen))\b/i;
const featureChange = /\b(?:add|let (?:me|us)|introduce|enable|support|include|allow|change|update|improve|(?:i|we)(?:'d| would) like|could (?:i|we) have)\b[^.!?]{0,78}\b(?:filter\w*|sort\w*|search\w*|group\w*|fields?|labels?|tags?|folders?|charts?|graphs?|calendar|reports?|views?|categories|columns?|layout|interface|dashboard|design|export\w*|import\w*|functionality|features?|summar(?:y|ies)|find (?:items|records|entries)|see [^.!?]{1,30} separately)\b/i;
const organization = /\b(?:sort|group|filter) (?:the |my |our |this )?[^.!?]{1,54} by \w/i;
const directUpdate = /\b(?:update|upgrade|improve)\s+(?:(?:our|my|this|the|existing|old|current)\s+){1,3}[\w-]*(?: [\w-]+)?\s*(?:tracker|app|ledger|logbook|journal|system)\s*(?:[.!?]|$)/i;
const peripheral = /\b(?:firmware|straps?|stickers?|tracker (?:band|battery)|journal (?:entry|cover)|tracking number|delivery status|password|change my address|calendar event|to (?:this|that|one) (?:item|record|entry))\b/i;
const indirect = /^(?:(?:please|can you|could you) )?(?:can i|could i (?:add|change)|does|do (?:i|we)|how do|tell me how|write|draft|describe)\b|\b(?:how (?:do|can) i|my (?:presentation|article|resume|essay|email)|(?:in|using) (?:excel|google sheets))\b/i;

// A test suggestion never authorizes execution. Require an upgrade pair,
// a storage concern and an explicit test request before naming a local tool.
function localTrial(s) {
  if (!/\bhtml\b/i.test(s) || !/\b(?:test|check|verify)\b/i.test(s)) return false;
  // A request to read, explain or inspect is not a request to run code.
  const limited = /\b(?:instructions?|guide|test plan|test cases?|manual|static|read.only|only (?:read|review|inspect)|(?:inspection|code|screenshots?|analysis) only|do not|don't|never|no (?:browser|execution|testing|running)|without (?:opening|launching|running|executing)|untrusted)\b/i;
  const unrelated = /\b(?:remote|server|cloud|online|api|backend|spelling|typos?|headings?|contrast|broken links?)\b/i;
  if (limited.test(s) || unrelated.test(s)) return false;
  const how = /\b(?:how (?:do|can|should|to)|way to)\b/i.test(s);
  const explainTest = /\b(?:how (?:(?:do|can|should) (?:i|we)|to)|way to) (?:safely )?(?:test|check|verify)\b/i.test(s);
  // A repeated click is a different test from an import, an export or two
  // people saving. Require both app versions and the actual save gesture.
  const versions = /\b(?:upgrad\w*|old and (?:new|updated)|before and after|(?:both|two) (?:(?:offline|local|standalone|html|app) ){0,3}(?:versions|files|copies|apps))\b/i;
  const click = /\b(?:double[ -]?click(?:ing|ed)?|click(?:ing|ed)? (?:.{1,24} )?twice|twice (?:when|if) (?:i |we )?click)\b/i;
  const addition = /\b(?:add(?:s|ing|ed)?|sav(?:e[sd]?|ing)|submit(?:ted|ting)?)\b/i;
  if (/\b(?:offline|standalone|local|single[- ]file)\b/i.test(s) && versions.test(s) &&
      click.test(s) && addition.test(s)) {
    if (explainTest) return 'gestureGuide';
    return how ? false : 'gestureTrial';
  }
  if (how) return false;
  // Two exported documents can contain saved records without being an app.
  const app = recordTool.test(s) || /\b(?:apps?|application|localstorage)\b/i.test(s);
  // The app may be unnamed. Require both an upgrade and a direct question
  // about persistence, rather than inferring one from two HTML files.
  const persistence = /\bupgrad\w*\b/i.test(s) &&
    (preservation.test(s) || /\b(?:surviv\w*|persist\w*|remain intact|still load)\b/i.test(s));
  if (!app && !persistence) return false;
  if (!/\b(?:records|entries|localstorage|(?:saved|stored|existing|old) data)\b/i.test(s) ||
      !/\b(?:both|two|old and new|before and after|upgrad\w*|new version|replac\w*)\b/i.test(s)) return false;
  return 'trial';
}

function upgrading(s) {
  if (peripheral.test(s) || indirect.test(s)) return false;
  if (!(recordTool.test(s) && inUse.test(s)) && !trackingUse.test(s)) return false;
  return softwareChange.test(s) || featureChange.test(s) || directUpdate.test(s) || organization.test(s);
}
const handoff = /\b(?:online ordering|take orders online|handoff|hand (?:it |this )?off|onboard\w*|sign[- ]?up|checkout|invitation link|first[- ]time users?|new users?|first customers?|payment flow|customer journey)\b/i;

// A short follow-up has no subject. Only a caller-supplied matching project
// with an active, explicit data requirement may supply that missing context.
// Never include the contents of the record in the review guidance.
function scopedEdit(s, options) {
  if (!options.projectRecord || !isCosmeticEdit(s)) return false;
  const ctx = projectContext(options.projectRecord, options.projectId, options.projectScope);
  if (ctx?.kind !== 'software') return false;
  const protects = text => preservation.test(text) || /\b(?:saved|existing|stored) (?:data|entries|records|changes)\b/i.test(text);
  // A subsequent correction under the same ID is additive unless explicitly
  // superseded or withdrawn. Use the same active set as project show.
  if (options.projectRecord.entries?.length)
    return replayRequirements(options.projectRecord.entries,ctx.project,ctx.scope).some(r=>protects(r.statement));
  return ctx.corrections.some(c=>c.basis==='explicit' && c.priority==='required' && protects(c.text));
}

// Exclude quotations, examples and descriptions of a feature from automatic
// activation. Resolve the original, undistilled request, not pasted body text.
// An explicit review can end with evidence such as "Our design changes
// hid the buttons." Only discount the artifact match in that last sentence.
// The request and decision must stand alone without any writing assignment.
function reviewBackground(text) {
  const parts = text.match(/^((?:please )?(?:use|run|apply|convene) [^.!?]{1,100})[.!] ([^.!?]+)\? ([^.!?,;:]+)\.?$/i);
  if (!parts) return false;
  const [,request,question,evidence] = parts;
  if (!(explicitTable.test(request) || explicitCheck.test(request)) ||
      !decision.test(question) || !stakes.test(question) || !alternatives.test(question) ||
      artifact.test(request) || artifact.test(question)) return false;
  // Require a noun phrase or count before the ambiguous word. Keep direct
  // commands, extra clauses and new deliverable requests out of the exception.
  const match = artifact.exec(evidence);
  if (!match || /\b(?:and then|please|you|to|must|should|need|want|can|could|would)\b/i.test(evidence)) return false;
  if (evidence.split(/\band\b/i).slice(1).some(part => artifact.test(part))) return false;
  const prefix = evidence.slice(0,match.index).trim();
  return /^(?:the|my|our|their|its|his|her|these|those|\d+|one|two|three|four|five|six|seven|eight|nine|ten)(?: of (?:\d+|[a-z]+))?$/i.test(prefix);
}

// A pitch needs a reason to change the current workflow. Cosmetic edits and
// ordinary writing remain quiet. Match the task, never a particular vendor.
function adoptionReview(s, requested) {
  // A follow-up without a product is meaningful only in an explicit review.
  if (requested && /\b(?:examples?|demos?|pitch|marketing copy)\b[^.!?]{0,34}\bstill\b[^.!?]{0,32}\b(?:unclear|confusing|(?:doesn'?t|don'?t|does not|do not) make (?:any )?sense|make no sense|doesn't explain|don't explain)\b/i.test(s)) return true;
  const challenge = /\bwhy (?:(?:would|should|do|does|will) (?:\w+ ){1,4}|(?:i|we|they|you)(?:'d| would| should)? )(?:(?:ever|even) )?(?:need|use|add|install|pay for|choose|switch to|buy)\b/i.test(s)
    && /\b(?:already (?:have|has|use|uses|own|pay|can)|instead of|over (?:my|our|the|their)|when (?:we|i|they) can)\b/i.test(s);
  const positioning = /\b(?:product positioning|value proposition|position (?:our|my|this|the) (?:product|app|tool|service)|reason to (?:buy|switch|install))\b/i.test(s);
  const demo = /\b(?:(?:product|sales|launch|customer|marketing) demos?|demos? (?:of|for) (?:our|my|this|the) (?:product|tool|service|app|plugin))\b/i.test(s);
  const page = /\b(?:home ?page|landing page|product page)\b/i.test(s)
    && /\b(?:market(?:ing)?|sell|pitch|conversions?|benefits?|positioning|why|already use|differentiat\w*)\b/i.test(s);
  return challenge || ((positioning || demo || page) &&
    /\b(?:build|rebuild|create|make|design|redesign|show|improve|review|rework|rethink|plan|test|evaluate|compare|position|prepare)\b/i.test(s));
}

export function reviewPlan(text, options = {}, intent, afterSource = false) {
  if (typeof text !== 'string' || !text.trim() || text.length > 24000) return null;
  const forced = options.council === true || options.foresight === true;
  if (text.length > 3200 && !forced) return null;
  const s = text.replace(/[‘’]/g,"'").replace(/\x60{3}[\s\S]*?\x60{3}|"[^"]*"|“[^”]*”|\x60[^\x60]*\x60/g,' ')
    .replace(/\s+/g,' ').trim();
  const scoped = scopedEdit(s, options);
  const task = s === text && intent ? intent : inspectIntent(s);
  const trial = localTrial(s);
  const adoption = !optOut.test(s) && !small.test(s) && !writing.test(s) &&
    !/\b(?:css|font|button colou?r|typos?|logo size|padding|spacing|spelling)\b/i.test(s) && adoptionReview(s, options.foresight === true || explicitCheck.test(s));
  const sourceTrial = afterSource && task.followUp?.id === 'source' && trial;
  if ((task.followUp && !sourceTrial) || (!forced && (!s || task.definition || optOut.test(s) || small.test(s) ||
      (!scoped && !adoption && artifact.test(s) && !reviewBackground(s)) || writing.test(s) || /^(?:(?:please|can you|could you) )?(?:explain|describe|list|what (?:is|are|does)|how (?:is|does)|what's the meaning)\b/i.test(s) ||
      /\b(?:round table (?:for (?:the )?(?:kitchen|dining|living)|with (?:four|six|eight|\d+) (?:chairs|legs|seats))|dining table|round tablecloth)\b/i.test(s)))) return null;
  const explicit = explicitTable.test(s);
  const askedCheck = explicitCheck.test(s);
  // A checklist app is the subject. A request for a checklist is a format.
  if (!forced && task.output && !explicit && !askedCheck &&
      (!/\bchecklist apps?\b/i.test(s) || inspectIntent(s.replace(/\bchecklist apps?\b/gi, 'app')).output)) return null;
  if (sourceTrial) {
    if (options.foresight === false || options.council === false || optOut.test(s)) return null;
    return { council:false, foresight:true, requested:false, check:trial, afterSource:true };
  }
  const continuity = scoped || upgrading(s);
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
  const risk = adoption || Boolean(trial) || continuity || (shared && (choice || actionable.test(s) || transfer.test(s) || /\b(?:make sure|never|must|prevent|avoid)\b/i.test(s))) ||
    (migration && (choice || actionable.test(s) || /\b(?:keep|preserve|without losing|before)\b/i.test(s))) ||
    (launch && (choice || actionable.test(s) || /\b(?:ready|risk\w*|miss\w*|go[ /-]no[ /-]go)\b/i.test(s))) || journey;
  const foresight = typeof options.foresight === 'boolean' ? options.foresight :
    askedCheck || council || (options.council !== false && risk);
  if (!council && !foresight) return null;
  const check = trial || (shared && /\b(?:tabs?|same time|simultaneous\w*|concurrent\w*|two users|multiple users)\b/i.test(s) ? 'concurrent'
    : migration ? 'migration' : shared || journey ? 'handoff' : continuity ? 'continuity' : adoption ? 'adoption' : (launch || (rollout && !/\b(?:initial|first|early) release\b/i.test(s))) ? 'release' : 'decision');
  return { council, foresight, requested, check };
}

const tests = {
  adoption: 'Before building variants, ask why someone would add this to what they already use. Compare the same task with and without it. Show one observed difference and its consequence, or report a tie. If unclear, test the claim or ask one focused question first.',
  gestureGuide: 'Explain only. Do not run or open files. Suggest trusted offline copies and synthetic data. FlawGate project continuity --example double-click only prints a plan. Adapt it to the app. Check for a duplicate during the save and after restart.',
  gestureTrial: 'Only for trusted copies and authorized tests, adapt local project continuity --example double-click with synthetic data. Use --trial if supported. Check for a duplicate during the second tab’s save and after restart. Report gaps.',
  trial: 'Only for trusted copies and authorized tests, adapt local project continuity --example with synthetic data and run --trial if supported. Verify two tabs and a restart. Report untested gaps.',
  continuity: 'Keep existing workflows, constraints and stored data compatible. Default missing fields safely. Re-read before writes and merge the edit or block stale saves. Verify old data after upgrading in place and after two open views save and reopen.',
  concurrent: 'Open two tabs before editing. Save in each, reopen and verify both edits survive or a conflict is shown.',
  migration: 'Test a copy with existing records before and after the change. Check totals, a new entry and recovery.',
  handoff: 'Try the handoff as the next person. Verify what they can actually access, change and reopen.',
  release: 'Find one failure a passing check could miss. Try the smallest real user journey and identify a fallback.',
  decision: 'Identify the assumption most likely to change the choice and the cheapest way to test it.',
};

const conditionalTrial = 'If both files are available, check they are trusted and testing is authorized first. Then adapt local project continuity --example with synthetic data and use --trial if supported. Verify two tabs and a restart. Report gaps.';

export function reviewGuidance(plan, concise = false) {
  if (plan.afterSource) return plan.check==='trial' ? conditionalTrial :
    'If both files are available, keep the requested scope. '+tests[plan.check];
  // Only shorten the phrasing. Keep the original focus on the assumption
  // that could change the choice and the cheapest informative test.
  if (concise && plan.council && plan.foresight && !plan.requested && plan.check==='decision') {
    return 'Silently weigh constraints from practitioner, benchmark, specialist and outsider views. Never imply consultation. Give one synthesis. Identify the pivotal assumption and cheapest test. Respect permissions. Separate proposed checks from verified results.';
  }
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
  if (result.gateAction === 'ASK_FIRST' && result.reviewGuidance) return result.reviewGuidance;
  const table = result.councilActive ? 'Weigh practitioner, benchmark, specialist and outsider views. Synthesize unless asked for each.' : '';
  const check = !result.foresightActive ? '' :
    result.reviewCheck === 'decision' ? 'Find the pivotal assumption and cheapest test.' : tests[result.reviewCheck];
  return [table,check].filter(Boolean).join(' ');
}

// This is also a fallback for clients which can only load the installed skill.
export const REVIEW_FALLBACK = 'For consequential choices with real trade-offs, silently weigh the views of a practitioner, a benchmark organization, a specialist team and an outsider. Check risky handoffs and changes for one overlooked failure. Suggest the cheapest useful test. Respect constraints and report only what changes the answer. Show separate views only on request. Skip routine tasks and do not imply other people or models were consulted.';

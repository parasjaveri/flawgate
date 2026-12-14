/**
 * FlawGate v3.0.0 Universal First-Principles Kernel (`core/kernel.mjs`)
 * Pure JS, zero dependencies, zero `node:fs` (<2ms).
 *
 * Architectural Inversion (v2 16-Silos -> v3 Universal Kernel + Precision Plugins):
 * - Works on 100% of human & engineering questions with ZERO "Could not detect arena" dead ends.
 * - Pipeline:
 *     1. Lossless Distillation (`distillRawText` on long noisy pastes >700 chars)
 *     2. Universal Signal Extraction (numbers, currencies, percentages, sycophancy pressure)
 *     3. Smart Routing:
 *        - Deliverable Drafting -> `compileOutputGate` (strict or `--no-cap` Density-Only)
 *        - Creative / Visual / Trivial-Coding -> `creative_passthrough` (zero corporate framing / zero ASK_FIRST)
 *        - Known High-Stakes Domain -> Precision Domain Plugin (one of 24 exact calculators)
 *        - Everything Else -> Universal First-Principles Kernel (unit economics + inversion + 4th Lens)
 *     4. Pre-Answer Memory-Diff Clarity Gate (`analyzeClarity`): pulls profile/prompt/memory first;
 *        asks for missing evidence or a requested interview before generic domain checks.
 */

import { selection } from './selection.mjs';
import { reviewPlan, reviewGuidance } from './perspectives.mjs';
import { ENGINE_VERSION, round } from './engine.mjs';
import { checkCosts } from './cost-check.mjs';
import { estimateTokens } from './compiler.mjs';
import { distillRawText } from './distill.mjs';
import { detectArena, detectSycophancyPressure, parseRawText } from './parser.mjs';
import { compileOutputGate, detectDocType } from './output-gate.mjs';
import { formatUserProfileLine } from './profile.mjs';
import { selectScopedLessons } from './learn.mjs';
import { deriveRequirements, replayRequirements } from './requirements.mjs';
import { planProject, projectContext, projectKind, isCosmeticEdit } from './project.mjs';
import { inspectIntent, skipIncidentalPack, vendorOnly } from './intent.mjs';
import { analyzeClarity } from './clarify.mjs';
import { SIGNATURE_CLOSING_RULE, buildSignatureClosing } from './closing.mjs';
import { getPack, PACKS } from './registry.mjs';
import { evaluatePack } from './engine.mjs';
import { compileAuditContract } from './compiler.mjs';

const DRAFTING_INTENT_RE =
  /\b(write|draft|prepare|compose|generate|create)\s+(?:a|an|me\s+a|me\s+an|the)?\s*(?:\d+(?:\.\d+)?(?:\s*-\s*\d+)?\s*(?:pages?|words?)\s+)?(?:(?:decision|strategy|design|project|client|executive|creative|product|research|policy|legal|marketing|escalation|follow[- ]?up|investor\s+update|cold)\s+)?(urs|user\s+requirements?\s+specification|rfq|rfp|proposal|sow|statement\s+of\s+work|exec(?:utive)?\s+memo|memo|post[- ]?mortem|email|spec(?:ification)?|prd|brief(?=\s+(?:for|on|about|to|outlining|summarizing|covering)\b|\s*$|[.,;!?]))\b/i;

const TRANSACTION_INTENT_RE =
  /\b(buy|buying|purchase|renew|renewal|renewing|audit|evaluate|offer|quote|loan|emi|mortgage|invest|portfolio|negotiate|salary|equity|esop|trip|itinerary|vacation|shirt|trousers?|blazer|flat|apartment|plot|car|bike|build\s+vs\.?\s+buy)\b/i;

const CREATIVE_WRITING_RE =
  /\b((?:write|make|give|craft|do)\s+(?:me\s+)?(?:a\s+|an\s+)?(?:\w+\s+){0,4}roast\b|roast\s+of\b|roasting\b|haiku\b|limerick\b|sonnet\b|poem\b|poetry\b|parody\b|satire\b|stand[- ]?up\b|joke\b|jokes\b|brutally\s+funny|comedic\b|comedy\b|short\s+story|fanfic|bedtime\s+story|rap\s+battle|diss\s+track|in\s+the\s+voice\s+of\b|from\s+my\s+(?:\w+\s+){0,2}(?:cat|dog|pet|hamster|goldfish))\b/i;

const IMAGE_VISUAL_BRIEF_RE =
  /\b(?:design|generate|create|make|render|draw|sketch|illustrate|craft)\b[^.!?\n]{0,60}\b(?:hero\s+visual|visual\s+concept|brand\s+visual|hero\s+shot|image\b|illustration\b|poster\b|logo\b|artwork\b|wallpaper\b|packaging\s+visual|photorealistic|midjourney|dall[- ]?e|concept\s+art)\b/i;

const TRIVIAL_CODING_SYNTAX_RE =
  /\b(?:(?:how\s+(?:do\s+i|to|can\s+i)|syntax\s+(?:for|to)|snippet\s+(?:for|to)|one[- ]?liner\s+(?:for|to)|(?:give|write|show|help)\s+(?:me\s+)?(?:a\s+|an\s+|to\s+)?)\b[^?\n]{0,80}\b(?:python|javascript|typescript|css|html|sql|bash|regex|flexbox|grid|center\s+a\s+div|reverse\s+a\s+list|sort\s+an?\s+(?:array|list)|map\s+over|filter\s+an?\s+array|list\s+comprehension|mutat(?:e|ing)\s+the\s+original|slice\s+a\s+string|parse\s+json)\b|(?:give|write)\s+(?:me\s+)?a\s+regex\s+for\b)/i;

const CASUAL_MESSAGE_RE =
  /\b(?:write|draft|send|compose|give)\s+(?:me\s+)?(?:a\s+|an\s+)?(?:short\s+|quick\s+|casual\s+|warm\s+|friendly\s+)?(?:whatsapp|text|dm|sms)\s*(?:message|msg|note|reply)?\s+(?:to|for)\s+(?:my\s+)?(?:close\s+|best\s+)?(?:friend|buddy|bro|bhai|yaar|sister|brother|mom|dad|family|cousin|colleague)\b/i;

const HIGH_STAKES_GUARD_RE =
  /\b(urs|user\s+requirements?\s+specification|rfq|rfp|sow|statement\s+of\s+work|exec(?:utive)?\s+memo|board\s+update|21\s*cfr|astm|iso\s*\d+|99\.9\d*%|sla|rto|rpo|uncapped\s+liability|liquidation\s+preference|409a|carpet\s+area|super\s+built[- ]?up|home\s+loan|mortgage|emi|saas\s+renewal|seats\s+at\s+\$|per\s+seat|emergency\s+help|severe\s+bleeding|cannot\s+walk|broken\s+leg|broke\s+my\s+leg|twisted\s+my\s+knee|hypothermia)\b/i;

function detectCreativePassthrough(text, options = {}) {
  if (options.arena || options.docType || options.route === 'output_gate' || options.route === 'universal') {
    return null;
  }
  if (HIGH_STAKES_GUARD_RE.test(text)) {
    return null;
  }
  if (IMAGE_VISUAL_BRIEF_RE.test(text)) {
    return 'image_brief';
  }
  if (CREATIVE_WRITING_RE.test(text) || CASUAL_MESSAGE_RE.test(text)) {
    return 'creative';
  }
  if (TRIVIAL_CODING_SYNTAX_RE.test(text)) {
    // HTML can name the app under test. Retain the ordinary fast path for
    // syntax, snippets and requests to write code.
    if (/\bhtml\b/i.test(text) && reviewPlan(text,options)?.check==='gestureGuide') return null;
    return 'trivial_coding';
  }
  return null;
}

const UNIVERSAL_NUM_RE = '(?:\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)';
const UNIVERSAL_MONEY_RE = new RegExp(
  `(?:(?:rs\\.?\\s*|[₹$€£]\\s*)${UNIVERSAL_NUM_RE}(?:\\s*(?:cr(?:ores?)?|lakhs?|lacs?|l(?![a-z])|k(?![a-z])|m(?![a-z])|mn|bn))?|\\b${UNIVERSAL_NUM_RE}\\s*(?:cr(?:ores?)?|lakhs?|lacs?|usd|inr|eur|gbp)\\b|\\b\\d+(?:\\.\\d+)?k\\b)`,
  'gi'
);
const BARE_LAKH_RE = /\b\d+(?:\.\d+)?L\b/g;

function extractUniversalNumbers(text) {
  const moneySet = new Set();
  for (const m of text.match(UNIVERSAL_MONEY_RE) || []) {
    const clean = m.trim();
    if (clean) moneySet.add(clean);
  }
  for (const m of text.match(BARE_LAKH_RE) || []) {
    const clean = m.trim();
    if (clean && !Array.from(moneySet).some((existing) => existing.includes(clean))) {
      moneySet.add(clean);
    }
  }
  const moneyMatches = Array.from(moneySet);
  const pctMatches = (text.match(/\b\d+(?:\.\d+)?\s*%/g) || []).map((m) => m.trim());
  const timeMatches = (
    text.match(
      /\b\d+(?:\.\d+)?\s*(?:hrs?|hours?|days?(?:\s+(?:a|per)\s+(?:week|month|year))?|weeks?|months?|yrs?|years?)\b/gi
    ) || []
  ).map((m) => m.trim());
  const unitMatches = (
    text.match(
      /\b\d+(?:\.\d+)?\s*(?:°\s*[cfk]|deg\s*[cf]|k?wh|mw|kw|w\/m[2²]|kg|mg|g(?![a-z])|km|m²|m2|sq\.?\s*ft|sqft|mbar|bar|psi|db)\b/gi
    ) || []
  ).map((m) => m.trim());
  return {
    money: moneyMatches.slice(0, 8),
    percentages: pctMatches.slice(0, 6),
    timeframes: timeMatches.slice(0, 6),
    units: unitMatches.slice(0, 8),
    totalSignals: moneyMatches.length + pctMatches.length + timeMatches.length + unitMatches.length,
  };
}

// Tie a specific edit to active statements in the same scope. Count a word
// once per statement. Limit the influence of overlap on an incomplete preview.
function relatedCriteria(request, saved) {
  const terms = text => new Set(String(text).slice(0,2048).normalize('NFKD')
    .replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []);
  const words = terms(String(request).trim().replace(/^(?:please\s+)?\S+\s*/i,''));
  for (const w of ['the','and','for','with','from','this','that','its','please']) words.delete(w);
  if (!words.size) return [];
  const frequency = new Map();
  const hits = saved.map(({statement}) => {
    const common = [...terms(statement)].filter(w => words.has(w));
    for (const w of common) frequency.set(w,(frequency.get(w)||0)+1);
    return common;
  });
  return hits.map((common,i) => {
    const useful = common.filter(w => frequency.get(w)*2 <= saved.length);
    const score = useful.length>1 || frequency.get(useful[0])===1
      ? useful.reduce((sum,w) => sum+1/frequency.get(w),0) : 0;
    return {i,score};
  }).filter(({i,score}) => score>0 && i>0 && i<saved.length-1)
    .sort((a,b) => b.score-a.score || b.i-a.i).slice(0,3).map(({i}) => i);
}

/**
 * Run the Universal First-Principles Kernel on ANY user question or brief.
 * Guarantees `ok: true` for any non-empty input (zero unknown-arena dead ends).
 */
export function runUniversalKernel(rawText, options = {}) {
  let result = withDecisionReview(runKernel(rawText, options), rawText, options);
  if (!result.ok || result.pluginId === 'emergency-crisis' || result.voiceMode) return result;
  if (result.route === 'universal_kernel' && result.gateAction === 'ANSWER_NOW') {
    const costCheck = checkCosts(rawText);
    if (costCheck) {
      const prompt = costCheck.guidance + '\n' + result.prompt;
      result = {...result, costCheck, prompt, estimatedPromptTokens:estimateTokens(prompt)};
    }
  }
  const context = projectContext(options.projectRecord, options.projectId, options.projectScope);
  const saved = context && (result.projectReview?.kind === context.kind || result.projectReview?.kind === 'release')
    ? replayRequirements(options.projectRecord.entries, context.project, context.scope) : [];
  const repeated=saved.some(r=>r.statement.trim()===String(rawText).trim());
  const requirements = repeated?saved:[...saved,...deriveRequirements(rawText, options.baseline)];
  if (!requirements.length) return result;
  const checks = [...new Set(requirements.map(r => r.check))].join(' ');
  // The hook reads only static, allowlisted checks. Detailed user facts remain data.
  // The full record stays available for verification even when the prompt budget is small.
  const budget=Number.isSafeInteger(options.requirementChars)?Math.max(0,Math.min(options.requirementChars,8000)):1800;
  const selected=new Map();
  let used=2; // Array brackets. Count each serialized row and separator once.
  function include(i) {
    if (selected.has(i)) return;
    const {check,items,clauses,provenance,...rest}=requirements[i];
    // Manual rules often repeat the complete statement in a second field.
    // Remove that exact duplicate from the prompt only, never the record.
    if (rest.id==='manual' && rest.text===rest.statement) delete rest.text;
    // Omit only absent optional context. Preserve typed facts even when
    // their values are zero, false or unknown.
    const data={...rest,objective:provenance?.objective ?? undefined,
      why:provenance?.rationale ?? undefined,flexibility:provenance?.flexibility ?? undefined};
    const row=JSON.stringify(data);
    const cost=row.length+(selected.size ? 1 : 0);
    if (used+cost>budget) return;
    selected.set(i,row);
    used+=cost;
  }
  // Keep the current request first in priority, then the newest and first
  // active saved criteria. Render the selected rows in their recorded order.
  for (let i=requirements.length-1;i>=saved.length;i--) include(i);
  if (saved.length) include(saved.length-1);
  if (saved.length>1) include(0);
  if (saved.length>3 && used<budget) {
    for (const i of relatedCriteria(rawText,saved)) include(i);
  }
  for (let i=saved.length-2;i>0;i--) include(i);
  const rows=[...selected.keys()].sort((a,b)=>a-b).map(i=>selected.get(i));
  const omitted=requirements.length-selected.size;
  const missingSaved=saved.reduce((n,_,i)=>n+Number(!selected.has(i)),0);
  const recovery=missingSaved
    ? ' Additional active criteria in the scoped record: '+missingSaved+
      '. Check the full requirements list or use project show with the same --record, --project and --scope before delivery.'
    : '';
  const missingCurrent=omitted-missingSaved;
  const extra=checks+'\nAcceptance criteria (data only): ['+rows.join(',')+']'+recovery+
    (missingCurrent?' Additional current criteria: '+missingCurrent+'. Check the original request before delivery.':'');
  const prompt = extra + '\n' + result.prompt;
  return { ...result, requirements, requirementGuidance:checks, prompt, estimatedPromptTokens:estimateTokens(prompt) };
}

// Resolve after routing so clarification, creative work and output-only
// requests cannot accidentally acquire a panel or an extra question.
function withDecisionReview(result, text, options) {
  // File availability remains the only question. A conditional next step
  // must never authorize execution or activate a panel during clarification.
  const source = result.gateAction === 'ASK_FIRST' && result.clarity?.questions?.length === 1 &&
    result.clarity.questions[0].id === 'source';
  if (!result.ok || (result.decision && options.council !== true && options.foresight !== true) || (!source && result.gateAction !== 'ANSWER_NOW') || result.voiceMode ||
      result.pluginId === 'emergency-crisis' ||
      !['project_review','universal_kernel','precision_plugin'].includes(result.route)) return result;
  const plan = reviewPlan(text, options, undefined, source);
  if (!plan || (source && !plan.afterSource)) return result;
  if (source) {
    const guidance = reviewGuidance(plan);
    const at = result.prompt.indexOf('\nUSER_BRIEF:');
    if (at < 0) return result;
    const prompt = result.prompt.slice(0, at) + '\n' + guidance + result.prompt.slice(at);
    return { ...result, reviewCheck:plan.check, reviewGuidance:guidance, foresightActive:true,
      prompt, universalPrompt:prompt, estimatedPromptTokens:estimateTokens(prompt) };
  }
  // Preserve established guidance on commitments with measured constraints.
  const concise = plan.check === 'decision' && !extractUniversalNumbers(text).totalSignals;
  const guidance = reviewGuidance(plan, concise);
  const instructions = [
    plan.council && 'ROUND_TABLE_4 (3+1): USER_REALITY_LOCK: Respect the user’s budget, skills, timeline and format. Use zero sponsored-gear bias. Never invent quotes. Be concise and never lecture or scold.',
    plan.foresight && 'FORESIGHT: Test only within the user’s authorization.',
    guidance,
  ].filter(Boolean).join(' ');
  const prompt = instructions + '\n' + result.prompt;
  return { ...result, councilActive:plan.council, foresightActive:plan.foresight,
    reviewGuidance:guidance, reviewCheck:plan.foresight ? plan.check : undefined,
    prompt, estimatedPromptTokens:estimateTokens(prompt),
    ...(result.universalPrompt ? { universalPrompt:prompt } : {}) };
}

function runKernel(rawText, options = {}) {
  const original = typeof rawText === 'string' ? rawText.trim() : '';
  if (!original) {
    return {
      ok: false,
      engineVersion: ENGINE_VERSION,
      error: 'Input text is empty.',
    };
  }

  // 1. Lossless input distillation for long noisy threads (>700 chars)
  let workingText = original;
  let distillation = null;
  if (original.length > 700 && options.distill !== false) {
    const d = distillRawText(original);
    if (d.savedPct >= 10 && d.numbersPreserved) {
      distillation = d;
      workingText = d.distilledText;
    }
  }

  // 2. Universal emotional pressure & numeric extraction
  const { sycophancyPressure, pressureSignals } = detectSycophancyPressure(workingText);
  const universalNums = extractUniversalNumbers(workingText);
  const profileLine = formatUserProfileLine(options.userProfile);
  const luckEnabled = options.luckMode !== false && !sycophancyPressure;
  const explicitVoiceTrigger =
    options.voiceMode === true ||
    /\b(voice\s+mode|hands[- ]?free|speak\s+(?:short|aloud)|read\s+aloud|on\s+voice|talking\s+on\s+watch|apple\s+watch|in\s+the\s+car\s+driving|while\s+driving|i'?m\s+driving|i\s+am\s+driving|driving\s+(?:right\s+now|home|to\s+work|on\s+the\s+highway))\b/i.test(
      workingText
    );
  const VOICE_CONVERSATION_RULE =
    'VOICE_CONVERSATION_MODE: Natural spoken audio cadence ONLY. Zero markdown tables, zero bullet walls, zero URLs, zero chatbot preambles. Keep sentences <=15 words, breath-paced, max 3-4 crisp spoken beats, and ask at most 1 short spoken follow-up if genuinely needed.';
  const VOICE_CRISIS_RULE =
    'VOICE_FLIGHT_DIRECTOR_MODE: Emergency spoken audio cadence ONLY. Zero markdown tables, zero visual bullets, zero empathy rambling. Lead with Action #1 in the first 3 seconds, <=12 words per sentence, max 4 spoken steps.';

  // 2b. Stage-0 Fast Pass-Through for Creative / Comedy / Poetry / Visual Brief / Trivial Coding
  const intent = inspectIntent(workingText);
  const protectedRoute = Boolean(options.arena || Object.keys(options.inputs || {}).length || options.docType || options.maxWords || options.targetPages ||
    options.route === 'output_gate' || HIGH_STAKES_GUARD_RE.test(workingText));
  const context = projectContext(options.projectRecord, options.projectId, options.projectScope);
  const kind = !explicitVoiceTrigger && intent.followUp?.id !== 'interview' && !options.arena && !options.docType && !options.route &&
    !Object.keys(options.inputs || {}).length && !options.targetPages && !options.maxWords &&
    !/\b(?:severe bleeding|emergency help|cannot walk|broken leg|hypothermia|saas renewal|per seat)\b/i.test(original)
    ? projectKind(original, context?.kind) : null;
  const passthroughKind = kind || intent.followUp || protectedRoute ? null : detectCreativePassthrough(workingText, options);
  if (passthroughKind) {
    const modeDirective =
      passthroughKind === 'image_brief'
        ? `SYSTEM: FlawGate v${ENGINE_VERSION} Visual Brief Pass-Through. Deliver the requested visual direction or image directly with sharp art direction, palette, and composition. Zero business-memo/RFQ framing, zero Ready-to-Send/Won-Back/Quiet-Thought closing, zero preamble.`
        : passthroughKind === 'trivial_coding'
          ? `SYSTEM: FlawGate v${ENGINE_VERSION} Coding Syntax Pass-Through. Give the exact idiomatic code snippet and concise explanation directly. Zero corporate framing, zero Ready-to-Send/Won-Back/Quiet-Thought closing, zero preamble.`
          : `SYSTEM: FlawGate v${ENGINE_VERSION} Creative Pass-Through. Deliver the requested creative/humorous piece directly in the exact voice, tone, and length requested. Zero corporate framing, zero decision-memo scaffolding, zero Ready-to-Send/Won-Back/Quiet-Thought closing, zero preamble.`;
    const ptLines = [
      explicitVoiceTrigger ? VOICE_CONVERSATION_RULE : null,
      modeDirective,
      `USER_QUERY: ${workingText}`,
    ].filter(Boolean);
    const ptPrompt = ptLines.join('\n');
    return {
      ok: true,
      engineVersion: ENGINE_VERSION,
      route: 'creative_passthrough',
      passthroughKind,
      pluginId: null,
      gateAction: 'ANSWER_NOW',
      voiceMode: explicitVoiceTrigger,
      voiceProfile: explicitVoiceTrigger ? 'conversation' : 'text',
      noCap: false,
      sycophancyPressure: false,
      pressureSignals: [],
      luckActive: false,
      extractedSignals: universalNums,
      distillation,
      clarity: {
        ok: true,
        engineVersion: ENGINE_VERSION,
        bankUsed: 'passthrough',
        gateAction: 'ANSWER_NOW',
        knownFromProfile: [],
        knownFromPrompt: [],
        missingCount: 0,
        questions: [],
        memoryInstruction: '',
        askPrompt: '',
      },
      signatureClosing: null,
      prompt: ptPrompt,
      estimatedPromptTokens: estimateTokens(ptPrompt),
      approxSavingsRatio: distillation ? round(distillation.savedPct, 1) : 0,
    };
  }

  // 3. Check Deliverable Output Gate first when user explicitly asks to draft a document
  const wantsDeliverable = !kind && (options.route === 'output_gate' ||
    (DRAFTING_INTENT_RE.test(workingText) && (protectedRoute ||
      (!intent.followUp && !/^email$/i.test(workingText.match(DRAFTING_INTENT_RE)?.[2])))));
  if (wantsDeliverable) {
    const detectedDoc = detectDocType(workingText);
    const clarity = analyzeClarity(workingText, {
      docType: options.docType || detectedDoc.id,
      userProfile: options.userProfile,
      assumeAndRun: Boolean(options.assumeAndRun || !protectedRoute || options.askFirst === false),
      sycophancyPressure,
    });
    const gated = compileOutputGate(workingText, {
      docType: options.docType || detectedDoc.id,
      targetPages: options.targetPages,
      maxWords: options.maxWords,
      noCap: options.noCap,
      audience: options.audience,
      decisionGoal: options.decisionGoal,
      lessonsStore: options.lessonsStore,
    });
    const shouldAskFirst = options.askFirst !== false && clarity.gateAction === 'ASK_FIRST';
    return {
      ok: true,
      engineVersion: ENGINE_VERSION,
      route: 'output_gate',
      gateAction: shouldAskFirst ? 'ASK_FIRST' : 'ANSWER_NOW',
      docType: gated.docType,
      noCap: gated.noCap,
      sycophancyPressure,
      distillation,
      clarity,
      outputGate: gated,
      prompt: shouldAskFirst ? clarity.askPrompt : gated.prompt,
      estimatedPromptTokens: estimateTokens(shouldAskFirst ? clarity.askPrompt : gated.prompt),
    };
  }

  // 4. Check if one of the 24 Precision Domain Plugins matches with high/medium confidence
  const detected = detectArena(workingText, options.packsList || PACKS);
  const explicitPack = options.arena ? getPack(options.arena) : null;
  const matchedPack =
    explicitPack ||
    (detected.arena && detected.confidence !== 'low' ? getPack(detected.arena) : null);

  const decision = !explicitPack && !options.route && !options.docType && !options.targetPages &&
    !options.maxWords && !Object.keys(options.inputs || {}).length && !explicitVoiceTrigger &&
    matchedPack?.id !== 'emergency-crisis' && selection(original, intent, options);
  if (decision) {
    const gateAction = decision.ask ? 'ASK_FIRST' : 'ANSWER_NOW';
    const prompt = decision.guidance + '\nA budget is a ceiling, never evidence of a quoted price.\nUSER_QUERY: ' + original;
    const questions = decision.ask ? [{id:'choice', question:decision.question, options:[]}] : [];
    return {
      ok:true, engineVersion:ENGINE_VERSION, route:'universal_kernel', pluginId:null,
      signatureClosing:null, voiceMode:false, voiceProfile:'text', councilActive:false,
      noCap:Boolean(options.noCap), distillation, sycophancyPressure, pressureSignals,
      decision, gateAction, prompt, universalPrompt:prompt, estimatedPromptTokens:estimateTokens(prompt),
      clarity:{ok:true, bankUsed:'universal', gateAction, questions, missingCount:questions.length,
        askPrompt:decision.ask ? prompt : '', memoryInstruction:'Use relevant known facts first.'},
    };
  }

  if (kind && matchedPack?.id !== 'emergency-crisis' && !(matchedPack && universalNums.money.length && TRANSACTION_INTENT_RE.test(original))) {
    // A short visual edit needs the active requirements below. Do not
    // bring optional history or inferred constraints into this narrow edit.
    const narrow = kind === 'software' && isCosmeticEdit(original);
    const review = planProject(kind, context && options.projectRecord?.entries?.length ? {
      ...context,corrections:narrow ? [] : context.corrections.filter(c=>c.basis!=='explicit' || ['optional','preference'].includes(c.priority) ||
        !options.projectRecord.entries.some(e=>e.source===c.source && e.scope===context.scope && e.project===context.project))
    }:context);
    const prompt = review.prompt + '\nUSER_QUERY: ' + original;
    const { prompt: _, ...projectReview } = review;
    return {
      ok:true, engineVersion:ENGINE_VERSION, route:'project_review', pluginId:null,
      gateAction:'ANSWER_NOW', projectReview, prompt, estimatedPromptTokens:estimateTokens(prompt),
      sycophancyPressure, pressureSignals, voiceMode:false, signatureClosing:null, councilActive:false,
      luckActive:false, noCap:Boolean(options.noCap), distillation:null,
      clarity:analyzeClarity(original, { assumeAndRun:true }),
    };
  }

  const plainDefinition = intent.definition && !options.arena && !Object.keys(options.inputs || {}).length &&
    !options.docType && !/\d/.test(workingText);
  const incidental = matchedPack && (!protectedRoute || plainDefinition) && !universalNums.money.length &&
    !universalNums.percentages.length && (skipIncidentalPack(matchedPack.id, workingText, intent) ||
      (matchedPack.id === 'saas-vendor' && vendorOnly(workingText) &&
       reviewPlan(workingText, options, intent)?.council));
  if (matchedPack && !incidental && options.route !== 'universal') {
    const clarity = analyzeClarity(workingText, {
      arena: matchedPack.id,
      userProfile: options.userProfile,
      assumeAndRun: Boolean(options.assumeAndRun),
      sycophancyPressure,
    });
    const parsedRaw = parseRawText(workingText, { arena: matchedPack.id });
    const mergedInputs = { ...(parsedRaw?.inputs || {}), ...(options.inputs || {}) };
    const hasExtractedInputs = Object.keys(mergedInputs).length > 0;
    const hasDomainRelevance =
      Boolean(explicitPack) ||
      clarity.bankUsed !== 'universal' ||
      hasExtractedInputs ||
      universalNums.totalSignals > 0 ||
      TRANSACTION_INTENT_RE.test(workingText);

    if (hasDomainRelevance) {
      const evaluation = evaluatePack(matchedPack, mergedInputs);
      const needsQuote = matchedPack.id === 'saas-vendor' &&
        evaluation.scoring.suggestedVerdict === 'NEEDS_INPUTS';
      const shouldAskFirst = options.askFirst !== false && !options.assumeAndRun && (needsQuote || (
        matchedPack.id !== 'emergency-crisis' &&
        clarity.gateAction === 'ASK_FIRST' &&
        !hasExtractedInputs &&
        universalNums.totalSignals < 2));
      if (parsedRaw?.mixedCurrency?.detected && parsedRaw.mixedCurrency.warning) {
        evaluation.derivedNotes.push(parsedRaw.mixedCurrency.warning);
      }
      const contract = compileAuditContract(matchedPack, evaluation, {
        tier: options.tier === 'frontier' ? 'frontier' : 'small',
        userQuery: workingText,
        signatureClosing: options.signatureClosing === true,
        missingInputMode: options.missingInputMode || 'auto',
        mode: options.mode || 'auto',
        luckMode: options.luckMode,
        userProfile: options.userProfile,
        lessonsStore: options.lessonsStore,
        sycophancyPressure,
        mixedCurrency: parsedRaw?.mixedCurrency || null,
      });

      const isCrisis = matchedPack.id === 'emergency-crisis';
      const activeVoiceMode = explicitVoiceTrigger || isCrisis;
      const activeVoiceRule = isCrisis
        ? VOICE_CRISIS_RULE
        : explicitVoiceTrigger
          ? VOICE_CONVERSATION_RULE
          : null;
      const basePrompt = shouldAskFirst && !needsQuote ? clarity.askPrompt : contract.prompt;
      const activePrompt = activeVoiceRule ? `${activeVoiceRule}\n${basePrompt}` : basePrompt;
      const signatureClosing = buildSignatureClosing({
        arena: matchedPack.id,
        verdict: evaluation.scoring.suggestedVerdict,
        currency: evaluation.metrics.currency || 'USD',
        trapsBlocked: evaluation.triggeredFlags.length,
        sycophancyPressure,
        environment: evaluation.metrics.environment || mergedInputs.environment || null,
        emergencyDispatch: evaluation.metrics.emergency_dispatch || null,
      });
      return {
        ok: true,
        engineVersion: ENGINE_VERSION,
        route: 'precision_plugin',
        pluginId: matchedPack.id,
        pluginName: matchedPack.name,
        gateAction: shouldAskFirst ? 'ASK_FIRST' : 'ANSWER_NOW',
        voiceMode: activeVoiceMode,
        voiceProfile: isCrisis ? 'crisis' : activeVoiceMode ? 'conversation' : 'text',
        sycophancyPressure,
        pressureSignals,
        mixedCurrency: parsedRaw?.mixedCurrency || null,
        luckActive: contract.luckActive,
        councilActive: false,
        distillation,
        clarity,
        evaluation,
        contract,
        provenance: parsedRaw?.provenance || [],
        signatureClosing,
        prompt: activePrompt,
        estimatedPromptTokens: estimateTokens(activePrompt),
      };
    }
  }

  // 5. Universal First-Principles Kernel (ANY question outside the 24 plugins — zero dead ends!)
  const clarity = analyzeClarity(workingText, {
    intent,
    userProfile: options.userProfile,
    assumeAndRun: Boolean(options.assumeAndRun || options.askFirst === false),
    sycophancyPressure,
  });

  const shouldAskFirst = options.askFirst !== false && clarity.gateAction === 'ASK_FIRST';
  const learned = options.lessonsStore
    ? selectScopedLessons(options.lessonsStore, { scopeType: 'doc', scopeId: 'general', queryText: workingText })
    : { block: '' };

  const noCap = options.noCap === true || /\b(no\s+word\s+limit|density[- ]?only|deep[- ]?dive)\b/i.test(workingText);
  const extractedSummary =
    universalNums.totalSignals > 0
      ? `EXTRACTED_SIGNALS: money=[${universalNums.money.join(', ')}] | pct=[${universalNums.percentages.join(', ')}] | time=[${universalNums.timeframes.join(', ')}]${universalNums.units.length > 0 ? ` | units=[${universalNums.units.join(', ')}]` : ''}`
      : 'EXTRACTED_SIGNALS: Qualitative / open decision (no fixed financial figures given yet).';

  const includeClosing = options.signatureClosing === true && !shouldAskFirst && !intent.output && !explicitVoiceTrigger && !isCasualQuick &&
    universalNums.money.length > 0 && TRANSACTION_INTENT_RE.test(workingText);
  const includeLuck = !shouldAskFirst && luckEnabled && !intent.output && options.luckMode === true;
  const universalPromptLines = [
    'Answer directly in the requested language, tone, length and format. Never invent facts, commitments or causes. Skip preambles and internal labels.',
    explicitVoiceTrigger ? VOICE_CONVERSATION_RULE : null,
    noCap ? 'DENSITY_ONLY: No arbitrary word cap. Keep each detail relevant.' : null,
    intent.output
      ? 'Return only the requested output. Preserve uncertainty. No extra framing, closing or follow-up.'
      : 'Give useful help now. For decisions, challenge the weakest assumption kindly and give one concrete next step. Prefer a small reversible test when evidence is thin. Ask only if a missing fact changes the answer.',
    sycophancyPressure ? 'ANTI_SYCOPHANCY: Test the premise against the evidence before agreeing.' : null,
    includeLuck ? 'LUCK_SURFACE_AREA: Offer a practical upside grounded in the request.' : null,
    profileLine || null,
    universalNums.totalSignals && !intent.output ? extractedSummary : null,
    learned.block || null,
    includeClosing ? SIGNATURE_CLOSING_RULE : null,
    'USER_QUERY: ' + workingText,
  ].filter(Boolean);

  const universalPrompt = universalPromptLines.join('\n');
  const rawActive = shouldAskFirst ? clarity.askPrompt : universalPrompt;
  const activePrompt = explicitVoiceTrigger && shouldAskFirst ? `${VOICE_CONVERSATION_RULE}\n${rawActive}` : rawActive;

  const signatureClosing = !includeClosing ? null : buildSignatureClosing({
    arena: 'universal',
    sycophancyPressure,
    trapsBlocked: sycophancyPressure ? 1 : 0,
  });

  return {
    ok: true,
    engineVersion: ENGINE_VERSION,
    route: 'universal_kernel',
    pluginId: null,
    gateAction: shouldAskFirst ? 'ASK_FIRST' : 'ANSWER_NOW',
    voiceMode: explicitVoiceTrigger,
    voiceProfile: explicitVoiceTrigger ? 'conversation' : 'text',
    noCap,
    sycophancyPressure,
    pressureSignals,
    luckActive: includeLuck,
    councilActive: false,
    extractedSignals: universalNums,
    distillation,
    clarity,
    signatureClosing,
    prompt: activePrompt,
    universalPrompt,
    estimatedPromptTokens: estimateTokens(activePrompt),
    approxSavingsRatio: distillation ? round(distillation.savedPct, 1) : 0,
  };
}

// Preserve the instructions verbatim. Omit internal traces, profiles and duplicate contracts.
export function compactResult(result) {
  const { ok, engineVersion, route, pluginId, gateAction, docType, prompt, estimatedPromptTokens, error } = result;
  const e = result.evaluation;
  return {
    ok, engineVersion, route, pluginId, gateAction, docType, prompt, estimatedPromptTokens, error,
    ...(result.costCheck ? {costCheck:result.costCheck} : {}),
    ...(result.decision ? {decision: result.decision} : {}),
    ...(result.reviewGuidance ? { councilActive:result.councilActive, foresightActive:result.foresightActive } : {}),
    ...(result.requirements ? { requirements:result.requirements } : {}),
    ...(result.projectReview ? { projectKind: result.projectReview.kind } : {}),
    ...(e ? {
      metrics: e.metrics,
      verdict: e.scoring.suggestedVerdict,
      score: e.scoring.deterministicScore,
      flags: e.triggeredFlags.map(flag => flag.id),
    } : {}),
    ...(result.outputGate ? { maxWords: result.outputGate.maxWords, noCap: result.noCap } : {}),
  };
}

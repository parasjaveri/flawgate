/**
 * FlawGate Universal Output Gate & Bloat-Cutter (`core/output-gate.mjs`, v2.2.0)
 * Zero-dependency, zero-fs ESM engine that runs identically in Node CLI, Cloudflare Workers,
 * and browsers (<2ms).
 *
 * Dual-Lens Philosophy:
 * - Engineering Rigor (Cut Bloat & Friction): Enforce hard page/word ceilings BEFORE a frontier
 *   high-thinking model writes token 1, and deterministically grade any AI draft for length
 *   overshoot, chatbot preambles, corporate filler, hedging slack, wall-of-text density, and
 *   missing domain tolerances.
 * - Calm Human Clarity (Lock Intent First): Anchor audience and single decision goal up front,
 *   separate verifiable facts from assumptions/preferences, and strip nervous hedging.
 */

import { ENGINE_VERSION } from './engine.mjs';
import { estimateTokens } from './compiler.mjs';
import { selectScopedLessons } from './learn.mjs';

export const WORDS_PER_PAGE = 400;

const NO_CAP_RE =
  /\b(?:no\s+word\s+limit|no\s+page\s+limit|unlimited\s+(?:length|pages?|words?)|density[- ]?only|full\s+deep[- ]?dive|exhaustive\s+spec)\b/i;

export const DOC_TYPES = {
  urs: {
    id: 'urs',
    name: 'URS / Technical Specification',
    defaultTargetPages: 3.5,
    defaultMaxWords: 1400,
    defaultAudience: 'QA Director / Plant Engineering Buyer',
    defaultDecisionGoal: 'Approve technical requirements and qualify the vendor in one clean read',
    keywords: [
      'urs',
      'user requirement specification',
      'user requirements specification',
      'technical specification',
      'tech spec',
      'iq/oq',
      'oq/pq',
      '21 cfr',
      'pharma',
      'calibration',
      'tolerance',
      'instrumentation',
      'gmp',
      'fat',
      'sat',
    ],
    mandatoryChecks: [
      {
        id: 'units-tolerances',
        label: 'Measurable tolerances & engineering units',
        pattern: /(\b\d+(?:\.\d+)?\s*(?:mm|cm|m|um|µm|bar|mbar|kpa|psi|pa|%|°c|degc|kg|g|mg|ml|l\/min|ppm|hz|v|vac|vdc|kw|db|ms|sec|min|hr|hrs)\b|±\s*\d+)/i,
        detail: 'Missing concrete engineering units or tolerances (e.g. mbar, mm, +/- %, degC).',
      },
      {
        id: 'standards-compliance',
        label: 'Applicable standards or compliance codes',
        pattern: /\b(iso\s*\d+|astm\s*[a-z]?\d+|21\s*cfr|annex\s*11|gmp|cgmp|fda|din\s*\d+|iec\s*\d+|usp\s*<?\d+>?|ce\s*mark|ul\s*\d+|asme|en\s*\d+)\b/i,
        detail: 'No explicit test or regulatory standard cited (e.g. ASTM, ISO, 21 CFR Part 11, cGMP).',
      },
      {
        id: 'acceptance-criteria',
        label: 'Acceptance & qualification criteria',
        pattern: /\b(fat|sat|iq|oq|pq|acceptance criteria|pass\/fail|qualification|verification|validation|sign[- ]?off)\b/i,
        detail: 'Missing objective acceptance criteria or FAT/SAT/IQ/OQ qualification gate.',
      },
    ],
  },
  proposal: {
    id: 'proposal',
    name: 'Client Proposal / RFQ',
    defaultTargetPages: 3,
    defaultMaxWords: 1200,
    defaultAudience: 'Economic Buyer / Procurement Lead',
    defaultDecisionGoal: 'Approve scope, commercial terms, and start date without a 10-email spiral',
    keywords: [
      'proposal',
      'rfq',
      'rfp',
      'quotation',
      'commercial quote',
      'price quote',
      'vendor quote',
      'statement of work',
      'sow',
      'commercial offer',
      'pricing table',
      'deliverables',
      'scope of work',
    ],
    mandatoryChecks: [
      {
        id: 'commercial-numbers',
        label: 'Explicit pricing, currency, or commercial terms',
        pattern: /([$€£₹]\s*\d+|\b(?:usd|inr|eur|gbp|lakh|lakhs|cr)\s*\d+|\b\d+\s*(?:usd|inr|eur|gbp|lakhs?|days?|weeks?)\b)/i,
        detail: 'Missing explicit commercial numbers, currency, or delivery timeline.',
      },
      {
        id: 'scope-exclusions',
        label: 'Clear scope boundaries or exclusions',
        pattern: /\b(out of scope|exclusions?|excluded|not included|assumptions?|dependencies|deliverables?)\b/i,
        detail: 'Missing explicit scope exclusions or dependencies (invites scope creep later).',
      },
    ],
  },
  memo: {
    id: 'memo',
    name: 'Executive Memo / Decision Brief',
    defaultTargetPages: 1.5,
    defaultMaxWords: 600,
    defaultAudience: 'Founder / Executive Leadership',
    defaultDecisionGoal: 'Make one clear go/no-go decision in under 3 minutes',
    keywords: [
      'memo',
      'executive summary',
      'board update',
      'decision brief',
      'one-pager',
      '1-pager',
      'strategy brief',
      'investment memo',
      'briefing',
    ],
    mandatoryChecks: [
      {
        id: 'clear-recommendation',
        label: 'Explicit recommendation or decision call',
        pattern: /\b(recommend|recommendation|decision|approve|reject|proceed|pause|next step|action required)\b/i,
        detail: 'No explicit recommendation or binary decision call detected.',
      },
    ],
  },
  email: {
    id: 'email',
    name: 'High-Stakes Email / Reply',
    defaultTargetPages: 0.4,
    defaultMaxWords: 160,
    defaultAudience: 'Busy Counterparty / Client',
    defaultDecisionGoal: 'Get one clear reply or booked commitment immediately',
    keywords: [
      'email',
      'subject:',
      'dear ',
      'follow-up',
      'follow up',
      'outreach',
      'cold email',
      'client reply',
      'whatsapp',
    ],
    mandatoryChecks: [
      {
        id: 'clear-ask',
        label: 'Concrete next step or single ask',
        pattern: /(\?|\b(confirm|reply|send|schedule|approve|let me know|by\s+(?:monday|tuesday|wednesday|thursday|friday|tomorrow|\d+))\b)/i,
        detail: 'Missing one crisp ask or reply trigger at the close.',
      },
    ],
  },
  plan: {
    id: 'plan',
    name: 'Execution / Action Plan',
    defaultTargetPages: 2,
    defaultMaxWords: 800,
    defaultAudience: 'Operator / Execution Team',
    defaultDecisionGoal: 'Start executing today with zero ambiguous handoffs',
    keywords: [
      'roadmap',
      'action plan',
      'execution plan',
      'launch plan',
      'sprint',
      'milestone',
      'rollout',
      'playbook',
      'checklist',
    ],
    mandatoryChecks: [
      {
        id: 'milestones-timeline',
        label: 'Concrete sequence, dates, or milestones',
        pattern: /\b(day\s*\d+|week\s*\d+|phase\s*\d+|q[1-4]|milestone|deadline|owner|by\s+\w+\s+\d+)\b/i,
        detail: 'Missing concrete milestones, phases, or timeline anchors.',
      },
    ],
  },
  general: {
    id: 'general',
    name: 'General Concise Deliverable',
    defaultTargetPages: 2,
    defaultMaxWords: 800,
    defaultAudience: 'Informed Decision-Maker',
    defaultDecisionGoal: 'Deliver maximum verifiable signal in minimum reading time',
    keywords: [],
    mandatoryChecks: [],
  },
};

const PREAMBLE_PATTERNS = [
  /^\s*(?:sure!?|certainly!?|absolutely!?|of course!?|great question!?|happy to help!?)/i,
  /^\s*(?:here(?:'s| is) (?:a |the |your )?(?:comprehensive|detailed|complete|thorough|structured|draft))/i,
  /^\s*(?:i(?:'d| would) be happy to|below you(?:'ll| will) find|as requested,?\s+here)/i,
  /\b(?:as an ai(?: language model)?|i cannot guarantee)\b/i,
];

const CORPORATE_FILLER_PHRASES = [
  "in today's fast-paced",
  "in today's digital",
  "in today's competitive",
  'it is important to note',
  'it is worth noting',
  'it goes without saying',
  'needless to say',
  'delve into',
  'delving into',
  'plays a crucial role',
  'plays a pivotal role',
  'comprehensive overview',
  'robust and scalable',
  'seamless integration',
  'seamlessly',
  'cutting-edge',
  'state-of-the-art',
  'best-in-class',
  'world-class',
  'game-changer',
  'game-changing',
  'holistic approach',
  'synergy',
  'synergies',
  'leverage',
  'leveraging',
  'paramount',
  'furthermore',
  'moreover',
  'additionally',
  'in order to',
  'at the end of the day',
  'moving forward',
  'going forward',
  'circle back',
  'unlock the full potential',
  'elevate your',
  'transformative',
  'empower',
  'empowering',
];

const HEDGE_PHRASES = [
  'may potentially',
  'could possibly',
  'might consider',
  'generally speaking',
  'in many cases',
  'in most cases',
  'to some extent',
  'it depends on various factors',
  'where applicable',
  'as appropriate',
  'as needed',
  'when necessary',
  'tends to',
  'arguably',
  'various stakeholders',
  'multiple factors',
];

const RECAP_PATTERNS = [
  /(?:^|\n)\s*(?:#{1,4}\s*)?(?:in conclusion|in summary|to summarize|to conclude|final thoughts|wrapping up|conclusion)\b/i,
];

function round1(n) {
  return Math.round(n * 10) / 10;
}

export function listDocTypes() {
  return Object.values(DOC_TYPES).map((d) => ({
    id: d.id,
    name: d.name,
    defaultTargetPages: d.defaultTargetPages,
    defaultMaxWords: d.defaultMaxWords,
    defaultAudience: d.defaultAudience,
    defaultDecisionGoal: d.defaultDecisionGoal,
  }));
}

export function getDocType(id) {
  if (!id || typeof id !== 'string') return DOC_TYPES.general;
  const key = id.trim().toLowerCase();
  return DOC_TYPES[key] || DOC_TYPES.general;
}

/**
 * Auto-detect document type from a brief or draft text.
 */
export function detectDocType(text) {
  const lower = String(text || '').toLowerCase();
  if (!lower.trim()) return DOC_TYPES.general;

  let best = DOC_TYPES.general;
  let bestScore = 0;

  for (const doc of Object.values(DOC_TYPES)) {
    if (doc.id === 'general') continue;
    let score = 0;
    for (const kw of doc.keywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
      if (re.test(lower)) {
        score += kw.length >= 8 ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = doc;
    }
  }

  return best;
}

/**
 * Parse explicit page or word ceilings from text (e.g., "3-4 pages", "max 2 pages", "under 500 words").
 */
export function parseLengthBudget(text) {
  const str = String(text || '');
  let targetPages = null;
  let maxWords = null;

  const pageRange = str.match(/\b(\d+(?:\.\d+)?)\s*(?:-|to|\/)\s*(\d+(?:\.\d+)?)\s*pages?\b/i);
  if (pageRange) {
    const hi = Number(pageRange[2]);
    if (Number.isFinite(hi) && hi > 0 && hi <= 50) {
      targetPages = hi;
    }
  } else {
    const singlePage = str.match(/\b(?:max(?:imum)?|under|within|in|keep(?:\s+it)?\s+to|limit\s+to)?\s*(\d+(?:\.\d+)?)\s*[-]?\s*pages?\b/i);
    if (singlePage) {
      const val = Number(singlePage[1]);
      if (Number.isFinite(val) && val > 0 && val <= 50) {
        targetPages = val;
      }
    } else if (/\b(?:one[- ]pager|1[- ]pager)\b/i.test(str)) {
      targetPages = 1;
    }
  }

  const wordMatch = str.match(/\b(?:max(?:imum)?|under|within|<=?|limit\s+to)?\s*(\d{2,5})\s*words?\b/i);
  if (wordMatch) {
    const val = Number(wordMatch[1]);
    if (Number.isFinite(val) && val >= 40 && val <= 20000) {
      maxWords = val;
    }
  }

  if (maxWords == null && targetPages != null) {
    maxWords = Math.round(targetPages * WORDS_PER_PAGE);
  }
  if (targetPages == null && maxWords != null) {
    targetPages = round1(maxWords / WORDS_PER_PAGE);
  }

  return { targetPages, maxWords };
}

function countWords(text) {
  const tokens = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return tokens.length;
}

function splitParagraphs(text) {
  return String(text || '')
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function isStructuredListOrTableBlock(block) {
  const lines = String(block || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return false;
  const structuredCount = lines.filter(
    (l) => /^(?:[-*•+]\s+|\d+[.)]\s+|\|)/.test(l)
  ).length;
  return structuredCount / lines.length >= 0.5;
}

function splitSentences(text) {
  const rawBlocks = String(text || '')
    .split(/\n\s*\n+|\n+(?=\s*(?:[-*•+]\s+|\d+[.)]\s+|#{1,6}\s+|\|))/)
    .map((b) => b.replace(/\n+/g, ' ').trim())
    .filter(Boolean);
  const out = [];
  for (const block of rawBlocks) {
    const parts = block
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 2);
    out.push(...parts);
  }
  return out;
}

function findPhraseHits(lowerText, phrases) {
  const hits = [];
  let totalMatches = 0;
  for (const phrase of phrases) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'gi');
    const matches = lowerText.match(re);
    if (matches && matches.length > 0) {
      totalMatches += matches.length;
      hits.push({ phrase, count: matches.length });
    }
  }
  hits.sort((a, b) => b.count - a.count);
  return { totalMatches, hits };
}

/**
 * Pre-Generation Output Gate:
 * Lock intent (audience + single decision goal) and enforce a hard page/word ceiling BEFORE
 * a top-tier high-thinking model starts writing.
 *
 * @param {string} brief
 * @param {object} [options]
 * @param {string} [options.docType]
 * @param {number} [options.targetPages]
 * @param {number} [options.maxWords]
 * @param {string} [options.audience]
 * @param {string} [options.decisionGoal]
 * @param {boolean} [options.topModelMode=true]
 */
export function compileOutputGate(brief, options = {}) {
  const rawBrief = String(brief || '').trim();
  const doc = options.docType ? getDocType(options.docType) : detectDocType(rawBrief);
  const parsedBudget = parseLengthBudget(rawBrief);

  const explicitMaxWords =
    typeof options.maxWords === 'number' && Number.isFinite(options.maxWords) && options.maxWords >= 40
      ? Math.round(options.maxWords)
      : null;
  const explicitTargetPages =
    typeof options.targetPages === 'number' && Number.isFinite(options.targetPages) && options.targetPages > 0
      ? round1(options.targetPages)
      : null;

  const noCap = options.noCap === true || (options.noCap !== false && NO_CAP_RE.test(rawBrief));

  const maxWords = noCap
    ? null
    : explicitMaxWords ||
      (explicitTargetPages ? Math.round(explicitTargetPages * WORDS_PER_PAGE) : null) ||
      parsedBudget.maxWords ||
      doc.defaultMaxWords;

  const targetPages = noCap
    ? null
    : explicitTargetPages ||
      (explicitMaxWords ? round1(explicitMaxWords / WORDS_PER_PAGE) : null) ||
      parsedBudget.targetPages ||
      doc.defaultTargetPages;

  const audience =
    typeof options.audience === 'string' && options.audience.trim()
      ? options.audience.trim()
      : doc.defaultAudience;
  const decisionGoal =
    typeof options.decisionGoal === 'string' && options.decisionGoal.trim()
      ? options.decisionGoal.trim()
      : doc.defaultDecisionGoal;

  const mandatoryList = doc.mandatoryChecks.map((c) => c.label);
  const learned = options.lessonsStore
    ? selectScopedLessons(options.lessonsStore, { scopeType: 'doc', scopeId: doc.id, queryText: rawBrief })
    : { rules: [], anchor: null, estimatedTokens: 0, block: '' };

  // Cache-friendly prefix order: static invariant rules first, dynamic user brief last
  const lines = [
    `SYSTEM: FlawGate v${ENGINE_VERSION} Output Gate. Think deeply internally; every sentence must earn its ink.`,
    `BLOAT_GATE: Zero chatbot preamble ("Sure!", "Here is..."), zero corporate fluff ("fast-paced", "robust", "holistic", "leverage"), zero em-dash spam, <=18w avg sentences, zero recap filler. Use crisp tables, exact tolerances, and bullets.`,
    `EQUANIMITY_RULE: Separate verified specs from assumptions; never invent missing numbers - list unknowns calmly in a brief "Confirm Before Sign-Off" box.`,
    noCap
      ? `DELIVERABLE: ${doc.name} | Mode=DENSITY_ONLY (no arbitrary word cap; keep full depth with zero padding).`
      : `DELIVERABLE: ${doc.name} | Budget=<=${targetPages}p (<=${maxWords}w at ~${WORDS_PER_PAGE}w/p).`,
    `INTENT_LOCK: Reader=${audience} | Decision=${decisionGoal}. Cut any section not serving this decision.`,
    mandatoryList.length > 0 ? `MUST_INCLUDE: ${mandatoryList.join(' | ')}.` : null,
    learned.block || null,
    rawBrief ? `USER_BRIEF: ${rawBrief}` : null,
  ].filter(Boolean);

  const prompt = lines.join('\n');

  return {
    ok: true,
    engineVersion: ENGINE_VERSION,
    mode: noCap ? 'output_gate_density' : 'output_gate',
    noCap,
    docType: doc.id,
    docTypeName: doc.name,
    targetPages,
    maxWords,
    audience,
    decisionGoal,
    mandatoryChecks: mandatoryList,
    learnedCount: learned.rules.length + (learned.anchor ? 1 : 0),
    estimatedPromptTokens: estimateTokens(prompt),
    prompt,
  };
}

/**
 * Post-Generation Draft Grader & Bloat-Cutter:
 * Deterministically grades ANY AI draft in <2ms on length overshoot, chatbot preamble,
 * corporate fluff, hedging slack, wall-of-text density, and domain-critical omissions,
 * then compiles a surgical 1-click compression prompt.
 *
 * @param {string} draftText
 * @param {object} [options]
 * @param {string} [options.docType]
 * @param {number} [options.targetPages]
 * @param {number} [options.maxWords]
 * @param {string} [options.audience]
 * @param {string} [options.decisionGoal]
 */
export function gradeOutputDraft(draftText, options = {}) {
  const raw = String(draftText || '').trim();
  if (!raw) {
    return {
      ok: false,
      engineVersion: ENGINE_VERSION,
      error: 'draft_text must be a non-empty string.',
    };
  }

  const doc = options.docType ? getDocType(options.docType) : detectDocType(raw);
  const explicitMaxWords =
    typeof options.maxWords === 'number' && Number.isFinite(options.maxWords) && options.maxWords >= 40
      ? Math.round(options.maxWords)
      : null;
  const explicitTargetPages =
    typeof options.targetPages === 'number' && Number.isFinite(options.targetPages) && options.targetPages > 0
      ? round1(options.targetPages)
      : null;

  const maxWords =
    explicitMaxWords ||
    (explicitTargetPages ? Math.round(explicitTargetPages * WORDS_PER_PAGE) : null) ||
    doc.defaultMaxWords;
  const targetPages =
    explicitTargetPages ||
    (explicitMaxWords ? round1(explicitMaxWords / WORDS_PER_PAGE) : null) ||
    doc.defaultTargetPages;

  const audience =
    typeof options.audience === 'string' && options.audience.trim()
      ? options.audience.trim()
      : doc.defaultAudience;
  const decisionGoal =
    typeof options.decisionGoal === 'string' && options.decisionGoal.trim()
      ? options.decisionGoal.trim()
      : doc.defaultDecisionGoal;

  const lower = raw.toLowerCase();
  const wordCount = countWords(raw);
  const estimatedPages = round1(wordCount / WORDS_PER_PAGE);
  const paragraphs = splitParagraphs(raw);
  const sentences = splitSentences(raw);
  const avgSentenceWords = sentences.length > 0 ? round1(wordCount / sentences.length) : wordCount;
  const longParagraphs = paragraphs.filter(
    (p) => !isStructuredListOrTableBlock(p) && countWords(p) > 110
  ).length;

  const noCap = options.noCap === true;
  const overshootWords = noCap ? 0 : Math.max(0, wordCount - maxWords);
  const overshootPct = noCap || maxWords <= 0 ? 0 : Math.round((overshootWords / maxWords) * 100);
  const bloatMultiplier = noCap || maxWords <= 0 ? 1 : round1(wordCount / maxWords);

  const hasPreamble = PREAMBLE_PATTERNS.some((re) => re.test(raw));
  const hasRecapFluff = RECAP_PATTERNS.some((re) => re.test(raw));
  const fillerResult = findPhraseHits(lower, CORPORATE_FILLER_PHRASES);
  const hedgeResult = findPhraseHits(lower, HEDGE_PHRASES);
  const emDashHits = (raw.match(/\u2014/g) || []).length;

  const fillerPer500w = wordCount > 0 ? round1((fillerResult.totalMatches / wordCount) * 500) : 0;
  const hedgePer500w = wordCount > 0 ? round1((hedgeResult.totalMatches / wordCount) * 500) : 0;

  // Measure concrete numbers/specs per 100 words
  const numericMatches = raw.match(/\b\d+(?:[.,]\d+)?(?:\s*(?:%|mm|cm|m|bar|mbar|psi|kg|g|l|ml|k|m|cr|usd|inr|eur|days?|weeks?|months?|years?|hrs?|min|°c))?\b/gi) || [];
  const concreteDensityPer100w = wordCount > 0 ? round1((numericMatches.length / wordCount) * 100) : 0;

  // Domain mandatory checks
  const missingEssentials = [];
  for (const check of doc.mandatoryChecks) {
    if (!check.pattern.test(raw)) {
      missingEssentials.push({ id: check.id, label: check.label, detail: check.detail });
    }
  }

  // Deterministic penalty scoring (starts at 10.0, clamped 0..10)
  const issues = [];
  let penalty = 0;

  if (overshootPct >= 100) {
    const p = 3.5;
    penalty += p;
    issues.push({
      id: 'severe-page-overshoot',
      severity: 'RED',
      penalty: p,
      label: `Severe Length Bloat (${bloatMultiplier}x budget)`,
      detail: `Draft runs ${wordCount} words (~${estimatedPages} pages) against a ${maxWords}-word (${targetPages}-page) ceiling (+${overshootPct}% overshoot).`,
    });
  } else if (overshootPct >= 25) {
    const p = 2.0;
    penalty += p;
    issues.push({
      id: 'moderate-page-overshoot',
      severity: 'RED',
      penalty: p,
      label: `Over Page Budget (+${overshootPct}%)`,
      detail: `Draft runs ${wordCount} words (~${estimatedPages} pages) vs target ${maxWords} words (${targetPages} pages). Cut ${overshootWords} words of slack.`,
    });
  } else if (overshootWords > 0) {
    const p = 0.8;
    penalty += p;
    issues.push({
      id: 'slight-overshoot',
      severity: 'YELLOW',
      penalty: p,
      label: `Slightly Over Ceiling (+${overshootWords}w)`,
      detail: `Trim ${overshootWords} words so the deliverable fits cleanly within ${targetPages} pages.`,
    });
  }

  if (hasPreamble) {
    const p = 1.0;
    penalty += p;
    issues.push({
      id: 'chatbot-preamble',
      severity: 'YELLOW',
      penalty: p,
      label: 'Chatbot Preamble Detected',
      detail: 'Opens with conversational filler ("Sure!", "Here is a comprehensive...") instead of leading straight with the deliverable.',
    });
  }

  if (fillerResult.totalMatches >= 3 || fillerPer500w >= 2.5) {
    const p = fillerResult.totalMatches >= 6 || fillerPer500w >= 5 ? 2.0 : 1.2;
    penalty += p;
    const topPhrases = fillerResult.hits.slice(0, 4).map((h) => `"${h.phrase}"`).join(', ');
    issues.push({
      id: 'corporate-fluff',
      severity: p >= 2 ? 'RED' : 'YELLOW',
      penalty: p,
      label: `Corporate Filler & AI Slop (${fillerResult.totalMatches} hits)`,
      detail: `Detected padded phrasing (${topPhrases}) that inflates word count without adding decision value.`,
    });
  }

  if (hedgeResult.totalMatches >= 3 || avgSentenceWords > 24) {
    const p = 1.2;
    penalty += p;
    const reasons = [];
    if (hedgeResult.totalMatches >= 3) {
      reasons.push(`${hedgeResult.totalMatches} weak hedges (${hedgeResult.hits.slice(0, 3).map((h) => `"${h.phrase}"`).join(', ')})`);
    }
    if (avgSentenceWords > 24) {
      reasons.push(`avg sentence length ${avgSentenceWords}w (target <=18-20w)`);
    }
    issues.push({
      id: 'hedging-or-rambling',
      severity: 'YELLOW',
      penalty: p,
      label: 'Hedging & Sentence Slack',
      detail: `Weak precision: ${reasons.join('; ')}.`,
    });
  }

  if (emDashHits >= 3 || (wordCount > 0 && wordCount <= 300 && emDashHits >= 2)) {
    const p = 0.6;
    penalty += p;
    issues.push({
      id: 'em-dash-ai-tell',
      severity: 'YELLOW',
      penalty: p,
      label: `Em-Dash AI Punctuation Tell (${emDashHits} hits)`,
      detail: 'Overusing em-dashes reads as AI-generated prose; use crisp periods, colons, or tight clauses instead.',
    });
  }

  if (longParagraphs >= 2 || (longParagraphs >= 1 && wordCount > 350)) {
    const p = 1.0;
    penalty += p;
    issues.push({
      id: 'wall-of-text',
      severity: 'YELLOW',
      penalty: p,
      label: `Wall-of-Text Blocks (${longParagraphs} dense paragraphs)`,
      detail: `${longParagraphs} paragraph${longParagraphs === 1 ? '' : 's'} exceed 110 words; convert dense specs or comparisons into tight tables or bullets.`,
    });
  }

  if (hasRecapFluff && (overshootWords > 0 || wordCount > 450)) {
    const p = 0.7;
    penalty += p;
    issues.push({
      id: 'trailing-recap',
      severity: 'YELLOW',
      penalty: p,
      label: 'Redundant Summary/Conclusion Padding',
      detail: 'Ends with a generic "In conclusion / In summary" recap repeating points already stated above.',
    });
  }

  if (missingEssentials.length > 0) {
    const p = Math.min(2.0, round1(missingEssentials.length * 0.8));
    penalty += p;
    issues.push({
      id: 'missing-domain-essentials',
      severity: missingEssentials.length >= 2 ? 'RED' : 'YELLOW',
      penalty: p,
      label: `Missing ${doc.name} Essentials (${missingEssentials.length})`,
      detail: missingEssentials.map((m) => m.detail).join(' '),
    });
  }

  const signalScore = Math.max(0, Math.min(10, round1(10 - penalty)));
  const hasRed = issues.some((i) => i.severity === 'RED');
  const verdict = signalScore >= 8 && !hasRed ? 'SHIP_IT' : signalScore >= 5 ? 'TIGHTEN' : 'CUT_BLOAT';

  // Estimate removable slack %
  const slackFromOvershoot = wordCount > 0 ? overshootWords / wordCount : 0;
  const slackFromFluff = wordCount > 0 ? Math.min(0.25, ((fillerResult.totalMatches + hedgeResult.totalMatches) * 8) / wordCount) : 0;
  const estimatedCutPct = Math.min(85, Math.round(Math.max(slackFromOvershoot, slackFromFluff) * 100));

  const fixBullets = issues.map((i) => `- Fix ${i.label}: ${i.detail}`);
  if (fixBullets.length === 0) {
    fixBullets.push('- Preserve exact technical density and tighten minor wording only where clarity improves.');
  }

  const trimPrompt =
    verdict === 'SHIP_IT' && issues.length === 0
      ? `SHIP_IT (${signalScore}/10, ${doc.name}): Draft passes all FlawGate density, clarity, and spec gates (${wordCount}w). Ship as-is.`
      : [
          `SYSTEM: FlawGate v${ENGINE_VERSION} Bloat-Cutter & Top-Result Editor (${doc.name}). Keep 100% of the deep technical reasoning and verified numbers from the draft below, while cutting all bloat and slack.`,
          `TARGET_BUDGET: Strictly <=${targetPages} pages (<=${maxWords} words). Current draft is ${wordCount} words (~${estimatedPages} pages) - Signal Score ${signalScore}/10 (${verdict}).`,
          `INTENT_LOCK: Reader=${audience} | Single Decision Required=${decisionGoal}.`,
          `MANDATORY_CUTS_AND_FIXES:\n${fixBullets.join('\n')}`,
          `DELIVERY: Output ONLY the clean, client-ready revised deliverable (zero preamble, zero corporate fluff, zero trailing summary recap, crisp tables/bullets where appropriate, and a short "Confirm Before Sign-Off" list for any missing tolerances or unknowns).`,
          `DRAFT_TO_COMPRESS:\n${raw}`,
        ].join('\n');

  return {
    ok: true,
    engineVersion: ENGINE_VERSION,
    mode: noCap ? 'grade_output_density' : 'grade_output',
    noCap,
    docType: doc.id,
    docTypeName: doc.name,
    signalScore,
    verdict,
    metrics: {
      word_count: wordCount,
      estimated_pages: estimatedPages,
      target_pages: targetPages,
      max_words: maxWords,
      overshoot_words: overshootWords,
      overshoot_pct: overshootPct,
      bloat_multiplier: bloatMultiplier,
      estimated_cut_pct: estimatedCutPct,
      filler_hits: fillerResult.totalMatches,
      hedge_hits: hedgeResult.totalMatches,
      em_dash_hits: emDashHits,
      avg_sentence_words: avgSentenceWords,
      long_paragraphs: longParagraphs,
      concrete_density_per_100w: concreteDensityPer100w,
    },
    issues,
    missingEssentials,
    topFillerPhrases: fillerResult.hits.slice(0, 6),
    topHedgePhrases: hedgeResult.hits.slice(0, 6),
    estimatedPromptTokens: estimateTokens(trimPrompt),
    trimPrompt,
  };
}

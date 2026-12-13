/**
 * FlawGate Plain-English Marketing, Positioning & Copy Gate (`core/marketing.mjs`)
 * Pure zero-dependency, zero-fs ESM module — runs identically in Node CLI,
 * Cloudflare Workers, and browsers.
 *
 * Enforces the Plain-English 4-Second Dinner Test, Five-Advisor Filter
 * (Elon Musk, Mark Cuban, Tim Ferriss / Mitchell Hashimoto, Simon Sinek,
 * Cinema Framing Laws), and the 6 Cinema Framing Laws.
 */

import { ENGINE_VERSION } from './engine.mjs';
import { estimateTokens } from './compiler.mjs';

export const BANNED_MARKETING_JARGON = [
  'deterministic',
  'neuro-symbolic',
  'pre-LLM',
  '<2ms',
  'under 2ms',
  'sub-2ms',
  'zero-latency',
  'micro-calculators',
  'first principles',
  'honest software',
  'reproducible model benchmarks',
  'revolutionary',
  'game-changer',
  'next-gen',
  'AI-powered',
  'seamless',
  'ecosystem',
  'synergy',
];

const PREAMBLE_PATTERNS = [
  /^\s*(?:sure!?|certainly!?|absolutely!?|of course!?|great question!?|happy to help!?)/i,
  /^\s*(?:here(?:'s|’s| is) (?:a |the |your )?(?:comprehensive|detailed|complete|thorough|structured|draft|revised|updated|polished))/i,
  /^\s*(?:i(?:'d|’d| would) be happy to|below you(?:'ll|’ll| will) find|as requested,?\s+here)/i,
  /\b(?:as an ai(?: language model)?|i cannot guarantee)\b/i,
];

const CONTRAST_SLOP_RE =
  /(?:\b(?:it['’]s|it\s+is|this\s+isn['’]t|this\s+is\s+not|that['’]s|that\s+is)\s+not|\bnot\s+(?:a|an|just)\b)\s+[^.!?\n]{1,65}[,;:\u2014-]\s*(?:it['’]s|it\s+is|this\s+is|that['’]s|that\s+is)\b/gi;

const TRIAD_NO_SLOP_RE =
  /\bno\s+[^,.!?\n]{1,35}[,.]\s*no\s+[^,.!?\n]{1,35}(?:[,.]\s*(?:and\s+)?no\s+|\s+and\s+no\s+)[^.!?\n]{1,35}/gi;

const EXTERNAL_URL_RE = /\b(?:https?:\/\/[^\s<>)"']+|(?:[a-z0-9-]+\.)+(?:com|io|dev|org|ai|app|co|net)(?:\/[^\s<>)"']*)?)/gi;

const TARGET_AVG_SENTENCE_WORDS = 18;
const X_POST_MAX_WORDS = 45;
const EM_DASH_WINDOW_WORDS = 120;

function round1(n) {
  return Math.round(n * 10) / 10;
}

function countWords(text) {
  const tokens = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return tokens.length;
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
      .filter((s) => s.length > 0);
    out.push(...parts);
  }
  return out;
}

function findJargonHits(text, phrases) {
  const hits = [];
  let totalMatches = 0;
  for (const phrase of phrases) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'gi');
    const matches = text.match(re);
    if (matches && matches.length > 0) {
      totalMatches += matches.length;
      hits.push({ phrase, count: matches.length });
    }
  }
  hits.sort((a, b) => b.count - a.count);
  return { totalMatches, hits };
}

function buildRewritePrompt(raw, { score, verdict, issues, xMode }) {
  const fixBullets =
    issues.length > 0
      ? issues.map((i) => `- [${i.severity}] ${i.label}: ${i.detail}`)
      : ['- Copy already passes all FlawGate checks. Still verify the claim, first click, setup and visible result.'];

  const lines = [
    `SYSTEM: FlawGate v${ENGINE_VERSION} Plain-English Marketing Rewrite Gate (${xMode ? 'X Post Mode' : 'General Copy Mode'}). Current score: ${score}/10 (${verdict}).`,
    `4_SECOND_DINNER_TEST: Read line 1 aloud to a smart non-technical friend at dinner. If they ask "Wait, what does it actually do?", rewrite in Grade-8 plain English focused on what pain disappears.`,
    `BANNED_JARGON: Zero "${BANNED_MARKETING_JARGON.join('", "')}". Zero "It's not X, it's Y", zero "No X, no Y, no Z", zero chatbot preambles, <=1 em-dash per 120 words, avg sentence <=18 words.`,
    `FIVE_ADVISOR_FILTER:`,
    `- Elon Musk: One visceral before/after contrast with concrete numbers. Cut every weightless adjective.`,
    `- Mark Cuban: Plain-English payoff in 4 seconds, translated into real money or time won back.`,
    `- Tim Ferriss / Mitchell Hashimoto: Sound like a real human builder, never a corporate brochure. Admit one real flaw you fixed.`,
    `- Simon Sinek: Name the quiet human tension calmly. Never lecture or scold.`,
    `- Category Frame: Apply at least 2 of the 6 Cinema Framing Laws below.`,
    `SIX_CINEMA_FRAMING_LAWS:`,
    `1. The Founder: Anchor next to a daily habit ("Check the reply before you send it.").`,
    `2. Mad Men ("It's Toasted"): Own the clean process as your signature ("What did the edit change?").`,
    `3. Air: Never dunk on tools the reader already loves — make their favorite tool sharper.`,
    `4. Mad Men ("The Carousel"): Sell the human relief first; let numbers prove it.`,
    `5. Thank You for Smoking: Turn one honest flaw you caught and fixed into proof.`,
    `6. The Social Network: Never ship weak front-door social proof; pair with crisp visual proof.`,
    xMode
      ? `X_POST_RULES: For this short launch format, aim for <=45 words and put the link in a reply. Keep the same example through setup. This is an editorial choice.`
      : null,
    `ISSUES_TO_FIX:\n${fixBullets.join('\n')}`,
    `DELIVERY: Output ONLY the clean rewritten copy (zero preamble, zero meta-commentary).`,
    `ORIGINAL_COPY:\n${raw}`,
  ].filter(Boolean);

  return lines.join('\n');
}

/**
 * Audit marketing copy (headline, README, landing hero, GitHub About, or X launch post)
 * against the FlawGate Plain-English Marketing Gate.
 *
 * @param {string} text
 * @param {object} [options]
 * @param {boolean} [options.xMode=false] - Enforce X Post 1 rules (<=45 words, no external URL)
 */
export function auditMarketingCopy(text, options = {}) {
  const raw = String(text || '').trim();
  if (!raw) {
    return {
      ok: false,
      engineVersion: ENGINE_VERSION,
      error: 'copy must be a non-empty string.',
    };
  }

  const xMode = Boolean(options.xMode);
  const wordCount = countWords(raw);
  const sentences = splitSentences(raw);
  const avgSentenceWords = sentences.length > 0 ? round1(wordCount / sentences.length) : wordCount;

  const jargonResult = findJargonHits(raw, BANNED_MARKETING_JARGON);
  const contrastSlopMatches = raw.match(CONTRAST_SLOP_RE) || [];
  const triadSlopMatches = raw.match(TRIAD_NO_SLOP_RE) || [];
  const hasPreamble = PREAMBLE_PATTERNS.some((re) => re.test(raw));
  const emDashHits = (raw.match(/\u2014/g) || []).length;
  const maxEmDashesAllowed = Math.max(1, Math.floor(wordCount / EM_DASH_WINDOW_WORDS));
  const emDashSpam = emDashHits > Math.max(1, wordCount / EM_DASH_WINDOW_WORDS);
  const externalUrls = raw.match(EXTERNAL_URL_RE) || [];

  const issues = [];
  let penalty = 0;

  if (jargonResult.totalMatches > 0) {
    const p = Math.min(6.0, round1(1.5 + (jargonResult.totalMatches - 1) * 1.0));
    penalty += p;
    const found = jargonResult.hits.map((h) => `"${h.phrase}"`).join(', ');
    issues.push({
      id: 'banned-jargon',
      severity: 'RED',
      penalty: p,
      label: `Banned Inside-Out Jargon (${jargonResult.totalMatches} hit${jargonResult.totalMatches === 1 ? '' : 's'})`,
      detail: `Delete on sight: ${found}. Describe what pain disappears in Grade-8 plain English instead.`,
    });
  }

  if (contrastSlopMatches.length > 0) {
    const p = 1.5;
    penalty += p;
    issues.push({
      id: 'ai-slop-contrast',
      severity: 'RED',
      penalty: p,
      label: `AI-Slop "It's not X, it's Y" Pattern (${contrastSlopMatches.length})`,
      detail: `Detected formulaic contrast (${contrastSlopMatches.slice(0, 2).map((m) => `"${m.trim()}"`).join(', ')}). State what it does directly.`,
    });
  }

  if (triadSlopMatches.length > 0) {
    const p = 1.5;
    penalty += p;
    issues.push({
      id: 'ai-slop-triad',
      severity: 'RED',
      penalty: p,
      label: `AI-Slop "No X, no Y, no Z" Pattern (${triadSlopMatches.length})`,
      detail: `Detected formulaic negative triad (${triadSlopMatches.slice(0, 2).map((m) => `"${m.trim()}"`).join(', ')}). Replace with one concrete proof point.`,
    });
  }

  if (hasPreamble) {
    const p = 1.5;
    penalty += p;
    issues.push({
      id: 'chatbot-preamble',
      severity: 'RED',
      penalty: p,
      label: 'Chatbot Preamble Detected',
      detail: 'Opens with assistant filler ("Sure!", "Here is...") instead of leading straight with the hook.',
    });
  }

  if (emDashSpam) {
    const p = 1.0;
    penalty += p;
    issues.push({
      id: 'em-dash-spam',
      severity: 'YELLOW',
      penalty: p,
      label: `Em-Dash Spam (${emDashHits} in ${wordCount}w)`,
      detail: `Exceeds 1 em-dash per ${EM_DASH_WINDOW_WORDS} words (allowed <=${maxEmDashesAllowed}). Replace extra em-dashes with periods or colons.`,
    });
  }

  if (avgSentenceWords > TARGET_AVG_SENTENCE_WORDS) {
    const severe = avgSentenceWords > 26;
    const p = severe ? 1.5 : 1.0;
    penalty += p;
    issues.push({
      id: 'long-sentences',
      severity: severe ? 'RED' : 'YELLOW',
      penalty: p,
      label: `Long Sentences (avg ${avgSentenceWords}w vs <=${TARGET_AVG_SENTENCE_WORDS}w target)`,
      detail: 'Split dense clauses into short, scannable lines that pass the 4-Second Dinner Test.',
    });
  }

  if (xMode && wordCount > X_POST_MAX_WORDS) {
    const p = wordCount > 75 ? 2.5 : 2.0;
    penalty += p;
    issues.push({
      id: 'x-word-limit',
      severity: 'RED',
      penalty: p,
      label: `X Post Exceeds ${X_POST_MAX_WORDS}-Word Limit (${wordCount}w)`,
      detail: `Cut ${wordCount - X_POST_MAX_WORDS} words to fit this short post template.`,
    });
  }

  if (xMode && externalUrls.length > 0) {
    const p = 2.0;
    penalty += p;
    issues.push({
      id: 'x-external-url',
      severity: 'RED',
      penalty: p,
      label: `External URL in X Post 1 (${externalUrls.length})`,
      detail: `Remove ${externalUrls.slice(0, 2).join(', ')} to try the link-in-reply format. Test what works for your audience.`,
    });
  }

  const score = Math.max(0, Math.min(10, round1(10 - penalty)));
  const hasRed = issues.some((i) => i.severity === 'RED');
  const verdict = score >= 8 && !hasRed ? 'SHIP_IT' : score >= 5 ? 'TIGHTEN' : 'REWRITE';

  const aiSlopHits =
    contrastSlopMatches.length +
    triadSlopMatches.length +
    (hasPreamble ? 1 : 0) +
    (emDashSpam ? 1 : 0);

  const rewritePrompt = buildRewritePrompt(raw, { score, verdict, issues, xMode });

  return {
    ok: true,
    engineVersion: ENGINE_VERSION,
    score,
    verdict,
    metrics: {
      word_count: wordCount,
      sentence_count: sentences.length,
      avg_sentence_words: avgSentenceWords,
      target_avg_sentence_words: TARGET_AVG_SENTENCE_WORDS,
      banned_jargon_hits: jargonResult.totalMatches,
      banned_jargon_phrases: jargonResult.hits.map((h) => h.phrase),
      ai_slop_hits: aiSlopHits,
      em_dash_hits: emDashHits,
      max_em_dashes_allowed: maxEmDashesAllowed,
      has_preamble: hasPreamble,
      x_mode: xMode,
      ...(xMode
        ? {
            x_max_words: X_POST_MAX_WORDS,
            external_url_count: externalUrls.length,
          }
        : {}),
    },
    issues,
    estimatedPromptTokens: estimateTokens(rewritePrompt),
    rewritePrompt,
  };
}

/**
 * Concise plain-English terminal reference for FlawGate's marketing & copy gate.
 */
export function getMarketingGuide() {
  return [
    `=== FlawGate v${ENGINE_VERSION} Plain-English Marketing Gate ===`,
    '',
    '1. 4-SECOND DINNER TEST (Mark Cuban + Elon Musk)',
    '   Read line 1 aloud to a smart non-technical friend at dinner.',
    '   If they ask "Wait, what does it actually do?", rewrite in Grade-8 plain English.',
    '   Sell what pain disappears, not how the engine works.',
    '',
    '2. BANNED INSIDE-OUT JARGON (Delete on Sight)',
    `   ${BANNED_MARKETING_JARGON.join(' | ')}`,
    '   AI-Slop Tells: "It\'s not X, it\'s Y" | "No X, no Y, no Z" | chatbot preambles | >1 em-dash/120w',
    '   Readability:   avg sentence <=18 words | X Post 1: <=45 words & zero external URLs (put links in self-reply)',
    '',
    '3. THE 6 CINEMA FRAMING LAWS (Use >=2 Before Publishing)',
    '   1. The Founder       — Anchor to a daily habit ("Check the reply before you send it.")',
    '   2. Mad Men (Toasted) — Own the clean habit as your signature ("What did the edit change?")',
    '   3. Air (Nike/Jordan) — Never dunk on tools users already love; make their favorite tool better',
    '   4. Mad Men (Carousel)— Lead with human relief; back it with real before/after numbers',
    '   5. Thank You/Smoking — Turn one real flaw you caught & fixed into your strongest proof',
    '   6. Social Network    — Ship crisp visual proof (custom 1200x630 OG card or dark terminal clip)',
    '',
    '4. FIRST USE AND PROOF',
    '   Product H1 (<=10w):   Catch what your AI missed.',
    '   GitHub About (<=120c): Help AI find missing questions, keep instructions through edits and check the result.',
    '   Show one consequence. Check the first click, copied command, actual picker and next useful result.',
    '   Label simulations and source-only demos. A writing score cannot certify comprehension.',
    '',
    '5. FIRST USE AND REPEAT USE',
    '   Compare the current alternative. Lead with the benefit you can demonstrate.',
    '   Choose one acquisition channel and follow the first click through a completed task.',
    '   Count distinct people who return or share. Compare the same observation windows.',
    '   Try fictional data with flawgate marketing --funnel --example',
    '   Use your own aggregate counts with flawgate marketing --funnel --file counts.json',
    '',
    '6. USAGE & SLASH COMMANDS',
    '   Audit copy:  flawgate marketing "Your headline or pitch here"',
    '   Audit X post: flawgate marketing --x --file ./launch-post.txt',
    '   Get rewrite: flawgate marketing --prompt "Your draft here"',
    '   Standard skills: /flawgate and /flawgate-marketing in editors with slash commands.',
    '   Codex with Foresight: npx -y flawgate@latest init --target codex',
    '   Open a new desktop chat and choose FlawGate Foresight with @. In CLI use $flawgate-foresight.',
  ].join('\n');
}

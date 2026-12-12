/**
 * FlawGate v3.0.0 Universal Memory-Diff & ASK_FIRST Pre-Answer Clarity Gate (`core/clarify.mjs`)
 * Pure JS, zero dependencies, zero `node:fs` (<1ms).
 *
 * 3-Step Pre-Answer Law:
 * 1. Pull what is already known from local `userProfile` + current prompt text (and tell the AI
 *    to check its own chat/account memory before re-asking).
 * 2. Diff domain-master (or universal first-principles) decision-flipping variables against what is known.
 * 3. For general requests, ask only for a specific blocker or an explicit interview.
 */

import { inspectIntent } from './intent.mjs';
import { ENGINE_VERSION } from './engine.mjs';
import { normalizeUserProfile } from './profile.mjs';

const DOMAIN_VARIABLE_BANKS = {
  'mens-shopping': [
    {
      id: 'occasion_venue',
      label: 'Occasion & Venue',
      detectPrompt: /\b(office|work|meeting|wedding|festive|dinner|date|club|lounge|beach|resort|casual|travel|party|formal)\b/i,
      profileKey: null,
      question: 'Where and for what occasion will you wear it most?',
      options: ['Daytime casual / travel', 'Smart-casual dinner / lounge', 'Outdoor festive / wedding', 'Office / client meetings'],
    },
    {
      id: 'weather_location',
      label: 'Weather & Location',
      detectPrompt: /\b(humid|hot|heat|summer|winter|cold|dry|coastal|monsoon|ac|indoor|goa|mumbai|ahmedabad|delhi|dubai|europe|london|\d+\s*°?c)\b/i,
      profileKey: 'homeCity',
      question: 'What weather and location is this for?',
      options: ['Hot & humid (32-42°C)', 'Dry heat / coastal breeze', 'Mild spring/autumn (18-28°C)', 'Mostly AC indoor'],
    },
    {
      id: 'pairing_wardrobe',
      label: 'Pants, Shoes & Belt Pairing',
      detectPrompt: /\b(chino|trouser|pant|jean|denim|loafer|sneaker|shoe|belt|suede|brown\s+leather|espresso|beige|navy|olive|charcoal|white\s+pant)\b/i,
      profileKey: 'wardrobeStaples',
      question: 'What pants, shoes, and belt are you pairing it with?',
      options: ['Beige/ecru chinos + brown leather', 'Navy/charcoal + dark espresso', 'Olive/stone + suede loafers', 'White/denim + clean sneakers'],
    },
    {
      id: 'skin_undertone',
      label: 'Skin Undertone & Fit',
      detectPrompt: /\b(warm\s+undertone|cool\s+undertone|olive\s+skin|wheatish|fair|tan|deep\s+skin|brown\s+skin|skin\s+tone|relaxed\s+fit|slim\s+fit|tailored)\b/i,
      profileKey: 'skinUndertone',
      question: 'What is your skin undertone and preferred silhouette?',
      options: ['Warm wheatish / olive (relaxed drape)', 'Warm wheatish / olive (crisp tailored)', 'Fair / cool undertone', 'Deep warm undertone'],
    },
    {
      id: 'budget_tier',
      label: 'Budget Tier',
      detectPrompt: /([₹$€£]\s*\d+|\b\d+\s*(?:k|inr|usd|eur|rs|rupees?|dollars?)\b|\bbudget\b)/i,
      profileKey: null,
      question: 'What budget range are you targeting?',
      options: ['Value (under ₹4k / $50)', 'Craft sweet spot (₹4k-₹9k / $50-$120)', 'Quiet luxury (₹9k-₹18k+ / $120-$250)', 'No strict cap — best fabric per wear'],
    },
  ],
  'travel-planning': [
    {
      id: 'dates_season',
      label: 'Dates & Season',
      detectPrompt: /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|winter|summer|spring|autumn|fall|christmas|new\s+year|\d+\s*(?:days?|nights?))\b/i,
      profileKey: null,
      question: 'When are you going and for how many days?',
      options: ['4-6 days (long weekend)', '7-10 days (sweet spot)', '11-15 days (slow immersion)', 'Shoulder season / flexible dates'],
    },
    {
      id: 'pace_vibe',
      label: 'Pace & Vibe',
      detectPrompt: /\b(chill|slow|relaxed|packed|fast|photography|solo|couple|family|luxury|backpack|hidden\s+gems?|road\s+trip|train|rail)\b/i,
      profileKey: 'vibeConstraints',
      question: 'What pace and travel style fit you best?',
      options: ['Slow 2-3 bases, zero rush', 'Photography & golden-hour hidden gems', 'Iconic highlights + comfort', 'Active adventure / road trip'],
    },
    {
      id: 'budget_travel',
      label: 'Total Budget',
      detectPrompt: /([₹$€£]\s*\d+|\b\d+\s*(?:l|lakh|lakhs|k|usd|eur|inr)\b|\bbudget\b)/i,
      profileKey: null,
      question: 'What all-in budget band are you planning around?',
      options: ['Lean / value-first', 'Mid-comfort boutique', 'High-comfort / points + cash', 'Flexible — optimize experience per day'],
    },
  ],
  'real-estate-residential': [
    {
      id: 'purpose',
      label: 'End-Use vs Investment',
      detectPrompt: /\b(end[- ]?use|self[- ]?use|live\s+in|moving\s+in|invest|rental\s+yield|flip|rent\s+out)\b/i,
      profileKey: null,
      question: 'Is this property for living in or financial return?',
      options: ['Primary home (self-use)', 'Rental yield / long-term hold', 'Appreciation bet', 'Comparing buy vs rent'],
    },
    {
      id: 'possession_oc',
      label: 'OC & Possession Status',
      detectPrompt: /\b(oc|occupancy|ready[- ]?to[- ]?move|resale|under[- ]?construction|new\s+launch|rera)\b/i,
      profileKey: null,
      question: 'What is the legal possession & OC status?',
      options: ['Ready resale with OC in hand', 'Ready but OC pending', 'Under construction (1-3 yrs)', 'Pre-launch / EOI stage'],
    },
    {
      id: 'numbers_carpet',
      label: 'Price & Carpet vs SBU',
      detectPrompt: /(\d+(?:\.\d+)?\s*(?:cr|crore|lakh|lakhs|sqft|sq\.ft)|carpet|sbu)/i,
      profileKey: null,
      question: 'Do you have the builder quote, carpet area, and loan split?',
      options: ['Yes, ready to paste exact numbers', 'Only headline price so far', 'Comparing 2-3 shortlisted flats'],
    },
  ],
  urs: [
    {
      id: 'reader_role',
      label: 'Primary Reader',
      detectPrompt: /\b(qa\s+director|plant\s+head|procurement|cfo|cto|ceo|engineer|auditor|client|vendor)\b/i,
      profileKey: null,
      question: 'Who is signing off on this specification?',
      options: ['QA Director / Regulatory Compliance', 'Plant / Controls Engineering Lead', 'Procurement & Commercial Buyer', 'Executive Leadership'],
    },
    {
      id: 'depth_mode',
      label: 'Length vs Depth Mode',
      detectPrompt: /\b(\d+(?:\.\d+)?\s*(?:-\s*\d+\s*)?pages?|\d+\s*words?|no\s+word\s+limit|density[- ]?only|deep[- ]?dive|concise|short)\b/i,
      profileKey: null,
      question: 'How tight should the output length be?',
      options: ['Crisp 3-4 pages (zero fluff)', 'Executive 1-2 page summary', 'Deep exhaustive spec (--no-cap, density only)'],
    },
    {
      id: 'standards_scope',
      label: 'Compliance & Tolerances',
      detectPrompt: /\b(astm|iso\s*\d+|21\s*cfr|usp|gmp|cgmp|fda|ce\s*mark|fat|sat|iq|oq|pq|±|\+\/-)\b/i,
      profileKey: null,
      question: 'Which qualification & compliance gates must be locked in?',
      options: ['Pharma GMP (21 CFR Part 11, USP, IQ/OQ/PQ)', 'Industrial ISO / ASTM + FAT/SAT', 'Commercial SLA + acceptance criteria', 'Flag missing tolerances for client sign-off'],
    },
  ],
};

const UNIVERSAL_VARIABLES = [
  {
    id: 'goal_metric',
    label: 'Primary Decision Goal',
    detectPrompt:
      /\b(goal|decide|choose|compare|negotiate|buy|build|hire|launch|reduce|save|cut|avoid|plan|should\s+i|should\s+we|worth\s+(?:it|taking|buying|learning|switching|renewing)|learn|pivot|shut\s+down|replace|upgrade|renew|vs\.?|versus|\bor\b)\b/i,
    profileKey: null,
    question: 'What exact decision or outcome do you want from this?',
    options: ['Buy / Go vs Walk-Away verdict', 'Compare top 3 concrete options', 'Step-by-step execution plan', 'Client-ready draft or script'],
  },
  {
    id: 'budget_stakes',
    label: 'Budget, Price & Hard Constraints',
    detectPrompt:
      /([₹$€£]\s*\d+|\b\d+(?:\.\d+)?\s*%|\b\d+(?:\.\d+)?[- ]?(?:k|m|cr|lakh|lakhs|l|hrs?|hours?|days?|weeks?|months?|years?|usd|inr|eur|gbp|kg|g|mg|ml|wh|kw|w|km|sqft|sq\.ft|words?|lines?|pages?)\b|\bbudget\b|\bfree\b|\bzero\s+cash\b|\bdaily\b|\bweekly\b|\bmonthly\b)/i,
    profileKey: null,
    question: 'What are your hard numbers (budget, timeline, or limits)?',
    options: ['Lean / strict cap', 'Mid-tier value sweet spot', 'High-stakes / quality over cost', 'Zero cash: time and existing reach only'],
  },
  {
    id: 'context_env',
    label: 'Real-World Context & Environment',
    detectPrompt:
      /\b(india|indian|gujarat|ahmedabad|mumbai|delhi|bengaluru|bangalore|pune|hyderabad|chennai|kolkata|silicon\s+valley|us|usa|uk|eu|europe|remote|enterprise|b2b|b2c|solo|team|humid|winter|summer|monsoon|sunlight|outdoor|pharma|saas|local|offline|backend|frontend|microservices?|devops|cloud|mobile|web|python|javascript|typescript|rust|go|golang|css|html|sql|vegetarian|vegan|home|office|startup|seed|series\s+[a-d]|amazon|online|student|mba|laptop|macbook|iphone|phone|battery)\b/i,
    profileKey: 'homeCity',
    question: 'What real-world context or constraints shape this choice?',
    options: ['Use my saved profile & chat memory', 'India / local market context', 'Global / US-EU context', 'Specific constraints I will add below'],
  },
  {
    id: 'depth_preference',
    label: 'Output Depth',
    blocker: false,
    detectPrompt:
      /\b(\d+(?:\.\d+)?\s*(?:[-–]\s*\d+(?:\.\d+)?\s*)?[- ]?(?:pages?|words?|lines?)|short|brief|concise|quick|deep[- ]?dive|no\s+word\s+limit|detailed|exhaustive|don'?t\s+overthink)\b/i,
    profileKey: null,
    question: 'How should FlawGate deliver the final answer?',
    options: ['Sharp & compact (high signal, zero fluff)', '3 contrasting options + Luck upside', 'Full deep-dive (--no-cap Density-Only)'],
  },
];

const FORCE_ANSWER_RE =
  /\b(just\s+answer|skip\s+questions?|don'?t\s+ask|assume\s+and\s+(?:run|answer)|give\s+me\s+the\s+answer\s+now)\b/i;

/**
 * Analyze clarity of ANY user brief by pulling known facts from `userProfile` + prompt,
 * diffing against domain-master or universal variables, and deciding `ASK_FIRST` vs `ANSWER_NOW`.
 */
export function analyzeClarity(rawText, options = {}) {
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  const profile = normalizeUserProfile(options.userProfile);
  const arena = typeof options.arena === 'string' ? options.arena.trim().toLowerCase() : null;
  const docType = typeof options.docType === 'string' ? options.docType.trim().toLowerCase() : null;
  const assumeAndRun = Boolean(options.assumeAndRun) || FORCE_ANSWER_RE.test(text);
  const sycophancyPressure = Boolean(options.sycophancyPressure);

  // Pick domain-master variable bank if available, else Universal First-Principles variables
  const bankKey =
    (arena && DOMAIN_VARIABLE_BANKS[arena] && arena) ||
    (docType && DOMAIN_VARIABLE_BANKS[docType] && docType) ||
    'universal';
  const variables = DOMAIN_VARIABLE_BANKS[bankKey] || UNIVERSAL_VARIABLES;

  const knownFromProfile = [];
  const knownFromPrompt = [];
  const missingVariables = [];

  for (const v of variables) {
    const hasPromptSignal = v.detectPrompt.test(text);
    const hasProfileSignal = Boolean(v.profileKey && profile[v.profileKey]);

    if (hasPromptSignal) {
      knownFromPrompt.push({ id: v.id, label: v.label });
    } else if (hasProfileSignal) {
      knownFromProfile.push({ id: v.id, label: v.label, value: profile[v.profileKey] });
    } else {
      missingVariables.push(v);
    }
  }

  const wordCount = text ? text.split(/\s+/).length : 0;
  const hasRichNumbers = (text.match(/\d+(?:\.\d+)?/g) || []).length >= 3;
  const isSpecificEnough = hasRichNumbers && wordCount >= 18;

  const blockingMissing = missingVariables.filter((v) => v.blocker !== false);

  // Missing generic categories (such as budget) do not block a useful first reply.
  const general = bankKey === 'universal' && !arena && !docType;
  const followUp = general && !assumeAndRun ? (options.intent || inspectIntent(text)).followUp : null;
  const shouldAsk = general ? Boolean(followUp) :
    !assumeAndRun && !sycophancyPressure && !isSpecificEnough && blockingMissing.length >= 2;

  const questions = general ? (followUp ? [{ ...followUp, options: [] }] : []) :
    (shouldAsk ? blockingMissing : missingVariables).slice(0, 4).map((v) => ({
      id: v.id, label: v.label, question: v.question, options: v.options, recommended: v.options[0],
    }));

  const knownSummary = [
    ...knownFromProfile.map((k) => `${k.label}=${k.value}`),
    ...knownFromPrompt.map((k) => `${k.label} (from prompt)`),
  ];

  const memoryInstruction = general ? 'Check available context first. Never ask for known facts.' :
    'MEMORY_PULL_FIRST: Before asking the user, check conversation history and saved memory for any missing variables below. Ask ONLY what is still genuinely unknown in 1 fast multiple-choice turn (never interrogate across multiple turns).';

  const askPrompt = followUp
    ? [memoryInstruction, followUp.question, 'Match the user’s language. No generic questionnaire.', 'USER_BRIEF: ' + text].join('\n')
    : shouldAsk
    ? [
        `SYSTEM: FlawGate v${ENGINE_VERSION} Pre-Answer Clarity Gate (${bankKey}). Do NOT dump a generic answer yet.`,
        memoryInstruction,
        knownSummary.length > 0 ? `ALREADY_KNOWN: ${knownSummary.join(' | ')}` : null,
        `ASK_ONLY_IF_STILL_UNKNOWN (${questions.length} quick choices):`,
        ...questions.map((q, idx) => `${idx + 1}. ${q.question} [${q.options.join(' / ')}]`),
        `DELIVERY: Acknowledge what you already pulled from memory/profile in 1 short line, present ONLY the still-missing choices as crisp tap-to-pick options (use native question UI if available), and wait 1 turn to deliver a precision answer.`,
        `USER_BRIEF: ${text}`,
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  return {
    ok: true,
    engineVersion: ENGINE_VERSION,
    bankUsed: bankKey,
    gateAction: shouldAsk ? 'ASK_FIRST' : 'ANSWER_NOW',
    knownFromProfile,
    knownFromPrompt,
    missingCount: general ? questions.length : missingVariables.length,
    questions,
    memoryInstruction,
    askPrompt,
  };
}

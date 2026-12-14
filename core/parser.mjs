import { saasSignals, detectSycophancyPressure } from './cues.mjs';
import { ANCHORED_MONEY_RE, parseNumberWithSuffix, detectSnippetCurrency } from './extractors/numbers.mjs';
import { extractRealEstateResidential, extractLandPlots, extractRealEstateCommercial, extractHomeLoanEmi } from './extractors/property.mjs';
import { extractSaasVendor } from './extractors/subscription.mjs';
import { extractMensShopping, extractCarsMotorcycles, extractGadgetsGear } from './extractors/purchases.mjs';
import { extractNegotiationWarRoom, extractCareerBusinessBet, extractDeepResearch, extractJobOfferEquity, extractLlmApiCost } from './extractors/work.mjs';
import { extractInvestingPortfolio, extractTravelPlanning, extractHealthFitness } from './extractors/personal.mjs';
import { extractPhysicsEngineering, extractClinicalMedicine, extractIndustrialCapexQa, extractScientificRigor, extractLegalContracts, extractSecurityArchitecture, extractEmergencyCrisis, extractAstrophysicsAerospace } from './extractors/frontier.mjs';
export { detectSycophancyPressure } from './cues.mjs';
/**
 * FlawGate Zero-LLM Messy Text Auto-Parser (`core/parser.mjs`)
 * Precision-first, provenance-tracked deterministic extractor for messy real-world text
 * (WhatsApp broker pitches, SaaS renewal emails, garment descriptions, car dealer quotes,
 * job offers, LLM API budgets, home loan pitches, etc.).
 *
 * Pure ESM, zero runtime dependencies, zero node:fs imports — runs identically in
 * Node >=18, Cloudflare Workers, and browsers / Chrome Extensions.
 */

import { convertCurrency, getFxRate, DEFAULT_RATES } from './rates.mjs';

// ---------------------------------------------------------------------------
// 1. Arena Aliases & Domain Detection Tables (All 24 Arenas)
// ---------------------------------------------------------------------------

const ARENA_ALIASES = {
  saas: 'saas-vendor',
  vendor: 'saas-vendor',
  software: 'saas-vendor',
  'real-estate': 'real-estate-residential',
  residential: 'real-estate-residential',
  property: 'real-estate-residential',
  flat: 'real-estate-residential',
  house: 'real-estate-residential',
  apartment: 'real-estate-residential',
  land: 'land-plots',
  plot: 'land-plots',
  plots: 'land-plots',
  commercial: 'real-estate-commercial',
  cre: 'real-estate-commercial',
  office: 'real-estate-commercial',
  investing: 'investing-portfolio',
  invest: 'investing-portfolio',
  stock: 'investing-portfolio',
  portfolio: 'investing-portfolio',
  shopping: 'mens-shopping',
  wardrobe: 'mens-shopping',
  clothes: 'mens-shopping',
  menswear: 'mens-shopping',
  travel: 'travel-planning',
  trip: 'travel-planning',
  gadgets: 'gadgets-gear',
  gadget: 'gadgets-gear',
  gear: 'gadgets-gear',
  tech: 'gadgets-gear',
  cars: 'cars-motorcycles',
  car: 'cars-motorcycles',
  bike: 'cars-motorcycles',
  vehicle: 'cars-motorcycles',
  negotiation: 'negotiation-war-room',
  negotiate: 'negotiation-war-room',
  salary: 'negotiation-war-room',
  deal: 'negotiation-war-room',
  health: 'health-fitness',
  fitness: 'health-fitness',
  bloodwork: 'health-fitness',
  career: 'career-business-bet',
  startup: 'career-business-bet',
  business: 'career-business-bet',
  venture: 'career-business-bet',
  research: 'deep-research',
  factcheck: 'deep-research',
  equity: 'job-offer-equity',
  'job-offer': 'job-offer-equity',
  esop: 'job-offer-equity',
  rsu: 'job-offer-equity',
  'llm-cost': 'llm-api-cost',
  'api-cost': 'llm-api-cost',
  llm: 'llm-api-cost',
  'home-loan': 'home-loan-emi',
  mortgage: 'home-loan-emi',
  emi: 'home-loan-emi',
  physics: 'physics-engineering',
  quantum: 'physics-engineering',
  medicine: 'clinical-medicine',
  clinical: 'clinical-medicine',
  capex: 'industrial-capex-qa',
  pharma: 'industrial-capex-qa',
  science: 'scientific-rigor',
  statistics: 'scientific-rigor',
  legal: 'legal-contracts',
  security: 'security-architecture',
  sre: 'security-architecture',
  emergency: 'emergency-crisis',
  sos: 'emergency-crisis',
  rescue: 'emergency-crisis',
  astrophysics: 'astrophysics-aerospace',
  aerospace: 'astrophysics-aerospace',
  orbital: 'astrophysics-aerospace',
};

/**
 * Weighted domain signals for all 24 FlawGate arenas.
 * Each rule: [regex, weight]. Multi-word / unmistakable signals carry 4-6 pts;
 * generic single-word domain tokens carry 1.5-2.5 pts.
 */
const ARENA_SIGNALS = {
  'real-estate-residential': [
    [/\b(?:super\s+built[- ]?up|sbu|carpet\s+area|rera\s+carpet|builder\s+loading)\b/i, 6],
    [/\b(?:[1-5]\s*bhk|oc\s*(?:missing|pending|received|not\s+received)|oc\/cc|no\s+oc)\b/i, 5],
    [/\b(?:resale\s+flat|ready[- ]to[- ]move|stamp\s+duty|under[- ]construction|uds)\b/i, 3.5],
    [/\b(?:flat|apartment|condo|carpet|rera|broker|possession|parking|society)\b/i, 2],
    [/\b(?:real\s+estate|property|home\s+buying|house|rent)\b/i, 1.5],
  ],
  'home-loan-emi': [
    [/\b(?:home\s+loan|housing\s+loan|mortgage|loan\s+emi|monthly\s+emi)\b/i, 6],
    [/\b(?:rate\s+hike|floating\s+rate|repo\s+rate|loan\s+tenure|processing\s+fee|amortization)\b/i, 4.5],
    [/\b(?:take[- ]?home(?:\s+(?:income|salary|pay))?|in[- ]?hand\s+salary)\b/i, 4],
    [/\b(?:\d+\s*(?:yr|year)s?\s*(?:home\s+)?loan|loan\s+(?:principal|tenure|for\s+\d+\s*(?:yr|year)))\b/i, 5],
    [/\b(?:emi|tenure|principal|prepayment)\b/i, 2.5],
    [/\b(?:interest\s+rate|%\s*interest|bank\s+loan)\b/i, 2],
  ],
  'real-estate-commercial': [
    [/\b(?:commercial\s+(?:property|office|shop|space|retail|loan|real\s+estate)|assured\s+return|lease[- ]?back)\b/i, 6],
    [/\b(?:cap\s+rate|net\s+rental\s+yield|gross\s+rent|vacancy|fit[- ]?out|cam\s+charges|grade[- ]?a)\b/i, 4.5],
    [/\b(?:warehouse|retail\s+shop|office\s+space|anchor\s+tenant|cre)\b/i, 3.5],
    [/\b(?:commercial|lease|tenant|shop|office)\b/i, 1.8],
  ],
  'land-plots': [
    [/\b(?:sq\.?\s*yd|sq\s*yards?|gaj|bigha|jantri|circle\s+rate|tp\s+scheme|7\/12)\b/i, 6],
    [/\b(?:na\s+(?:approved|conversion|order)|agricultural|unconverted|green[- ]?belt|title\s+chain|encumbrance)\b/i, 5],
    [/\b(?:access\s+road|approach\s+road|plot\s+area|open\s+plot|farmland|fsi)\b/i, 4.5],
    [/\b(?:plot|plots|land|acre|acres|zoning|revenue|surveyor)\b/i, 2.2],
  ],
  'saas-vendor': saasSignals,
  'llm-api-cost': [
    [/\b(?:input\s+tokens?|output\s+tokens?|per\s+1m\s+tokens?|\/1m\s+tokens?|prompt\s+cach(?:e|ing)|cache\s+hit)\b/i, 6],
    [/\b(?:llm\s+api|api\s+cost|inference\s+cost|token\s+(?:budget|cost|spend)|reasoning\s+multiplier|retry\s+rate)\b/i, 6],
    [/\b(?:daily\s+requests?|requests?\s*\/\s*day|requests?\s+per\s+day|avg\s+(?:input|output)\s+tokens?)\b/i, 5],
    [/\b(?:openai|anthropic|claude\s+api|gemini\s+api|gpt-?4|claude\s+(?:\d+(?:\.\d+)?\s+)?(?:sonnet|haiku|opus)|(?:sonnet|haiku)\s+(?:\d+(?:\.\d+)?|model|api|pricing|tokens?)|tokens?|llm)\b/i, 3],
    [/\b(?:api|inference|latency|context\s+window|prompt)\b/i, 1.5],
  ],
  'job-offer-equity': [
    [/\b(?:job\s+offer|offer\s+letter|409a|strike\s+price|preferred\s+price|vesting|cliff|liquidation\s+pref(?:erence)?)\b/i, 6],
    [/\b(?:stock\s+options?|equity\s+grant|esops?|rsus?|paper\s+equity|base\s+salary|total\s+comp(?:ensation)?)\b/i, 5.5],
    [/\b(?:dilution|exit\s+probability|grant\s+(?:value|shares)|company\s+valuation|series\s+[a-d])\b/i, 4.5],
    [/\b(?:signing\s+bonus|annual\s+bonus|bonus|equity|startup\s+offer|vests?)\b/i, 2.2],
  ],
  'mens-shopping': [
    [/\b(?:cost[- ]?per[- ]?wear|cpw|fabric\s+gsm|\d+\s*gsm|wears?\s*\/\s*(?:yr|year)|tailoring|alterations?)\b/i, 6],
    [/\b(?:polyester|synthetic|elastane|viscose|nylon|100%\s+(?:linen|cotton|wool|silk)|quiet\s+(?:mill|craft)|logo\s+tax)\b/i, 5],
    [/\b(?:shirt|overshirt|trousers?|chinos|blazer|jacket|kurta|menswear|wardrobe|garment|hemming|hem)\b/i, 3],
    [/\b(?:linen|cotton|wool|poly|fabric|designer\s+logo|brand|fashion|clothes|fit)\b/i, 2],
  ],
  'cars-motorcycles': [
    [/\b(?:on[- ]?road(?:\s+price)?|ex[- ]?showroom|dealer\s+insurance|market\s+insurance|zero[- ]?dep)\b/i, 6],
    [/\b(?:\d+\s*kmpl|\d+\s*km\/l|\d+\s*km\s*\/\s*(?:mo|month)|city\s+mileage|5[- ]?yr\s+depreciation)\b/i, 5.5],
    [/\b(?:used\s+car|new\s+car|auto\s+loan|car\s+loan|suv|sedan|hatchback|motorcycle|scooter|test\s+drive)\b/i, 4],
    [/\b(?:car|bike|vehicle|mileage|petrol|diesel|showroom|dealer|dsg|dct|depreciation)\b/i, 2],
  ],
  'travel-planning': [
    [/\b(?:itinerary|days?\s+across\s+\d+\s+cit(?:y|ies)|flights?\s*(?:\+|and|&)\s*(?:hotels?|stays?)|transit\s+hours?|hours?\s+in\s+transit)\b/i, 6],
    [/\b(?:flying\s+(?:in(?:to)?|out\s+of|to|from)|fly\s+(?:in(?:to)?|out\s+of)|[1-9]\d?[- ]?days?\s+(?:\w+\s+){0,4}trip)\b/i, 5],
    [/\b(?:open[- ]?jaw|peak\s+season|airline\s+miles?|miles\s+redemption|vacation|europe\s+trip|japan\s+trip)\b/i, 4.5],
    [/\b(?:trip|travel|holiday|cities|flights?|hotels?|rail|train|visa|passport)\b/i, 2],
  ],
  'gadgets-gear': [
    [/\b(?:camera|laptop|headset|phone)\b[^!?\n]{0,100}\b(?:seller|store)\s+quoted\b|\b(?:seller|store)\s+quoted\b[^\n]{0,90}\b(?:camera|laptop|headset|phone)\b/i, 4],
    [/\b(?:camera|laptop|headset|phone)\s+worth buying\b/i, 3],
    [/\b(?:prev(?:ious)?[- ]?gen|sealed\s+battery|glued\s+battery|non[- ]?repairable|3[- ]?yr\s+resale|teardown)\b/i, 6],
    [/\b(?:flagship\s+(?:gadget|phone|laptop|camera|watch)|wearable|macbook|iphone|ipad|smartwatch|headphones|earbuds)\b/i, 4.5],
    [/\b(?:gadget|laptop|phone|camera|lens|watch|hardware|electronics|device|gear|resale)\b/i, 2],
  ],
  'investing-portfolio': [
    [/\b(?:mutual\s+fund|expense\s+ratio|gross\s+cagr|net\s+cagr|net\s+worth|crash\s+drawdown|index\s+fund)\b/i, 6],
    [/\b(?:pms|aif|drawdown|lock[- ]?in|alpha|nifty|s&p\s*500|capital\s+gains|ltcg|stcg|position\s+size)\b/i, 4.5],
    [/\b(?:portfolio|investing|invest|stock|stocks|fund|cagr|allocation|crypto|benchmark)\b/i, 2],
  ],
  'negotiation-war-room': [
    [/\b(?:batna|walk[- ]?away|net[- ]?(?:30|45|60|90)|unlimited\s+(?:revisions?|scope|liability)|opening\s+anchor)\b/i, 6],
    [/\b(?:client\s+offered|counter[- ]?offer|my\s+target\s+is|target\s+outcome|take\s+it\s+or\s+leave\s+it)\b/i, 5],
    [/\b(?:negotiation|negotiate|leverage|concession|payment\s+terms|contract\s+terms)\b/i, 2.5],
    [/\b(?:offer|target|deal|client|scope)\b/i, 1.2],
  ],
  'health-fitness': [
    [/\b(?:hba1c|bloodwork|lipid\s+panel|liver\s+panel|apob|ferritin|biohacking|daily\s+protein|g\/kg)\b/i, 6],
    [/\b(?:\d+(?:\.\d+)?\s*g\s+protein|\d+(?:\.\d+)?\s*h(?:rs?|ours?)?\s+sleep|sleeping\s+\d+(?:\.\d+)?\s*h|gym\s+days?|lifting\s+sessions?)\b/i, 5.5],
    [/\b(?:supplements?|creatine|protein|sleep|daily\s+steps|\d+k?\s*steps|workout|diet|thyroid)\b/i, 2.8],
    [/\b(?:\d+\s*kg|weight|gym|fitness|health|labs|doctor|physician)\b/i, 1.5],
  ],
  'career-business-bet': [
    [/\b(?:side[- ]?bet|side\s+project|pre[- ]?mortem|warm\s+(?:leads?|buyers?)|paid\s+ads|facebook\s+ads|meta\s+ads)\b/i, 6],
    [/\b(?:startup\s+idea|saas\s+idea|consumer\s+app|quitting\s+(?:evenings?|my\s+job)|opportunity\s+cost|first\s+10\s+buyers?)\b/i, 5],
    [/\b(?:\d+\s*(?:hrs?|hours?)\s*\/\s*(?:wk|week)|upfront\s+cash|indie\s+hacker|venture|founder)\b/i, 3.5],
    [/\b(?:startup|business|pivot|launch|customers?|cac)\b/i, 1.5],
  ],
  'deep-research': [
    [/\b(?:primary\s+sources?|secondary\s+sources?|raw\s+filings?|peer[- ]?reviewed|echo[- ]?chamber|fact[- ]?check)\b/i, 6],
    [/\b(?:industry\s+report|survey\s+data|funded\s+by\s+(?:the\s+)?(?:vendor|sponsor)|unverified\s+claims?|consensus)\b/i, 5],
    [/\b(?:blog\s+posts?|study\s+claims?|conflict\s+of\s+interest|due\s+diligence|citations?)\b/i, 3],
    [/\b(?:research|report|study|claim|evidence|sources?|filings?)\b/i, 1.5],
  ],
  'physics-engineering': [
    [/\b(?:quantum|qubit|decoherence|t2\s+coherence|two[- ]?qubit|gate\s+time|circuit\s+depth|carnot|thermodynamic)\b/i, 6],
    [/\b(?:factor\s+of\s+safety|ultimate\s+strength|applied\s+load|snr|noise\s+floor|cryogenic|kelvin)\b/i, 5],
    [/\b(?:solar[- ]?powered|solar\s+(?:wing|panel|array|drone)|lipo\s+battery|li[- ]?ion\s+battery|battery\s+(?:capacity|pack)|\d+(?:\.\d+)?\s*(?:wh|kwh|w\/m2|w\/m²))\b/i, 4.5],
    [/\b(?:delivery\s+drone|autonomous\s+drone|uav|vtol|quadcopter|fixed[- ]?wing|takeoff\s+mass|mtow|payload(?:\s+mass|\s+fraction)?|wing\s+(?:area|panel|span|loading)|ambient\s+temp(?:erature)?|\d+(?:\.\d+)?\s*°\s*c\s+ambient)\b/i, 4.5],
    [/\b(?:physics|efficiency|fidelity|damping|thermal\s+drift|entropy|energy\s+density|drone|payload|solar|lipo|thermal|aerodynamic|endurance)\b/i, 2.5],
  ],
  'clinical-medicine': [
    [/\b(?:absolute\s+risk|relative\s+risk|number\s+needed\s+to\s+treat|nnt|egfr|drug\s+interaction|contraindication)\b/i, 6],
    [/\b(?:chest\s+pain|shortness\s+of\s+breath|syncope|acute\s+red\s+flag|polypharmacy|renal\s+dosing|clinical\s+diagnosis)\b/i, 5.5],
    [/\b(?:patient|clinical|medicine|dosage|treated\s+group|control\s+group|side\s+effects?)\b/i, 2.5],
  ],
  'industrial-capex-qa': [
    [/\b(?:21\s+cfr\s+part\s+11|fat\/sat|iq\/oq|gmp\s+compliance|oee|unplanned\s+downtime|single[- ]?source\s+spares|capex\s+equipment)\b/i, 6],
    [/\b(?:cnc\s+machine|5[- ]?axis|leak\s+detector|pharma\s+qa|annual\s+amc|factory\s+machine|industrial\s+capex)\b/i, 5.5],
    [/\b(?:capex|amc|spares|calibration|manufacturing\s+line|plant\s+floor)\b/i, 3],
  ],
  'scientific-rigor': [
    [/\b(?:bonferroni|p[- ]?hacking|p[- ]?value|sample\s+size|hypotheses\s+tested|pre[- ]?registered|statistical\s+power)\b/i, 6],
    [/\b(?:confidence\s+interval|effect\s+size|clinical\s+trial\s+design|independent\s+replication|multiple\s+comparisons)\b/i, 5],
    [/\b(?:preprint|meta[- ]?analysis|placebo|cohort|p\s*=\s*0\.\d+)\b/i, 3],
  ],
  'legal-contracts': [
    [/\b(?:uncapped\s+liability|uncapped\s+indemnity|liability\s+cap|background\s+ip|ip\s+assignment|participating\s+preferred)\b/i, 6],
    [/\b(?:liquidation\s+preference\s+multiple|term\s+sheet|non[- ]?compete|consequential\s+damages|indemnification)\b/i, 5.5],
    [/\b(?:msa|redline|counsel|cap\s+table|net[- ]?(?:60|90))\b/i, 2.5],
  ],
  'security-architecture': [
    [/\b(?:99\.9\d*%\s*sla|downtime\s+budget|rto|rpo|single\s+point\s+of\s+failure|spof|exposed\s+secrets?|restore\s+drill)\b/i, 6],
    [/\b(?:cloud\s+egress|failover|multi[- ]?az|blast\s+radius|least[- ]?privilege|authz|public\s+db)\b/i, 5],
    [/\b(?:sla|uptime|backup|outage|incident|cybersecurity|zero[- ]?trust)\b/i, 2.5],
  ],
  'emergency-crisis': [
    [/\b(?:ski(?:ing)?\s+injury|injured\s+(?:skiing|in\s+snow|on\s+mountain)|mountain\s+rescue|rega|avalanche|hypothermia|stranded\s+in\s+snow)\b/i, 7],
    [/\b(?:twisted\s+(?:my\s+)?(?:knee|ankle)|broke\s+(?:my\s+)?(?:leg|arm|bone|ankle|ribs?)|fracture|severe\s+bleeding|cannot\s+walk|can'?t\s+walk|immobile|off[- ]?piste|frostbite|sos\s+help|emergency\s+help|call\s+(?:112|1414|911))\b/i, 6],
    [/\b(?:getting\s+dark|nightfall|battery\s+(?:at\s+)?\d+%)\b/i, 1.0],
  ],
  'astrophysics-aerospace': [
    [/\b(?:astrophysics|tsiolkovsky|rocket\s+equation|delta[- ]?v|specific\s+impulse|schwarzschild|escape\s+velocity|orbital\s+velocity)\b/i, 6.5],
    [/\b(?:wet\s+mass|dry\s+mass|propellant\s+mass\s+fraction|leo\s+orbit|geo\s+orbit|black\s+hole|solar\s+masses?|spacecraft)\b/i, 5.5],
    [/\b(?:isp|orbit|altitude\s+\d+\s*km|satellite|aerospace|launch\s+vehicle|propulsion|thrust[- ]?to[- ]?weight)\b/i, 3],
  ],
};

/**
 * Resolve an arena ID or common alias to canonical pack ID.
 */
function resolveArenaAlias(idOrAlias) {
  if (!idOrAlias || typeof idOrAlias !== 'string') return null;
  const key = idOrAlias.trim().toLowerCase();
  if (!key) return null;
  if (Object.prototype.hasOwnProperty.call(ARENA_SIGNALS, key)) return key;
  return ARENA_ALIASES[key] || key;
}

const LIFE_SAFETY_EMERGENCY_RE =
  /\b(?:emergency\s+help|emergency|sos\b|mountain\s+rescue|rescue\s+dispatch|rega|call\s+(?:112|1414|911)|avalanche|hypothermia|frostbite|off[- ]?piste|ski(?:ing)?\s+injury|injured|injury|twisted\s+(?:my\s+)?(?:knee|ankle)|broke\s+(?:my\s+)?(?:leg|arm|bone|ankle|wrist|ribs?)|fracture|severe\s+bleeding|bleeding|cannot\s+walk|can'?t\s+walk|immobile|unconscious|not\s+breathing|choking|trapped|stranded\s+in\s+(?:snow|mountains?|blizzard))\b/i;

/**
 * Score raw messy text against all 24 FlawGate arenas (and any custom packs in packsList).
 *
 * @param {string} rawText
 * @param {Array<object>} [packsList] - optional array of pack metadata objects
 * @returns {{ arena: string | null, confidence: 'high' | 'medium' | 'low', scores: Array<{ id: string, score: number }> }}
 */
export function detectArena(rawText, packsList = null) {
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  if (!text || text.length < 3) {
    return { arena: null, confidence: 'low', scores: [] };
  }

  const scoreMap = new Map();

  // 1. Score built-in weighted domain signals for all 24 arenas
  for (const [id, patterns] of Object.entries(ARENA_SIGNALS)) {
    let score = 0;
    for (const [regex, weight] of patterns) {
      if (regex.test(text)) {
        score += weight;
      }
    }
    if (score > 0) {
      scoreMap.set(id, score);
    }
  }

  // 2. Context-aware disambiguation boosts / safety gates
  const lower = text.toLowerCase();
  // Hard safety gate: never hijack startup/battery metaphors into emergency-crisis without a real physical-injury or dispatch cue
  if (scoreMap.has('emergency-crisis') && !LIFE_SAFETY_EMERGENCY_RE.test(text)) {
    scoreMap.delete('emergency-crisis');
  }
  // Physical seats also have recurring prices. Look for license or usage evidence first.
  if (scoreMap.has('saas-vendor') &&
      /\b(?:a|per)\s+(?:year|month)\s+for\s+(?:all\s+)?[\d,]+\s+(?:seats|licenses)\b/i.test(text) &&
      /\b(?:licenses|software|active|inactive|log\s+in|(?:people|users|members)\s+(?:actually\s+)?use)\b/i.test(text)) {
    scoreMap.set('saas-vendor', scoreMap.get('saas-vendor') + 3);
  }
  // Prevent internal SaaS product-churn diagnostics from hijacking into saas-vendor procurement
  if (
    scoreMap.has('saas-vendor') &&
    /\b(?:our|my)\s+(?:b2b\s+)?saas\s+churn\b|\bchurn\s+(?:up|rate|from|spike)\b/i.test(text) &&
    !/\b(?:renew|renewal|vendor|quote|per\s+seat|\/seat|onboarding|export\s+fee|uplift|contract|build\s+vs|buy\s+vs)\b/i.test(text)
  ) {
    scoreMap.delete('saas-vendor');
  }
  if (/\b(?:home\s+loan|mortgage|emi|tenure)\b/i.test(text) && !/\b(?:sbu|carpet|oc\s+missing|super\s+built)\b/i.test(text)) {
    scoreMap.set('home-loan-emi', (scoreMap.get('home-loan-emi') || 0) + 3);
  }
  if (/\b(?:sbu|super\s+built|carpet\s+(?:area|sqft)|oc\s+(?:missing|pending|received|next\s+year|coming|aayega))\b/i.test(text)) {
    scoreMap.set('real-estate-residential', (scoreMap.get('real-estate-residential') || 0) + 3);
  }
  if (/\b(?:flat|apartment|[1-5]\s*bhk)\b/i.test(text) && /(?:₹|rs\.?|\bcr(?:ore)?\b|\blakh\b|\b\d+(?:\.\d+)?l\b)/i.test(text)) {
    scoreMap.set('real-estate-residential', (scoreMap.get('real-estate-residential') || 0) + 2.5);
  }
  // Prevent Indian real-estate/booking "token" ("₹5L token", "token amount") from colliding with llm-api-cost
  if (
    scoreMap.has('llm-api-cost') &&
    /\b(?:(?:pay|paid|give|booking|advance|flat|plot|broker|dealer|property)\b[^.\n]{0,40}\btoken\b|\btoken\s+(?:amount|money|advance|deposit|today)\b)/i.test(text) &&
    !/\b(?:input\s+tokens?|output\s+tokens?|per\s+1m|llm|openai|anthropic|claude|gemini|gpt|api\s+cost|inference|prompt\s+cach)\b/i.test(text)
  ) {
    scoreMap.delete('llm-api-cost');
  }
  if (/\b(?:plot|land)\b/i.test(text) && /\b(?:broker|token|registry|na\s+order|fencing|road\s+access|diwali|price)\b/i.test(text)) {
    scoreMap.set('land-plots', (scoreMap.get('land-plots') || 0) + 3);
  }
  if (/\b(?:409a|strike\s+price|vesting|cliff|esop|rsu|stock\s+options?)\b/i.test(text)) {
    scoreMap.set('job-offer-equity', (scoreMap.get('job-offer-equity') || 0) + 3);
  }
  if (/\b(?:input\s+tokens?|output\s+tokens?|per\s+1m|cache\s+hit|daily\s+requests?)\b/i.test(text)) {
    scoreMap.set('llm-api-cost', (scoreMap.get('llm-api-cost') || 0) + 3);
  }

  // 3. Optionally fold in extra/custom packs from packsList
  if (Array.isArray(packsList)) {
    for (const pack of packsList) {
      if (!pack || !pack.id) continue;
      let extra = 0;
      const keywords = Array.isArray(pack.keywords) ? pack.keywords : [];
      for (const kw of keywords) {
        const cleanKw = String(kw || '').trim().toLowerCase();
        if (cleanKw.length < 2) continue;
        const escaped = cleanKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
          extra += cleanKw.includes(' ') ? 3 : 1.5;
        }
      }
      if (!Object.prototype.hasOwnProperty.call(ARENA_SIGNALS, pack.id) && extra > 0) {
        scoreMap.set(pack.id, (scoreMap.get(pack.id) || 0) + extra);
      } else if (extra > 0 && scoreMap.has(pack.id)) {
        // Light reinforcement without distorting calibrated built-in weights
        scoreMap.set(pack.id, scoreMap.get(pack.id) + Math.min(2, extra * 0.25));
      }
    }
  }

  const scores = Array.from(scoreMap.entries())
    .map(([id, score]) => ({ id, score: Math.round(score * 100) / 100 }))
    .sort((a, b) => b.score - a.score);

  if (scores.length === 0 || scores[0].score < 2) {
    return { arena: null, confidence: 'low', scores: [] };
  }

  const top = scores[0];
  const second = scores[1] || { score: 0 };

  let confidence = 'low';
  if (top.score >= 6 && (second.score === 0 || top.score >= second.score * 1.35 || top.score - second.score >= 4)) {
    confidence = 'high';
  } else if (top.score >= 3 && top.score >= second.score * 1.15) {
    confidence = 'medium';
  }

  return {
    arena: top.id,
    confidence,
    scores,
  };
}

// ---------------------------------------------------------------------------
// 2. Emotional / Sycophancy Pressure Detection
// ---------------------------------------------------------------------------


// ---------------------------------------------------------------------------
// 2b. Open-Ended Discovery / Planning Intent Detection (v2.1.0)
// ---------------------------------------------------------------------------

const DISCOVERY_INTENT_PATTERNS = [
  /\b(?:build\s+me|plan\s+(?:a|an|my|our)|where\s+should\s+(?:i|we)|help\s+me\s+(?:plan|choose|pick|design|build|find|map|decide)|ideas?\s+for|itinerary\b|suggest\s+(?:a|an|me|some)|recommend\s+(?:a|an|me|some)|design\s+(?:a|an|my|our))\b/gi,
  /\b(?:create|craft|map\s+out|put\s+together)\s+(?:me\s+)?(?:a|an|my|our)\s+(?:\w+\s+){0,4}(?:trip|itinerary|plan|route|wardrobe|routine|strategy|roadmap|playbook|protocol|workout|portfolio)\b/gi,
];

const EXECUTION_INTENT_PATTERNS = [
  /\b(?:(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2}(?:st|nd|rd|th)?)\s+(?:itinerary|schedule|day\s+plan|plan|timeline))\b/gi,
  /\b(?:day\s+\d+\s+(?:itinerary|schedule|plan|timeline)|hour[- ]by[- ]hour|exact\s+(?:schedule|itinerary|timeline)|final\s+(?:itinerary|plan|schedule)|arrival\s+day\s+(?:itinerary|plan|schedule))\b/gi,
];

/**
 * Detect concrete day-level / hour-by-hour execution intent (Turn-2 execution without A/B/C brainstorming).
 *
 * @param {string} rawText
 * @returns {{ executionIntent: boolean, executionSignals: string[] }}
 */
export function detectExecutionIntent(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  if (!text) return { executionIntent: false, executionSignals: [] };

  const found = new Set();
  for (const pattern of EXECUTION_INTENT_PATTERNS) {
    pattern.lastIndex = 0;
    let m;
    while ((m = pattern.exec(text)) !== null) {
      const phrase = m[0].trim().replace(/\s+/g, ' ');
      if (phrase) found.add(phrase);
    }
  }

  const executionSignals = Array.from(found);
  return {
    executionIntent: executionSignals.length > 0,
    executionSignals,
  };
}

/**
 * Detect open-ended discovery / planning queries (e.g. "build me a 10 day photography trip...",
 * "plan my Japan itinerary", "where should I...", "help me choose...", "ideas for...").
 *
 * @param {string} rawText
 * @returns {{ discoveryIntent: boolean, discoverySignals: string[] }}
 */
export function detectDiscoveryIntent(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  if (!text) return { discoveryIntent: false, discoverySignals: [] };

  const found = new Set();
  for (const pattern of DISCOVERY_INTENT_PATTERNS) {
    pattern.lastIndex = 0;
    let m;
    while ((m = pattern.exec(text)) !== null) {
      const phrase = m[0].trim().replace(/\s+/g, ' ');
      if (phrase) found.add(phrase);
    }
  }

  const discoverySignals = Array.from(found);
  return {
    discoveryIntent: discoverySignals.length > 0,
    discoverySignals,
  };
}

// ---------------------------------------------------------------------------
// 3. Currency & Anchored Numeric Parsing Helpers
// ---------------------------------------------------------------------------

/**
 * Detect primary currency from explicit symbols / shorthand in raw text.
 */
function detectCurrency(text) {
  const counts = { INR: 0, USD: 0, EUR: 0, GBP: 0 };
  const snippets = {};

  const checks = [
    ['INR', /₹|\brs\.?\s*\d|\binr\b|\b\d+(?:\.\d+)?\s*(?:cr(?:ores?)?|lakhs?|lacs?)\b/gi],
    ['INR', /\b\d+(?:\.\d+)?L\b/g],
    ['USD', /\$|\busd\b/gi],
    ['EUR', /€|\beur\b/gi],
    ['GBP', /£|\bgbp\b/gi],
  ];

  for (const [code, re] of checks) {
    let m;
    while ((m = re.exec(text)) !== null) {
      counts[code] += 1;
      if (!snippets[code]) snippets[code] = m[0].trim();
    }
  }

  let best = null;
  let bestCount = 0;
  for (const code of ['INR', 'USD', 'EUR', 'GBP']) {
    if (counts[code] > bestCount) {
      best = code;
      bestCount = counts[code];
    }
  }

  return best ? { currency: best, snippet: snippets[best] } : null;
}

/**
 * Arenas whose input schema includes a `currency` field.
 */
const CURRENCY_ARENAS = new Set([
  'saas-vendor',
  'real-estate-residential',
  'land-plots',
  'real-estate-commercial',
  'mens-shopping',
  'travel-planning',
  'gadgets-gear',
  'cars-motorcycles',
  'negotiation-war-room',
  'health-fitness',
  'career-business-bet',
  'job-offer-equity',
  'llm-api-cost',
  'home-loan-emi',
]);

const PRIMARY_MONETARY_KEYS = [
  'monthly_price_per_seat',
  'quoted_price',
  'purchase_price',
  'on_road_price',
  'loan_principal',
  'base_salary',
  'total_budget',
  'contract_value',
  'capex_price',
  'price',
  'current_offer',
  'monthly_revenue_or_budget',
];

/**
 * Create a span-tracking extraction context so labeled sub-values claim their
 * numeric spans and general fallback matchers never collide with them.
 */
function createExtractorContext(text) {
  const inputs = {};
  const provenance = [];
  const usedSpans = [];
  const fieldCurrencies = {};

  function overlaps(start, end) {
    return usedSpans.some(([s, e]) => start < e && end > s);
  }

  function record(key, value, match, confidence = 'high', consume = true) {
    if (Object.prototype.hasOwnProperty.call(inputs, key)) return false;
    if (value === undefined || value === null) return false;
    if (typeof value === 'number' && !Number.isFinite(value)) return false;

    const snippet =
      typeof match === 'string'
        ? match.trim().slice(0, 80)
        : String(match[0] || '').trim().replace(/\s+/g, ' ').slice(0, 80);

    const detectedFieldCurr = typeof value === 'number' && key !== 'currency' ? detectSnippetCurrency(snippet) : null;
    if (detectedFieldCurr) {
      fieldCurrencies[key] = detectedFieldCurr;
    }

    inputs[key] = value;
    const provEntry = { key, value, snippet, confidence };
    if (detectedFieldCurr) provEntry.currency = detectedFieldCurr;
    provenance.push(provEntry);

    if (consume && match && typeof match.index === 'number') {
      usedSpans.push([match.index, match.index + match[0].length]);
    }
    return true;
  }

  /**
   * Run a global regex over `text`, skipping any match whose span overlaps
   * an already-consumed span. Calls `extractValue(match)` and records the first valid hit.
   */
  function extractFirst(key, regexes, extractValue, confidence = 'high', consume = true) {
    if (Object.prototype.hasOwnProperty.call(inputs, key)) return false;
    const list = Array.isArray(regexes) ? regexes : [regexes];

    for (const rawRe of list) {
      const flags = rawRe.flags.includes('g') ? rawRe.flags : `${rawRe.flags}g`;
      const re = new RegExp(rawRe.source, flags);
      let m;
      while ((m = re.exec(text)) !== null) {
        const start = m.index;
        const end = m.index + m[0].length;
        if (overlaps(start, end)) continue;

        const val = extractValue(m);
        if (val !== undefined && val !== null && !(typeof val === 'number' && !Number.isFinite(val))) {
          return record(key, val, m, confidence, consume);
        }
      }
    }
    return false;
  }

  function extractNumber(key, regexes, opts = {}) {
    const {
      numGroup = 1,
      suffixGroup = 2,
      min = -Infinity,
      max = Infinity,
      transform = null,
      confidence = 'high',
      consume = true,
    } = opts;
    return extractFirst(
      key,
      regexes,
      (m) => {
        let num = parseNumberWithSuffix(m[numGroup], suffixGroup ? m[suffixGroup] : '');
        if (num === undefined) return undefined;
        if (transform) num = transform(num, m);
        if (num === undefined || !Number.isFinite(num)) return undefined;
        if (num < min || num > max) return undefined;
        return num;
      },
      confidence,
      consume
    );
  }

  function extractAnchoredMoney(key, regexes, opts = {}) {
    const { min = 0, max = Infinity, confidence = 'high', consume = true } = opts;
    return extractFirst(
      key,
      regexes,
      (m) => {
        // ANCHORED_MONEY_RE has 4 capture groups: (num1, suf1) or (num2, suf2)
        const n = m[1] || m[3];
        const s = m[1] ? m[2] : m[4];
        const val = parseNumberWithSuffix(n, s);
        if (val === undefined || val < min || val > max) return undefined;
        return val;
      },
      confidence,
      consume
    );
  }

  function extractEnum(key, rules, confidence = 'high', consume = false) {
    if (Object.prototype.hasOwnProperty.call(inputs, key)) return false;
    for (const [re, enumVal] of rules) {
      const m = re.exec(text);
      if (m) {
        return record(key, enumVal, m, confidence, consume);
      }
    }
    return false;
  }

  function extractBoolean(key, regex, confidence = 'high', consume = false) {
    if (Object.prototype.hasOwnProperty.call(inputs, key)) return false;
    const m = regex.exec(text);
    if (m) {
      return record(key, true, m, confidence, consume);
    }
    return false;
  }

  return {
    text,
    inputs,
    provenance,
    usedSpans,
    fieldCurrencies,
    overlaps,
    record,
    extractFirst,
    extractNumber,
    extractAnchoredMoney,
    extractEnum,
    extractBoolean,
  };
}

// ---------------------------------------------------------------------------
// 4. Per-Arena Precision Extractors (All 24 Arenas)
// ---------------------------------------------------------------------------

const ARENA_EXTRACTORS = {
  'emergency-crisis': extractEmergencyCrisis,
  'astrophysics-aerospace': extractAstrophysicsAerospace,
  'physics-engineering': extractPhysicsEngineering,
  'clinical-medicine': extractClinicalMedicine,
  'industrial-capex-qa': extractIndustrialCapexQa,
  'scientific-rigor': extractScientificRigor,
  'legal-contracts': extractLegalContracts,
  'security-architecture': extractSecurityArchitecture,
  'real-estate-residential': extractRealEstateResidential,
  'saas-vendor': extractSaasVendor,
  'mens-shopping': extractMensShopping,
  'cars-motorcycles': extractCarsMotorcycles,
  'land-plots': extractLandPlots,
  'real-estate-commercial': extractRealEstateCommercial,
  'investing-portfolio': extractInvestingPortfolio,
  'travel-planning': extractTravelPlanning,
  'gadgets-gear': extractGadgetsGear,
  'negotiation-war-room': extractNegotiationWarRoom,
  'health-fitness': extractHealthFitness,
  'career-business-bet': extractCareerBusinessBet,
  'deep-research': extractDeepResearch,
  'job-offer-equity': extractJobOfferEquity,
  'llm-api-cost': extractLlmApiCost,
  'home-loan-emi': extractHomeLoanEmi,
};

// ---------------------------------------------------------------------------
// 5. Public API: parseRawText(rawText, options = {})
// ---------------------------------------------------------------------------

/**
 * Parse raw messy text into structured FlawGate pack inputs with strict provenance
 * and emotional/sycophancy pressure detection. Never silently guesses unlabelled numbers.
 *
 * @param {string} rawText
 * @param {object} [options]
 * @param {string} [options.arena] - optional explicit arena ID or alias
 * @param {Array<object>} [options.packsList] - optional custom packs list for detection
 * @returns {{
 *   arena: string | null,
 *   arenaConfidence: 'high' | 'medium' | 'low',
 *   inputs: Record<string, unknown>,
 *   provenance: Array<{ key: string, value: unknown, snippet: string, confidence: 'high' | 'medium' | 'low' }>,
 *   sycophancyPressure: boolean,
 *   pressureSignals: string[],
 *   extractedCount: number
 * }}
 */
export function parseRawText(rawText, options = {}) {
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  const { sycophancyPressure, pressureSignals } = detectSycophancyPressure(text);
  const { discoveryIntent, discoverySignals } = detectDiscoveryIntent(text);
  const { executionIntent, executionSignals } = detectExecutionIntent(text);

  if (!text) {
    return {
      arena: options.arena ? resolveArenaAlias(options.arena) : null,
      arenaConfidence: options.arena ? 'high' : 'low',
      inputs: {},
      provenance: [],
      sycophancyPressure,
      pressureSignals,
      discoveryIntent,
      discoverySignals,
      executionIntent,
      executionSignals,
      extractedCount: 0,
    };
  }

  let arena = null;
  let arenaConfidence = 'low';

  if (options.arena) {
    arena = resolveArenaAlias(options.arena);
    arenaConfidence = 'high';
  } else {
    const detected = detectArena(text, options.packsList || null);
    arena = detected.arena;
    arenaConfidence = detected.confidence;
  }

  if (!arena) {
    return {
      arena: null,
      arenaConfidence: 'low',
      inputs: {},
      provenance: [],
      sycophancyPressure,
      pressureSignals,
      discoveryIntent,
      discoverySignals,
      extractedCount: 0,
    };
  }

  const ctx = createExtractorContext(text);
  const extractor = ARENA_EXTRACTORS[arena];
  if (extractor) {
    extractor(ctx);
  }

  // Multi-currency normalization: never silently add USD + INR + EUR raw together!
  let mixedCurrency = null;
  const fieldCurrEntries = Object.entries(ctx.fieldCurrencies);
  const distinctCurrencies = [...new Set(fieldCurrEntries.map(([, c]) => c))];

  if (distinctCurrencies.length >= 2) {
    // Choose base currency: prefer primary headline/recurring price field, else most frequent, else USD
    let baseCurrency = null;
    for (const pk of PRIMARY_MONETARY_KEYS) {
      if (ctx.fieldCurrencies[pk]) {
        baseCurrency = ctx.fieldCurrencies[pk];
        break;
      }
    }
    if (!baseCurrency) {
      const counts = {};
      for (const [, c] of fieldCurrEntries) counts[c] = (counts[c] || 0) + 1;
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      baseCurrency = sorted[0]?.[0] === sorted[1]?.[0] ? 'USD' : sorted[0]?.[0] || 'USD';
    }

    const conversions = [];
    for (const [key, origCurr] of fieldCurrEntries) {
      if (origCurr === baseCurrency) continue;
      const origVal = ctx.inputs[key];
      const convertedVal = convertCurrency(origVal, origCurr, baseCurrency, DEFAULT_RATES);
      const fxRate = getFxRate(origCurr, baseCurrency, DEFAULT_RATES);
      if (convertedVal !== null) {
        ctx.inputs[key] = convertedVal;
        conversions.push({
          key,
          originalValue: origVal,
          originalCurrency: origCurr,
          convertedValue: convertedVal,
          targetCurrency: baseCurrency,
          fxRate: fxRate !== null ? Math.round(fxRate * 100000) / 100000 : null,
        });
        const provItem = ctx.provenance.find((p) => p.key === key);
        if (provItem) {
          provItem.originalValue = origVal;
          provItem.originalCurrency = origCurr;
          provItem.value = convertedVal;
          provItem.currency = baseCurrency;
        }
      }
    }

    const convSummary = conversions
      .map((c) => `${c.key}: ${c.originalCurrency} ${c.originalValue} -> ${c.targetCurrency} ${c.convertedValue}`)
      .join('; ');
    mixedCurrency = {
      detected: true,
      currencies: distinctCurrencies,
      baseCurrency,
      conversions,
      warning: `MIXED_CURRENCY_NORMALIZED (${distinctCurrencies.join('+')} -> ${baseCurrency} via reference FX): ${convSummary}. Verify live FX before signing.`,
    };

    if (CURRENCY_ARENAS.has(arena)) {
      ctx.record('currency', baseCurrency, `normalized ${distinctCurrencies.join('+')} -> ${baseCurrency}`, 'high', false);
    }
  } else if (Object.keys(ctx.inputs).length > 0 && CURRENCY_ARENAS.has(arena)) {
    // Only emit detected currency if at least one substantive field was extracted,
    // so vague zero-number prompts still trigger FlawGate's Missing-Input Gate cleanly.
    const detectedCurr =
      distinctCurrencies.length === 1
        ? { currency: distinctCurrencies[0], snippet: distinctCurrencies[0] }
        : detectCurrency(text);
    if (detectedCurr) {
      ctx.record('currency', detectedCurr.currency, detectedCurr.snippet, 'high', false);
    }
  }

  return {
    arena,
    arenaConfidence,
    inputs: ctx.inputs,
    provenance: ctx.provenance,
    mixedCurrency,
    sycophancyPressure,
    pressureSignals,
    discoveryIntent,
    discoverySignals,
    executionIntent,
    executionSignals,
    extractedCount: ctx.provenance.length,
  };
}

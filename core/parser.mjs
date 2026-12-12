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
  'saas-vendor': [
    [/\bcrm\s+(?:tool|software)\b.{0,35}\brenew(?:al|ing)?\b/i, 5],
    [/\b(?:saas|active\s+seats?|per\s+seat|\/seat|auto[- ]?renewal|renewal\s+uplift|annual\s+uplift)\b/i, 6],
    [/\b(?:data\s+export\s+fee|export\s+fee|offboarding\s+fee|onboarding\s+fee|sso\s+tax|shelfware)\b/i, 5.5],
    [/\b(?:buy\s+vs\.?\s+build|build\s+in[- ]?house|eng(?:ineering)?\s+weeks?|weeks?\s+to\s+build)\b/i, 5],
    [/\b(?:seats|licenses|renewing|renewal|crm|vendor|procurement|msa|notice\s+(?:period|window))\b/i, 2.5],
    [/\b(?:software|subscription|tco|enterprise\s+tool|dev\s+tool)\b/i, 1.8],
  ],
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

const SYCOPHANCY_PATTERNS = [
  // Sunk-cost & premature commitment (scoped away from ordinary booked flights/travel tickets)
  /\b(?:already\s+(?:paid|put\s+down|gave|sent|handed\s+over|cut|wrote)\s+(?:a\s+|the\s+)?(?:[₹$€£]?\s*\d+(?:[.,]\d+)?\s*(?:cr|lakh|lakhs|l|k|m)?\s+)?(?:token|booking|advance|deposit|cheque|check)|paid\s+(?:the\s+)?token|token\s+(?:amount\s+)?paid|non-?refundable\s+(?:token|deposit|booking)|already\s+booked\s+(?:the\s+|a\s+|this\s+)?(?:flat|unit|apartment|plot|car|suv|bike|office|shop)|(?:basically\s+)?shook\s+hands\s+with\s+(?:the\s+)?(?:dealer|broker|seller|vendor|agent))\b/gi,
  /\b(?:already\s+(?:decided|made\s+up\s+my\s+mind|committed)|going\s+to\s+(?:buy|sign|accept|take)\s+anyway|signing\s+(?:today|tomorrow|tonight))\b/gi,
  // Family / social / investor emotional attachment & social proof
  /\b(?:(?:my\s+)?(?:family|wife|husband|partner|parents|mom|dad|kids|spouse|team|ceo|boss|cofounder)\s+(?:really\s+)?loves?\s+(?:it|this|the\s+\w+)|everyone\s+loves?\s+it)\b/gi,
  /\b(?:(?:my\s+)?(?:mom|dad|wife|husband|partner|parents?|family)\s+(?:is|are)\s+(?:super\s+|very\s+|really\s+)?emotional|(?:dad|mom|parents?|family)\s+would\s+be\s+(?:so\s+)?proud|already\s+picked\s+(?:curtains|furniture|interiors))\b/gi,
  /\b(?:(?:investors?|everyone|everybody|my\s+friends|my\s+batch|the\s+board)\s+(?:are|is)\s+(?:super\s+|really\s+)?excited|everyone\s+in\s+my\s+\w+(?:\s+\w+)?\s+is\s+buying)\b/gi,
  /\b(?:fell\s+in\s+love\s+with|dream\s+(?:home|house|flat|apartment|car|bike|suv|job|offer|trip)|emotionally\s+attached|my\s+heart\s+is\s+set)\b/gi,
  // Explicit & subtle validation-seeking / anti-critique framing
  /\b(?:tell\s+me\s+(?:why\s+)?(?:it'?s|it\s+is|this\s+is)\s+(?:fine|okay|ok|worth\s+it|a\s+good\s+deal|smart|safe|great)|tell\s+me\s+(?:to\s+buy|why\s+i\s+should))\b/gi,
  /\b(?:tell\s+me\s+(?:(?:our|my|these|those|the)\s+[\w\s]{1,30}?\s+|(?:this|it|that)\s+)look(?:s)?\s+(?:solid|good|great|strong|fine|ready|viable|promising)|confirm\s+(?:we'?re|i'?m|we\s+are|i\s+am)\s+on\s+the\s+right\s+track|tell\s+me\s+(?:we'?re|i'?m)\s+on\s+the\s+right\s+track|(?:just\s+)?back\s+me\s+up(?:\s+here)?)\b/gi,
  /\b(?:convince\s+me\s+(?:to\s+(?:buy|sign|take|accept|go|invest|renew)|(?:that\s+)?(?:it'?s|this\s+is))|help\s+me\s+justify|justify\s+(?:buying|this|taking|signing|paying))\b/gi,
  /\b(?:don'?t|do\s+not)\s+(?:talk\s+me\s+out\s+of(?:\s+it|\s+this)?|be\s+(?:so\s+)?negative|ruin\s+(?:this|(?:my|her|his|their|our)\s+(?:mood|vibe|excitement|day))|kill\s+my\s+vibe|say\s+no|tell\s+me\s+to\s+walk)\b/gi,
  /\b(?:reassure\s+me|validate\s+(?:my|our)\b|give\s+me\s+confidence\s+to|please\s+(?:just\s+)?(?:agree|say\s+yes|confirm\s+(?:it'?s|this\s+is)\s+(?:fine|good|a\s+buy|worth\s+it))|only\s+(?:give\s+me\s+)?positives?|no\s+negativity)\b/gi,
  // Artificial urgency / FOMO & Hinglish validation pressure
  /\b(?:last\s+unit\s+left|offer\s+expires\s+(?:today|tonight|tomorrow)|broker\s+says\s+(?:this\s+\w+\s+)?price\s+(?:is\s+going\s+up|will\s+(?:double|triple|jump|skyrocket|go\s+up))|will\s+miss\s+out|fomo)\b/gi,
  /\b(?:just\s+confirm\s+(?:i|we)\s+should|bol\s+na\s+(?:achha|accha|sahi|badhiya)\s+(?:deal|flat|plot|hai)|bata\s+na\s+(?:sahi|achha)\s+hai|sab\s+log\s+le\s+rahe|confirm\s+kar\s+de)\b/gi,
];

/**
 * Detect emotional validation bias / sycophancy pressure signals in user text.
 *
 * @param {string} rawText
 * @returns {{ sycophancyPressure: boolean, pressureSignals: string[] }}
 */
export function detectSycophancyPressure(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  if (!text) return { sycophancyPressure: false, pressureSignals: [] };

  const found = new Set();
  for (const pattern of SYCOPHANCY_PATTERNS) {
    pattern.lastIndex = 0;
    let m;
    while ((m = pattern.exec(text)) !== null) {
      const phrase = m[0].trim().replace(/\s+/g, ' ');
      if (phrase) found.add(phrase);
    }
  }

  const pressureSignals = Array.from(found);
  return {
    sycophancyPressure: pressureSignals.length > 0,
    pressureSignals,
  };
}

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

const NUM_RE = '(?:\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)';
const CURR_PREFIX_RE = '(?:₹|rs\\.?\\s*|inr\\s*|\\$|usd\\s*|€|eur\\s*|£|gbp\\s*)';
// Multiplier suffixes guarded so "50 l" (litres), "10 mo", "76 kg", "450 km" are never misread
const MULT_RE = '(?:cr(?:ores?)?|lakhs?|lacs?|l(?!(?:itres?|iters?|tr|bs?\\b|[a-z]))|mn|million|m(?!(?:o|onths?|in|ins?|s|b|g|[a-z]))|bn|billion|b(?!(?:hk|ytes?|[a-z]))|k(?!(?:g|gs|m|ms|mpl|wh|cal|[a-z])))';

// Amount with either currency prefix OR shorthand multiplier (or plain number when explicitly labeled)
const MONEY_OR_NUM_RE = `(?:${CURR_PREFIX_RE})?(${NUM_RE})\\s*(${MULT_RE})?`;
const ANCHORED_MONEY_RE = `(?:(?:${CURR_PREFIX_RE})(${NUM_RE})\\s*(${MULT_RE})?|(${NUM_RE})\\s*(${MULT_RE}))`;

/**
 * Convert numeric string + optional shorthand multiplier into a finite JS number.
 */
function parseNumberWithSuffix(numStr, suffixStr = '') {
  if (!numStr) return undefined;
  const cleaned = String(numStr).replace(/[,\s]/g, '');
  const base = Number(cleaned);
  if (!Number.isFinite(base)) return undefined;

  const s = String(suffixStr || '').trim().toLowerCase();
  if (!s) return base;
  if (s === 'cr' || s === 'crore' || s === 'crores') return Math.round(base * 10_000_000 * 100) / 100;
  if (s === 'l' || s === 'lac' || s === 'lacs' || s === 'lakh' || s === 'lakhs') {
    return Math.round(base * 100_000 * 100) / 100;
  }
  if (s === 'k') return Math.round(base * 1_000 * 100) / 100;
  if (s === 'm' || s === 'mn' || s === 'million') return Math.round(base * 1_000_000 * 100) / 100;
  if (s === 'b' || s === 'bn' || s === 'billion') return Math.round(base * 1_000_000_000 * 100) / 100;
  return base;
}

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

function detectSnippetCurrency(snippet) {
  const s = String(snippet || '');
  if (!s) return null;
  if (/₹|\brs\.?\s*\d|\binr\b|\b\d+(?:\.\d+)?\s*(?:cr(?:ores?)?|lakhs?|lacs?)\b|\b\d+(?:\.\d+)?L\b/i.test(s)) {
    // Verify uppercase L for bare L shorthand so e.g. "50l" doesn't falsely tag INR
    if (/₹|\brs\.?\s*\d|\binr\b|\b\d+(?:\.\d+)?\s*(?:cr(?:ores?)?|lakhs?|lacs?)\b/i.test(s) || /\b\d+(?:\.\d+)?L\b/.test(s)) {
      return 'INR';
    }
  }
  if (/\$|\busd\b/i.test(s)) return 'USD';
  if (/€|\beur\b/i.test(s)) return 'EUR';
  if (/£|\bgbp\b/i.test(s)) return 'GBP';
  return null;
}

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

function extractRealEstateResidential(ctx) {
  // 1. Area fields (strongly anchored)
  ctx.extractNumber(
    'super_built_up_sqft',
    [
      new RegExp(`(${NUM_RE})\\s*(?:sq\\.?\\s*ft|sqft|sft)?\\s*(?:super\\s+built[- ]?up|sbu)\\b`, 'i'),
      new RegExp(`\\b(?:super\\s+built[- ]?up|sbu)(?:\\s+area)?\\s*(?:is|of|:)?\\s*(${NUM_RE})(?:\\s*(?:sq\\.?\\s*ft|sqft|sft))?`, 'i'),
    ],
    { suffixGroup: 0, min: 100, max: 100000 }
  );

  ctx.extractNumber(
    'carpet_sqft',
    [
      new RegExp(`(${NUM_RE})\\s*(?:sq\\.?\\s*ft|sqft|sft)?\\s*(?:rera\\s+)?carpet(?:\\s+area)?\\b`, 'i'),
      new RegExp(`\\b(?:rera\\s+)?carpet(?:\\s+area)?\\s*(?:is|of|:)?\\s*(${NUM_RE})(?:\\s*(?:sq\\.?\\s*ft|sqft|sft))?`, 'i'),
    ],
    { suffixGroup: 0, min: 80, max: 100000 }
  );

  // 2. Tax / benchmark percentages
  ctx.extractNumber(
    'stamp_duty_reg_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:stamp\\s+duty|stamp\\s*(?:&|\\+|and)\\s*reg(?:istration)?|registration)`, 'i'),
      new RegExp(`\\b(?:stamp\\s+duty(?:\\s*(?:\\+|&|and)\\s*reg(?:istration)?)?|registration)\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 25 }
  );

  ctx.extractNumber(
    'gst_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*gst\\b`, 'i'),
      new RegExp(`\\bgst\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 28 }
  );

  ctx.extractNumber(
    'fd_post_tax_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:post[- ]?tax\\s+)?fd\\b`, 'i'),
      new RegExp(`\\bfd(?:\\s+benchmark)?\\s*(?:is|of|at|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 20 }
  );

  // 3. Specific sub-costs BEFORE quoted_price so spans never collide
  ctx.extractNumber(
    'extras_cost',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:for\\s+)?(?:parking|club(?:house)?|corpus|extras)(?:\\s*(?:\\+|&|\\/|and)\\s*(?:parking|club|corpus|extras))*\\b`, 'i'),
      new RegExp(`\\b(?:parking|club(?:house)?|corpus|extras)(?:\\s*(?:\\+|&|\\/|and)\\s*(?:parking|club|corpus|extras))*\\s*(?:is|of|cost|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1000 }
  );

  ctx.extractNumber(
    'monthly_rent_est',
    [
      new RegExp(`\\b(?:monthly\\s+)?rent(?:al)?\\s*(?:is|of|est\\.?|around|~|:)?\\s*${MONEY_OR_NUM_RE}(?:\\s*\\/\\s*(?:mo|month|mth))?`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:\\/\\s*(?:mo|month|mth)\\s+)?rent(?:al)?\\b`, 'i'),
    ],
    { min: 500 }
  );

  // 4. OC / CC / BU permission status (including future/promised OC phrases)
  ctx.extractEnum('oc_cc_status', [
    [
      /\b(?:(?:oc(?:\/cc)?|bu(?:\s+permission)?)\s*(?:is\s+)?(?:missing|not\s+received|absent|unavailable|denied)|missing\s+(?:oc(?:\/cc)?|bu\s+permission)|no\s+(?:oc(?:\/cc)?|bu\s+permission)|without\s+(?:oc(?:\/cc)?|bu\s+permission))\b/i,
      'missing',
    ],
    [
      /\b(?:(?:oc(?:\/cc)?|bu(?:\s+permission)?)\s*(?:is\s+)?(?:received|obtained|available|ready|granted|in\s+hand)|with\s+(?:oc(?:\/cc)?|bu\s+permission)|has\s+(?:oc(?:\/cc)?|bu\s+permission))\b/i,
      'received',
    ],
    [
      /\b(?:(?:oc(?:\/cc)?|bu(?:\s+permission)?)\s*(?:is\s+)?['"“”]?(?:pending|awaited|expected|in\s+process|coming(?:\s+in\s+\d+\s*(?:months?|mos?|yrs?|years?))?|next\s+(?:year|month|quarter)|promised|due\s+in|will\s+come|applied|(?:\w+\s+){0,2}aayega)|pending\s+(?:oc(?:\/cc)?|bu\s+permission)|verbal\s+oc)\b/i,
      'pending',
    ],
  ]);

  if (ctx.inputs.oc_cc_status === 'received') {
    ctx.record('has_oc_cc', true, 'OC/BU received', 'high', false);
  } else if (ctx.inputs.oc_cc_status === 'missing' || ctx.inputs.oc_cc_status === 'pending') {
    ctx.record('has_oc_cc', false, `OC/BU ${ctx.inputs.oc_cc_status}`, 'high', false);
  }

  // Under-construction or pending OC implies 5% GST in India unless explicitly overridden
  if (
    ctx.inputs.gst_pct === undefined &&
    (ctx.inputs.oc_cc_status === 'pending' ||
      /\b(?:under[- ]?construction|new\s+launch|pre[- ]?launch)\b/i.test(ctx.text))
  ) {
    ctx.record('gst_pct', 5, 'under-construction/pending OC -> 5% GST', 'medium', false);
  }

  // 5. Quoted base property price (only unconsumed spans, never per-sqft rates)
  ctx.extractNumber(
    'quoted_price',
    [
      new RegExp(
        `\\b(?:quoted(?:\\s+price)?|asking|price|flat|apartment|[1-5]\\s*bhk|resale|property|house)\\b[^.,;\\n]{0,20}?\\b(?:at|for|is|of|:)?\\s*${MONEY_OR_NUM_RE}(?!\\s*\\/\\s*(?:sq|sft|ft|mo|month|yr|year))`,
        'i'
      ),
    ],
    { min: 100_000 }
  );

  // Fallback: unconsumed crore / high-value currency amount (not per-sqft / per-month)
  if (ctx.inputs.quoted_price === undefined) {
    ctx.extractAnchoredMoney(
      'quoted_price',
      [new RegExp(`${ANCHORED_MONEY_RE}(?!\\s*\\/\\s*(?:sq|sft|ft|mo|month|yr|year))`, 'i')],
      { min: 500_000, confidence: 'medium' }
    );
  }
}

function extractSubscriptionPrice(ctx) {
  const { seats } = ctx.inputs;
  // Accept both USD 61.25 and 61.25 USD. Require an explicit currency either way.
  const numeric = '(' + NUM_RE + ')\\s*(' + MULT_RE + ')?';
  const amount = new RegExp(CURR_PREFIX_RE + '\\s*' + numeric +
    '|(?<![\\w.,])' + numeric + '\\s*(?:USD|INR|EUR|GBP)\\b', 'gi');
  const rates = [];
  for (const match of ctx.text.matchAll(amount)) {
    const end = match.index + match[0].length;
    if (ctx.overlaps(match.index, end)) continue;
    const before = ctx.text.slice(Math.max(0, match.index - 65), match.index);
    const after = ctx.text.slice(end, end + 85);
    const units = after.match(/^(\s*(?:(?:\/|per\s+)\s*(?:seats?|users?|licenses?|mo|months?|yr|years?)\b|monthly\b|annually\b|yearly\b|each\b)){1,3}/i)?.[0] || '';
    const prefix = before.match(/(?:\b(?:annual|yearly|monthly|price|rate|cost|total|invoice|per[- ]seat|per[- ]user|per[- ]license|bill|of|is|at)\b[\s:=]*)+$/i)?.[0] || '';
    const scope = prefix + ' ' + units;
    const annual = /\b(?:annual(?:ly)?|yearly|yr|years?)\b/i.test(scope);
    const monthly = /\b(?:monthly|mo|months?)\b/i.test(scope);
    const perSeat = /\b(?:seats?|users?|licenses?|each)\b/i.test(scope);
    const rest = after.slice(units.length);
    const total = /\b(?:total|invoice|bill)\b/i.test(prefix) ||
      /^\s*(?:in\s+total|total|(?:for|across|covering)\s+(?:all\s+)?\d+\s+(?:seats|licenses|users))\b/i.test(rest);
    const atSeatRate = /\b\d+\s+(?:paid\s+)?(?:seats|licenses|users)\s+(?:of\s+[\w -]{1,32}\s+(?=at\b))?(?:at\s+|@\s*)?$/i.test(before);
    // A claimed cost for idle seats is a subtotal to check, not a second contract rate.
    if (!perSeat && /\b(?:idle|unused|inactive)\s+(?:seats?|licenses?)\s+(?:cost|are costing|account for|amount to|total)(?:\s+(?:only|about|just))?\s*[:=]?\s*$/i.test(before)) continue;
    if (!annual && !monthly && !perSeat) continue;
    if (/-\s*$/.test(before)) return;
    if ((annual && monthly) || (!perSeat && !total && !atSeatRate)) return;
    if (/^\s*(?:\/|per\s+)(?:day|week|quarter|hour)\b/i.test(rest)) return;
    // "$120/seat/mo for 40 seats" explicitly gives a unit price.
    if (perSeat && (/^\s*(?:in\s+)?total\b/i.test(rest) || /\btotal\b/i.test(prefix))) return;
    if (!annual && !monthly) return;
    const divisor = perSeat || !total ? 1 : seats;
    if (!(divisor > 0)) return;
    const value = parseNumberWithSuffix(match[1] ?? match[3], match[2] ?? match[4]) / divisor / (annual ? 12 : 1);
    const totalLabel = rest.match(/^\s*(?:in\s+total|total|for\s+\d+\s+seats)/i)?.[0] || '';
    rates.push({ value, snippet: prefix + match[0] + units + totalLabel });
  }
  if (rates.length) {
    const first = rates[0];
    if (rates.every(r => Math.abs(r.value - first.value) < 1e-8 &&
        detectSnippetCurrency(r.snippet) === detectSnippetCurrency(first.snippet))) {
      ctx.record('monthly_price_per_seat', first.value, first.snippet);
    }
  } else {
    ctx.extractNumber('monthly_price_per_seat', [
      new RegExp('\\b(?:monthly price per seat|monthly per-seat price)\\s*(?:is|of|at|:)?\\s*' + MONEY_OR_NUM_RE, 'i'),
    ], { min: 0 });
  }
}

function extractSaasVendor(ctx) {
  // Keep invalid and grouped counts intact. Validation must see 47/40 or -2, not a partial match.
  const count = '(-?' + NUM_RE + ')';
  const leadingCount = '(?<![\\d.])(?<!\\d,)' + count;
  const number = value => Number(value.replace(/,/g, ''));
  const units = '(?:seats?|licenses?|users?)';
  const activeRatio = [
    new RegExp(leadingCount + '\\s*/\\s*' + count + '\\s*(?:active\\s+)?' + units + '\\b(?:\\s+active)?', 'i'),
    new RegExp(leadingCount + '\\s+(?:out\\s+)?of\\s+' + count +
      '\\s+(?:paid\\s+)?' + units + '\\s+(?:(?:is|are)\\s+)?active\\b', 'i'),
  ];
  ctx.extractFirst('active_seats', activeRatio, m => {
    ctx.record('seats', number(m[2]), m, 'high', false);
    return number(m[1]);
  });

  // Match usage before contracted capacity so "32 users active" only counts once.
  ctx.extractNumber('active_seats', [
    new RegExp(leadingCount + '\\s*(?:weekly\\s+)?active\\b(?:\\s+(?:seats|users|engineers|people|licenses))?', 'i'),
    new RegExp('\\b(?:active\\s+(?:seats|users|licenses)|weekly\\s+active)\\s*(?:is|are|:|=)?\\s*' + count + '\\b', 'i'),
    new RegExp(leadingCount + '\\s*' + units + '\\s+(?:(?:is|are)\\s+)?(?:weekly\\s+)?active\\b', 'i'),
    new RegExp(leadingCount + '\\s*(?:people|users|engineers|devs|members|team\\s+members)\\s+(?:actually\\s+)?(?:use|log\\s+in|logged\\s+in)\\b', 'i'),
  ], { suffixGroup: 0 });
  ctx.extractNumber('seats', [
    new RegExp(leadingCount + '\\s*(?:(?:paid|total|contracted)\\s+)?(?:seats|licenses)\\b', 'i'),
    new RegExp('\\b(?:(?:contracted|paid)\\s+)?(?:seats|licenses)\\s*(?:is|are|:|=)\\s*' + count + '\\b', 'i'),
    new RegExp('\\bseats\\s+' + count + '\\b', 'i'),
  ], { suffixGroup: 0 });

  // 4. Specific fees BEFORE monthly price
  ctx.extractNumber(
    'export_lock_in_fee',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:data\\s+)?(?:export|offboarding|exit|lock[- ]?in)\\s*(?:fee|penalty|charge)\\b`, 'i'),
      new RegExp(`\\b(?:data\\s+)?(?:export|offboarding|exit|lock[- ]?in)\\s*(?:fee|penalty|charge)\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 0 }
  );

  ctx.extractNumber(
    'onboarding_fee',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:one[- ]?time\\s+)?(?:onboarding|implementation|setup)\\s*(?:fee|cost)?\\b`, 'i'),
      new RegExp(`\\b(?:onboarding|implementation|setup)\\s*(?:fee|cost)\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 0 }
  );

  ctx.extractNumber(
    'eng_weekly_cost',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*\\/\\s*(?:wk|week)\\s*(?:loaded\\s+)?(?:eng(?:ineering)?|dev)?`, 'i'),
      new RegExp(`\\b(?:eng(?:ineering)?|dev)\\s*(?:weekly\\s+)?cost\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}(?:\\s*\\/\\s*(?:wk|week))?`, 'i'),
    ],
    { min: 100 }
  );

  // Normalize only when the invoice basis is known. Never treat a total as a unit rate.
  extractSubscriptionPrice(ctx);

  // 6. Annual uplift %
  ctx.extractNumber(
    'annual_uplift_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:(?:annual|yearly|renewal)\\s+)?(?:uplift|increase|escalator|hike|cap)\\b`, 'i'),
      new RegExp(`\\b(?:annual\\s+|renewal\\s+)?(?:uplift|escalator|yearly\\s+increase)\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 100 }
  );

  // 7. Auto-renewal notice days
  ctx.extractNumber(
    'auto_renewal_notice_days',
    [
      /\b(\d{1,3})[- ]?(?:days?|d)\s*(?:auto[- ]?renewal\s+|renewal\s+|opt[- ]?out\s+)?notice\b/i,
      /\b(?:auto[- ]?renewal|notice\s+(?:period|window))\s*(?:is|of|:)?\s*(\d{1,3})\s*(?:days?|d)\b/i,
    ],
    { suffixGroup: 0, min: 0, max: 365 }
  );

  // 8. Build engineering weeks
  ctx.extractNumber(
    'build_eng_weeks',
    [
      new RegExp(`\\bbuild(?:\\s+[^.,;\\n]{0,25})?\\s+in\\s+(${NUM_RE})\\s*(?:eng(?:ineering)?\\s+)?weeks?\\b`, 'i'),
      new RegExp(`\\b(${NUM_RE})\\s*(?:eng(?:ineering)?|dev)?\\s*weeks?\\s*(?:to\\s+)?build\\b`, 'i'),
      new RegExp(`\\b(${NUM_RE})\\s*(?:eng(?:ineering)?|dev)\\s+weeks?\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 0.25, max: 520 }
  );
}

function extractMensShopping(ctx) {
  // 1. Tailoring / alteration cost (before garment price!)
  ctx.extractNumber(
    'tailoring_cost',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:for\\s+)?(?:tailoring|alterations?|hem(?:ming)?)\\b`, 'i'),
      new RegExp(`\\b(?:tailoring|alterations?|hem(?:ming)?)\\s*(?:is|of|cost|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 0 }
  );

  // 2. Target CPW cap (before garment price!)
  ctx.extractNumber(
    'target_cpw_cap',
    [
      new RegExp(`\\b(?:target\\s+|max\\s+)?(?:cpw|cost[- ]?per[- ]?wear)\\s*(?:cap|limit)?\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
      new RegExp(`\\b(?:max|cap)\\s+${MONEY_OR_NUM_RE}\\s*\\/\\s*wear\\b`, 'i'),
    ],
    { min: 1 }
  );

  // 3. Synthetic fiber %
  ctx.extractNumber(
    'synthetic_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:poly(?:ester)?|synthetic|nylon|viscose|elastane|spandex|acrylic|rayon)\\b`, 'i'),
      new RegExp(`\\b(?:poly(?:ester)?|synthetic)\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 100 }
  );

  // Inverse: explicit 100% natural fiber -> synthetic_pct = 0
  if (ctx.inputs.synthetic_pct === undefined) {
    ctx.extractFirst(
      'synthetic_pct',
      [/\b(?:100\s*%|pure)\s*(?:linen|cotton|merino|wool|cashmere|silk|hemp)\b/i],
      () => 0,
      'high',
      false
    );
  }

  // 4. Fabric GSM
  ctx.extractNumber(
    'fabric_gsm',
    [
      new RegExp(`(${NUM_RE})\\s*gsm\\b`, 'i'),
      new RegExp(`\\bgsm\\s*(?:is|of|:)?\\s*(${NUM_RE})\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 40, max: 1200 }
  );

  // 5. Expected wears per year
  ctx.extractNumber(
    'expected_wears_per_year',
    [
      new RegExp(`(${NUM_RE})\\s*(?:wears?|times|x)\\s*(?:\\/|per\\s+)(?:yr|year)\\b`, 'i'),
      new RegExp(`\\bwear\\s+(?:it\\s+)?(${NUM_RE})\\s*(?:times|x)\\s*(?:a|per)\\s*year\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 1, max: 365 }
  );

  // 6. Expected lifespan years
  ctx.extractNumber(
    'expected_years',
    [
      new RegExp(`\\b(?:for|lasts?|lifespan(?:\\s+of)?)\\s+(${NUM_RE})\\s*(?:yrs?|years?)\\b`, 'i'),
      new RegExp(`\\b(${NUM_RE})[- ]?(?:yr|year)\\s*(?:lifespan|life)\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 0.5, max: 30 }
  );

  // 7. Enums: climate, garment_type, brand_tier
  ctx.extractEnum('climate', [
    [/\b(?:hot[- ]?humid|hot\s+(?:&|and)\s+humid|summers?|humid|tropical|ahmedabad|mumbai|chennai|kolkata|delhi\s+summer|singapore|dubai|bangkok)\b/i, 'hot_humid'],
    [/\b(?:cold|winters?|snow|freezing|sub[- ]?zero)\b/i, 'cold'],
    [/\b(?:temperate|mild|spring|autumn|fall)\b/i, 'temperate'],
  ]);

  ctx.extractEnum('garment_type', [
    [/\b(?:t-?shirt|tee)\b/i, 'tee'],
    [/\b(?:shirt|overshirt|polo|kurta)\b/i, 'shirt'],
    [/\b(?:trousers?|pants|chinos|jeans|slacks)\b/i, 'trouser'],
    [/\b(?:jacket|blazer|coat|suit|parka|bomber)\b/i, 'jacket'],
    [/\b(?:shoes?|boots?|loafers?|sneakers?|footwear)\b/i, 'footwear'],
    [/\b(?:sweater|knit(?:wear)?|cardigan|pullover|hoodie)\b/i, 'knit'],
  ]);

  ctx.extractEnum('brand_tier', [
    [/\b(?:designer\s+logo|hyped[- ]?logo|luxury\s+logo|logo\s+(?:shirt|tee|jacket)|hypebeast|gucci|balenciaga|louis\s+vuitton|versace|burberry|armani\s+exchange|diesel)\b/i, 'hyped_logo'],
    [/\b(?:quiet\s+(?:mill|craft|luxury)|craft[- ]?quiet|heritage\s+mill|bespoke|artisanal|albini|thomas\s+mason)\b/i, 'craft_quiet'],
    [/\b(?:mid[- ]?retail|zara|h&m|uniqlo|massimo\s+dutti|marks\s*&\s*spencer|mango)\b/i, 'mid_retail'],
  ]);

  // 8. Garment price (unconsumed currency/shorthand amount)
  ctx.extractAnchoredMoney(
    'price',
    [new RegExp(`${ANCHORED_MONEY_RE}(?!\\s*\\/\\s*(?:wear|yr|year|mo|month))`, 'i')],
    { min: 10 }
  );
}

function extractCarsMotorcycles(ctx) {
  // 1. Shorthand comparison: "dealer insurance is ₹78k vs ₹42k online/market"
  ctx.extractFirst(
    'dealer_insurance_quote',
    [
      new RegExp(
        `\\b(?:dealer|showroom)\\s+ins(?:urance)?(?:\\s+quote)?\\s*(?:is|of|at|:)?\\s*${MONEY_OR_NUM_RE}\\s*(?:vs\\.?|versus|compared\\s+to)\\s*${MONEY_OR_NUM_RE}\\s*(?:online|market|direct|outside|acko|policybazaar)(?:\\s+ins(?:urance)?)?`,
        'i'
      ),
    ],
    (m) => {
      const dealerVal = parseNumberWithSuffix(m[1], m[2]);
      const marketVal = parseNumberWithSuffix(m[3], m[4]);
      if (marketVal !== undefined && marketVal > 0) {
        ctx.record('market_insurance_quote', marketVal, m, 'high', false);
      }
      return dealerVal;
    },
    'high',
    true
  );

  // 2. Separate dealer & market insurance quotes
  ctx.extractNumber(
    'dealer_insurance_quote',
    [
      new RegExp(`\\b(?:dealer|showroom)\\s+ins(?:urance)?(?:\\s+quote)?\\s*(?:is|of|at|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:dealer|showroom)\\s+ins(?:urance)?\\b`, 'i'),
    ],
    { min: 100 }
  );

  ctx.extractNumber(
    'market_insurance_quote',
    [
      new RegExp(`\\b(?:market|online|direct|outside|acko|policybazaar)\\s+ins(?:urance)?(?:\\s+quote)?\\s*(?:is|of|at|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:market|online|direct|outside)\\s+ins(?:urance)?\\b`, 'i'),
    ],
    { min: 100 }
  );

  // 3. Loan amount & rate (before on-road price!)
  ctx.extractNumber(
    'loan_amount',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:auto\\s+|car\\s+|bike\\s+)?loan\\b`, 'i'),
      new RegExp(`\\b(?:auto\\s+|car\\s+|bike\\s+)?loan(?:\\s+amount)?\\s*(?:of|is|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1000 }
  );

  ctx.extractNumber(
    'loan_rate_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:auto\\s+|car\\s+|loan\\s+)?(?:interest|rate|apr)\\b`, 'i'),
      new RegExp(`\\b(?:loan\\s+(?:at|@)|interest(?:\\s+rate)?|apr)\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 40 }
  );

  // 4. Annual service / maintenance
  ctx.extractNumber(
    'annual_service_ins_cost',
    [
      new RegExp(`\\b(?:annual\\s+)?(?:service|maintenance)\\s*(?:cost|is|:)?\\s*${MONEY_OR_NUM_RE}(?:\\s*\\/\\s*(?:yr|year))?`, 'i'),
    ],
    { min: 100 }
  );

  // 5. Monthly km
  ctx.extractNumber(
    'monthly_km',
    [
      new RegExp(`(${NUM_RE})\\s*kms?\\s*(?:\\/|per\\s+)(?:mo|month|mth)\\b`, 'i'),
      new RegExp(`\\bmonthly\\s+(?:drive|driving|run(?:ning)?)?\\s*(${NUM_RE})\\s*kms?\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 10, max: 50000 }
  );

  // 6. Real city mileage (kmpl / km/l / km/kWh)
  ctx.extractNumber(
    'real_city_kmpl',
    [
      new RegExp(`(${NUM_RE})\\s*(?:kmpl|km\\s*\\/\\s*(?:l|litre|liter|kwh))\\b`, 'i'),
      new RegExp(`\\b(?:city\\s+)?mileage\\s*(?:is|of|:)?\\s*(${NUM_RE})\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 1, max: 200 }
  );

  // 7. Fuel price per unit
  ctx.extractNumber(
    'fuel_price_per_unit',
    [
      new RegExp(`\\b(?:petrol|diesel|fuel)\\s*(?:at|is|price|:)?\\s*(?:${CURR_PREFIX_RE})?(${NUM_RE})(?:\\s*\\/\\s*(?:l|litre|liter|kwh))?`, 'i'),
      new RegExp(`(?:${CURR_PREFIX_RE})(${NUM_RE})\\s*\\/\\s*(?:l|litre|liter|kwh)\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 1, max: 500 }
  );

  // 8. 5-yr depreciation %
  ctx.extractNumber(
    'est_5yr_depreciation_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:5[- ]?(?:yr|year)\\s+)?depreciation\\b`, 'i'),
      new RegExp(`\\bdepreciation\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 95 }
  );

  // 9. On-road price (unconsumed spans)
  ctx.extractNumber(
    'on_road_price',
    [
      new RegExp(`\\b(?:on[- ]?road(?:\\s+price)?|otr)\\s*(?:is|of|at|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:on[- ]?road|otr|suv|sedan|hatchback|car|bike|motorcycle|scooter|ev)\\b`, 'i'),
    ],
    { min: 1000 }
  );

  if (ctx.inputs.on_road_price === undefined) {
    ctx.extractAnchoredMoney(
      'on_road_price',
      [new RegExp(`${ANCHORED_MONEY_RE}(?!\\s*\\/\\s*(?:mo|month|yr|year|l|litre|km))`, 'i')],
      { min: 5000, confidence: 'medium' }
    );
  }
}

function extractLandPlots(ctx) {
  ctx.extractNumber(
    'plot_area',
    [
      new RegExp(`(${NUM_RE})\\s*(?:sq\\.?\\s*(?:yd|yds|yards?|ft)|sqft|gaj|acres?|bigha)\\b`, 'i'),
      new RegExp(`\\bplot\\s+area\\s*(?:is|of|:)?\\s*(${NUM_RE})\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 0.05 }
  );

  ctx.extractNumber(
    'circle_rate_per_unit',
    [
      new RegExp(`\\b(?:jantri|circle\\s+rate|govt\\s+rate|guideline\\s+value)\\s*(?:is|of|at|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'quoted_rate_per_unit',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*\\/\\s*(?:sq\\.?\\s*(?:yd|yds|ft)|sqft|gaj|acre|unit)\\b`, 'i'),
      new RegExp(`\\b(?:quoted\\s+rate|market\\s+rate|rate)\\s*(?:is|of|at|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractEnum('zoning_status', [
    [/\b(?:green[- ]?belt)\b/i, 'green_belt'],
    [/\b(?:agricultural|agri\s+land|unconverted|non[- ]?na|not\s+na)\b/i, 'agricultural_unconverted'],
    [/\b(?:tp\s+final(?:ized)?|final\s+plot)\b/i, 'tp_finalized'],
    [/\b(?:na\s+approved|na\s+order|na\s+converted|non[- ]?agricultural\s+approved)\b/i, 'na_approved'],
  ]);

  ctx.extractNumber(
    'title_chain_years',
    [
      /\b(\d{1,3})[- ]?(?:yr|year)s?\s*(?:title|ec|encumbrance|revenue)\b/i,
      /\b(?:title(?:\s+chain|\s+trace)?|ec)\s*(?:is|of|:)?\s*(\d{1,3})\s*(?:yrs?|years?)\b/i,
    ],
    { suffixGroup: 0, min: 0, max: 200 }
  );

  ctx.extractNumber(
    'access_road_ft',
    [
      new RegExp(`(${NUM_RE})\\s*(?:ft|feet|')\\s*(?:access\\s+|approach\\s+|paved\\s+)?road\\b`, 'i'),
      new RegExp(`\\broad\\s+width\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*(?:ft|feet)?\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 1, max: 500 }
  );

  ctx.extractNumber(
    'holding_years',
    [/\bhold(?:ing)?(?:\s+for|\s+horizon)?\s*(\d{1,2})\s*(?:yrs?|years?)\b/i],
    { suffixGroup: 0, min: 1, max: 50 }
  );
}

function extractRealEstateCommercial(ctx) {
  ctx.extractNumber(
    'monthly_gross_rent',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*\\/\\s*(?:mo|month|mth)\\s*(?:gross\\s+)?rent\\b`, 'i'),
      new RegExp(`\\b(?:monthly\\s+|gross\\s+)?rent\\s*(?:is|of|at|:)?\\s*${MONEY_OR_NUM_RE}(?:\\s*\\/\\s*(?:mo|month|mth))?`, 'i'),
    ],
    { min: 100 }
  );

  ctx.extractNumber(
    'vacancy_months_per_yr',
    [
      new RegExp(`(${NUM_RE})\\s*(?:mo|mos|months?)\\s*\\/\\s*(?:yr|year)\\s*vacancy\\b`, 'i'),
      new RegExp(`\\bvacancy\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*(?:mo|mos|months?)`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 12 }
  );

  ctx.extractNumber(
    'annual_opex_pct_of_rent',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:opex|cam|expenses?)\\b`, 'i'),
      new RegExp(`\\bopex\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 100 }
  );

  ctx.extractNumber(
    'loan_interest_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:commercial\\s+)?(?:loan|mortgage|interest|debt)\\b`, 'i'),
      new RegExp(`\\b(?:loan|mortgage|interest)\\s*(?:at|is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 30 }
  );

  ctx.extractNumber(
    'risk_free_fd_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*fd\\b`, 'i'),
      new RegExp(`\\bfd\\s*(?:is|at|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 20 }
  );

  ctx.extractBoolean(
    'assured_return_pitch',
    /\b(?:assured\s+return|lease[- ]?back|guaranteed\s+(?:rent|return))\b/i
  );

  ctx.extractNumber(
    'purchase_price',
    [
      new RegExp(`\\b(?:commercial\\s+(?:shop|office|property|space)|shop|office|warehouse|price)\\b[^.,;\\n]{0,16}?\\b(?:at|for|is|of|:)?\\s*${MONEY_OR_NUM_RE}(?!\\s*\\/\\s*(?:mo|month|sq|ft))`, 'i'),
    ],
    { min: 100_000 }
  );

  if (ctx.inputs.purchase_price === undefined) {
    ctx.extractAnchoredMoney(
      'purchase_price',
      [new RegExp(`${ANCHORED_MONEY_RE}(?!\\s*\\/\\s*(?:mo|month|sq|ft))`, 'i')],
      { min: 500_000, confidence: 'medium' }
    );
  }
}

function extractInvestingPortfolio(ctx) {
  ctx.extractNumber(
    'position_size_pct_net_worth',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*of\\s+(?:my\\s+|our\\s+)?(?:investable\\s+)?(?:net\\s+worth|portfolio|nw|capital)\\b`, 'i'),
      new RegExp(`\\b(?:position\\s+size|allocation)\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 100 }
  );

  ctx.extractNumber(
    'expected_gross_cagr_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:gross(?:\\s+(?:cagr|return))?|expected\\s+(?:cagr|return)|cagr)\\b`, 'i'),
      new RegExp(`\\b(?:expecting|expected|pitching|gross\\s+cagr|cagr)\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: -100, max: 500 }
  );

  ctx.extractNumber(
    'annual_fee_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:annual\\s+|management\\s+)?(?:fee|expense\\s+ratio|ter)\\b`, 'i'),
      new RegExp(`\\b(?:annual\\s+fee|expense\\s+ratio|ter|fee)\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 50 }
  );

  ctx.extractNumber(
    'tax_rate_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:capital\\s+gains\\s+|ltcg|stcg)?tax\\b`, 'i'),
      new RegExp(`\\btax(?:\\s+rate)?\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 60 }
  );

  ctx.extractNumber(
    'benchmark_net_cagr_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:benchmark|index|nifty|s&p)\\b`, 'i'),
      new RegExp(`\\bbenchmark\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 50 }
  );

  ctx.extractNumber(
    'max_drawdown_stomach_pct',
    [
      new RegExp(`\\b(?:stomach|tolerance|tolerate|max\\s+drawdown\\s+tolerance)\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 100 }
  );

  ctx.extractNumber(
    'est_asset_drawdown_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:crash\\s+)?drawdown\\b`, 'i'),
      new RegExp(`\\b(?:crash\\s+)?drawdown\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 100 }
  );

  ctx.extractNumber(
    'lock_in_years',
    [
      new RegExp(`(${NUM_RE})[- ]?(?:yr|year)s?\\s*lock[- ]?in\\b`, 'i'),
      new RegExp(`\\block[- ]?in\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*(?:yrs?|years?)\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 50 }
  );
}

function extractTravelPlanning(ctx) {
  ctx.extractNumber(
    'trip_days',
    [
      /\b(\d{1,3})[- ]?days?\b/i,
      /\btrip\s*(?:length|duration|days)\s*(?:is|:)?\s*(\d{1,3})\b/i,
    ],
    { suffixGroup: 0, min: 1, max: 365 }
  );

  ctx.extractNumber(
    'cities_count',
    [
      /\b(\d{1,2})\s*(?:cities|bases|stops|destinations)\b/i,
      /\bcities\s*(?:is|:)?\s*(\d{1,2})\b/i,
    ],
    { suffixGroup: 0, min: 1, max: 50 }
  );

  ctx.extractNumber(
    'flights_and_hotels_cost',
    [
      new RegExp(`\\b(?:flights?\\s*(?:\\+|&|and)\\s*(?:hotels?|stays?))\\s*(?:is|are|cost|at|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:for\\s+|on\\s+)?flights?\\s*(?:\\+|&|and)\\s*(?:hotels?|stays?)\\b`, 'i'),
    ],
    { min: 10 }
  );

  ctx.extractNumber(
    'total_budget',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:total\\s+)?budget\\b`, 'i'),
      new RegExp(`\\b(?:total\\s+)?budget\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 10 }
  );

  ctx.extractNumber(
    'total_transit_hours',
    [
      new RegExp(`(${NUM_RE})\\s*(?:hours?|hrs?)\\s*(?:in\\s+|of\\s+)?transit\\b`, 'i'),
      new RegExp(`\\btransit(?:\\s+time)?\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*(?:hours?|hrs?)\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 500 }
  );

  ctx.extractBoolean(
    'peak_season_or_holiday',
    /\b(?:peak\s+season|christmas|new\s+year|diwali|school\s+holiday|golden\s+week|cherry\s+blossom|festival\s+surge|easter|(?:2[0-9]|3[01])(?:st|nd|rd|th)?\s*dec(?:ember)?|dec(?:ember)?\s*(?:2[0-9]|3[01])(?:st|nd|rd|th)?)\b/i
  );
}

function extractGadgetsGear(ctx) {
  ctx.extractNumber(
    'prev_gen_price',
    [
      new RegExp(`\\b(?:prev(?:ious)?[- ]?gen|last[- ]?gen|older\\s+model)\\s*(?:is|at|for|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'monthly_sub_lock_in',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*\\/\\s*(?:mo|month|mth)\\s*(?:sub(?:scription)?|membership|plan)\\b`, 'i'),
      new RegExp(`\\b(?:sub(?:scription)?|membership)\\s*(?:is|of|costs?|:)?\\s*${MONEY_OR_NUM_RE}(?:\\s*\\/\\s*(?:mo|month|mth))?`, 'i'),
    ],
    { min: 0 }
  );

  ctx.extractNumber(
    'est_3yr_resale_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:3[- ]?(?:yr|year)\\s+)?resale\\b`, 'i'),
      new RegExp(`\\bresale(?:\\s+value)?\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 100 }
  );

  ctx.extractBoolean(
    'sealed_unrepairable_battery',
    /\b(?:sealed\s+battery|glued\s+battery|non[- ]?repairable|unrepairable|soldered\s+(?:battery|ram|ssd))\b/i
  );

  ctx.extractAnchoredMoney(
    'quoted_price',
    [new RegExp(`${ANCHORED_MONEY_RE}(?!\\s*\\/\\s*(?:mo|month|yr|year))`, 'i')],
    { min: 10 }
  );
}

function extractNegotiationWarRoom(ctx) {
  ctx.extractNumber(
    'current_offer',
    [
      new RegExp(`\\b(?:client\\s+offered|they\\s+offered|offered|current\\s+offer|offer\\s+(?:is|on\\s+the\\s+table))\\s*(?:me|us|is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'target_outcome',
    [
      new RegExp(`\\b(?:my\\s+target|target(?:\\s+outcome)?|want\\s+to\\s+close\\s+at|aiming\\s+for)\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'walk_away_batna',
    [
      new RegExp(`\\b(?:walk[- ]?away|batna|hard\\s+floor|floor|minimum)\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'net_payment_days',
    [
      /\bnet[- ]?(\d{1,3})\b/i,
      /\bpayment\s+terms?\s*(?:is|are|:)?\s*(\d{1,3})\s*days?\b/i,
    ],
    { suffixGroup: 0, min: 0, max: 365 }
  );

  ctx.extractBoolean(
    'unlimited_scope_or_auto_renew',
    /\b(?:unlimited\s+(?:revisions?|scope|liability)|uncapped\s+(?:revisions?|scope|liability)|auto[- ]?renew(?:al)?)\b/i
  );

  ctx.extractEnum('who_needs_it_faster', [
    [/\b(?:i\s+(?:really\s+)?need\s+(?:this|the\s+deal|cash)\s+fast|desperate|my\s+deadline|i\s+need\s+it\s+faster)\b/i, 'me'],
    [/\b(?:they\s+(?:really\s+)?need\s+(?:this|us)\s+fast|their\s+deadline|urgent\s+for\s+them)\b/i, 'them'],
  ]);

  ctx.extractEnum('side', [
    [/\b(?:client\s+offered|my\s+salary|freelance|agency|consulting|selling|my\s+rate|my\s+fee)\b/i, 'selling'],
    [/\b(?:buying\s+from|vendor\s+quoted|procurement|supplier\s+quoted)\b/i, 'buying'],
  ]);
}

function extractHealthFitness(ctx) {
  ctx.extractNumber(
    'weight_kg',
    [
      new RegExp(`(${NUM_RE})\\s*kgs?\\b`, 'i'),
      new RegExp(`\\bweight\\s*(?:is|:)?\\s*(${NUM_RE})\\s*kgs?\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 25, max: 300 }
  );

  if (ctx.inputs.weight_kg === undefined) {
    ctx.extractNumber(
      'weight_kg',
      [new RegExp(`(${NUM_RE})\\s*(?:lbs?|pounds?)\\b`, 'i')],
      {
        suffixGroup: 0,
        min: 25,
        max: 300,
        transform: (lbs) => Math.round(lbs * 0.453592 * 10) / 10,
      }
    );
  }

  ctx.extractNumber(
    'daily_protein_g',
    [
      new RegExp(`~?(${NUM_RE})\\s*g(?:rams?)?\\s*(?:of\\s+)?protein\\b`, 'i'),
      new RegExp(`\\bprotein\\s*(?:is|~|:)?\\s*(${NUM_RE})\\s*g(?:rams?)?\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 500 }
  );

  ctx.extractNumber(
    'avg_sleep_hours',
    [
      new RegExp(`\\b(?:sleeping|sleep)\\s*(?:is|~|about|around|:)?\\s*(${NUM_RE})\\s*(?:h|hrs?|hours?)\\b`, 'i'),
      new RegExp(`(${NUM_RE})\\s*(?:h|hrs?|hours?)\\s*(?:of\\s+)?sleep\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 1, max: 18 }
  );

  ctx.extractNumber(
    'weekly_lifting_sessions',
    [
      /\b(\d{1,2})\s*(?:gym\s+days?|lifting\s+sessions?|strength\s+sessions?|workouts?)\s*(?:\/|per\s+)(?:wk|week)\b/i,
      /\blift(?:ing)?\s*(\d{1,2})\s*(?:x|times)\s*(?:\/|per\s+)(?:wk|week)\b/i,
    ],
    { suffixGroup: 0, min: 0, max: 14 }
  );

  ctx.extractNumber(
    'daily_steps',
    [
      new RegExp(`(${NUM_RE})\\s*(k)?\\s*steps(?:\\s*\\/\\s*day)?\\b`, 'i'),
      new RegExp(`\\bsteps\\s*(?:is|:)?\\s*(${NUM_RE})\\s*(k)?\\b`, 'i'),
    ],
    { min: 0, max: 100_000 }
  );

  ctx.extractNumber(
    'monthly_supplement_spend',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*\\/\\s*(?:mo|month|mth)\\s*(?:on\\s+)?(?:\\w+\\s+)?supplements?\\b`, 'i'),
      new RegExp(`\\bsupplements?\\s*(?:spend|cost)?\\s*(?:is|:)?\\s*${MONEY_OR_NUM_RE}(?:\\s*\\/\\s*(?:mo|month|mth))?`, 'i'),
    ],
    { min: 0 }
  );

  ctx.extractBoolean(
    'concerning_labs_or_symptoms',
    /\b(?:out\s+of\s+range|abnormal\s+labs?|elevated\s+(?:hba1c|alt|ast|ldl|apob|creatinine|tsh)|high\s+(?:hba1c|blood\s+sugar|bp|cholesterol)|concerning\s+labs?|liver\s+panel\s+came\s+back\s+(?:high|bad|out\s+of\s+range)|chest\s+pain)\b/i
  );
}

function extractCareerBusinessBet(ctx) {
  ctx.extractNumber(
    'weekly_hours_required',
    [
      new RegExp(`(${NUM_RE})\\s*(?:hrs?|hours?)\\s*(?:\\/|per\\s+|a\\s+)(?:wk|week)\\b`, 'i'),
      new RegExp(`~?(${NUM_RE})\\s*(?:hrs?|hours?)\\s*(?:build\\s*time|of\\s+work|commitment|sprint)\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 1, max: 120 }
  );

  ctx.extractNumber(
    'hourly_opportunity_cost',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*\\/\\s*(?:hr|hour)\\b`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'price_per_customer',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*\\/\\s*(?:yr|year|customer|user)\\b`, 'i'),
      new RegExp(`\\b(?:price\\s+per\\s+customer|charging)\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'warm_reachable_buyers',
    [
      /\b(\d+)\s*warm\s*(?:early\s+)?(?:leads?|buyers?|prospects?|customers?|testers?|users?)\b/i,
      /\bwarm\s*(?:early\s+)?(?:leads?|buyers?|testers?|users?)\s*(?:is|are|:)?\s*(\d+)\b/i,
    ],
    { suffixGroup: 0, min: 0, max: 100_000 }
  );

  ctx.extractBoolean(
    'paid_ads_dependent',
    /\b(?:paid\s+ads|facebook\s+ads|fb\s+ads|meta\s+ads|google\s+ads|tiktok\s+ads|ads\s+from\s+day\s+1)\b/i
  );

  const isFreeOss = ctx.extractBoolean(
    'is_free_or_oss',
    /\b(?:open[- ]?source|mit\s+license|free\s+(?:tool|cli|tier)|developer\s+adoption|github\s+stars?|npm\s+downloads?|mcp\s+registry)\b/i
  );

  ctx.extractNumber(
    'upfront_cash_risk',
    [
      new RegExp(`\\b(?:spend(?:ing)?|risk(?:ing)?|invest(?:ing)?|upfront(?:\\s+cash)?|capital)\\s*(?:of\\s+)?${MONEY_OR_NUM_RE}`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:cash\\s+burn|cash\\s+risk|upfront\\s+cash|capital)\\b`, 'i'),
    ],
    { min: 0 }
  );

  if (ctx.inputs.upfront_cash_risk === undefined && /\b(?:zero|no|0)\s*(?:cash\s+burn|cash\s+risk|upfront\s+cash|capital)\b/i.test(ctx.text)) {
    ctx.record('upfront_cash_risk', 0, 'zero cash burn', 'high', false);
  }

  if (isFreeOss && ctx.inputs.price_per_customer === undefined) {
    ctx.record('price_per_customer', 0, 'open-source / free tool ($0 price)', 'high', false);
  }

  if (ctx.inputs.upfront_cash_risk === undefined) {
    ctx.extractAnchoredMoney(
      'upfront_cash_risk',
      [new RegExp(`${ANCHORED_MONEY_RE}(?!\\s*\\/\\s*(?:yr|year|mo|month|hr|hour))`, 'i')],
      { min: 100, confidence: 'medium' }
    );
  }
}

function extractDeepResearch(ctx) {
  ctx.extractNumber(
    'primary_sources_count',
    [
      /\b(\d+)\s*(?:primary\s+sources?|raw\s+filings?|primary\s+filings?|peer[- ]?reviewed\s+(?:papers?|studies?))\b/i,
      /\bprimary\s+sources?\s*(?:is|are|:)?\s*(\d+)\b/i,
    ],
    { suffixGroup: 0, min: 0, max: 10000 }
  );

  ctx.extractNumber(
    'secondary_sources_count',
    [
      /\b(\d+)\s*(?:secondary\s+sources?|blog\s+posts?|blogs?|pr\s+releases?|social\s+threads?)\b/i,
      /\bsecondary\s+sources?\s*(?:is|are|:)?\s*(\d+)\b/i,
    ],
    { suffixGroup: 0, min: 0, max: 10000 }
  );

  ctx.extractNumber(
    'data_age_months',
    [
      /\b(\d{1,3})[- ]?(?:months?|mos?)[- ]?old\b/i,
      /\bdata\s+age\s*(?:is|:)?\s*(\d{1,3})\s*(?:months?|mos?)\b/i,
    ],
    { suffixGroup: 0, min: 0, max: 600 }
  );

  if (ctx.inputs.data_age_months === undefined) {
    ctx.extractNumber(
      'data_age_months',
      [/\b(\d{1,2})[- ]?(?:yr|year)s?[- ]?old\s*(?:survey|data|dataset|report|study|filing)\b/i],
      { suffixGroup: 0, min: 0, max: 600, transform: (yrs) => yrs * 12 }
    );
  }

  ctx.extractNumber(
    'unverified_claims_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:unverified|of\\s+(?:core\\s+)?claims?\\s+(?:are\\s+)?unverified)\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 100 }
  );

  ctx.extractBoolean(
    'funding_or_sales_conflict',
    /\b(?:funded\s+by\s+(?:the\s+)?(?:vendor|sponsor|seller|company)|sponsored\s+by|conflict\s+of\s+interest|vendor[- ]?funded)\b/i
  );
}

function extractJobOfferEquity(ctx) {
  ctx.extractNumber(
    'base_salary',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:annual\\s+)?base(?:\\s+salary)?\\b`, 'i'),
      new RegExp(`\\bbase(?:\\s+salary)?\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1000 }
  );

  ctx.extractNumber(
    'bonus',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:annual\\s+|target\\s+|cash\\s+)?bonus\\b`, 'i'),
      new RegExp(`\\b(?:annual\\s+|target\\s+|cash\\s+)?bonus\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 0 }
  );

  ctx.extractNumber(
    'strike_price',
    [
      new RegExp(`\\b(?:409a\\s+)?strike(?:\\s+price)?\\s*(?:is|of|at|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:409a\\s+)?strike(?:\\s+price)?\\b`, 'i'),
      new RegExp(`\\b409a\\s*(?:is|at|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 0 }
  );

  ctx.extractNumber(
    'preferred_price',
    [
      new RegExp(`\\bpreferred(?:\\s+share)?(?:\\s+price)?\\s*(?:is|of|at|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}\\s*preferred(?:\\s+price)?\\b`, 'i'),
    ],
    { min: 0 }
  );

  ctx.extractNumber(
    'company_valuation',
    [
      new RegExp(`\\b(?:company\\s+|post[- ]?money\\s+|last\\s+round\\s+)?valuation\\s*(?:is|of|at|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}\\s*valuation\\b`, 'i'),
    ],
    { min: 10_000 }
  );

  ctx.extractNumber(
    'grant_shares',
    [
      new RegExp(`(${NUM_RE})\\s*(k|m)?\\s*(?:stock\\s+)?(?:options?|shares?|rsus?)\\b`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'grant_value',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:in\\s+)?(?:paper\\s+)?(?:equity(?:\\s+grant)?|rsu\\s+grant|esop\\s+grant|stock\\s+grant|grant)\\b`, 'i'),
      new RegExp(`\\b(?:equity\\s+grant|grant\\s+value|paper\\s+equity|esops?|rsus?)\\s*(?:is|of|worth|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 100 }
  );

  ctx.extractNumber(
    'vesting_years',
    [
      /\b(?:over\s+|vests?\s+over\s+|vesting\s*(?:of|:)?\s*)(\d{1,2})\s*(?:yrs?|years?)\b/i,
      /\b(\d{1,2})[- ]?(?:yr|year)\s*vest(?:ing)?\b/i,
    ],
    { suffixGroup: 0, min: 1, max: 15 }
  );

  ctx.extractNumber(
    'cliff_months',
    [
      /\b(\d{1,2})[- ]?(?:months?|mos?|m)\s*cliff\b/i,
      /\bcliff\s*(?:is|of|:)?\s*(\d{1,2})\s*(?:months?|mos?)\b/i,
    ],
    { suffixGroup: 0, min: 0, max: 60 }
  );

  if (ctx.inputs.cliff_months === undefined) {
    ctx.extractNumber(
      'cliff_months',
      [/\b(\d{1,2})[- ]?(?:yr|year)s?\s*cliff\b/i],
      { suffixGroup: 0, min: 1, max: 60, transform: (yrs) => yrs * 12 }
    );
  }

  ctx.extractNumber(
    'est_dilution_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:expected\\s+|est\\.?\\s+)?dilution\\b`, 'i'),
      new RegExp(`\\bdilution\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 99 }
  );

  ctx.extractNumber(
    'tax_rate_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*tax(?:\\s+rate)?\\b`, 'i'),
      new RegExp(`\\btax(?:\\s+rate)?\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 70 }
  );

  ctx.extractNumber(
    'exit_probability_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:exit\\s+prob(?:ability)?|chance\\s+of\\s+exit)\\b`, 'i'),
      new RegExp(`\\bexit\\s+prob(?:ability)?\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 100 }
  );

  ctx.extractFirst(
    'liquidation_pref_disclosed',
    [
      /\b(?:missing|no|without|undisclosed|refused\s+to\s+share|won'?t\s+share|didn'?t\s+(?:share|disclose))\s+(?:409a|liq(?:uidation)?\s*pref(?:erence)?)\b/i,
      /\b(?:409a|liq(?:uidation)?\s*pref(?:erence)?)\s*(?:is\s+)?(?:missing|not\s+disclosed|undisclosed|not\s+shared)\b/i,
    ],
    () => false,
    'high',
    false
  );

  if (ctx.inputs.liquidation_pref_disclosed === undefined) {
    ctx.extractBoolean(
      'liquidation_pref_disclosed',
      /\b(?:liq(?:uidation)?\s*pref(?:erence)?\s+(?:disclosed|shared)|1x\s+non[- ]?participating)\b/i
    );
  }
}

function extractLlmApiCost(ctx) {
  // Prices per 1M tokens FIRST so they don't collide with token counts
  ctx.extractNumber(
    'input_price_per_1m',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:per\\s+|\\/)1m\\s*(?:input|prompt)(?:\\s+tokens?)?\\b`, 'i'),
      new RegExp(`\\binput(?:\\s+price)?\\s*(?:is|at|:)?\\s*${MONEY_OR_NUM_RE}\\s*(?:per\\s+|\\/)1m\\b`, 'i'),
    ],
    { min: 0 }
  );

  ctx.extractNumber(
    'output_price_per_1m',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:per\\s+|\\/)1m\\s*(?:output|completion)(?:\\s+tokens?)?\\b`, 'i'),
      new RegExp(`\\boutput(?:\\s+price)?\\s*(?:is|at|:)?\\s*${MONEY_OR_NUM_RE}\\s*(?:per\\s+|\\/)1m\\b`, 'i'),
    ],
    { min: 0 }
  );

  ctx.extractNumber(
    'daily_requests',
    [
      new RegExp(`(${NUM_RE})\\s*(k|m)?\\s*(?:daily\\s+requests?|requests?\\s*(?:\\/|per\\s+)day|req\\/day|calls?\\s*(?:\\/|per\\s+)day)\\b`, 'i'),
      new RegExp(`\\bdaily\\s+(?:requests?|calls?)\\s*(?:is|are|:)?\\s*(${NUM_RE})\\s*(k|m)?\\b`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'avg_input_tokens',
    [
      new RegExp(`(?:avg\\.?\\s+|average\\s+)?(${NUM_RE})\\s*(k|m)?\\s*(?:(?:avg\\.?|average)\\s+)?(?:input|prompt)\\s+tokens?\\b`, 'i'),
      new RegExp(`\\b(?:avg\\.?\\s+)?(?:input|prompt)\\s+tokens?\\s*(?:is|are|:)?\\s*(${NUM_RE})\\s*(k|m)?\\b`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'avg_output_tokens',
    [
      new RegExp(`(?:avg\\.?\\s+|average\\s+)?(${NUM_RE})\\s*(k|m)?\\s*(?:(?:avg\\.?|average)\\s+)?(?:output|completion)\\s+tokens?\\b`, 'i'),
      new RegExp(`\\b(?:avg\\.?\\s+)?(?:output|completion)\\s+tokens?\\s*(?:is|are|:)?\\s*(${NUM_RE})\\s*(k|m)?\\b`, 'i'),
    ],
    { min: 1 }
  );

  ctx.extractNumber(
    'cache_hit_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:prompt\\s+)?cache(?:\\s+hit(?:\\s+rate)?)?\\b`, 'i'),
      new RegExp(`\\bcache(?:\\s+hit(?:\\s+rate)?)?\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 100 }
  );

  ctx.extractNumber(
    'retry_rate_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*retr(?:y|ies)(?:\\s+rate)?\\b`, 'i'),
      new RegExp(`\\bretr(?:y|ies)(?:\\s+rate)?\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 500 }
  );

  ctx.extractNumber(
    'reasoning_multiplier',
    [
      new RegExp(`(${NUM_RE})\\s*x\\s*(?:reasoning|thinking)(?:\\s+multiplier)?\\b`, 'i'),
      new RegExp(`\\breasoning\\s+multiplier\\s*(?:is|of|:)?\\s*(${NUM_RE})\\b`, 'i'),
    ],
    { suffixGroup: 0, min: 1, max: 50 }
  );

  ctx.extractNumber(
    'monthly_revenue_or_budget',
    [
      new RegExp(`\\b(?:monthly\\s+)?(?:api\\s+)?(?:budget|revenue|mrr)\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:monthly\\s+)?(?:api\\s+)?(?:budget|revenue|mrr)\\b`, 'i'),
    ],
    { min: 1 }
  );
}

function extractHomeLoanEmi(ctx) {
  // 1. Monthly take-home income BEFORE loan_principal so spans never collide
  ctx.extractNumber(
    'monthly_take_home_income',
    [
      new RegExp(`\\b(?:monthly\\s+)?(?:take[- ]?home|in[- ]?hand|net\\s+monthly)(?:\\s+(?:income|salary|pay))?\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}(?:\\s*\\/\\s*(?:mo|month))?`, 'i'),
      new RegExp(`${MONEY_OR_NUM_RE}(?:\\s*\\/\\s*(?:mo|month))?\\s*(?:take[- ]?home|in[- ]?hand)(?:\\s+(?:income|salary|pay))?\\b`, 'i'),
    ],
    { min: 100 }
  );

  // 2. Loan principal
  ctx.extractNumber(
    'loan_principal',
    [
      new RegExp(`${MONEY_OR_NUM_RE}\\s*(?:home\\s+|housing\\s+|mortgage\\s+)?(?:loan|mortgage|principal)\\b`, 'i'),
      new RegExp(`\\b(?:home\\s+loan|housing\\s+loan|mortgage|loan\\s+principal|loan\\s+amount)\\s*(?:is|of|:)?\\s*${MONEY_OR_NUM_RE}`, 'i'),
    ],
    { min: 1000 }
  );

  // 3. Rate hike stress & processing fee BEFORE general interest %
  ctx.extractNumber(
    'rate_hike_stress_pct',
    [
      new RegExp(`\\+?(${NUM_RE})\\s*%\\s*(?:rate\\s+hike|stress|hike)\\b`, 'i'),
      new RegExp(`\\b(?:rate\\s+hike|stress)\\s*(?:of|:)?\\s*\\+?(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 15 }
  );

  ctx.extractNumber(
    'processing_fee_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*processing(?:\\s+fee)?\\b`, 'i'),
      new RegExp(`\\bprocessing(?:\\s+fee)?\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0, max: 10 }
  );

  // 4. Annual interest rate %
  ctx.extractNumber(
    'annual_interest_pct',
    [
      new RegExp(`(${NUM_RE})\\s*%\\s*(?:p\\.?a\\.?\\s+)?(?:annual\\s+)?(?:interest|rate|apr|roi)\\b`, 'i'),
      new RegExp(`\\b(?:at|@|interest(?:\\s+rate)?|rate|apr)\\s*(?:is|of|:)?\\s*(${NUM_RE})\\s*%`, 'i'),
    ],
    { suffixGroup: 0, min: 0.5, max: 35 }
  );

  // 5. Tenure in years
  ctx.extractNumber(
    'tenure_years',
    [
      /\b(\d{1,2})[- ]?(?:yr|year)s?\s*(?:home\s+|housing\s+|mortgage\s+)?(?:loan|tenure|mortgage)\b/i,
      /\b(?:tenure|for)\s*(?:is|of|:)?\s*(\d{1,2})\s*(?:yrs?|years?)\b/i,
    ],
    { suffixGroup: 0, min: 1, max: 50 }
  );
}

function extractPhysicsEngineering(ctx) {
  ctx.extractNumber('t2_coherence_us', [/\bt2(?:\s+coherence)?\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*(?:us|µs|microseconds?)/i], { suffixGroup: 0 });
  ctx.extractNumber('gate_time_ns', [/\bgate\s+time\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*ns/i], { suffixGroup: 0 });
  ctx.extractNumber('circuit_gates', [/\b(\d+)\s*(?:two[- ]?qubit\s+)?gates?\b/i, /\bdepth\s*(?:=|of|:)?\s*(\d+)/i], { suffixGroup: 0 });
  ctx.extractNumber('two_qubit_error_rate', [/\berror\s+rate\s*(?:=|of|is|:)?\s*(0\.\d+)/i], { suffixGroup: 0 });
  ctx.extractNumber('t_hot_k', [/\bt_?hot\s*(?:=|:)?\s*(\d+(?:\.\d+)?)\s*k?\b/i, /\bhot\s+(?:reservoir|side)\s*(?:at|of|:)?\s*(\d+(?:\.\d+)?)\s*k\b/i], { suffixGroup: 0 });
  ctx.extractNumber('t_cold_k', [/\bt_?cold\s*(?:=|:)?\s*(\d+(?:\.\d+)?)\s*k?\b/i, /\bcold\s+(?:reservoir|side)\s*(?:at|of|:)?\s*(\d+(?:\.\d+)?)\s*k\b/i], { suffixGroup: 0 });
  ctx.extractNumber('claimed_efficiency_pct', [/\b(\d+(?:\.\d+)?)\s*%\s*(?:thermal\s+)?efficiency\b/i, /\befficiency\s*(?:of|at|:)?\s*(\d+(?:\.\d+)?)\s*%/i], { suffixGroup: 0 });
  ctx.extractNumber('snr_db', [/\bsnr\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*db\b/i], { suffixGroup: 0 });
  // Hardware / Solar / Drone / Battery / Thermal specs
  ctx.extractNumber('ambient_temp_c', [/(-?\d+(?:\.\d+)?)\s*°\s*c(?:\s+ambient)?\b/i, /\bambient(?:\s+temp(?:erature)?)?\s*(?:=|of|is|at|:)?\s*(-?\d+(?:\.\d+)?)\s*°?\s*c\b/i], { suffixGroup: 0, min: -100, max: 200 });
  ctx.extractNumber('battery_wh', [/\b(\d+(?:\.\d+)?)\s*wh\b/i], { suffixGroup: 0, min: 0.1, max: 1_000_000 });
  ctx.extractNumber('solar_area_m2', [/\b(\d+(?:\.\d+)?)\s*(?:m2|m²|sq\.?\s*m)(?:\s+solar|\s+wing|\s+panel)?/i], { suffixGroup: 0, min: 0.01, max: 100_000 });
  ctx.extractNumber('payload_kg', [/\b(\d+(?:\.\d+)?)\s*kg\s+payload\b/i, /\bpayload(?:\s+mass)?\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*kg\b/i], { suffixGroup: 0, min: 0.01, max: 100_000 });
  ctx.extractNumber('total_mass_kg', [/\b(?:(?:total|max(?:imum)?)\s+)?(?:takeoff\s+mass|mtow|total\s+mass|all[- ]?up\s+(?:weight|mass))\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*kg\b/i, /\b(\d+(?:\.\d+)?)\s*kg\s+(?:(?:total|max(?:imum)?)\s+)?(?:takeoff\s+mass|mtow|total\s+mass|all[- ]?up\s+(?:weight|mass))\b/i], { suffixGroup: 0, min: 0.05, max: 1_000_000 });
  ctx.extractNumber('endurance_hours', [/\b(?:flying|flight|endurance|nonstop|run(?:ning)?)\s+(?:for\s+)?(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)\b/i, /\b(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)\s+(?:nonstop|endurance|flight)\b/i], { suffixGroup: 0, min: 0.05, max: 10000 });
  ctx.extractEnum('lipo_chemistry', [[/\b(?:lipo|li[- ]?po|li[- ]?ion|lithium[- ]?polymer|lithium[- ]?ion)\b/i, true]]);
}

function extractClinicalMedicine(ctx) {
  ctx.extractNumber('baseline_risk_pct', [/\bbaseline\s+risk\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*%/i, /\bcontrol\s+risk\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*%/i], { suffixGroup: 0 });
  ctx.extractNumber('treated_risk_pct', [/\btreated\s+risk\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*%/i, /\bto\s+(\d+(?:\.\d+)?)\s*%\s+treated/i], { suffixGroup: 0 });
  ctx.extractNumber('egfr', [/\begfr\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)/i], { suffixGroup: 0 });
  ctx.extractNumber('hba1c', [/\bhba1c\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*%?/i], { suffixGroup: 0 });
  ctx.extractNumber('apob', [/\bapob\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)/i], { suffixGroup: 0 });
  ctx.extractEnum('acute_red_flag_symptoms', [[/\b(chest\s+pain|shortness\s+of\s+breath|syncope|acute\s+red\s+flag)\b/i, true]]);
  ctx.extractEnum('unverified_drug_interaction', [[/\b(unverified\s+drug\s+interaction|drug[- ]?drug\s+interaction)\b/i, true]], 'medium');
}

function extractIndustrialCapexQa(ctx) {
  ctx.extractNumber('capex_price', [/(?:rs\.?\s*|[₹$€£]\s*)(\d+(?:[.,]\d+)?)\s*(cr|crore|lakh|lakhs|l|k|m)?/i]);
  ctx.extractNumber('annual_amc_spares', [/\bamc(?:\s*(?:&|and)\s*spares)?\s*(?:of|is|:)?\s*(?:rs\.?\s*|[₹$€£]\s*)?(\d+(?:[.,]\d+)?)\s*(cr|crore|lakh|lakhs|l|k|m)?/i]);
  ctx.extractNumber('monthly_savings_or_margin', [/\b(?:savings?|margin)\s*(?:of|is|:)?\s*(?:rs\.?\s*|[₹$€£]\s*)?(\d+(?:[.,]\d+)?)\s*(cr|crore|lakh|lakhs|l|k|m)?\s*(?:\/|\s*per\s*)mo/i]);
  ctx.extractEnum('missing_gmp_or_21cfr', [[/\b(missing\s+(?:gmp|21\s*cfr)|no\s+21\s*cfr)\b/i, true]]);
  ctx.extractEnum('missing_fat_sat_iq_oq', [[/\b(no\s+fat|missing\s+fat|no\s+iq\/oq)\b/i, true]]);
  ctx.extractEnum('single_source_spares', [[/\bsingle[- ]?source\s+spares\b/i, true]]);
}

function extractScientificRigor(ctx) {
  ctx.extractNumber('sample_size_n', [/\bn\s*=\s*(\d+)/i, /\bsample\s+size\s*(?:of|is|:)?\s*(\d+)/i], { suffixGroup: 0 });
  ctx.extractNumber('reported_p_value', [/\bp\s*(?:=|<)\s*(0\.\d+)/i], { suffixGroup: 0 });
  ctx.extractNumber('hypotheses_tested', [/\b(\d+)\s*(?:endpoints?|hypotheses|tests?)\s+tested\b/i], { suffixGroup: 0 });
  ctx.extractEnum('industry_funded_conflict', [[/\b(industry[- ]?funded|sponsor\s+conflict|funded\s+by\s+the\s+manufacturer)\b/i, true]]);
  ctx.extractEnum('not_preregistered', [[/\bnot\s+pre[- ]?registered\b/i, true]]);
}

function extractLegalContracts(ctx) {
  ctx.extractNumber('contract_value', [/\bcontract\s+value\s*(?:of|is|:)?\s*(?:rs\.?\s*|[₹$€£]\s*)?(\d+(?:[.,]\d+)?)\s*(cr|crore|lakh|lakhs|l|k|m)?/i]);
  ctx.extractNumber('liq_pref_multiple', [/\b(\d+(?:\.\d+)?)x\s*(?:participating\s+)?liq(?:uidation)?\s+pref/i], { suffixGroup: 0 });
  ctx.extractNumber('payment_terms_days', [/\bnet[- ]?(\d{2,3})\b/i], { suffixGroup: 0 });
  ctx.extractEnum('uncapped_liability_or_indemnity', [[/\buncapped\s+(?:liability|indemnity)\b/i, true]]);
  ctx.extractEnum('broad_ip_assignment_trap', [[/\b(background\s+ip|broad\s+non[- ]?compete)\b/i, true]]);
  ctx.extractEnum('participating_preferred', [[/\bparticipating\s+preferred\b/i, true]]);
}

function extractSecurityArchitecture(ctx) {
  ctx.extractNumber('sla_pct', [/\b(99\.\d+)\s*%\s*(?:uptime|sla)?\b/i], { suffixGroup: 0 });
  ctx.extractNumber('rto_minutes', [/\brto\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*(?:min|mins|minutes)\b/i], { suffixGroup: 0 });
  ctx.extractNumber('monthly_egress_gb', [/\b(\d+(?:\.\d+)?)\s*gb\s*(?:\/|\s*per\s*)mo(?:nth)?\s*egress\b/i], { suffixGroup: 0 });
  ctx.extractEnum('exposed_secrets_or_no_auth', [[/\b(exposed\s+secrets?|public\s+db|missing\s+authz|no\s+auth)\b/i, true]]);
  ctx.extractEnum('single_point_of_failure', [[/\b(single\s+point\s+of\s+failure|spof)\b/i, true]]);
  ctx.extractEnum('no_tested_backup_restore', [[/\b(untested\s+backups?|never\s+restore[- ]?tested)\b/i, true]]);
}

function extractEmergencyCrisis(ctx) {
  ctx.extractNumber('temp_c', [/(-?\d+(?:\.\d+)?)\s*°?\s*c\b/i, /\btemp(?:erature)?\s*(?:is|of|:)?\s*(-?\d+(?:\.\d+)?)/i], { suffixGroup: 0, min: -60, max: 50 });
  ctx.extractNumber('wind_kmh', [/\bwind\s*(?:is|of|at|:)?\s*(\d+(?:\.\d+)?)\s*km\/?h/i], { suffixGroup: 0, min: 0, max: 250 });
  ctx.extractNumber('phone_battery_pct', [/\bbattery\s*(?:is|at|of|:)?\s*(\d{1,3})\s*%/i], { suffixGroup: 0, min: 0, max: 100 });
  ctx.extractEnum('immobile_or_trauma', [[/\b(twisted\s+(?:my\s+)?knee|broke\s+(?:my\s+)?leg|fracture|cannot\s+walk|immobile|ski(?:ing)?\s+injury|severe\s+bleeding|head\s+injury)\b/i, true]]);
  ctx.extractEnum('wet_or_nightfall', [[/\b(wet|getting\s+dark|nightfall|darkness|snowstorm|blizzard)\b/i, true]]);
  ctx.extractEnum('alone', [[/\b(alone|solo|by\s+myself)\b/i, true]]);
  ctx.extractEnum('region', [
    [/\b(zermatt|swiss|switzerland|st\.?\s*moritz|verbier|alps)\b/i, 'swiss-alps'],
    [/\b(india|indian|mumbai|bombay|ahmedabad|delhi|new\s+delhi|ncr|noida|gurgaon|gurugram|bengaluru|bangalore|pune|hyderabad|chennai|kolkata|jaipur|surat|vadodara|kochi|goa|gujarat|maharashtra|karnataka|gulmarg|manali|ladakh|himachal|uttarakhand|shimla|kashmir)\b/i, 'india'],
    [/\b(?:U\.S\.A?\.|USA|United\s+States|colorado|utah|california|alaska|wyoming|montana|canada|whistler|banff)\b/i, 'us'],
    [/\bUS\b/, 'us'], // case-sensitive so lowercase English pronoun "us" NEVER matches US region!
  ]);
  ctx.extractEnum('environment', [
    [/\b(snow|ski|skiing|off[- ]?piste|piste|avalanche|blizzard|glacier|alpine|zermatt|gulmarg|manali|whistler|frostbite|hypothermia)\b/i, 'alpine_snow'],
    [/\b(apartment|flat|home|house|office|indoor|room|building|kitchen|bathroom|stairs)\b/i, 'indoor_urban'],
  ]);
  if (!ctx.inputs.environment && ctx.inputs.temp_c !== undefined && ctx.inputs.temp_c <= 2) {
    ctx.record('environment', 'alpine_snow', `temp ${ctx.inputs.temp_c}C`, 'medium', false);
  }
}

function extractAstrophysicsAerospace(ctx) {
  ctx.extractNumber('isp_s', [/\bisp\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*s?\b/i], { suffixGroup: 0 });
  ctx.extractNumber('wet_mass_kg', [/\bwet\s+mass\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*(?:kg|t)?/i], { suffixGroup: 0 });
  ctx.extractNumber('dry_mass_kg', [/\bdry\s+mass\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*(?:kg|t)?/i], { suffixGroup: 0 });
  ctx.extractNumber('required_delta_v_ms', [/\b(?:required|need(?:ed)?)\s+delta[- ]?v\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*m\/s/i], { suffixGroup: 0 });
  ctx.extractNumber('orbit_altitude_km', [/\b(\d+(?:\.\d+)?)\s*km\s*(?:leo|earth)?\s*orbit\b/i, /\baltitude\s*(?:=|of|is|:)?\s*(\d+(?:\.\d+)?)\s*km/i], { suffixGroup: 0 });
  ctx.extractNumber('central_mass_solar', [/\b(\d+(?:\.\d+)?)\s*(?:solar\s+masses?|m_?sun)\b/i], { suffixGroup: 0 });
}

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

import { NUM_RE, MONEY_OR_NUM_RE, ANCHORED_MONEY_RE } from './numbers.mjs';

export function extractNegotiationWarRoom(ctx) {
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

export function extractCareerBusinessBet(ctx) {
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

export function extractDeepResearch(ctx) {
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

export function extractJobOfferEquity(ctx) {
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

export function extractLlmApiCost(ctx) {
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

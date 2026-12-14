import { NUM_RE, CURR_PREFIX_RE, MONEY_OR_NUM_RE, ANCHORED_MONEY_RE, parseNumberWithSuffix } from './numbers.mjs';

export function extractMensShopping(ctx) {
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

export function extractCarsMotorcycles(ctx) {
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

export function extractGadgetsGear(ctx) {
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

  // A ceiling, saving or recurring charge is not a seller's price.
  // Prefer explicit offers over unlabeled amounts. Keep span tracking for prior-gen prices.
  const money = new RegExp(ANCHORED_MONEY_RE, 'gi');
  const offers = [], unspecified = [];
  for (const m of ctx.text.matchAll(money)) {
    const end = m.index + m[0].length;
    if (ctx.overlaps(m.index, end)) continue;
    const before = ctx.text.slice(Math.max(0, m.index - 55), m.index).trimEnd();
    const after = ctx.text.slice(end).trimStart();
    if (/^(?:\/|per)\s*(?:mo|month|yr|year|day|week)|^(?:max(?:imum)?|budget|limit|ceiling|cap|off|discount|or less|trade[- ]?in)\b/i.test(after)) continue;
    const value = parseNumberWithSuffix(m[1] || m[3], m[1] ? m[2] : m[4]);
    if (!(value >= 10)) continue;
    const quote = /\b(?:quoted?|offer(?:ed)?|costs?|priced?|selling|listed|asking)(?:\s+(?:price|me|us|at|for|is|of|only)){0,3}\s*[:=-]?$/i.test(before);
    if (/\b(?:budget|spend|afford|(?:i|we) have|i['’]ve got|set aside|saved|cap|limit|ceiling|under|below|up to|at most|max(?:imum)?|save|saving|discount|trade[- ]?in|deposit|income|salary|resale)\b[^.!?;,]{0,22}$/i.test(before) && !quote) continue;
    (quote ? offers : unspecified).push({value, m});
  }
  const candidates = offers.length ? offers : unspecified;
  if (candidates.length === 1) ctx.record('quoted_price', candidates[0].value, candidates[0].m);
}

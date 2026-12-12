import { NUM_RE, MONEY_OR_NUM_RE, ANCHORED_MONEY_RE } from './numbers.mjs';

export function extractRealEstateResidential(ctx) {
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

export function extractLandPlots(ctx) {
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

export function extractRealEstateCommercial(ctx) {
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

export function extractHomeLoanEmi(ctx) {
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

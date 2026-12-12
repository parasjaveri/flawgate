import { NUM_RE, MONEY_OR_NUM_RE } from './numbers.mjs';

export function extractInvestingPortfolio(ctx) {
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

export function extractTravelPlanning(ctx) {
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

export function extractHealthFitness(ctx) {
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

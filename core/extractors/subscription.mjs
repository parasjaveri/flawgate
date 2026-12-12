import { NUM_RE, CURR_PREFIX_RE, MULT_RE, MONEY_OR_NUM_RE, parseNumberWithSuffix, detectSnippetCurrency } from './numbers.mjs';

function extractSubscriptionPrice(ctx) {
  const { seats } = ctx.inputs;
  // Accept both USD 61.25 and 61.25 USD. Require an explicit currency either way.
  const numeric = '(' + NUM_RE + ')\\s*(' + MULT_RE + ')?';
  const amount = new RegExp(CURR_PREFIX_RE + '\\s*' + numeric +
    '|(?<![\\w.,])' + numeric + '\\s*(?:USD|INR|EUR|GBP)\\b', 'gi');
  // Ask for the seat-only rate if the quoted total includes other services.
  const bundled = ctx.text.split(/[!?\n]|\.(?!\d)/).some(clause =>
    /\b(?:support|onboarding|implementation|setup|platform fee|base fee)\b/i.test(clause) &&
    /\b(?:includ(?:e[ds]?|ing)|bundled)\b/i.test(
      clause.replace(/\b(?:not|never|doesn['’]t|isn['’]t)\s+(?:includ(?:e[ds]?|ing)|bundled)\b/gi, '')
    ));
  const rates = [];
  for (const match of ctx.text.matchAll(amount)) {
    const end = match.index + match[0].length;
    if (ctx.overlaps(match.index, end)) continue;
    const before = ctx.text.slice(Math.max(0, match.index - 65), match.index);
    const after = ctx.text.slice(end, end + 85);
    const units = after.match(/^(\s*(?:(?:\/|per\s+)\s*(?:seats?|users?|licenses?|mo|months?|yr|years?)\b|a\s+(?:month|year)\b|monthly\b|annually\b|yearly\b|each\b)){1,3}/i)?.[0] || '';
    const prefix = before.match(/(?:\b(?:annual(?:\s+(?:software\s+)?renewal)?|yearly|monthly(?:\s+(?:software\s+)?renewal)?|price|rate|cost|total|invoice|per[- ]seat|per[- ]user|per[- ]license|bill|of|is|at)\b[\s:=]*)+$/i)?.[0] || '';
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
    if (bundled && total && !perSeat) return;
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

export function extractSaasVendor(ctx) {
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
    new RegExp(leadingCount + '\\s*(?:(?:are|is)\\s+)?(?:weekly\\s+)?active\\b(?:\\s+(?:seats|users|engineers|people|licenses))?', 'i'),
    new RegExp('\\b(?:active\\s+(?:seats|users|licenses)|weekly\\s+active)\\s*(?:is|are|:|=)?\\s*' + count + '\\b', 'i'),
    new RegExp(leadingCount + '\\s*' + units + '\\s+(?:(?:is|are)\\s+)?(?:weekly\\s+)?active\\b', 'i'),
    new RegExp(leadingCount + '\\s*(?:people|users|engineers|devs|members|team\\s+members)\\s+(?:actually\\s+)?(?:use|log\\s+in|logged\\s+in)\\b', 'i'),
  ], { suffixGroup: 0 });
  ctx.extractNumber('seats', [
    new RegExp(leadingCount + '\\s*(?:(?:paid|total|contracted)\\s+)?(?:seats|licenses)\\b', 'i'),
    new RegExp('\\b(?:(?:contracted|paid)\\s+)?(?:seats|licenses)\\s*(?:is|are|:|=)\\s*' + count + '\\b', 'i'),
    new RegExp('\\bseats\\s+' + count + '\\b', 'i'),
  ], { suffixGroup: 0 });

  // Never turn an inactive count into a count of active users.
  ctx.extractNumber('inactive_seats', [
    new RegExp(leadingCount + '\\s*(?:' + units + '\\s+)?(?:(?:are|is)\\s+)?(?:inactive|unused|idle)\\b', 'i'),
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

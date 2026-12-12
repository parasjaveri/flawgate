// Compare short English passages. All results are review prompts, never approval.
export const LIMIT = 12000;
export const examples = {
  quote: ['Please quote ₹85,000 including installation and training.',
    'Total price ₹85,000. Installation is included. Training costs extra.'],
  delivery: ['We need the units delivered by Friday.', 'We will ship your units by Friday.'],
  travel: ['Book a nonstop flight to London for two people.', 'Two seats to London with a layover in Dubai.'],
};

const topics = {
  installation: /\b(?:install(?:ation|ing)?|on-site setup)\b/i,
  training: /\b(?:training|operator instruction)\b/i,
  shipping: /\b(?:freight|shipping|delivery charges?)\b/i,
  tax: /\b(?:tax(?:es)?|gst|vat)\b/i,
  support: /\b(?:support|maintenance)\b/i,
  warranty: /\bwarranty\b/i,
};
const positive = /\b(?:includ(?:e[sd]?|ing)|inclusive|covers?|free|complimentary|no (?:extra |additional )?(?:charge|cost)|at no cost|part of the price)\b/i;
const negative = /\b(?:exclud(?:e[sd]?|ing)|exclusive|(?:charged |billed |priced )?(?:extra|separately)|additional (?:charge|cost|fee)|for (?:a )?fee|at (?:an )?extra charge|(?:isn['’]t|not|never) (?:included|covered|free)|does(?:n['’]t| not) (?:include|cover)|plus|without)\b/i;
function polarity(part) {
  const text = part.replace(/\bno (?:extra |additional )?(?:charge|cost)\b/gi,'free');
  if (negative.test(text)) return 'extra';
  if (positive.test(text)) return 'included';
  return 'unspecified';
}
const sentence = /(?<=[.!?;])\s+|[\n\r]+/;
const clause = /(?<=[.!?;])\s+|[\n\r]+|,\s+|\s+\b(?:and|but|while|however)\b\s+/i;
function coverage(text, topic) {
  const values = new Set();
  for (const line of text.split(sentence)) {
    if (!topic.test(line)) continue;
    // Don't assign one item's exclusion to another in the same sentence.
    const parts = line.split(clause);
    const tags = parts.map(polarity);
    const stated = new Set(tags.filter(x => x !== 'unspecified'));
    for (let i=0;i<parts.length;i++) {
      if (!topic.test(parts[i])) continue;
      const tag = tags[i];
      if (tag !== 'unspecified') values.add(tag);
      else if (stated.size === 1 && !/\b(?:but|while|however)\b/i.test(line)
        && (/\b(?:includ(?:e[sd]?|ing)|exclud(?:e[sd]?|ing)|without|plus|covers?)\s+(?:the )?(?:install\w*|training|shipping|tax|gst|support|warranty|maintenance|freight)\b/i.test(parts[0]) ||
            /\b(?:are|both)\b/i.test(parts.at(-1)))) values.add([...stated][0]);
      else values.add('unspecified');
    }
  }
  return values.size === 0 ? 'absent' : values.size === 1 ? [...values][0] : 'unclear';
}

const arrive = /\b(?:deliver(?:ed|y)?|arriv(?:al|es?|ing|ed)|reach(?:es)?|receiv(?:e|ed)|in hand)\b/i;
const ship = /\b(?:dispatch(?:ed)?|ship(?:ped|s|ping)?|send|sent|despatch(?:ed)?)\b/i;
const weekdays = /\b(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?\b/gi;
const dates = /\b(?:\d{4}-\d\d-\d\d|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,?\s+\d{4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)\b/gi;
const money = /(?:[$₹£€]|\b(?:usd|inr|eur|gbp|rs\.?))\s*\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:lakh[s]?|crore[s]?|million|[km])\b)?/gi;
const quantities = /\b\d+(?:\.\d+)?(?:\s*(?:business |working |calendar )?(?:hours?|days?|weeks?|months?|years?|seats?|units?|licenses?|licences?|kg|mm|cm|µm|nm|pcs|pieces?|people|guests?)\b|\s*%)/gi;
const model = /\b[A-Za-z]{2,8}-\d{2,8}[A-Za-z]?\b/g;
const normalize = v=>v.toLowerCase()
  .replace(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/g,'$1')
  .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/g,'$1')
  .replace(/(\d)(st|nd|rd|th)\b/g,'$1')
  .replace(/[,\s]/g,'').replace(/^(?:rs\.?|inr)/,'₹')
  .replace(/^usd/,'$').replace(/^eur/,'€').replace(/^gbp/,'£');
const unique = (text, pattern) => [...new Set(text.match(pattern) || [])];
const nonstop = /\b(?:non[- ]?stop|no (?:layovers?|stops?|connections?)|without (?:a )?(?:layover|connection))\b/i;
const stop = /\b(?:layovers?|connections?|via|connecting|one stop|1 stop|stopover)\b/i;
const isConnection = text => stop.test(text.replace(/\b(?:no|without)(?: a| any)? (?:connections?|layovers?|stops?)\b/gi,''));
const uncertain = /\b(?:not possible|not (?:a |yet )?(?:available|guaranteed|confirmed|nonstop|deliver\w*)|cannot|unable|can['’]t|couldn['’]t|no longer|won['’]t|subject to|tentative(?:ly)?|estimated?|expected|hopefully|aim to|might)\b/i;
const byDate = text => [...unique(text, weekdays), ...unique(text, dates)];
const label = { extra:'Not included', included:'Included', absent:'No mention', unspecified:'Terms unclear', unclear:'Mixed terms' };

// Bind values to their subject before comparing the set of tokens. Skip
// ambiguous clauses. Swapping two line items preserves both totals.
const subjects = {
  ...topics,
  delivery:arrive,
  dispatch:ship,
  payment:/\b(?:payment|net|payable|balance)\b/i,
  deposit:/\b(?:deposit|advance)\b/i,
};
const tokens = [['Amount',money],['Day',weekdays],['Date',dates],['Quantity or term',quantities],['Reference',model]];
const titleCase = s=>s[0].toUpperCase()+s.slice(1);
function associations(text) {
  const rows = new Map();
  for (const part of text.split(clause)) {
    const names = Object.keys(subjects).filter(name=>subjects[name].test(part));
    if (names.length !== 1) continue;
    for (const [type, pattern] of tokens) {
      const matches = unique(part,pattern);
      if (matches.length !== 1) continue;
      const key = names[0]+'|'+type;
      rows.set(key,rows.has(key) ? null : matches[0]);
    }
  }
  return rows;
}

export function review(request, reply='', phrase='') {
  request = request.trim();
  reply = reply.trim();
  if (!request) throw new Error('Add the original request first.');
  if (Math.max(request.length,reply.length) > LIMIT) throw new Error('Use a shorter excerpt. Each field accepts up to 12,000 characters.');
  const items = [];
  const add = (title,from,to,question) => items.push({title,from,to,question});
  const arrival = arrive.test(request);
  const datesWanted = byDate(request.split(clause).find(line=>arrive.test(line)) || request);
  const deadline = datesWanted[0];
  if (!reply) {
    if (arrival) add('Check when it arrives',deadline || 'Delivery requested','',
      'Can you confirm the arrival date, including transit time?');
    if (nonstop.test(request)) add('Check the actual route','Nonstop requested','',
      'Can you confirm there are no stops, including stops without a plane change?');
    if (/\b(?:quote|quotation|price|total|cost|proposal|estimate)\b/i.test(request)) {
      const requested = Object.entries(topics).filter(([,pattern])=>pattern.test(request)).map(([name])=>name);
      add('Make the total explicit',requested.join(', ') || 'Price requested','',
        requested.length ? 'Which of these are included in the price, and what costs extra? ('+requested.join(', ')+')' :
          'What is the final amount payable, including any taxes, delivery and setup fees?');
    }
    if (/\b(?:attach(?:ed|ment)?|enclos(?:ed|ure))\b/i.test(request))
      add('Check the file','Attachment mentioned','','Does the outgoing message contain the correct file, and can the recipient open it?');
    return {items, compared:false};
  }

  // Only the user can choose verbatim wording. Treat it as a literal, never a pattern.
  if (phrase && request.includes(phrase) && !reply.includes(phrase)) {
    add('Selected wording missing',phrase,'No exact match',
      'Should the reply retain the exact wording “'+phrase+'”?');
  }
  const lines = reply.split(clause);
  const arrivalLines = lines.filter(line=>arrive.test(line));
  const denied = arrivalLines.some(line=>uncertain.test(line));
  const dispatchOnly = ship.test(reply) && !arrivalLines.length;
  if (arrival && (denied || dispatchOnly || (deadline && !arrivalLines.length && byDate(reply).length))) {
    add('Arrival date unconfirmed',deadline ? 'Arrival by '+deadline : 'Arrival requested',
      denied ? 'Timing qualified' : dispatchOnly ? 'Dispatch mentioned' : 'Arrival unclear',
      deadline ? 'Can you confirm delivery by '+deadline+', including transit time?' : 'When will the order arrive?');
  }
  if (nonstop.test(request) && (!nonstop.test(reply) || isConnection(reply) ||
      lines.some(line=>nonstop.test(line) && uncertain.test(line)))) {
    add('Check the stopover','Nonstop requested',isConnection(reply) ? 'Possible stop' : 'Nonstop unconfirmed',
      'Can you confirm a nonstop itinerary with no intermediate stops?');
  }
  if (/\bresolution\b/i.test(request) && /\baccuracy\b/i.test(reply) && !/\bresolution\b/i.test(reply)) {
    add('Accuracy and resolution differ','Resolution requested','Accuracy stated',
      'What is the measurement resolution in the requested units, and which specification confirms it?');
  }
  if (/\b(?:immediately|directly|right) after (?:the )?hero\b/i.test(request)
    && /\b(?:gallery|photos?|images?)\b/i.test(request)
    && !/\b(?:immediately|directly|right) after (?:the )?hero\b/i.test(reply)) {
    add('Placement unconfirmed','Immediately after hero','Exact position unclear',
      'Is the full gallery the next visible section after the hero on all requested screens?');
  }

  const expectedValues = associations(request);
  const actualValues = associations(reply);
  const hasPrice = unique(request,money).length>0;
  const handled = new Set();
  const bound = new Set();
  for (const [key,from] of expectedValues) {
    const to = actualValues.get(key);
    if (!from || !to || normalize(from)===normalize(to)) continue;
    const [name,kind] = key.split('|');
    const subject = kind==='Quantity or term' ? 'term' : kind.toLowerCase();
    add(titleCase(name)+' '+subject+' differs',from,to,
      'For '+name+', the request says “'+from+'” and the reply says “'+to+'”. Which applies?');
    handled.add(name);
    bound.add(normalize(from));
  }
  for (const [name,pattern] of Object.entries(topics)) {
    if (handled.has(name)) continue;
    if (!pattern.test(request)) {
      if (hasPrice && coverage(reply,pattern)==='extra') {
        add(titleCase(name)+' may cost extra','Price given','Possible extra',
          'What is the final amount including '+name+'?');
      }
      continue;
    }
    const expected = coverage(request,pattern);
    const found = coverage(reply,pattern);
    if (expected===found && ['included','extra'].includes(found)) continue;
    if (found==='absent' && expected==='unspecified' && !hasPrice) {
      add(titleCase(name)+' is missing','Mentioned','No mention','Can you confirm the arrangements for '+name+'?');
      continue;
    }
    if (expected==='unspecified' && ['included','extra'].includes(found)) continue;
    const title = titleCase(name);
    if (expected==='unspecified' && found==='unspecified') continue;
    if (expected==='included' && found==='unspecified' && name==='warranty' &&
        /\bwarranty\b/i.test(reply) && unique(reply,quantities).length) {
      add('Warranty scope unclear','Included','Term mentioned','Is the stated warranty included in the total price?');
      continue;
    }
    add(title+(found==='absent' ? ' is missing' : expected==='included' && found==='extra' ?
      ' may cost extra' : ' needs clarification'),label[expected],label[found],
      'Is '+name+' included in the quoted price? If it costs extra, how much?');
  }
  for (const [kind,pattern] of tokens) {
    const wanted = unique(request,pattern);
    const actual = unique(reply,pattern);
    const keys = new Set(actual.map(normalize));
    const missing = wanted.filter(v=>!keys.has(normalize(v)) && !bound.has(normalize(v)));
    if (!missing.length) continue;
    const from = missing.slice(0,3).join(', ');
    const different = actual.length === 1 && wanted.length === 1;
    add(kind+(different ? ' differs' : ' to confirm'),from,different ? actual[0] : 'No exact match',
      different ? 'The request says “'+from+'” and the reply says “'+actual[0]+'”. Which applies?' :
      'Can you confirm whether “'+from+'” still applies?');
  }
  if (/\b(?:attach(?:ed|ment)?|enclos(?:ed|ure))\b/i.test(reply)) {
    add('Check the attachment','','',
      'Is the right file attached, and can the recipient open it?');
  }
  return {items,compared:true};
}

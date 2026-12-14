// Local comparison of explicit English terms. These patterns identify differences
// in the two passages. They cannot confirm that an action took place.
export const amounts = /(?:[$₹£€]|\b(?:usd|inr|eur|gbp|rs\.?))\s*\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:lakhs?|crores?|million|[km])\b)?/gi;
export const clocks = /\b(?:(?:0?[1-9]|1[0-2])(?::[0-5]\d)?\s*[ap]\.?m\b\.?|(?:[01]?\d|2[0-3]):[0-5]\d\b|noon\b|midnight\b)/gi;
const duration = /^(\d{1,20})(?:\.(\d{1,10}))?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)$/i;
const currency = /^(?:[$₹£€]|usd|inr|eur|gbp|rs\.?)/i;

// Decimal strings avoid rounding adjacent prices together. Do not equate
// calendar, working or business days with fixed elapsed hours.
export function comparable(value) {
  const v = value.toLowerCase().trim();
  if (currency.test(v)) {
    return v.replace(/[,\s]/g,'').replace(/^(?:rs\.?|inr)/,'₹').replace(/^usd/,'$')
      .replace(/^eur/,'€').replace(/^gbp/,'£')
      .replace(/\.(\d+)/,(_,fraction)=>fraction.replace(/0+$/,'') ? '.'+fraction.replace(/0+$/,'') : '');
  }
  const d = v.match(duration);
  if (d) {
    const factor = {h:3600n,m:60n,s:1n}[d[3][0]];
    const frac = d[2] || '';
    return 'seconds:'+String(BigInt(d[1]+frac)*factor*10n**BigInt(10-frac.length));
  }
  if (v==='noon') return 'clock:720';
  if (v==='midnight') return 'clock:0';
  const time = v.match(/^(\d\d?)(?::(\d\d))?\s*([ap])?\.?m?\.?$/);
  if (time && (time[2] || time[3])) {
    const hour = time[3] ? Number(time[1])%12+(time[3]==='p'?12:0) : Number(time[1]);
    return 'clock:'+(hour*60+Number(time[2]||0));
  }
  return v.replace(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/g,'$1')
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/g,'$1')
    .replace(/(\d)(st|nd|rd|th)\b/g,'$1').replace(/[,\s]/g,'');
}

const frequency = /\b(?:annually|annual|yearly|monthly|quarterly|weekly|daily|hourly|one[- ]time|once)\b|(?:\/|\bper\s+|\beach\s+|\ba\s+|\ban\s+|\bevery\s+)\s*(?:years?|yr|annum|months?|mo|mth|quarters?|qtr|weeks?|wk|days?|hours?|hr)\b/i;
function period(raw) {
  if (!raw) return '';
  if (/ann|year|yr/i.test(raw)) return 'year';
  if (/mo|mth/i.test(raw)) return 'month';
  if (/quar|qtr/i.test(raw)) return 'quarter';
  if (/week|wk/i.test(raw)) return 'week';
  if (/daily|day/i.test(raw)) return 'day';
  if (/hour|hr/i.test(raw)) return 'hour';
  return 'one-time';
}
function priceTerms(part,map) {
  const matches = [...part.matchAll(amounts)];
  for (const [i,m] of matches.entries()) {
    const before = i ? '' : part.slice(Math.max(0,m.index-52),m.index);
    const after = part.slice(m.index+m[0].length,matches[i+1]?.index).slice(0,56);
    const right = after.match(frequency);
    const left = before.match(frequency);
    const term = right && !/\b(?:then|instead|versus|vs|or)\b/i.test(after.slice(0,right.index)) ?
      right[0] : left?.[0];
    const rate = period(term);
    const key = comparable(m[0]);
    const entry = {value:m[0],rate,label:m[0]+(rate ? rate==='one-time'?' once':' per '+rate : '')};
    if (!map.has(key)) map.set(key,[]);
    map.get(key).push(entry);
  }
}

const boundaryPatterns = [
  [/\b(?:no later than|not later than|on or before|by)\s*$/i,'by'],
  [/\b(?:no earlier than|not before|on or after)\s*$/i,'on or after'],
  [/\b(?:before|earlier than|prior to)\s*$/i,'before'],
  [/\b(?:after|later than|following)\s*$/i,'after'],
  [/\b(?:on|at)\s*$/i,'on'],
];
function boundaries(part,patterns,map) {
  for (const pattern of patterns) {
    for (const match of part.matchAll(pattern)) {
      const left = part.slice(Math.max(0,match.index-42),match.index);
      const bound = boundaryPatterns.find(([re])=>re.test(left));
      if (!bound) continue;
      const key = comparable(match[0]);
      if (!map.has(key)) map.set(key,new Map());
      map.get(key).set(bound[1],left.match(bound[0])[0]+match[0]);
    }
  }
}

const role = /\b(supplier|seller|vendor|manufacturer|buyer|purchaser|customer|client|recipient)\b/i;
function freightPayer(part) {
  if (!/\b(?:freight|shipping|delivery (?:fees?|charges?|costs?)|transport costs?)\b/i.test(part)) return;
  const actor = part.match(role);
  if (!actor || role.test(part.slice(actor.index+actor[0].length))) return;
  if (/\b(?:not|never|no|doesn['’]t|won['’]t)\b/i.test(part)) return;
  const tail = part.slice(actor.index+actor[0].length);
  const head = part.slice(0,actor.index);
  if (!/^\s+(?:(?:must|will|shall|to|should|is to) )?(?:pays?|bears?|covers?|is responsible for|absorbs?)\b/i.test(tail)
    && !/\b(?:(?:paid|borne|covered) by|charged to|responsibility of|payable by)\s+(?:the )?$/i.test(head)) return;
  return {role:/supplier|seller|vendor|manufacturer/i.test(actor[0]) ? 'seller' : /recipient/i.test(actor[0])?'recipient':'buyer',word:actor[0]};
}

const actions = [
  {verb:'send',name:'Sending',words:/\b(?:send|sent|sending|emailed|forwarded)\b/i,done:/\b(?:sent|emailed|forwarded)\b/i},
  {verb:'publish',name:'Publishing',words:/\b(?:publish(?:ed|ing)?|posted|post)\b/i,done:/\b(?:published|posted)\b/i},
  {verb:'submit',name:'Submission',words:/\bsubmit(?:ted|ting)?\b/i,done:/\bsubmitted\b/i},
];
const prohibition = /\b(?:do not|don['’]t|never|must not|mustn['’]t|please avoid|avoid|not to|no)\s+(?:ever\s+)?$/i;
function restricted(text,a) {
  for (const m of text.matchAll(new RegExp(a.words.source,'gi'))) {
    if (prohibition.test(text.slice(Math.max(0,m.index-35),m.index))) return true;
  }
  return a.verb==='send' && /\b(?:draft only|only draft|draft [^.!?\n]{0,38}email only)\b/i.test(text);
}
function claimed(part,a) {
  const word = part.match(a.words);
  if (!word || /\?|\b(?:if|unless|whether|before approval|after (?:your )?approval|once approved|once you approve|awaiting|for you to|nothing|unsent)\b/i.test(part)) return;
  const before = part.slice(0,word.index);
  if (/\b(?:not|no|never|cannot|unconfirmed|\w+n['’]t|without|avoid|don['’]t|to be|ready to|could|might|would)\b/i.test(before)) return;
  if (a.done.test(word[0])) return 'claimed';
  if (/\b(?:will|going to|about to|am|are|we['’]ll|i['’]ll)\s+(?:now\s+)?$/i.test(before)) return 'planned';
}

function parse(text,split,patterns) {
  const rates=new Map(), limits=new Map(), payers=new Map();
  const parts=text.split(split);
  for (const part of parts) {
    priceTerms(part,rates);
    boundaries(part,patterns,limits);
    const payer=freightPayer(part);
    if (payer) payers.set(payer.role,payer.word);
  }
  return {rates,limits,payers,parts};
}

// The evidence list drives the panel's feedback. Never claim a whole
// document, price calculation or physical action was verified.
export function compareCommitments(request,reply,split,patterns,add,checked) {
  const a=parse(request,split,patterns);
  const b=parse(reply,split,patterns);
  for (const action of actions) {
    if (!restricted(request,action)) continue;
    checked.add('action restrictions');
    const claim=b.parts.map(part=>claimed(part,action)).find(Boolean);
    if (!claim) continue;
    add(action.name+' conflicts with instructions','Do not '+action.verb,claim==='planned'?'Action proposed':'Action reported',
      claim==='planned'?'The request forbids this action. Can you keep it pending until explicitly authorized?':
      'The reply reports an action the request forbids. Can you verify what actually happened before taking any further action?');
  }
  for (const [key,expected] of a.rates) {
    const actual=b.rates.get(key);
    if (!actual) continue;
    for (const from of expected) {
      if (!from.rate) continue;
      checked.add('billing period');
      if (actual.some(to=>to.rate===from.rate)) continue;
      const to=actual.length===1 ? actual[0] : null;
      add(to?.rate?'Billing period differs':'Billing period unclear',from.label,to?.label || 'Multiple prices',
        to?.rate ? 'The request says “'+from.label+'” and the reply says “'+to.label+'”. Which billing period applies?' :
          'Can you confirm the billing period for '+from.value+'? The request says “'+from.label+'”.');
      break;
    }
  }
  for (const [key,expected] of a.limits) {
    const actual=b.limits.get(key);
    if (!actual || expected.size!==1 || actual.size!==1) continue;
    checked.add('deadline wording');
    const [[direction,from]] = expected;
    const [[other,to]] = actual;
    // On Friday satisfies "by Friday". An earlier/later boundary does not.
    if (direction===other || (other==='on' && ['by','on or after'].includes(direction))) continue;
    add('Deadline wording changed',from,to,'The request says “'+from+'” and the reply says “'+to+'”. Can you confirm the deadline?');
  }
  if (a.payers.size===1 && b.payers.size===1) {
    checked.add('freight payer');
    const [[source,from]]=a.payers;
    const [[target,to]]=b.payers;
    if (source!==target) add('Freight payer changed',from,to,'Who pays the freight, the '+from+' or the '+to+'?');
  }
}

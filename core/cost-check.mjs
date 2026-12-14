// Compare quoted amounts in minor units. Never infer months from event counts.
const currencies = { '$':'USD','£':'GBP','€':'EUR','₹':'INR' };
const words = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
const count = '(?:[1-9]\\d{0,3}|'+words.slice(1).join('|')+')';
const number = value => Number(value) || words.indexOf(value);
const unit = '(?:events?|uses?|days?|visits?|shows?|sessions?|trips?|bookings?|jobs?|weekends?|occasions?|times?)';
const money = /([$£€₹]|USD\b|GBP\b|EUR\b|INR\b)\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?!\w|[.,]\d)/gi;
const minor = n => Number(n)/100;
const show = n => String(minor(n));
const rent = /\b(?:hir(?:e|ing)|rent(?:ing|al|als)?)\b/i;
const buy = /\b(?:buy(?:ing)?|purchas(?:e|ing)|own(?:ing)?|bought|purchase price)\b/i;
const storage = /\b(?:stor(?:age|ing)|maintenance|upkeep|insurance|service|servicing)\b/i;
const charges = /\b(?:delivery|shipping|installation|setup|transport|freight|one[- ]off|one[- ]time)\b/i;
const uncertain = {kind:'comparison',status:'incomplete',
  guidance:'Separate use count from the number of paid months. Check the same period, one-time fees and recurring charges before giving a net saving. Identify the missing or ambiguous term.'};

export function costCandidate(text) {
  return /[$£€₹]|\b(?:USD|GBP|EUR|INR)\b/i.test(text) &&
    ((rent.test(text)&&buy.test(text)) || (/\b(?:seats?|licenses?)\b/i.test(text)&&/\bactive\b/i.test(text)));
}

function seatShare(text,amounts){
  if(amounts.length!==1 || /\b(?:bundled|includes?|including|support|onboarding|fees?|tickets?|stadium|theatre|theater|flight|train|per|months?|years?|monthly|annually|annual|yearly|weekly|price tiers?|discounts?)\b/i.test(text))return;
  const a=amounts[0];
  const capacity=/^\s*(?:total\s+)?for\s+(\d{1,6})\s+(?:seats|licenses)\b/i.exec(a.after);
  const usage=[...text.matchAll(/(?<![-\d.,])(\d{1,6})\s+(?:(?:are|is)\s+)?active\b/gi)];
  if(!capacity||usage.length!==1||/\b(?:another|additional|extra|trial|remaining|plus|about|around|approximately|roughly|to|between)\b/i.test(text)||[...text.matchAll(/\b\d+\s+(?:seats|licenses)\b/g)].length!==1||!/\b(?:unused|idle|inactive|waste|unutili[sz]ed)\b/i.test(text))return;
  const seats=Number(capacity[1]), active=Number(usage[0][1]);
  if(!seats||active>seats)return;
  const unused=seats-active;
  const value=(a.cents*BigInt(unused)+BigInt(Math.floor(seats/2)))/BigInt(seats);
  const pct=Math.round(10000*unused/seats)/100;
  return {kind:'seat-share',status:'calculated',currency:a.currency,seats,active,unused,percent:pct,
    unusedAmount:minor(value),period:'quoted amount',
    guidance:'Equal-price estimate: '+seats+' − '+active+' = '+unused+' unused seats ('+pct+'%). '+
      a.currency+' '+show(a.cents)+' × '+unused+'/'+seats+' = '+a.currency+' '+show(value)+' of the quoted total. Use the quoted period only. Actual savings depend on the contract.'};
}

export function checkCosts(raw) {
  if(typeof raw!=='string'||raw.length>4000||!costCandidate(raw))return;
  const text=raw.toLowerCase().replace(/\s+/g,' ');
  if(/\b(?:translate|proofread|spellcheck|regex|fiction|poem|screenplay)\b/.test(text))return;
  const amounts=[];
  for(const m of text.matchAll(money)){
    const before=text.slice(0,m.index),after=text.slice(m.index+m[0].length);
    if(/[-−]\s*$/.test(before)||/^\s*(?:-|to\b|k\b|million\b|lakh\b|crore\b|thousand\b|%)/.test(after))return;
    const cents=BigInt(m[2].replaceAll(',',''))*100n+BigInt((m[3]||'').padEnd(2,'0'));
    if(cents>100000000000n)return;
    amounts.push({currency:currencies[m[1]]||m[1].toUpperCase(),cents,before,after,pos:m.index});
  }
  if(!amounts.length||amounts.length!==(text.match(/[$£€₹]|\b(?:usd|gbp|eur|inr)\b/g)||[]).length)return;
  if(!rent.test(text)||!buy.test(text))return seatShare(text,amounts);
  if(amounts.length<2||!storage.test(text))return;
  if(new Set(amounts.map(a=>a.currency)).size!==1||/%|\b(?:resale|tax|vat|deposit|refundable|discount|second year|minimum|increases?|interest|offset|excluding|except|waived|free|from|between|for only|per year|every month for|each year|per chair|per item|monthly rental|at least|up to|about|roughly|approximately|around|maybe|sometimes|variable|no storage|without storage|rebate|not|instead)\b/.test(text))return uncertain;
  const uses=[...text.matchAll(new RegExp('\\b('+count+')\\s+('+unit+')\\b','g'))];
  if(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:-|–|or|to)\s*(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:events?|uses?|months?|years?|sessions?)\b/.test(text)||uses.length!==1||/[-−.,\d]$/.test(text.slice(0,uses[0].index)))return uncertain;
  const n=number(uses[0][1]);
  const dates=[...text.matchAll(new RegExp('\\b('+count+')\\s+(months?|years?)\\b','g'))];
  const periods=dates.map(d=>number(d[1])*(d[2].startsWith('year')?12:1));
  const annual=/\b(?:this year|first year|the year|a full year|one full year|annual comparison|over a year|next year)\b/.test(text);
  if((annual&&periods.length===1&&periods[0]!==12)||periods.length>1||dates.some(d=>/[-−.,\d]$/.test(text.slice(0,d.index)))||(/\b(?:weeks?|quarter|annually|yearly)\b/.test(text)))return uncertain;
  const months=periods[0]??(annual?12:0);
  if(!months||months>120||!n)return uncertain;
  let hire,base,monthly,extras=0n,last=0,side,claimed=false;
  for(const a of amounts){
    const prefix=text.slice(last,a.pos);
    last=text.length-a.after.length;
    const suffix=a.after.split(/[$£€₹.!?,;]|\b(?:usd|gbp|eur|inr)\b/)[0].slice(0,55);
    if(/\b(?:saves?|saving(?:s)?|cheaper|less)\b(?:\s+us|\s+me|\s+of|\s+about)?\s*$/.test(prefix)||
        /^\s*(?:saving(?:s)?|cheaper|less)\b/.test(suffix)){
      if(claimed)return uncertain;
      claimed=true;continue;
    }
    if(rent.test(prefix)&&buy.test(prefix))side=prefix.search(rent)>prefix.search(buy)?'hire':'buy';
    else if(rent.test(prefix))side='hire';
    else if(buy.test(prefix))side='buy';
    const perUse=new RegExp('^\\s*(?:per\\s+|a\\s+|an\\s+|each\\s+|/\\s*)('+unit+')\\b').exec(suffix);
    const perMonth=/^\s*(?:a month|per month|monthly|\/\s*(?:mo|month))\b/.test(suffix)||/\bmonthly\s+(?:storage|maintenance|upkeep|insurance)\b/.test(prefix);
    if(/^\s*(?:pp\b|apiece\b|each\b|per\s+(?:person|unit|seat|chair)\b)/.test(suffix))return uncertain;
    if(perUse){
      const normalize=v=>v.replace(/s$/,'');
      if(hire!=null||side!=='hire'||perMonth||normalize(uses[0][2])!==normalize(perUse[1])&&!/^(?:uses?|times?|occasions?)$/.test(uses[0][2]))return uncertain;
      hire=a.cents;
    }else if(perMonth){
      if(monthly!=null||side!=='buy'||!(storage.test(prefix)||storage.test(suffix)))return uncertain;
      monthly=a.cents;
    }else if(side==='buy'&&base==null&&buy.test(prefix)&&!storage.test(prefix)){
      if(/^\s*(?:\/|per\b|each\b|a year)/.test(suffix))return uncertain;
      base=a.cents;
    }else if(side==='buy'&&base!=null&&(charges.test(prefix)||charges.test(suffix))&&!/^\s*(?:\/|per\b|each\b)/.test(suffix)){
      extras+=a.cents;
    }else return uncertain;
  }
  if([hire,base,monthly].some(x=>x==null))return uncertain;
  const currency=amounts[0].currency;
  const hired=hire*BigInt(n),recurring=monthly*BigInt(months),owned=base+extras+recurring;
  const winner=owned>hired?'hire':owned<hired?'buy':'tie';
  const gap=owned>hired?owned-hired:hired-owned;
  return {kind:'comparison',status:'calculated',currency,uses:n,months,hirePerUse:minor(hire),
    purchase:minor(base),oneTimeFees:minor(extras),monthly:minor(monthly),recurring:minor(recurring),
    hireTotal:minor(hired),buyTotal:minor(owned),difference:minor(gap),cheaper:winner,
    guidance:'Checked costs ('+currency+'), assuming '+months+' paid months. Hire '+n+' × '+show(hire)+' = '+show(hired)+
      '. Recurring '+months+' × '+show(monthly)+' = '+show(recurring)+'. Buy '+show(base)+' + '+show(extras)+' + '+show(recurring)+
      ' = '+show(owned)+'. '+(winner==='tie'?'Equal cost.':(winner==='hire'?'Hiring':'Buying')+' costs '+show(gap)+' less.')+
      ' Use these totals in the requested format. Do not count uses as months or treat claimed savings as an input.'};
}

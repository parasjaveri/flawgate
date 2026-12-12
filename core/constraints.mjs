// Typed, bounded interpretations. Never treat a guess as authority to change a baseline.
const topics = {
  document: /\b(?:docx|documents?|proposals?|letters?|agreements?|contracts?|clauses?|terms|obligations?|footnotes?|payment|net \d+|deadlines?|warrant(?:y|ies))\b/i,
  sheet: /\b(?:xlsx|workbooks?|spreadsheets?|sheets?|cells?|formulas?|worksheets?|calculated columns?|totals?)\b/i,
  api: /\b(?:openapi|apis?|endpoints?|schemas?|response codes?|status codes?|http [1-5]\d\d|http responses?|request bod(?:y|ies)|routes? in the service)\b/i,
};
const preserve = /\b(?:retain|preserve|keep|protect|maintain|intact|unchanged|must remain|must stay|must return|must respond|do not (?:remove|change|alter|drop|replace)|don['’]t (?:remove|change|alter|drop|replace)|without (?:changing|losing|removing|breaking|altering))\b/i;
const edit = /\b(?:fix|improve|retain|update|change|replace|drop|remove|delete|rewrite|simplify|reformat|polish|shorten|trim|condense|edit|clean up|revise|migrate|refactor|refresh|rename|rework|restyle|modify|adjust|reorganize|redesign|restore|format|convert|revamp|make|add|switch|move|set|turn|export|publish|ship|use|allow|save)\b/i;
export const descriptions = {
  document:'Check obligations and exceptions in the document, including its headers and footers.',
  sheet:'Check original formulas and the inputs feeding their results, including other worksheets.',
  api:'Check operations and response contracts, including shared definitions used by other endpoints.',
};

export function changeIntent(raw) {
  if (typeof raw !== 'string' || raw.length>4000) return null;
  const s=raw.trim();
  if (/^(?:give (?:me )?an example|what if|why|explain|what|define|describe|how|summari[sz]e|translate|imagine|suppose|for example|should|would it|if)\b/i.test(s) ||
    /\b(?:another|different|unrelated|separate|other)\s+(?:project|client|repository|file|document|proposal|workbook|api)\b/i.test(s) ||
    (!edit.test(s) && !preserve.test(s))) return null;
  const kinds=Object.keys(topics).filter(k=>topics[k].test(s));
  if (!kinds.length) return null;
  const captured=[], conflicts=[];
  for (const sentence of s.split(/[.;\n]|\b(?:but|however)\b/i)) {
    const matches=kinds.filter(k=>topics[k].test(sentence));
    const targets=matches.length?matches:kinds.length===1?kinds:[];
    if (preserve.test(sentence) && !/\?|\b(?:example|suppose|hypothetical)\b/i.test(s) && !/\b(?:(?:do not|don['’]t|never|no need to) (?:keep|retain|preserve|maintain)|no longer|instead of)\b/i.test(sentence))
      captured.push(...targets);
    const action=sentence.replace(/\b(?:do not|don['’]t|never|must not) (?:change|alter|replace|drop|remove|delete)\b/gi,'');
    if (/\b(?:drop|remove|delete|abolish|replace|relax|override|waive|abandon|no longer|instead|hard[- ]?code|flatten|break compatibility|allow breaking|static values|values only|optional|rename (?:the )?(?:field|endpoint)|change (?:the )?(?:formula|deadline|payment|status|schema)|convert (?:the )?formulas? (?:to|into) values|switch (?:to|from)|do not (?:keep|preserve))\b/i.test(action))
      conflicts.push(...targets);
  }
  const days=typedRules(s).find(r=>r.id==='payment')?.days;
  return {kinds,captured:[...new Set(captured)],conflicts:[...new Set(conflicts)],days};
}

export function typedRules(s) {
  const result=[];
  // Only capture positive, specific facts. Never interpret "do not keep" as "keep".
  if (/\b(?:don't|do not|never|avoid|no longer|not|except|instead of|example|imagine|hypothetical)\b|\?/i.test(s)) return result;
  const days=s.match(/\b(?:payment|payable|pay|net|payment due)\b[^\d.;]{0,30}\b(\d{1,3})[- ](?:calendar )?days?\b/i)
    || s.match(/\bnet\s+(\d{1,3})(?=[.!?,]|$)/i);
  if (days && !/\b(?:hours?|business days?|working days?|months?|years?|weeks?|how many|what if|for example|another|separate)\b|\?/i.test(s))
    result.push({id:'payment',days:+days[1],check:'Verify payment timing in calendar days against the agreed terms.'});
  const code=s.match(/\b(?:http|status(?: code)?|return[s]?|respond[s]? with)\s+([1-5]\d\d)\b/i);
  if (code && topics.api.test(s) && (preserve.test(s) || /\b(?:must|shall)\b/i.test(s)))
    result.push({id:'response',statusCode:+code[1],check:'Check the required HTTP status on the specified operation.'});
  if (preserve.test(s) && /\bformulas?\b/i.test(s) && !/\b(?:change|replace|remove|drop|convert|delete)\b/i.test(s))
    result.push({id:'formulas',formulasPreserved:true,check:descriptions.sheet});
  return result;
}

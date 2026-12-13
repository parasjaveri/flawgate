import { saasSignals } from './cues.mjs';

// Infer the requested work separately from nouns that happen to match a calculator.
// Stateless, deterministic hints. A named pack, supplied numbers and crises take priority.
const INTERVIEW = /\bask\s+me\s+(?:(?:only|just|the|first)\s+)*(?:(one|two|three|four|[1-4]|a)\s+)?(?:\w+\s+){0,2}questions?\b/i;
const SOURCE = /\b(?:attached|uploaded|enclosed|attachment)\b|\b(?:summari[sz]e|review|analy[sz]e|extract|read|translate|rewrite|debug)\b[^?.!\n]{0,60}\b(?:my|this|the|our|following)\b[^?.!\n]{0,60}\b(?:circular|report|contract|email|document|file|transcript|notes|logs?|trace|pdf|spreadsheet|screenshot|article|code|text|attachment)\b/i;
const DOCUMENT_QUESTION = /\b(?:what does|where in|according to|based on|does)\s+(?:my|our|this|the)\b[^?.!\n]{0,45}\b(?:agreement|contract|lease|policy|report|document|notice|email|circular)\b/i;
const EMPTY_DRAFT = /^(?:please\s+)?(?:draft|write|compose)\s+(?:me\s+)?(?:an?\s+)?(?:email|message|reply|letter|proposal|memo)[.?!\s]*$/i;
const OPEN_PURCHASE = /^(?:(?:help me|i want to)\s+(?:choose|pick|buy)\s+(?:(?:an?|new|the)\s+){0,2}[\w-]+|(?:which|what)\s+[\w-]+\s+should i (?:buy|get|pick))[.?!\s]*$/i;
const DEFINITION = /^(?:(?:can|could|would) you\s+)?(?:define|explain|what (?:is|are|does))\b/i;
const SUPPLIED = /(?:[:\n]\s*\S|https?:\/\/|[“"‘][^”"’\n]+[”"’]|'[^'\n]{4,}'|[{}])/;
const OUTPUT = /\b(?:headlines?|taglines?|slogans?|captions?|comeback|reply|whatsapp|checklist|json|csv|bullets?|sentences?|no intro|no explanation|nothing else|just the|what (?:do|should|can) i (?:say|ask|text|send|write)|(?:write|draft|compose|send)\b[^.!?\n]{0,50}\b(?:email|message|text|update|questions?|prompt)|(?:give|show|list) me\b[^.!?\n]{0,50}\bquestions?|(?:convert|turn|format)\b[^.!?\n]{0,50}\b(?:into|table)|summari[sz]e|rewrite|translate)\b/i;
const PERSONAL_CHOICE = /\b(?:choose|pick|choosing|decid(?:e|ing)|which)\b/i;
const HOUSING = /\b(?:flats?|houses?|apartments?|homes?|neighbou?rhoods?|commute)\b/i;
const WORK_TERMS = /\b(?:hybrid|remote|relocation|office|work from home|in writing|notice period|(?:start|joining) date|non[- ]?compete)\b/i;
const PAY = /\b(?:salary|compensation|ctc|vesting|equity|options|stock|bonus|pay cut|esop)\b/i;
const DEAL = /\b(?:seats?|licen[cs]es?|active users?|price|pricing|calculate|costs?|quote|evaluate|audit|how much)\b/i;

export function inspectIntent(text) {
  const interview = INTERVIEW.exec(text);
  // A reply deadline or a software rewrite can be context for a decision.
  const output = OUTPUT.test(text.replace(/\b(?:need|want|expect|await|awaiting|waiting for) (?:a |my |our )?reply\b/gi,'')
    .replace(/\bshould (?:we|i) rewrite (?:the |our |my )?(?:web ?site|app|backend|software|system)\b/gi,''));
  const definition = DEFINITION.test(text) && !/\b(?:my|our|i|we|this|these|quote|calculate|compare|worth|afford)\b/i.test(text);
  let followUp = null;
  if (interview && !/\b(?:don['’]?t|do not|never)\s+ask me\b/i.test(text)) {
    const count = interview[1] || (/questions\b/i.test(interview[0]) ? 'a few' : 'one');
    const request = /^(one|1|a)$/i.test(count) ? 'one focused question' : count + ' focused questions';
    followUp = { id: 'interview', question: 'Ask ' + request + ' as requested. Respect the requested order and count. No advice yet.' };
  } else if ((SOURCE.test(text) || DOCUMENT_QUESTION.test(text)) && !SUPPLIED.test(text) && text.length < 350 &&
      !/\b(?:draft|write|compose|template|example|sample|fictional)\b/i.test(text)) {
    followUp = { id: 'source', question: 'Check whether the referenced material is available. If missing, ask only for it or the relevant excerpt. Never infer its contents. If available, use it now.' };
  } else if (EMPTY_DRAFT.test(text)) {
    followUp = { id: 'draft', question: 'Ask who will read it and what they should understand or do.' };
  } else if (!output && OPEN_PURCHASE.test(text)) {
    followUp = { id: 'choice', question: 'Ask about the main use and the most important constraint. Do not assume a budget, country or currency.' };
  } else if (!output && text.split(/\s+/).length <= 8 && !/\d/.test(text) &&
      /\b(?:plan|organize)\b.*\b(?:trip|holiday|vacation|itinerary)\b/i.test(text)) {
    followUp = { id: 'trip', question: 'Ask only for missing travel dates or duration, departure point and the main preference. Skip facts already known.' };
  } else if (/^(?:(?:please|can you)\s+)?(?:help(?: me)?|what should i do|fix (?:this|it)|is (?:this|it) worth it|should i buy (?:this|it)|make a plan)[?.!\s]*$/i.test(text)) {
    followUp = { id: 'context', question: 'Ask one short question to identify the situation and the result the user needs.' };
  }
  return { output, followUp, definition };
}

export function vendorOnly(text) {
  if (!/\bvendor\b/i.test(text) || DEAL.test(text)) return false;
  const rest = text.replace(/\bvendor\b/gi,' ');
  return !saasSignals.some(([signal]) => signal.test(rest));
}

export function skipIncidentalPack(id, text, intent) {
  if (id === 'emergency-crisis') return false;
  if (intent.definition && !DEAL.test(text)) return true;
  if (intent.followUp) return intent.followUp.id !== 'choice';
  if (intent.output && !DEAL.test(text)) return true;
  if (id === 'job-offer-equity') return (WORK_TERMS.test(text) ||
    (/\bcommut\w*\b/i.test(text) && /\b(?:take|accept|turn down|choose|decline)\b/i.test(text))) && !PAY.test(text);
  if (id === 'health-fitness') return PERSONAL_CHOICE.test(text) && HOUSING.test(text);
  return false;
}

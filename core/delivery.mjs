// Stateless. The caller supplies the current conversation, never a global last decision.
import { annualUnused } from './capacity.mjs';
import { checkMetric } from './metric-check.mjs';
import { runUniversalKernel } from './kernel.mjs';

export function decisionTurn(query, reply, options = {}) {
  if (typeof query !== 'string' || !query.trim() || query.length > 24000)
    throw new Error('Supply a question of 1 to 24000 characters.');
  const initial = runUniversalKernel(query, options);
  if (reply === undefined) return initial;
  if (!initial.decision?.ask || typeof reply !== 'string' || !reply.trim() || reply.length > 4000)
    throw new Error('Supply a short reply to an open selection question.');
  if (/\b(?:new (?:topic|client|project)|forget (?:that|this)|start over|instead (?:buy|choose))\b/i.test(reply))
    return runUniversalKernel(reply, options);
  const full = query + '\nFollow-up: ' + reply;
  // One clarification round only. Preserve both turns, including corrections.
  return runUniversalKernel(full, {...options, assumeAndRun:true, distill:false});
}

// Certify only the annual unused-seat amount. Reject ambiguous terms and
// independently reconcile the calculation before presenting any figure.
export function seatEvidence(query, result) {
  if (result.pluginId !== 'saas-vendor' || result.mixedCurrency?.detected ||
      !/\b(?:annual|yearly|per year)\b/i.test(query) || !/\b(?:unused|inactive|idle)\b/i.test(query) ||
      !/\b(?:monthly|per month|a month|each month)\b|\/mo\b/i.test(query) ||
      !/\b(?:active|used)\b/i.test(query) || !/[$£€]|\b(?:USD|GBP|EUR|INR)\b|₹/.test(query) ||
      /%|\b(?:discount|tax|tiered|prorated|refund|credit|renewal|next year|compare|versus|vs|except)\b/i.test(query)) return;
  const {inputs,metrics} = result.evaluation;
  const {seats,active_seats:active,monthly_price_per_seat:rate,currency} = inputs;
  if (![seats,active].every(Number.isSafeInteger) || active<0 || active>seats ||
      !Number.isFinite(rate) || rate<=0 || !['USD','INR','GBP','EUR'].includes(currency)) return;
  const numbers = query.match(/\d[\d,]*(?:\.\d+)?/g)?.map(s=>Number(s.replaceAll(',',''))) || [];
  if (numbers.length !== 3 || ![seats,active,rate].every(n=>numbers.includes(n))) return;
  const value = annualUnused(seats,active,rate);
  if (value===undefined) return;
  if (value !== metrics.annual_unused_seat_waste || value > 1e12) return;
  const text = 'Annual unused capacity costs '+currency+' '+value+' ('+(seats-active)+' unused seats x '+currency+' '+rate+' x 12 months). Savings depend on the contract.';
  return {value,currency,text};
}

export function verifySeatAnswer(proof, answer) {
  if (!proof || typeof answer !== 'string') return {status:'unchecked'};
  // A single explicit currency claim only. Never mark a whole paragraph verified.
  if(/(?:-\s*[$€£₹]|\bminus\b|\b(?:week|weekly|daily|quarterly)\b|\d(?:\s*%|,\d{1,2}\b))/.test(answer)) return {status:'ambiguous',text:proof.text};
  const amounts = [...answer.matchAll(/(USD|EUR|GBP|INR|\$|€|£|₹)\s*(\d+(?:,\d{3})*(?:\.\d+)?)(?![\d,.]?\d)/gi)];
  if (amounts.length !== 1 || /(?:\d\s*(?:k|m|bn|million|thousand)\b|\b(?:not|monthly|per month|total spend|instead)\b|\/mo\b)/i.test(answer))
    return {status:'ambiguous',text:proof.text};
  const [,code,n] = amounts[0];
  const currency = ({'$':'USD','€':'EUR','£':'GBP','₹':'INR'})[code] || code.toUpperCase();
  const match = currency === proof.currency && Number(n.replaceAll(',','')) === proof.value;
  return {status:match?'amount-matches':'conflict',text:proof.text};
}

export function deliver(query, {reply,answer,...options}={}) {
  const r = decisionTurn(query,reply,options);
  if (typeof answer==='string' && answer.includes('=')){
    const check=checkMetric(r,answer);
    return {action:'compare',verification:check.status,check,text:check.key ?
      check.key+' = '+check.expected+' (native units). Assumptions: '+(check.assumptions.join(', ')||'none') : 'No comparable metric. Check the metric key and input data.'};
  }
  if (r.decision?.ask) return {action:'clarify',text:r.decision.question};
  const proof = seatEvidence(query,r);
  if (proof) return {action:'calculation',text:proof.text,...(answer===undefined?{}:{verification:verifySeatAnswer(proof,answer).status})};
  return {action:'continue',text:r.prompt,...(answer===undefined?{}:{verification:'unchecked'})};
}


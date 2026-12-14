// Compare a named numeric field in its native units. The source data and
// assumptions still require review. Never search arbitrary prose for a number.
export function checkMetric(result,claim){
  const e=result.evaluation;
  const match=typeof claim==='string' && /^([a-zA-Z][\w]{0,95})=(-?\d+(?:\.\d+)?)$/.exec(claim.trim());
  if(!match || !e || result.mixedCurrency?.detected || e.inputIssues.length ||
    e.failedChecks.length || e.missingCritical.length || !e.providedKeys.length ||
    !Object.hasOwn(e.metrics,match[1]))return {status:'unchecked'};
  const [,key,raw]=match,actual=Number(raw),expected=e.metrics[key];
  if(![actual,expected].every(n=>Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER) ||
     raw.replace(/^-?0*\.?0*/,'').replace('.','').length>15)return {status:'unchecked'};
  return {status:actual===expected?'value-matches':'conflict',pack:e.packId,key,
    expected,actual,absoluteError:Math.abs(expected-actual),currency:e.metrics.currency,
    assumptions:e.assumptionsUsed.map(a=>a.key)};
}

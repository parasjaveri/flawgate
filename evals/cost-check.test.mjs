import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {checkCosts} from '../core/cost-check.mjs';
import {compactResult, runUniversalKernel} from '../core/kernel.mjs';
import {preSubmit} from '../cli/codex-submit.mjs';
import {isRoutine} from '../cli/codex-entry.mjs';

const quote='Our club needs chairs for four events this year. Hiring costs £185 per event including delivery. Buying costs £590 plus £95 delivery and storage is £12 a month.';
const claim=quote+' The treasurer says buying saves us £150 this year.';
const seats='We pay $29,400 for 40 seats. Only 24 are active. What is unused?';
test('one-time and recurring costs stay separate from a claimed saving',()=>{
  for (const q of [quote,claim]){
    const c=compactResult(runUniversalKernel(q)).costCheck;
    assert.deepEqual([c.uses,c.months,c.recurring,c.oneTimeFees,c.hireTotal,c.buyTotal,c.difference,c.cheaper],[4,12,144,95,740,829,89,'hire']);
  }
});
test('different horizons and decimal currency use minor units',()=>{
  const c=checkCosts('Rent for 5 sessions over 3 months. Rent €24.15 per session. Buy €90 plus €8.40 shipping and insurance €7.45 per month.');
  assert.deepEqual([c.months,c.hireTotal,c.buyTotal,c.cheaper],[3,120.75,120.75,'tie']);
  assert.equal(checkCosts(quote.replace('four','10')).cheaper,'buy');
});
test('ambiguous costs do not get an invented total',()=>{
  for(const q of [quote.replace('this year',''),quote.replace('£95','$95'),quote.replace('£12','£12.555'),
    quote.replace('four','four or five'),quote.replace('£590','£590 each'),quote+' Excluding VAT.',
    quote+' With resale of £200.',quote.replace('per event','per day'),quote.replace('this year','in 2 weeks'),
    quote.replace('four','4.5'),quote.replace('£12','£12–£18'),quote.replace('this year','this year for 2 months')])
    assert.notEqual(checkCosts(q)?.status,'calculated',q);
});
test('quoted capacity needs no annual assumption and the annual example still reaches the specialist',()=>{
  const c=compactResult(runUniversalKernel(seats)).costCheck;
  assert.deepEqual([c.unused,c.percent,c.unusedAmount,c.period],[16,40,11760,'quoted amount']);
  for(const q of [seats.replace('24','42'),seats+' Includes support.',seats+' Plus 4 seats.',seats.replace('24','about 24')])
    assert.equal(checkCosts(q),undefined);
  const annual=compactResult(runUniversalKernel(seats.replace('for','a year for')));
  assert.equal(annual.metrics.annual_unused_seat_waste,11760);
  assert.equal(annual.costCheck,undefined);
});
test('hook passes numbers, excludes private text and skips routine tasks',()=>{
  assert.equal(isRoutine(quote),false);
  const ctx=preSubmit({hook_event_name:'UserPromptSubmit',prompt:claim+' Private canary Zebra987.'}).hookSpecificOutput.additionalContext;
  assert.match(ctx,/829/);
  assert.doesNotMatch(ctx,/Zebra987|treasurer/);
  assert.equal(isRoutine('How do I sort a list?'),true);
  assert.equal(checkCosts('Translate this: '+quote),undefined);
});
test('reward binds explicit fields, rejects contradictions and accepts reordered values',()=>{
  const requests=['amount=20, users=2','users=2, amount=20','amount=2, users=20','amount=20, amount=200, users=2','amount=20%, users=2','amount=20k, users=2'].map(completion=>JSON.stringify({completion,expectedMetrics:{amount:20,users:2}}));
  const r=spawnSync(process.execPath,['rlvr/scorer.mjs'],{input:requests.join('\n')+'\n',encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  assert.deepEqual(r.stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line).diagnostics.mathHits),[2,2,0,1,1,1]);
});

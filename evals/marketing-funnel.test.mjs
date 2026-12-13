import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { measureFunnel, formatFunnel } from '../core/marketing-funnel.mjs';

test('one cohort uses starters for activation and eligible users for returns', () => {
  const result = measureFunnel({visitors: 100, starts: 40, activated: 16, eligible: 10, returned: 3, referred: 2});
  assert.deepEqual(result.rates.map(r=>r.percent), [40,40,16,30,12.5]);
});
test('missing observations, zero results and empty denominators are distinct', () => {
  const result = measureFunnel({visitors: 20, starts: 0, activated: 0, eligible: null});
  assert.deepEqual(result.rates.map(r=>r.percent), [0,null,0,null,null]);
  assert.match(formatFunnel(result), /unavailable/);
});
test('rejects impossible counts and unexpected input', () => {
  for (const data of [{}, [], {starts:1.2}, {returned:-1}, {visitors:4,activated:5},
    {starts:3,referred:4}, {eligible:2, returned:3}, {starts:'5'}, {starts:1,email:'private'}]) {
    assert.throws(()=>measureFunnel(data));
  }
});
test('marketing example is labeled and available from CLI', () => {
  const r = JSON.parse(execFileSync(process.execPath,['cli/index.mjs','marketing','--funnel','--example','--json']));
  assert.equal(r.example,true);
  assert.equal(r.rates.find(x=>x.metric==='returned').percent,30);
});
test('the plugin and standalone skills carry the same six marketing instructions', () => {
  const skill = readFileSync('skills/flawgate-marketing/SKILL.md','utf8');
  assert.equal(skill,readFileSync('plugin/skills/flawgate-marketing/SKILL.md','utf8'));
  for(const title of ['Positioning','Benefit ranking','Acquisition','Conversion','Retention and referrals','Measurement']) {
    assert.ok(skill.includes('**'+title+'**'));
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { runUniversalKernel as run, compactResult } from '../core/index.mjs';
import { isRoutine } from '../cli/codex-entry.mjs';
import { preSubmit } from '../cli/codex-submit.mjs';
import { handleMcpMessage, runRequest } from '../mcp/protocol.mjs';
import worker from '../mcp/worker.mjs';
import { REVIEW_FALLBACK } from '../core/perspectives.mjs';
import { ALWAYS_ON_RULE_BODY, SLASH_COMMAND_MD, WEB_ALWAYS_ON_SNIPPET } from '../cli/init.mjs';

const event = prompt => ({hook_event_name:'UserPromptSubmit', prompt});
const trade = 'Should we build our own booking system or buy one? Our team has six weeks and $800.';
const migrate = 'Should we migrate the customer database now or wait until sales slow down?';
const urgent = 'Severe bleeding, emergency help now.';
const probe = q => JSON.parse(execFileSync(process.execPath,['cli/codex-entry.mjs'], {input:JSON.stringify(event(q)), encoding:'utf8'}));
const ask = (query, options={}) => runRequest({query,...options});

test('consequential forks use one synthesis and one relevant check across routes',()=>{
  for(const q of [trade,migrate,'How can I grow my business with only $300 left for marketing?','Should I accept this job offer? More money, longer commute, and they need a reply tomorrow.',
    'Should I take a higher-paying job offer or keep my shorter commute?', 'Help me plan our pricing strategy.',
    'Should we sign the lease or move to a smaller office?', 'Should we launch Friday or wait until onboarding works?',
    'Should we renew this SaaS contract for 40 seats at $12 per month if only 24 are active?',
    'Should we rewrite the website or keep the existing one?']){
    const r=run(q);
    assert.ok(r.councilActive && r.foresightActive,q);
    assert.equal(r.prompt.match(/ROUND_TABLE_4/g)?.length,1);
    assert.equal(r.prompt.match(/FORESIGHT:/g)?.length,1);
    assert.match(r.prompt,/one synthesis/);
    assert.equal(compactResult(r).prompt,r.prompt);
    assert.equal(isRoutine(q),false,q);
    const output=probe(q);
    assert.deepEqual(output,preSubmit(event(q)),q);
    assert.match(output.hookSpecificOutput.additionalContext,/practitioner/i,q);
    assert.equal(output.decision,undefined);
  }
  assert.equal(run(migrate).reviewCheck,'migration');
  assert.match(run(migrate).prompt,/existing records/);
});

test('targeted Foresight can run without four perspectives',()=>{
  for(const [q,check,match] of [
    ['Two people leave two tabs open. Make sure both purchases are saved.','concurrent',/both edits/],
    ['Please redesign our tracker and keep the existing data.','migration',/existing records/],
    ['Review the checkout before launch.','handoff',/next person/],
    ['Check if we are ready to go live.','release',/real user journey/],
    ['Use Foresight to review my plan.','decision',/assumption/],
  ]) {
    const r=run(q);
    assert.equal(r.reviewCheck,check,q);
    assert.equal(r.councilActive,false,q);
    assert.match(r.prompt,match);
    assert.doesNotMatch(r.prompt,/ROUND_TABLE_4/);
    assert.match(probe(q).hookSpecificOutput.additionalContext,match,q);
  }
});

test('ordinary tasks, opt-outs, physical tables and quoted requests get no panel',()=>{
  for(const q of [
    'Tell me a joke.', 'Translate "Should we ship or delay?" into Portuguese.',
    'What is 17% of $400?', 'What does product strategy mean?', 'What is a round table of experts?',
    'Give me a CSS snippet.', 'Write a haiku about a product launch.',
    'Make a tiny HTML page with a heading.', 'Fix the typo in the product roadmap title.',
    'Write a birthday invitation.', 'Draft an email accepting a job offer.',
    'Write a reply to our business partner about whether we should launch or wait.',
    'Give me a round table with six chairs.', 'What should I name our business newsletter?', 'What would you say to my brother?',
    'Should I use blue or green for the launch button?', 'Which font should I use for the pricing page?',
    'How should we organize our engineering roadmap?', 'What is $20 plus $30?',
    'No round table. '+trade,'Skip Foresight and answer directly. '+trade,'Just answer. '+trade,
    'Return only JSON. '+trade,'Explain the difference between rollout and rollback.',
    'Write a joke about a round table of experts.', 'Rewrite "Should we hire or outsource?" in simpler language.',
  ]){
    const r=run(q);
    assert.ok(!r.councilActive && !r.foresightActive,q);
    assert.deepEqual(preSubmit(event(q)),{},q);
  }
});

test('higher priority paths, opt-ins and manual controls',()=>{
  for (const q of ['Ask me one question at a time. '+trade, 'What does my uploaded contract say about renewal?',
    urgent, 'Voice mode. '+trade, 'Which headset should I buy?', 'SaaS renewal, no numbers yet.']){
    assert.doesNotMatch(run(q).prompt,/ROUND_TABLE_4|FORESIGHT:/,q);
    assert.doesNotMatch(JSON.stringify(probe(q)),/practitioner|pivotal assumption/i,q);
  }
  assert.deepEqual(preSubmit({...event(trade),agent_id:'child'}),{});
  assert.equal(preSubmit(event('fg? '+trade)).decision,'block');
  assert.match(preSubmit(event('fg? '+trade)).reason,/practitioner/);
  assert.match(run('Give me a round table of experts on this choice.').prompt,/separate views/);
  assert.ok(run('How should I organize our roadmap?',{council:true}).councilActive);
  assert.doesNotMatch(run(trade,{council:false}).prompt,/ROUND_TABLE_4|FORESIGHT:/);
  assert.doesNotMatch(run(trade,{foresight:false}).prompt,/FORESIGHT:/);
  assert.equal(run(trade,{foresight:true,council:false}).foresightActive,true);
  assert.doesNotMatch(JSON.stringify(probe(trade+' UNIQUE_PRIVATE_STRING')),/UNIQUE_PRIVATE_STRING|USER_QUERY/);
});

test('HTTP handler, MCP, CLI and compact prompts agree', async()=>{
  const get = opts => JSON.parse(execFileSync(process.execPath,['cli/index.mjs','run',trade,...opts,'--json'],{encoding:'utf8'}));
  const result=get([]);
  assert.equal(result.councilActive,true);
  assert.equal(get(['--no-council']).councilActive,false);
  assert.equal(get(['--no-foresight']).foresightActive,false);
  const mcp=handleMcpMessage({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'preflight',arguments:{query:trade}}});
  assert.equal(mcp.result.structuredContent.prompt,ask(trade).prompt);
  assert.equal(ask(trade,{compact:true}).prompt,ask(trade).prompt);
  assert.match(ask(trade).prompt,/ROUND_TABLE_4/);
  const send=async params=>(await worker.fetch(new Request('https://local.invalid/api/preflight',
    {method:'POST',body:JSON.stringify({query:trade,...params})}))).json();
  assert.equal((await send({})).prompt,ask(trade).prompt);
  assert.equal((await send({foresight:false})).foresightActive,false);
  assert.equal((await send({council:false})).councilActive,false);
  assert.equal(ask(trade).prompt.match(/SINGLE_CALL_COMPLETE/g)?.length,1);
});

test('the same fallback reaches editor rules, native skills and web instructions',async()=>{
  for (const text of [ALWAYS_ON_RULE_BODY,SLASH_COMMAND_MD,WEB_ALWAYS_ON_SNIPPET,
    await readFile('skills/flawgate/SKILL.md','utf8'),await readFile('plugin/skills/flawgate/SKILL.md','utf8')])
    assert.ok(text.includes(REVIEW_FALLBACK));
});


test('compatible proxy forwards the same fixed guidance once and honors off',async()=>{
  const {injectFlawGateIntoPayload:inject,classifyAndBuildInjection:classify}=await import('../cli/proxy.mjs');
  const q='Should we start our own business or keep our current jobs? PRIVATE_EXAMPLE_42';
  const payload={messages:[{role:'user',content:q}]};
  const {decision,payload:out}=inject(payload);
  assert.equal(decision.action,'review');
  assert.equal(decision.systemPrompt,run(q).reviewGuidance);
  assert.doesNotMatch(decision.systemPrompt,/PRIVATE_EXAMPLE_42/);
  assert.equal(out.messages.length,2);
  assert.equal(out.messages.at(-1).content,q);
  assert.equal(inject(out).payload,out);
  assert.equal(inject(payload,{mode:'off'}).payload,payload);
  assert.equal(classify('Translate hello to Spanish.').action,'passthrough');
  const deal=classify('Should we renew this SaaS contract for 40 seats at $12 per month if only 24 are active?');
  assert.equal(deal.action,'audit');
  assert.equal(deal.meta.councilActive,true);
  assert.match(deal.systemPrompt,/practitioner/);
  assert.equal(classify(run(q).prompt).action,'passthrough');
});

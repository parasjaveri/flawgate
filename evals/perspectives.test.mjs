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

test('existing records need a compatibility check, ordinary data entry does not', () => {
  for (const q of ['We use our booking app daily. Add a search box.', 'Redesign my spending log.']) {
    assert.equal(run(q).reviewCheck, 'continuity');
    assert.equal(isRoutine(q), false);
    assert.match(probe(q).hookSpecificOutput.additionalContext, /stale saves/);
    assert.equal(run(q, {foresight: false}).foresightActive ?? false, false);
  }
  for (const q of ['Add oranges to my grocery tracker.', 'Update the firmware on my sleep tracker.',
                   'Keep everything else the same.', 'Redesign my spending log without Foresight.']) {
    assert.deepEqual(probe(q), {});
  }
});

test('a cosmetic follow-up can inherit an active, explicitly supplied storage requirement', () => {
  const keep = { id:'keep', basis:'explicit', priority:'required', text:'Keep my saved entries offline.', test:'Restart', source:'owner' };
  const scope = { kind:'software', corrections:[keep] };
  const opts = { projectId:'lab', projectScope:'tool', projectRecord:{project:'lab',scopes:{tool:scope}} };
  const q = 'Make it look better.';
  assert.equal(run(q,opts).reviewCheck, 'continuity');
  assert.doesNotMatch(run(q,opts).reviewGuidance, /my saved entries/);
  assert.equal(run(q).reviewCheck, undefined);
  assert.equal(run(q,{...opts,projectScope:'other'}).reviewCheck, undefined);
  assert.equal(run('Make this email look better.', opts).reviewCheck, undefined);
  scope.corrections.push({...keep, withdrawn:true});
  assert.equal(run(q,opts).reviewCheck, undefined);
});

test('distinguish a tool under change from its day-to-day use and a requested format', () => {
  for (const q of ['I record miles in this app. Add graphs.', 'Our checklist app needs a new look.',
                   'We keep reservations in this booking system. Add a field for table size.']) {
    assert.equal(run(q).reviewCheck,'continuity',q);
  }
  for (const q of ['Does my tracker support charts?', 'Add a calendar event in my booking app.',
                   'Give me a checklist for my inventory app update.', 'Redesign my checklist app. Return JSON.',
                   'I have a tracker. Make my essay look better.']) {
    assert.notEqual(run(q).reviewCheck,'continuity',q);
  }
});

test('suggest an optional trial for an explicit local upgrade test, keep normal tasks unaffected',()=>{
  const q='Please verify our saved records survive an upgrade. Both HTML versions are here.';
  assert.match(run(q).reviewGuidance,/trusted.*project continuity --example.*synthetic.*two tabs/i);
  assert.match(probe(q).hookSpecificOutput.additionalContext,/project continuity --example/);
  for(const other of ['Do not run anything. '+q,'How can I test my old and new HTML app with saved records?',
    'Check my tracker for typos.',q+' The files are untrusted.',q+' Skip Foresight.'])
    assert.notEqual(run(other).reviewCheck,'trial');
});
test('a sample plan needs no input or browser and cannot execute another mode',()=>{
  const args=['cli/index.mjs','project','continuity','--example'];
  const sample=JSON.parse(execFileSync(process.execPath,args));
  assert.equal(sample.amountFormat,'integer');
  assert.equal(new Set([...sample.seed,sample.first,sample.second].map(r=>r.id)).size,4);
  for(const flag of ['--file','--trial'])
    assert.throws(()=>execFileSync(process.execPath,[...args,flag,'missing.json'],{stdio:'pipe'}),/Use --example alone/);
});

test('do not suggest an executable app trial for ordinary documents or restricted requests',()=>{
  for(const q of [
    'Check the two saved HTML invoices for duplicate entries.',
    'Verify our new version of the HTML report shows previous records.',
    'Only read the source. Check the two tracker HTML files for lost records.',
    'Check if both HTML versions of the app save records through our API.',
    'Verify both HTML versions of our tracker keep old records without opening the app.',
  ]) assert.notEqual(run(q).reviewCheck,'trial',q);
  assert.equal(run('Check our two standalone HTML apps for lost records.').reviewCheck,'trial');
});

test('an unnamed HTML upgrade needs explicit persistence intent',()=>{
  const check=q=>run(q).reviewCheck;
  assert.equal(check('Test whether old entries still load after upgrading. Both HTML versions are attached.'),'trial');
  assert.notEqual(check('Check both HTML release notes for entries about an upgrade.'),'trial');
  assert.notEqual(check('Check if saved records persist between the two HTML reports.'),'trial');
  assert.notEqual(check('No browser. Test whether saved data survives the HTML upgrade.'),'trial');
});

test('source checks precede any conditional test and never infer file access',()=>{
  const q='Both HTML tracker versions are attached. Verify that saved entries survive an upgrade.';
  const r=run(q);
  assert.equal(r.gateAction,'ASK_FIRST');
  assert.deepEqual(r.clarity.questions.map(q=>q.id),['source']);
  assert.ok(!r.councilActive);
  assert.equal(r.reviewCheck,'trial');
  for(const s of [r.prompt,probe(q).hookSpecificOutput.additionalContext]){
    assert.match(s,/referenced material[\s\S]+If both files are available[\s\S]+trusted[\s\S]+project continuity --example/);
  }
  assert.equal(run(q,{foresight:false}).reviewCheck,undefined);
  assert.equal(run('Only read the code. '+q).reviewCheck,undefined);
  assert.equal(run('Check the two attached HTML receipts for saved records.').reviewCheck,undefined);
});

test('short app edits retain the actual active criteria and additive corrections',()=>{
  const rules=['Keep saved entries offline. MarkerA','Keep the touch controls. MarkerB'];
  const entries=rules.map((text,i)=>({project:'site',scope:'tablet',source:'note'+i,id:'keep',text,basis:'explicit',priority:'required'}));
  const rec={project:'site',scopes:{tablet:{kind:'software',corrections:[]}},entries};
  const opts={projectRecord:rec,projectId:'site',projectScope:'tablet'};
  const out=run('Make it look better.',opts);
  assert.deepEqual(out.requirements.map(r=>r.statement),rules);
  assert.equal(out.reviewCheck,'continuity');
  assert.doesNotMatch(out.reviewGuidance,/Marker/);
  assert.match(out.prompt,/MarkerA/);
  for(const other of ['Update my biography.','Change my signature.','Check the time.'])
    assert.doesNotMatch(run(other,opts).prompt,/Marker/);
  entries.push({...entries[0],withdrawn:true,source:'withdrawal'});
  const retired=run('Make it look better.',opts);
  assert.doesNotMatch(retired.prompt,/Marker/);
  assert.notEqual(retired.reviewCheck,'continuity');
});

test('software context follows the target of a short edit, not an incidental noun',()=>{
  const entry={project:'store',scope:'ui',source:'owner',text:'Keep offline entries. LocalMarker',id:'keep'};
  const opts={projectRecord:{project:'store',scopes:{ui:{kind:'software'}},entries:[entry]},projectId:'store',projectScope:'ui'};
  for(const q of ['Restore offline mode.', 'Move the import button to the right.', 'Fix the sort order in this app.', 'Keep existing data intact.'])
    assert.match(run(q,opts).prompt,/LocalMarker/,q);
  for(const q of ['Update the button on my jacket.', 'Fix my article about software design.', 'Change the layout of this wedding invitation.'])
    assert.doesNotMatch(run(q,opts).prompt,/LocalMarker/,q);
});

test('automatic choices keep a short feasibility check, requested panels and specialist advice stay distinct',()=>{
  for (const prompt of ['Should we hire help or outsource support for the team?',
    'Should I turn down the job offer or ask for a later joining date?']){
    const r=run(prompt);
    assert.ok(r.councilActive && r.foresightActive);
    assert.match(r.reviewGuidance,/constraints.*pivotal assumption and cheapest test/);
    assert.match(r.reviewGuidance,/Never imply consultation/);
    const advice=probe(prompt).hookSpecificOutput.additionalContext;
    assert.ok(advice.length<=400);
    assert.ok(advice.includes(r.reviewGuidance));
    assert.match(run('Use the round table of experts. '+prompt).reviewGuidance,/separate views/);
  }
  assert.equal(run('Should I accept a job offer with stock options or ask for a later start date?').pluginId,'job-offer-equity');
  assert.match(run(migrate).reviewGuidance,/existing records/);
  assert.doesNotMatch(run(migrate).reviewGuidance,/pivotal assumption/);
  for (const suffix of ['We have $250 left.', 'Our deadline is in 6 days.', 'We can save 20%.']) {
    const q='Should we hire an assistant or outsource weekend support? '+suffix;
    const r=run(q);
    assert.match(r.reviewGuidance,/Identify the assumption most likely to change the choice/);
    assert.match(probe(q).hookSpecificOutput.additionalContext,/cheapest way to test it/);
  }
});

test('separate instructions from actual tests of a double-click on Add',()=>{
  const issue='In my old and new offline HTML app a double click on Add sometimes saves twice.';
  const guide=issue+' How can I test it?';
  const direct='Test this. '+issue;
  const hint=q=>preSubmit(event(q)).hookSpecificOutput?.additionalContext||'';
  assert.match(hint(guide),/Explain only.*Do not run.*--example double-click/);
  assert.doesNotMatch(hint(guide),/--trial/);
  assert.match(hint(direct),/trusted.*authorized.*--example double-click.*--trial/);
  assert.match(hint(direct+' Both versions are attached.'),/referenced material.*If both files are available.*--example double-click/);
  for(const q of [direct+' Static inspection only.',direct+' Skip Foresight.',
    'Test both offline HTML pages for duplicate headlines.',direct+' These files use a server.']){
    assert.doesNotMatch(hint(q),/--example double-click/);
  }
  const args=['cli/index.mjs','project','continuity','--example'];
  const plan=JSON.parse(execFileSync(process.execPath,args));
  assert.deepEqual(JSON.parse(execFileSync(process.execPath,[...args,'double-click'])),{...plan,secondGesture:'doubleClick'});
  for(const parts of [['double-click','--trial','missing.json'],['not-supported']]){
    assert.throws(()=>execFileSync(process.execPath,[...args,...parts],{stdio:'pipe'}),/Use --example alone/);
  }
});

test('a question about testing an HTML save is distinct from an HTML syntax question',()=>{
  for(const q of ['How do I test a double-click on Add in both local HTML files?',
    'Both offline HTML versions save twice on a double click. Show me how to test it.',
    'How to check whether clicking Save twice duplicates a record in the old and new offline HTML app?']){
    assert.match(run(q).reviewGuidance,/Explain only/);
    assert.doesNotMatch(probe(q).hookSpecificOutput.additionalContext,/--trial/);
    assert.equal(compactResult(run(q)).foresightActive,true);
  }
  for(const q of ['Test the saved entries in both versions of the offline HTML tracker.',
    'Verify a double-click on Add in both local HTML versions.']){
    assert.equal(run(q).foresightActive,true);
    assert.equal(compactResult(run(q)).foresightActive,true);
  }
  for(const q of ['How can I write a JavaScript function to test an offline HTML upgrade on a double click on Add?',
    'How do I add a double-click listener in HTML?','Show me a CSS snippet for both buttons.']){
    assert.equal(run(q).passthroughKind,'trivial_coding');
    assert.doesNotMatch(JSON.stringify(probe(q)),/project continuity/);
  }
});


test('Foresight asks why add a product before building a demo, including outside software', async () => {
  const checks = [
    'Build a product demo for our calendar assistant. Teams already use Outlook.',
    'Redesign our homepage to show why developers should install our plugin when they already have a code editor.',
    'Why would anyone need this if they already have AI?',
    'I can’t see why I’d need FlawGate when I already have AI.',
    'The examples still don’t make any sense to me. Use FlawGate Foresight.',
    'The sales demos are still confusing. Use Foresight.',
    'Use Foresight to review our product positioning before we build another demo.',
    'Improve the marketing copy and rebuild the product landing page.',
    'Plan a sales demo for a countertop water filter. Families already use a filter jug.'
  ];
  for (const q of checks) {
    assert.equal(isRoutine(q), false, q);
    const r = run(q);
    assert.equal(r.reviewCheck, 'adoption', q);
    assert.match(preSubmit(event(q)).hookSpecificOutput.additionalContext, /already use/, q);
    assert.match(r.reviewGuidance, /already use.*same task with and without.*consequence.*tie.*focused question/);
    assert.equal(run(q,{foresight:false}).foresightActive ?? false, false);
  }
  for (const q of ['Correct spelling on the product demo page.', 'Change the CSS padding on our marketing homepage.',
    'Build a calendar widget.', 'Skip Foresight. Plan a product demo.', 'Translate this sales demo.',
    'These math examples still don’t make any sense.', 'Use Foresight. These examples still make sense.',
    'Write a one-line tagline for a product demo.', 'Explain the meaning of product positioning.']) {
    assert.notEqual(run(q).reviewCheck, 'adoption', q);
  }
  assert.match(preSubmit(event(checks[3])).systemMessage, /What does this add/);
  const before = await readFile('skills/flawgate-foresight/SKILL.md','utf8');
  assert.match(before, /already use[\s\S]*same task with and without[\s\S]*ties and limits[\s\S]*Repeated confusion/);
  assert.equal(before, await readFile('plugin/skills/flawgate-foresight/SKILL.md','utf8'));
});

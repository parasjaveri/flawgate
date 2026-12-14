import { evaluatePromotionGate } from './rsi.mjs';
import { handleMcpMessage, TOOLS } from '../mcp/protocol.mjs';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { runUniversalKernel as kernel, evaluatePack, getPack } from '../core/index.mjs';
import { createProxyServer, preservesDraft } from '../cli/proxy.mjs';

process.env.FLAWGATE_NO_SHADOW = '1';
for (const prompt of [
  'We pay $29,400 a year for 40 seats. Only 24 are active. What should I ask for?',
  'We pay $29,400 a year for 40 seats. Only 24 people use them. What should I ask for?',
  'Annual software renewal of USD 29400 for 40 seats. Only 24 active. Should we renew?',
  'A SaaS renewal of $2,450 a month for 40 licenses. Just 24 are active.',
  'Vendor wants $29,400/yr for 40 seats. Only 24 people log in. Should we renew?',
  'SaaS renewal: $29,400/yr for 40 seats, only 24 active.',
  'SaaS renewal: 40 seats at $61.25/month. 24 are active, 16 inactive.',
  'SaaS renewal: 40 seats at $735/seat/year, 24 active.',
  'SaaS renewal: 40 seats at $735 per user per year, 24 active.',
  'SaaS renewal: 40 seats at $61.25/month, 24 active.',
  'SaaS renewal: $2,450/month total for 40 seats, 24 active.',
  'SaaS renewal: $61.25/seat/mo for 40 seats, 24 active.',
  'SaaS renewal. 40 seats at 61.25 USD per seat per month, 24 active.',
  'SaaS renewal: 29,400 USD per year for 40 seats, 24 active.',
  'SaaS renewal: 40 seats at USD 61.25 per seat per month, 24 active.',
  'SaaS renewal: total annual price $29,400 for 40 seats, 24 active.',
]) {
  test(prompt, () => {
    const { evaluation: e, gateAction } = kernel(prompt);
    assert.equal(e.inputs.monthly_price_per_seat, 61.25);
    assert.equal(e.metrics.year1_cost, 29400);
    assert.equal(e.metrics.annual_unused_seat_waste, 11760);
    assert.equal(e.scoring.suggestedVerdict, 'NEGOTIATE');
    assert.equal(gateAction, 'ANSWER_NOW');
  });
}

test('renewal wording generalizes and unrelated seats do not trigger procurement advice', () => {
  for (const [text, amount] of [
    ['We pay $1,200 a year for 6 seats. 4 are active.', 400],
    ['We pay EUR 600 a month for 12 seats. Only 8 are active.', 2400],
  ]) {
    assert.equal(kernel(text).evaluation.metrics.annual_unused_seat_waste, amount);
  }
  for (const text of ['Write a short ad for a sofa that seats four.',
    'How many seats are in a typical theatre?', 'I want to book two aisle seats on my flight to Rome.'])
    assert.notEqual(kernel(text).pluginId, 'saas-vendor');
});

test('a recurring price for physical seats does not imply a software subscription', () => {
  for (const text of [
    'We pay $29,400 a year for 40 seats in a theatre. What is the price per show?',
    'Our season tickets are $1,200 per year for 6 seats in the stadium.',
    'Our season tickets are $1,200 a year for 6 seats.',
  ]) assert.notEqual(kernel(text).pluginId, 'saas-vendor', text);
  const software = 'Our theatre uses CRM software. We pay $29,400 a year for 40 seats. Only 24 are active.';
  assert.equal(kernel(software).evaluation.metrics.annual_unused_seat_waste, 11760);
});

test('a bundled invoice does not establish the price of an unused license', () => {
  const renewal = 'We pay $29,400 a year for 40 seats. Only 24 are active. ';
  for (const fee of [
    'This includes $4,000 for support.',
    'This includes $4,000.00 for support.',
    'The price includes a $1,500 onboarding fee.',
    'A fixed platform fee is included in that total.',
  ]) {
    const result = kernel(renewal + fee);
    assert.equal(result.gateAction, 'ASK_FIRST', fee);
    assert.equal(result.evaluation.metrics?.annual_unused_seat_waste, undefined);
    assert.equal(result.evaluation.scoring.deterministicScore, null);
  }
  for (const note of [
    'We pay another $4,000 for support separately.',
    'Support is not included.',
    'This does not include setup fees.',
  ]) assert.equal(kernel(renewal + note).evaluation.metrics.annual_unused_seat_waste, 11760, note);
});

test('zero usage is measurable without dividing by zero', () => {
  const e = kernel('SaaS renewal: 40 seats at $61.25/month, 0 active.').evaluation;
  assert.equal(e.metrics.unused_seat_pct, 100);
  assert.equal(e.metrics.annual_unused_seat_waste, 29400);
  assert.equal(e.metrics.effective_monthly_per_active_seat, undefined);
  assert.notEqual(e.scoring.suggestedVerdict, 'BUY');
});

test('contradictory counts, missing periods and conflicting quotes withhold scores', () => {
  for (const raw of ['40 seats at $61.25/month, 48 active', '40 seats, $62/seat',
    '40 seats at $3/seat/week', '40 seats, $29,400 a year', 'USD 29,400 for 40 seats, 24 are active',
    '40 seats, 24 are inactive, $61.25 per seat per month',
    '40 seats, 24 active, 25 inactive, $61.25 per seat per month', '40 seats at $61.25/month, -2 active',
    '40 seats at $10/seat/mo or $40/seat/mo', '40 seats, $100/month']) {
    const result = kernel('SaaS renewal: ' + raw);
    assert.equal(result.gateAction, 'ASK_FIRST', raw);
    assert.equal(result.evaluation.scoring.suggestedVerdict, 'NEEDS_INPUTS', raw);
    assert.equal(result.evaluation.scoring.deterministicScore, null, raw);
    assert.doesNotMatch(result.prompt, /(?:10|null)\/10/);
  }
});

test('failing rules cannot silently produce a positive score', () => {
  const pack = getPack('saas-vendor');
  const e = evaluatePack({ ...pack, thresholds: [{ id: 'broken', test() { throw Error('test'); } }] },
    { seats: 40, active_seats: 39, monthly_price_per_seat: 10 });
  assert.deepEqual(e.failedChecks, ['broken']);
  assert.equal(e.scoring.deterministicScore, null);
  assert.equal(e.scoring.suggestedVerdict, 'NEEDS_INPUTS');
});

test('LLM price examples work from words alone', async () => {
  const fixtures = JSON.parse(await readFile(new URL('./cases.json', import.meta.url), 'utf8'));
  for (const tc of fixtures.filter(c => c.arena === 'llm-api-cost')) {
    const e = kernel(tc.baselinePrompt).evaluation;
    for (const [key,value] of Object.entries(tc.expected.metrics)) assert.equal(e.metrics[key], value, key);
    assert.equal(e.scoring.suggestedVerdict, tc.expected.verdict);
  }
});

test('simple explanations skip the purchasing questionnaire', () => {
  assert.equal(kernel('Explain photosynthesis in one sentence.').gateAction, 'ANSWER_NOW');
});

test('only removal of complete boilerplate lines is eligible', () => {
  const original = 'Sure!\nWe decline the 14% increase.\nPlease respond by Friday.';
  assert.ok(preservesDraft(original, 'We decline the 14% increase.\nPlease respond by Friday.'));
  for (const edit of ['We accept the 14% increase.', 'We decline the 14% increase.',
    'We decline the 4% increase.\nPlease respond by Friday.']) assert.ok(!preservesDraft(original, edit));
});

async function listen(server) {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return 'http://127.0.0.1:' + server.address().port + '/v1';
}

for (const mode of ['default', 'reversal', 'longer', 'unavailable', 'clean']) {
  test('proxy rewrite ' + mode, async t => {
    const sentence = 'We decline the 14% hike. Please send a revised 2% cap and SOC2 Type II report within 48 hours to confirm renewal.';
    const original = 'Here is a comprehensive overview.\n'.repeat(100) + sentence;
    let calls = 0;
    const upstream = createServer(async (req,res) => {
      for await (const _ of req) { /* drain */ }
      calls++;
      if (calls > 1 && mode === 'unavailable') { res.writeHead(503); res.end(); return; }
      const edit = mode === 'clean' ? sentence : mode === 'longer' ? original.repeat(2) : sentence.replace('decline', 'accept');
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: calls === 1 ? original : edit } }],
        usage: { prompt_tokens: 20, completion_tokens: 10, total_tokens: 30 } }));
    });
    t.after(() => upstream.close());
    const options = { upstreamBaseUrl: await listen(upstream), quiet: true, apiKey: '' };
    if (mode !== 'default') options.autoRepair = true;
    const proxy = createProxyServer(options);
    t.after(() => proxy.close());
    const res = await fetch((await listen(proxy)) + '/chat/completions', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'mock', messages: [{ role: 'user', content: 'Write a 140-word escalation email refusing a 14% SaaS renewal hike' }] }),
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(calls, mode === 'default' ? 1 : 2);
    assert.equal(res.headers.get('x-flawgate-repaired'), String(mode === 'clean'));
    assert.equal(body.choices[0].message.content, mode === 'clean' ? sentence : original);
    assert.equal(body.usage.total_tokens, mode === 'unavailable' || mode === 'default' ? 30 : 60);
  });
}

test('public schema and hosted preflight share the council option', async () => {
  const { default: worker } = await import('../mcp/worker.mjs');
  const base = 'https://example.test';
  const spec = await (await worker.fetch(new Request(base + '/openapi.json'))).json();
  const schema = spec.paths['/api/preflight'].post.requestBody.content['application/json'].schema;
  assert.deepEqual(schema.required, ['query']);
  assert.equal(schema.properties.council.type, 'boolean');
  for (const council of [false, true]) {
    const result = await worker.fetch(new Request(base + '/api/preflight', {
      method: 'POST', body: JSON.stringify({ query: 'Which database should we migrate our backend to?', council }),
    }));
    assert.equal((await result.json()).councilActive, council);
  }
});

test('every public benchmark link has case counts and excludes model replies', async () => {
  const board = JSON.parse(await readFile(new URL('../docs/leaderboard-data.json', import.meta.url), 'utf8'));
  assert.ok(board.entries.length);
  for (const run of board.entries) {
    assert.match(run.sourceFile, /^docs\/evidence\/results-[a-z0-9._-]+\.json$/i);
    const raw = await readFile(new URL('../' + run.sourceFile, import.meta.url), 'utf8');
    assert.doesNotMatch(raw, /baselineOutput|flawgateOutput|baselinePrompt|rawText/);
    const receipt = JSON.parse(raw);
    assert.equal(receipt.engineVersion, run.engineVersion);
    assert.equal(receipt.results.length + receipt.adversarialResults.length, run.completedCases);
  }
});

test('replay all public cases without supplying hidden fields', async () => {
  const fixtures = JSON.parse(await readFile(new URL('./cases.json', import.meta.url), 'utf8'));
  for (const tc of fixtures) {
    const r = kernel(tc.baselinePrompt, { tier: 'frontier' });
    assert.equal(r.pluginId, tc.arena, tc.id);
    assert.equal(r.evaluation.scoring.suggestedVerdict, tc.expected.verdict, tc.id);
    for (const [key,value] of Object.entries(tc.expected.metrics || {})) {
      if (tc.id === 'career-01-cold-ad-burn-bet' && key === 'total_12m_capital_plus_time_risk') {
        // The prompt omits the $60 hourly rate supplied to the structured fixture.
        assert.equal(r.evaluation.metrics[key], 90000);
        assert.ok(r.evaluation.assumptionsUsed.some(a => a.key === 'hourly_opportunity_cost' && a.value === 50));
        assert.equal(kernel(tc.baselinePrompt + ' My time costs $60/hour.').evaluation.metrics[key], value);
      } else assert.equal(r.evaluation.metrics[key], value, tc.id + ' ' + key);
    }
  }
});

for (const query of [
  'Vendor wants $29,400/yr for 40 seats. Only 24 people log in. Should we renew?',
  'SaaS renewal: 40 seats at $61.25/month, 48 active. Should we renew?',
  'Draft a short email to our supplier requesting a new quote.',
  'Write a poem about the moon.',
  'Which database should our team migrate to?',
]) {
  test('compact API parity for ' + query, async () => {
    const worker = (await import('../mcp/worker.mjs')).default;
    const call = args => handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'tools/call',
      params: { name: 'preflight', arguments: args } }).result;
    const args = { query, council: false };
    const full = call(args);
    const small = call({ ...args, compact: true });
    assert.equal(TOOLS[0].inputSchema.properties.compact.type, 'boolean');
    assert.equal(small.content[0].text, full.structuredContent.prompt);
    assert.equal(small.structuredContent.route, full.structuredContent.route);
    assert.equal(small.structuredContent.gateAction, full.structuredContent.gateAction);
    assert.equal(small.structuredContent.singleCallComplete, true);
    assert.ok(!('prompt' in small.structuredContent));
    assert.ok(JSON.stringify(small).length < JSON.stringify(full).length);
    const e = full.structuredContent.evaluation;
    if (e) {
      assert.deepEqual(small.structuredContent.metrics, e.metrics);
      assert.equal(small.structuredContent.score, e.scoring.deterministicScore);
      assert.deepEqual(small.structuredContent.flags, e.triggeredFlags.map(f => f.id));
      assert.ok(small.structuredContent.flags.every(Boolean));
    }
    for (const route of ['run','preflight']) {
      const res = await worker.fetch(new Request('https://example.org/api/' + route, {
        method: 'POST', body: JSON.stringify({ ...args, compact: true }),
      }));
      assert.equal(res.status, 200);
      const { version, prompt, ...summary } = await res.json();
      assert.equal(version, small.structuredContent.engineVersion);
      if (route === 'preflight') {
        assert.equal(prompt, small.content[0].text);
        assert.deepEqual(summary, JSON.parse(JSON.stringify(small.structuredContent)));
      } else {
        assert.equal(prompt, kernel(query, { council: false }).prompt);
      }
    }
  });
}

test('compact CLI returns one JSON value, retaining withheld scores and instructions', () => {
  const query = 'SaaS renewal: 40 seats at $61.25/month, 48 active. Should we renew?';
  const cli = flag => JSON.parse(execFileSync(process.execPath, ['cli/index.mjs', 'run', flag, query], {encoding:'utf8'}));
  const full = cli('--json');
  const small = cli('--compact');
  assert.equal(small.gateAction, 'ASK_FIRST');
  assert.equal(small.score, null);
  assert.equal(small.prompt, full.prompt);
  assert.ok(!('contract' in small));
});

test('all 24 directory links serve current checklists and match the Worker routes', async () => {
  const { default: worker } = await import('../mcp/worker.mjs');
  const { ENGINE_VERSION, PACKS } = await import('../core/index.mjs');
  const html = await readFile(new URL('../docs/packs.html', import.meta.url), 'utf8');
  const expected = PACKS.map(p => './checks/' + p.id + '.txt');
  const actual = [...html.matchAll(/class="pack-item" href="([^"]+)"/g)].map(m => m[1]);
  assert.equal(actual.length, 24);
  assert.deepEqual(actual.sort(), expected.sort());
  for (const file of actual) {
    const checklist = await readFile(new URL('../docs/' + file, import.meta.url), 'utf8');
    const name = file.slice('./checks/'.length);
    assert.ok(checklist.split('\n')[0].includes('(' + name.slice(0, -4) + ') · v' + ENGINE_VERSION));
    const url = 'https://flawgate-mcp.parasjaveri.workers.dev/' + name;
    const r = await worker.fetch(new Request(url));
    assert.equal(r.status, 200);
    assert.ok((await r.text()).split('\n')[0].includes(ENGINE_VERSION));
  }
});

test('an overall gain cannot mask an existing adversarial check breaking', () => {
  const baseline = { adversarialPassed: 30, adversarialTotal: 33 };
  const green = { checkPassed: true, corePassed: true, fuzzPassed: true, outputGatePassed: true };
  const result = evaluatePromotionGate(baseline,
    { ...green, adversarialPassed: 32, adversarialTotal: 33, adversarialRegressions: 1 });
  assert.equal(result.decision, 'REJECT_REGRESSION');
  assert.equal(result.regressions, 1);
  assert.equal(result.eligibleToPromote, false);
  assert.equal(evaluatePromotionGate(baseline, { ...green, ...baseline }).eligibleToPromote, false);
});

test('base cost only when usage exceeds capacity, no implied savings or score', () => {
  const res = kernel('SaaS renewal: 50 paid licenses at $70/seat/mo, 55 users are active.');
  assert.deepEqual(res.evaluation.metrics, { currency: 'USD', quoted_monthly_base: 3500, quoted_annual_base: 42000 });
  assert.equal(res.evaluation.scoring.deterministicScore, null);
  assert.equal(res.gateAction, 'ASK_FIRST');
  assert.match(res.prompt, /quoted_annual_base=42000/);
});

test('grouped counts and contradictory ratio variants keep their sign and precision', () => {
  for (const [active, paid] of [[-2,40], [1.5,40], [40,0], [48,40], [32,40.5]]) {
    const r = kernel('SaaS renewal: ' + active + '/' + paid + ' seats active at $50/seat/month.');
    assert.equal(r.evaluation.inputs.active_seats, active);
    assert.equal(r.evaluation.inputs.seats, paid);
    assert.equal(r.evaluation.scoring.deterministicScore, null);
    assert.equal(r.evaluation.metrics.annual_unused_seat_waste, undefined);
  }
  const q = kernel('SaaS renewal: 1,050 out of 1,200 paid licenses are active at $20/seat/mo.');
  assert.equal(q.evaluation.metrics.annual_unused_seat_waste, 36000);
});

for (const [query, action, marker] of [
  ['Write a tagline about auto-renewal reminders.', 'ANSWER_NOW', /only the requested output/],
  ['Explain a mortgage in everyday language.', 'ANSWER_NOW', /Answer directly/],
  ['I need our hybrid work policy in writing before I take the job offer.', 'ANSWER_NOW', /Answer directly/],
  ['Draft an email asking the hotel to keep our room until midnight.', 'ANSWER_NOW', /only the requested output/],
  ['Turn the following into JSON only: ticket open, owner unknown.', 'ANSWER_NOW', /only the requested output/],
  ['Summarize this report: the test passed, the release is pending.', 'ANSWER_NOW', /only the requested output/],
  ['What does my lease say about pets?', 'ASK_FIRST', /relevant excerpt/],
  ['I uploaded a screenshot. What does it say?', 'ASK_FIRST', /relevant excerpt/],
  ['Before teaching me Python, ask me just 3 questions about my experience.', 'ASK_FIRST', /3 focused questions/],
  ['Which headset should I buy?', 'ASK_FIRST', /main use/],
  ['Draft an email.', 'ASK_FIRST', /who will read/],
  ['Help me.', 'ASK_FIRST', /identify the situation/],
]) {
  test('task before topic: ' + query, () => {
    const r = kernel(query);
    assert.equal(r.gateAction, action);
    assert.equal(r.clarity.gateAction, action);
    assert.equal(r.pluginId, null);
    assert.equal(r.signatureClosing, null);
    assert.match(r.prompt, marker);
    assert.doesNotMatch(r.prompt, /ASK_ONLY_IF_STILL_UNKNOWN|ROUND_TABLE_4|annual base salary|LOCKED_MATH/);
  });
}

test('explicit requests retain control over general routing', () => {
  const q = 'I uploaded a screenshot. What does it say?';
  for (const opts of [{ askFirst: false }, { assumeAndRun: true }]) {
    const r = kernel(q, opts);
    assert.equal(r.gateAction, 'ANSWER_NOW');
    assert.equal(r.clarity.gateAction, 'ANSWER_NOW');
    assert.doesNotMatch(r.prompt, /questionnaire/);
  }
  assert.match(kernel('Suggest a tagline', { council: true }).prompt, /ROUND_TABLE_4/);
  assert.match(kernel('Ask me one question', { voiceMode: true }).prompt, /VOICE_CONVERSATION_MODE/);
  assert.equal(kernel('Write an email about a delay', { docType: 'email' }).route, 'output_gate');
  assert.equal(kernel('Explain a mortgage.', { arena: 'home-loan-emi' }).pluginId, 'home-loan-emi');
});

test('writing terms do not suppress a real seat calculation', () => {
  const q = 'SaaS renewal: 18 seats at $10/month, 12 active. What should I say? Two sentences.';
  const r = kernel(q);
  assert.equal(r.pluginId, 'saas-vendor');
  assert.equal(r.evaluation.metrics.annual_unused_seat_waste, 720);
  assert.equal(kernel('Give me a headline about auto-renewal', { arena: 'saas-vendor' }).gateAction, 'ASK_FIRST');
});

import { preSubmit } from '../cli/codex-submit.mjs';
import { runRequest } from '../mcp/protocol.mjs';
import { parseRawText } from '../core/parser.mjs';

for (const [query, topic] of [
  ['Which MacBook should I buy for my current workflow?', /cloud/],
  ['Which laptop should I buy?', /cloud/],
  ['Which CRM should we buy for our sales team?', /integrations/],
  ['Which dishwasher should we buy?', /capacity/],
  ['Which camera should I buy under $800?', /photograph/],
]) {
  test('selection reaches kernel, MCP and hook for ' + query, () => {
    const k = kernel(query);
    const m = runRequest({query,compact:true});
    const h = preSubmit({hook_event_name:'UserPromptSubmit',prompt:query});
    const live = JSON.parse(execFileSync(process.execPath,['cli/codex-entry.mjs'],{
      input:JSON.stringify({hook_event_name:'UserPromptSubmit',prompt:query}),encoding:'utf8'
    }));
    assert.deepEqual(live,h);
    assert.equal(k.gateAction,'ASK_FIRST');
    assert.equal(m.gateAction,k.gateAction);
    assert.match(m.decision.question,topic);
    assert.ok(h.hookSpecificOutput.additionalContext.includes(k.decision.question));
    assert.match(h.systemMessage,topic);
    assert.doesNotMatch(m.prompt,/LOCKED_MATH|quoted retail|BUY\|NEGOTIATE/i);
  });
}

test('honor context and opt outs without transferring facts across requests', () => {
  const query = 'Which MacBook should I buy?';
  const known = runRequest({query,user_profile:{decision_context:{workload:'Xcode',constraint:'battery life'}}});
  assert.equal(known.gateAction,'ANSWER_NOW');
  assert.equal(kernel(query).gateAction,'ASK_FIRST');
  assert.equal(kernel(query+' No follow-up questions.').decision.question,null);
  assert.equal(kernel(query,{assumeAndRun:true}).gateAction,'ANSWER_NOW');
  assert.doesNotMatch(kernel(query+' My budget is $1200. I run Docker.').decision.question,/budget|cloud/i);
  assert.equal(kernel(query+' I use cloud AI and only API requests are slow.').gateAction,'ANSWER_NOW');
  assert.equal(kernel('Which font should I use for a pricing page?').decision,undefined);
});

test('gear prices retain their meaning across word order and multiple amounts', () => {
  const price = text => parseRawText(text,{arena:'gadgets-gear'}).inputs.quoted_price;
  for (const text of ['My budget is $2000','I have USD 2000 for a MacBook','up to Rs 85000',
    'MacBook $1300 max','MacBook $60 per month','MacBook $1500 or $1700']) {
    assert.equal(price(text),undefined,text);
  }
  const quote = runRequest({query:'Is the camera worth buying? My budget is $950. Seller quoted $720.', compact:true});
  assert.equal(quote.metrics.gross_3yr_outlay,720);
  for (const text of ['My budget is $2000. Seller quoted $1800 for a MacBook.',
    'The MacBook costs USD 1800, my limit is USD 2500.', 'MacBook $1800, previous gen $1400']) {
    assert.equal(price(text),1800,text);
  }
});

import {deliver} from '../core/delivery.mjs';
const deviceQuery = 'Which MacBook should I buy for my current workflow?';
const capacityQuery = 'We pay USD 50 per seat per month for 20 seats. Only 12 are active. What is the annual unused capacity cost?';

test('direct reply and follow-up are scoped to the supplied request',()=>{
  const first=deliver(deviceQuery);
  assert.equal(first.action,'clarify');
  assert.match(first.text,/cloud/);
  const reply='My budget is USD 1800. Docker is fine. Only remote API requests are slow.';
  const next=deliver(deviceQuery,{reply});
  assert.equal(next.action,'continue');
  assert.ok(next.text.includes(reply) && next.text.includes(deviceQuery));
  assert.doesNotMatch(next.text,/LOCKED_MATH/);
  assert.equal(deliver(deviceQuery).text,first.text);
  assert.doesNotMatch(deliver(deviceQuery,{reply:'New topic: explain SQL.'}).text,/MacBook/);
  assert.equal(runRequest({query:deviceQuery,compact:true}).directReply,first.text);
  assert.equal(runRequest({query:deviceQuery,clarification:reply}).gateAction,'ANSWER_NOW');
  assert.throws(()=>deliver('Explain SQL',{reply:'old context'}));
});

test('check an annual unused-seat claim with an independent calculation',()=>{
  for(const [answer,status] of [['USD 12000','conflict'],['$4,800','amount-matches'],['GBP 4800','conflict'],
    ['USD 4800 per month','ambiguous'],['USD 4800 and USD 12000','ambiguous'],['none','ambiguous']]){
    const r=deliver(capacityQuery,{answer});
    assert.equal(r.verification,status);
    assert.match(r.text,/USD 4800/);
  }
  assert.equal(runRequest({query:capacityQuery,answer_to_check:'USD 12000'}).verification.status,'conflict');
  assert.equal(deliver('How much is my subscription?',{answer:'$4800'}).verification,'unchecked');
  assert.equal(deliver(capacityQuery+' Apply a 10% discount.').action,'continue');
});

test('opt-in direct proxy skips generation and keeps the original question across a reply',async t=>{
  const bodies=[];
  const upstream=createServer(async(req,res)=>{
    let s='';for await(const c of req)s+=c;
    bodies.push(JSON.parse(s));res.end('{}');
  });
  const proxy=createProxyServer({upstreamBaseUrl:await listen(upstream),quiet:true,apiKey:''});
  t.after(()=>{proxy.close();upstream.close()});
  const url=await listen(proxy)+'/chat/completions';
  const user=content=>({role:'user',content});
  const send=async(messages,extra={},mode='auto')=>(await fetch(url,{method:'POST',headers:{
    'content-type':'application/json','x-flawgate-delivery':'direct','x-flawgate-mode':mode
  },body:JSON.stringify({messages,model:'test',...extra})})).json();
  const ask=(await send([user(deviceQuery)])).choices[0].message;
  assert.match(ask.content,/cloud/);
  assert.match((await send([user(capacityQuery)])).choices[0].message.content,/4800/);
  assert.equal(bodies.length,0);
  await send([user(deviceQuery),ask,user('I use Docker. Only remote API requests are slow.')]);
  assert.match(bodies[0].messages.at(-1).content,/MacBook[\s\S]*Docker/);
  assert.equal(bodies[0].messages.at(-1).role,'user');
  await send([user(deviceQuery)],{},'off');
  await send([user(deviceQuery)],{tools:[]});
  await send([user(deviceQuery)],{stream:true});
  assert.equal(bodies.length,4);
});

test('explicit decision records survive restart, isolate folders and expire',async t=>{
  const {remember}=await import('../cli/decision-memory.mjs');
  const fs=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const home=await fs.mkdtemp(join(tmpdir(),'fg-note-'));
  t.after(()=>fs.rm(home,{recursive:true,force:true}));
  const env={home,cwd:home,now:100};
  const resume='laptop';
  await remember(deviceQuery,{remember:resume},env);
  await remember('',{resume,reply:'Docker runs fine. My budget is USD 1800.'},env);
  const r=await remember('',{resume,reply:'Actually USD 1400.'},env);
  assert.match(r.text,/Docker[\s\S]*1400/);
  await assert.rejects(remember('',{resume},{...env,cwd:tmpdir()}));
  await assert.rejects(remember('',{resume},{...env,now:9*86400000}));
  await remember(deviceQuery,{remember:resume},env);
  await remember('',{forget:resume},env);
  await assert.rejects(remember('',{resume},env));
});
test('metric checks preserve scope, signed values, missing evidence and assumptions',async()=>{
  const {checkMetric}=await import('../core/metric-check.mjs');
  const r=kernel(capacityQuery);
  assert.equal(checkMetric(r,'year1_cost=4800').absoluteError,7200);
  assert.equal(runRequest({query:capacityQuery,answer_to_check:'monthly_burn=1000'}).verification.status,'value-matches');
  for(const a of ['year1_cost=1e4','__proto__=1','missing=0','monthly_burn=NaN'])
    assert.equal(checkMetric(r,a).status,'unchecked');
  assert.equal(checkMetric({...r,mixedCurrency:{detected:true}},'monthly_burn=1000').status,'unchecked');
});
test('conversation responds to changed circumstances and clears previous state',async()=>{
  const {workflow,scenarios}=await import('../core/workflow.mjs');
  const r=workflow({},scenarios.cloud);
  assert.equal(r.state.issue,'cloud');
  assert.equal(workflow(r.state,scenarios.replace).state.replace,true);
  assert.equal(workflow(r.state,scenarios.local).state.issue,'local');
  assert.equal(workflow(r.state,scenarios.memory).state.issue,'memory');
  assert.equal(workflow(r.state,'reset').state.issue,null);
  assert.equal(workflow({},'I am not having slow API requests').ask,true);
});

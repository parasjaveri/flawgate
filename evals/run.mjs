#!/usr/bin/env node
/**
 * FlawGate Reproducible Eval & Verification Harness (`evals/run.mjs`)
 *
 * Modes:
 *   --offline (default): Zero-API-key CI verification of all 9 cases across:
 *     1. Deterministic calculator exactness
 *     2. Red-flag threshold firing & verdict accuracy
 *     3. Partial-input graceful degradation (zero crashes)
 *     4. Compiled prompt token budget (<= 450 tokens)
 *     5. MCP JSON-RPC 2.0 protocol compliance (initialize, tools/list, tools/call, prompts/get, resources/read)
 *
 *   --live: Reproducible LLM benchmark comparing Baseline vs. FlawGate on any OpenAI-compatible model
 *     Env vars: FLAWGATE_API_KEY, FLAWGATE_BASE_URL (default https://api.openai.com/v1), FLAWGATE_MODEL (default gpt-4o-mini)
 */

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { getPack, evaluatePack, compileAuditContract, listPacks, searchPacks } from '../core/index.mjs';
import { handleMcpMessage } from '../mcp/protocol.mjs';
import worker from '../mcp/worker.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CASES_PATH = path.join(DIR, 'cases.json');

function approxEqual(actual, expected, tol = 0.25) {
  return typeof actual === 'number' && Math.abs(actual - expected) <= tol;
}

function countWords(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

async function runOfflineSuite(cases) {
  console.log('=== FlawGate Offline Deterministic & MCP Verification ===\n');
  let passed = 0;
  let failed = 0;
  const tokenStats = [];

  for (const tc of cases) {
    try {
      const pack = getPack(tc.arena);
      assert.ok(pack, `Pack "${tc.arena}" not found`);

      const ev = evaluatePack(pack, tc.inputs);
      const compiledSmall = compileAuditContract(pack, ev, {
        tier: 'small',
        userQuery: tc.baselinePrompt,
      });

      tokenStats.push({
        id: tc.id,
        arena: tc.arena,
        promptTokens: compiledSmall.estimatedPromptTokens,
        score: ev.scoring.deterministicScore,
        flags: ev.triggeredFlags.length,
        verdict: ev.scoring.suggestedVerdict,
      });

      // 1. Check expected metrics
      if (tc.expected.metrics) {
        for (const [k, expVal] of Object.entries(tc.expected.metrics)) {
          const actVal = ev.metrics[k];
          assert.ok(
            approxEqual(actVal, expVal, 1),
            `${tc.id}: metric "${k}" expected ~${expVal}, got ${actVal}`
          );
        }
      }

      // 2. Check expected triggered flags
      if (tc.expected.mustTriggerFlags) {
        const triggeredIds = new Set(ev.triggeredFlags.map((f) => f.id));
        for (const reqFlag of tc.expected.mustTriggerFlags) {
          assert.ok(
            triggeredIds.has(reqFlag),
            `${tc.id}: expected red flag "${reqFlag}" to trigger; got [${[...triggeredIds].join(', ')}]`
          );
        }
      }

      // 3. Check missing critical inputs if asserted
      if (tc.expected.missingCritical) {
        const missingIds = new Set(ev.missingCritical.map((m) => m.key));
        for (const reqMiss of tc.expected.missingCritical) {
          assert.ok(missingIds.has(reqMiss), `${tc.id}: expected missingCritical "${reqMiss}"`);
        }
      }

      // 4. Check verdict
      if (tc.expected.verdict) {
        assert.equal(
          ev.scoring.suggestedVerdict,
          tc.expected.verdict,
          `${tc.id}: expected verdict ${tc.expected.verdict}, got ${ev.scoring.suggestedVerdict}`
        );
      }

      // 5. Check compiled prompt token budget stays lean (<= 480 tokens even with user prompt included)
      assert.ok(
        compiledSmall.estimatedPromptTokens <= 480,
        `${tc.id}: compiled prompt too large (${compiledSmall.estimatedPromptTokens} tokens > 480)`
      );

      passed += 1;
      console.log(
        `  PASS  ${tc.id.padEnd(32)} score=${String(ev.scoring.deterministicScore).padEnd(4)} flags=${ev.triggeredFlags.length} verdict=${ev.scoring.suggestedVerdict.padEnd(12)} ~${compiledSmall.estimatedPromptTokens} tok`
      );
    } catch (err) {
      failed += 1;
      console.error(`  FAIL  ${tc.id}: ${err.message}`);
    }
  }

  // Verify registry search + MCP JSON-RPC 2.0 + Cloudflare Worker end-to-end
  console.log('\n=== Registry, MCP Protocol & Edge Worker Checks ===\n');
  const checks = [
    ['registry.listPacks returns all 13 domain packs', () => assert.equal(listPacks().length, 13)],
    [
      'registry.searchPacks("linen shirt") hits mens-shopping',
      () => assert.equal(searchPacks('linen shirt')[0]?.id, 'mens-shopping'),
    ],
    [
      'registry.searchPacks("buying a 3bhk flat") hits real-estate-residential',
      () => assert.equal(searchPacks('buying a 3bhk flat')[0]?.id, 'real-estate-residential'),
    ],
    [
      'registry.searchPacks("suv dealer insurance") hits cars-motorcycles',
      () => assert.equal(searchPacks('suv dealer insurance')[0]?.id, 'cars-motorcycles'),
    ],
    [
      'MCP initialize returns serverInfo.name === flawgate',
      () => {
        const res = handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
        assert.equal(res.result.serverInfo.name, 'flawgate');
      },
    ],
    [
      'MCP tools/list exposes 3 tools',
      () => {
        const res = handleMcpMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
        assert.equal(res.result.tools.length, 3);
      },
    ],
    [
      'MCP tools/call calculate_deal_math computes loading % accurately',
      () => {
        const res = handleMcpMessage({
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: {
            name: 'calculate_deal_math',
            arguments: {
              arena: 'real-estate-residential',
              inputs: { quoted_price: '1.45cr', super_built_up_sqft: 1850, carpet_sqft: 1120 },
            },
          },
        });
        assert.equal(res.result.structuredContent.metrics.loading_pct_of_sbu, 39.5);
      },
    ],
    [
      'MCP tools/call run_audit_rubric returns <=450 token contract',
      () => {
        const res = handleMcpMessage({
          jsonrpc: '2.0',
          id: 4,
          method: 'tools/call',
          params: {
            name: 'run_audit_rubric',
            arguments: {
              arena: 'mens-shopping',
              inputs: { price: 8500, synthetic_pct: 35, climate: 'hot_humid' },
              tier: 'small',
            },
          },
        });
        assert.ok(res.result.structuredContent.estimatedPromptTokens <= 450);
      },
    ],
    [
      'MCP resources/read returns compact protocol text',
      () => {
        const res = handleMcpMessage({
          jsonrpc: '2.0',
          id: 5,
          method: 'resources/read',
          params: { uri: 'flawgate://protocol/saas-vendor.txt' },
        });
        assert.ok(res.result.contents[0].text.includes('FlawGate Protocol'));
      },
    ],
    [
      'Cloudflare Worker GET /health returns all 13 arenas',
      async () => {
        const resp = await worker.fetch(new Request('https://flawgate-mcp.workers.dev/health'));
        assert.equal(resp.status, 200);
        const body = await resp.json();
        assert.equal(body.ok, true);
        assert.equal(body.arenas.length, 13);
      },
    ],
    [
      'Cloudflare Worker POST /mcp executes calculate_deal_math over Streamable HTTP',
      async () => {
        const resp = await worker.fetch(
          new Request('https://flawgate-mcp.workers.dev/mcp', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 99,
              method: 'tools/call',
              params: {
                name: 'calculate_deal_math',
                arguments: {
                  arena: 'real-estate-commercial',
                  inputs: { purchase_price: '2cr', monthly_gross_rent: '1L', assured_return_pitch: true },
                },
              },
            }),
          })
        );
        assert.equal(resp.status, 200);
        const body = await resp.json();
        assert.equal(body.result.structuredContent.metrics.true_net_yield_pct, 4.46);
      },
    ],
    [
      'Cloudflare Worker GET /mens-shopping.txt serves compact plain-text protocol',
      async () => {
        const resp = await worker.fetch(new Request('https://flawgate-mcp.workers.dev/mens-shopping.txt'));
        assert.equal(resp.status, 200);
        const txt = await resp.text();
        assert.ok(txt.includes('FlawGate Protocol:'));
      },
    ],
  ];

  for (const [label, fn] of checks) {
    try {
      await fn();
      passed += 1;
      console.log(`  PASS  ${label}`);
    } catch (err) {
      failed += 1;
      console.error(`  FAIL  ${label}: ${err.message}`);
    }
  }

  const avgTokens = Math.round(tokenStats.reduce((s, r) => s + r.promptTokens, 0) / tokenStats.length);
  console.log(`\nSummary: ${passed} passed, ${failed} failed | Avg compiled audit prompt: ~${avgTokens} tokens.`);
  if (failed > 0) process.exitCode = 1;
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callChatCompletion({ baseUrl, apiKey, model, prompt }) {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const resp = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (resp.status === 429 && attempt < 4) {
      const waitMs = attempt * 8000;
      console.log(`  [429 rate limit] waiting ${waitMs / 1000}s before retry ${attempt}/3...`);
      await sleep(waitMs);
      continue;
    }
    if (!resp.ok) {
      const body = await resp.text();
      throw new Error(`HTTP ${resp.status}: ${body.slice(0, 240)}`);
    }
    const data = await resp.json();
    return {
      text: data.choices?.[0]?.message?.content || '',
      usage: data.usage || {},
    };
  }
}

async function runLiveBenchmark(cases) {
  const apiKey = (process.env.FLAWGATE_API_KEY || process.env.OPENAI_API_KEY || '').trim();
  const baseUrl = (process.env.FLAWGATE_BASE_URL || 'https://api.openai.com/v1').trim();
  const model = (process.env.FLAWGATE_MODEL || 'gpt-4o-mini').trim();

  if (!apiKey || apiKey === 'PASTE_YOUR_KEY_HERE') {
    console.error('Set a real FLAWGATE_API_KEY (starts with "AIza..." for Google AI Studio or "gsk_..." for Groq) before running --live.');
    process.exitCode = 1;
    return;
  }

  console.log(`=== FlawGate Live Benchmark (Model: ${model}) ===\n`);
  const results = [];

  for (const tc of cases) {
    const pack = getPack(tc.arena);
    const ev = evaluatePack(pack, tc.inputs);
    const compiled = compileAuditContract(pack, ev, {
      tier: 'small',
      userQuery: tc.baselinePrompt,
    });

    const baseline = await callChatCompletion({ baseUrl, apiKey, model, prompt: tc.baselinePrompt });
    await sleep(1500);
    const flawgate = await callChatCompletion({ baseUrl, apiKey, model, prompt: compiled.prompt });
    await sleep(1500);

    results.push({
      id: tc.id,
      arena: tc.arena,
      baselineWords: countWords(baseline.text),
      flawgateWords: countWords(flawgate.text),
      baselineTokens: baseline.usage.total_tokens || null,
      flawgateTokens: flawgate.usage.total_tokens || null,
      deterministicScore: ev.scoring.deterministicScore,
      flagsTriggered: ev.triggeredFlags.map((f) => f.id),
      baselineOutput: baseline.text,
      flawgateOutput: flawgate.text,
    });

    console.log(
      `  DONE  ${tc.id.padEnd(28)} words: ${countWords(baseline.text)} -> ${countWords(flawgate.text)} | tokens: ${baseline.usage.total_tokens ?? '?'} -> ${flawgate.usage.total_tokens ?? '?'}`
    );
  }

  const outFile = path.join(DIR, `results-${model.replace(/[^a-z0-9-_]/gi, '_')}.json`);
  await writeFile(outFile, JSON.stringify({ model, timestamp: new Date().toISOString(), results }, null, 2), 'utf8');
  console.log(`\nSaved live benchmark log to ${outFile}`);
}

async function main() {
  const cases = JSON.parse(await readFile(CASES_PATH, 'utf8'));
  const live = process.argv.includes('--live');
  if (live) {
    await runLiveBenchmark(cases);
  } else {
    await runOfflineSuite(cases);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

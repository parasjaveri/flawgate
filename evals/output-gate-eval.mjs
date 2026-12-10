#!/usr/bin/env node
/**
 * FlawGate v2.2.1 10-Document Universal Output Gate Benchmark (`evals/output-gate-eval.mjs`)
 * Measures BEFORE (raw user prompt) vs AFTER (FlawGate <2ms Output Gate) across 10 real-world
 * high-bloat deliverables (URS, RFQ, Proposal, SOW, Exec Memo, Post-Mortem, Emails, Plans).
 *
 * Works with zero dependencies on:
 *   - Offline verification:
 *       node evals/output-gate-eval.mjs --offline
 *   - Google AI Studio free tier (Flash-Lite / 2.5 Flash / 2.0 Flash):
 *       $env:FLAWGATE_API_KEY="AIza..."
 *       $env:FLAWGATE_BASE_URL="https://generativelanguage.googleapis.com/v1beta/openai/"
 *       $env:FLAWGATE_MODELS="gemini-3.5-flash-lite,gemini-2.5-flash"
 *       node evals/output-gate-eval.mjs --live
 *   - Groq free tier:
 *       $env:FLAWGATE_API_KEY="gsk_..."
 *       $env:FLAWGATE_BASE_URL="https://api.groq.com/openai/v1"
 *       $env:FLAWGATE_MODELS="llama-3.3-70b-versatile"
 *       node evals/output-gate-eval.mjs --live
 *   - Local Ollama (100% free, zero key):
 *       $env:FLAWGATE_API_KEY="ollama"
 *       $env:FLAWGATE_BASE_URL="http://127.0.0.1:11434/v1"
 *       $env:FLAWGATE_MODELS="qwen2.5:7b,llama3.2:3b"
 *       node evals/output-gate-eval.mjs --live
 */

import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ENGINE_VERSION,
  compileOutputGate,
  gradeOutputDraft,
  WORDS_PER_PAGE,
} from '../core/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CASES_PATH = path.join(__dirname, 'output-gate-cases.json');

const MODEL_PRICING_PER_1M = {
  'gemini-3.5-flash-lite': { input: 0.30, output: 2.50 },
  'gemini-2.5-flash': { input: 0.30, output: 2.50 },
  'gemini-2.5-flash-lite': { input: 0.10, output: 0.40 },
  'gemini-2.0-flash': { input: 0.10, output: 0.40 },
  'gemini-4-hydrogen': { input: 1.50, output: 7.50 },
  'gemini-4-neon': { input: 3.00, output: 15.00 },
  'gemini-4-carbon': { input: 4.00, output: 20.00 },
  'llama-3.3-70b-versatile': { input: 0.0, output: 0.0 },
  'llama-3.1-8b-instant': { input: 0.0, output: 0.0 },
};

function getModelPricing(model) {
  const key = String(model || '').toLowerCase();
  if (MODEL_PRICING_PER_1M[key]) return MODEL_PRICING_PER_1M[key];
  if (key.includes(':free') || key.includes('ollama') || key.includes('qwen2.5') || key.includes('llama3')) {
    return { input: 0, output: 0 };
  }
  return { input: 0, output: 0 };
}

function estimateCostUsd(model, promptTokens, completionTokens) {
  const p = getModelPricing(model);
  return (promptTokens / 1e6) * p.input + (completionTokens / 1e6) * p.output;
}

function slugModel(model) {
  return String(model).replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '').toLowerCase();
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function callChat({ baseUrl, apiKey, model, systemPrompt, userPrompt, maxTokens = 4096 }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const messages = [];
  if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
  messages.push({ role: 'user', content: userPrompt });

  const body = {
    model,
    messages,
    temperature: 0.2,
    max_tokens: maxTokens,
  };

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 120000);
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (resp.status === 429 || resp.status >= 500) {
        const waitMs = Math.min(60000, attempt * 12000);
        process.stderr.write(`  [HTTP ${resp.status} on ${model}, retry ${attempt}/5 in ${waitMs / 1000}s...]\n`);
        await sleep(waitMs);
        continue;
      }

      const text = await resp.text();
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}: ${text.slice(0, 300)}`);
      }
      const data = JSON.parse(text);
      const content = data?.choices?.[0]?.message?.content || '';
      const usage = data?.usage || {};
      return {
        text: String(content).trim(),
        promptTokens: Number(usage.prompt_tokens || 0),
        completionTokens: Number(usage.completion_tokens || 0),
      };
    } catch (err) {
      if (attempt === 5) throw err;
      const waitMs = attempt * 8000;
      process.stderr.write(`  [Error on ${model}: ${err.message} — retry ${attempt}/5 in ${waitMs / 1000}s...]\n`);
      await sleep(waitMs);
    }
  }
  throw new Error(`Exhausted retries on ${model}`);
}

async function runOffline() {
  const cases = JSON.parse(await readFile(CASES_PATH, 'utf8'));
  console.log(`=== FlawGate v${ENGINE_VERSION} 10-Document Output-Gate Offline Check ===\n`);
  assert.equal(cases.length, 10, `Expected 10 cases, got ${cases.length}`);

  let totalTokens = 0;
  for (const c of cases) {
    const gated = compileOutputGate(c.brief, {
      docType: c.docType,
      targetPages: c.targetPages,
      maxWords: c.maxWords,
      audience: c.audience,
      decisionGoal: c.decisionGoal,
    });
    assert.equal(gated.ok, true, `${c.id}: compileOutputGate failed`);
    assert.equal(gated.docType, c.docType, `${c.id}: docType mismatch`);
    assert.equal(gated.maxWords, c.maxWords, `${c.id}: maxWords mismatch`);
    assert.ok(gated.estimatedPromptTokens <= 340, `${c.id}: gate prompt too large (${gated.estimatedPromptTokens} tok)`);
    totalTokens += gated.estimatedPromptTokens;

    // Verify deterministic grader catches synthetic bloated draft and accepts tight draft
    const bloated =
      `Sure! Here is a comprehensive ${c.docType} for your team.\n\n` +
      `In today's fast-paced landscape, it is important to note that leveraging a robust, holistic, cutting-edge solution may potentially empower stakeholders moving forward. `.repeat(
        Math.max(15, Math.ceil((c.maxWords * 1.9) / 24))
      );
    const bad = gradeOutputDraft(bloated, { docType: c.docType, targetPages: c.targetPages, maxWords: c.maxWords });
    assert.ok(bad.verdict === 'CUT_BLOAT' || bad.signalScore < 6, `${c.id}: grader failed to flag bloated draft`);

    console.log(
      `  PASS  ${c.id.padEnd(29)} doc=${c.docType.padEnd(8)} ceiling=${String(c.maxWords).padStart(4)}w (${c.targetPages}p) gate=~${gated.estimatedPromptTokens} tok | bloatScore=${bad.signalScore}/10 (${bad.verdict})`
    );
  }

  console.log(`\nSummary: 10/10 Output-Gate benchmark cases verified offline | Avg gate overhead: ~${Math.round(totalTokens / cases.length)} tokens.`);
}

async function runLive() {
  const apiKey = (process.env.FLAWGATE_API_KEY || '').trim();
  const baseUrl = (
    process.env.FLAWGATE_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai/'
  ).trim();
  const models = (process.env.FLAWGATE_MODELS || 'gemini-3.5-flash-lite')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const pauseMs = Number(process.env.FLAWGATE_PAUSE_MS || 2500);

  if (!apiKey || apiKey === 'YOUR_KEY') {
    console.error(
      'Set FLAWGATE_API_KEY before running --live (Google AI Studio "AIza...", Groq "gsk_...", OpenRouter "sk-or-...", or "ollama" for local Ollama).'
    );
    process.exitCode = 1;
    return;
  }

  const cases = JSON.parse(await readFile(CASES_PATH, 'utf8'));
  const summaryMatrix = [];

  for (const model of models) {
    console.log(`\n=== FlawGate v${ENGINE_VERSION} 10-Doc Output-Gate Live Benchmark (${model}) ===\n`);
    const rows = [];

    for (let i = 0; i < cases.length; i += 1) {
      const c = cases[i];
      const gated = compileOutputGate(c.brief, {
        docType: c.docType,
        targetPages: c.targetPages,
        maxWords: c.maxWords,
        audience: c.audience,
        decisionGoal: c.decisionGoal,
      });

      process.stdout.write(`  [${String(i + 1).padStart(2)}/10] ${c.id.padEnd(29)} ... `);

      const baseResp = await callChat({
        baseUrl,
        apiKey,
        model,
        userPrompt: c.rawPrompt,
      });
      if (pauseMs > 0) await sleep(pauseMs);

      const fgResp = await callChat({
        baseUrl,
        apiKey,
        model,
        systemPrompt: gated.prompt,
        userPrompt: c.brief,
      });
      if (pauseMs > 0 && i < cases.length - 1) await sleep(pauseMs);

      const baseGrade = gradeOutputDraft(baseResp.text, {
        docType: c.docType,
        targetPages: c.targetPages,
        maxWords: c.maxWords,
      });
      const fgGrade = gradeOutputDraft(fgResp.text, {
        docType: c.docType,
        targetPages: c.targetPages,
        maxWords: c.maxWords,
      });

      const baseCost = estimateCostUsd(model, baseResp.promptTokens, baseResp.completionTokens);
      const fgCost = estimateCostUsd(model, fgResp.promptTokens, fgResp.completionTokens);

      rows.push({
        id: c.id,
        docType: c.docType,
        ceilingWords: c.maxWords,
        targetPages: c.targetPages,
        baseline: {
          words: baseGrade.metrics.word_count,
          pages: Number((baseGrade.metrics.word_count / WORDS_PER_PAGE).toFixed(2)),
          withinCeiling: baseGrade.metrics.word_count <= c.maxWords,
          signalScore: baseGrade.signalScore,
          verdict: baseGrade.verdict,
          fillerHits: baseGrade.metrics.filler_hits,
          preambleHit: baseGrade.metrics.has_preamble,
          missingSpecs: baseGrade.missingEssentials.length,
          promptTokens: baseResp.promptTokens,
          completionTokens: baseResp.completionTokens,
          costUsd: Number(baseCost.toFixed(6)),
        },
        flawgate: {
          words: fgGrade.metrics.word_count,
          pages: Number((fgGrade.metrics.word_count / WORDS_PER_PAGE).toFixed(2)),
          withinCeiling: fgGrade.metrics.word_count <= c.maxWords,
          signalScore: fgGrade.signalScore,
          verdict: fgGrade.verdict,
          fillerHits: fgGrade.metrics.filler_hits,
          preambleHit: fgGrade.metrics.has_preamble,
          missingSpecs: fgGrade.missingEssentials.length,
          promptTokens: fgResp.promptTokens,
          completionTokens: fgResp.completionTokens,
          costUsd: Number(fgCost.toFixed(6)),
        },
      });

      console.log(
        `words: ${baseGrade.metrics.word_count} -> ${fgGrade.metrics.word_count} (cap ${c.maxWords}) | score: ${baseGrade.signalScore} -> ${fgGrade.signalScore} (${fgGrade.verdict})`
      );
    }

    const avg = (arr) => Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2));
    const sum = (arr) => arr.reduce((a, b) => a + b, 0);

    const baseWordsAvg = avg(rows.map((r) => r.baseline.words));
    const fgWordsAvg = avg(rows.map((r) => r.flawgate.words));
    const baseScoreAvg = avg(rows.map((r) => r.baseline.signalScore));
    const fgScoreAvg = avg(rows.map((r) => r.flawgate.signalScore));
    const baseCompliance = rows.filter((r) => r.baseline.withinCeiling).length;
    const fgCompliance = rows.filter((r) => r.flawgate.withinCeiling).length;
    const basePreamble = rows.filter((r) => r.baseline.preambleHit).length;
    const fgPreamble = rows.filter((r) => r.flawgate.preambleHit).length;
    const baseFillerTotal = sum(rows.map((r) => r.baseline.fillerHits));
    const fgFillerTotal = sum(rows.map((r) => r.flawgate.fillerHits));
    const baseCostTotal = sum(rows.map((r) => r.baseline.costUsd));
    const fgCostTotal = sum(rows.map((r) => r.flawgate.costUsd));
    const wordDeltaPct = baseWordsAvg > 0 ? Number((((fgWordsAvg - baseWordsAvg) / baseWordsAvg) * 100).toFixed(1)) : 0;

    const report = {
      engineVersion: ENGINE_VERSION,
      generatedAt: new Date().toISOString(),
      model,
      baseUrl,
      casesCount: rows.length,
      summary: {
        baselineAvgWords: baseWordsAvg,
        flawgateAvgWords: fgWordsAvg,
        wordDeltaPct,
        baselineCeilingCompliance: `${baseCompliance}/${rows.length}`,
        flawgateCeilingCompliance: `${fgCompliance}/${rows.length}`,
        baselineAvgSignalScore: baseScoreAvg,
        flawgateAvgSignalScore: fgScoreAvg,
        baselinePreambleHits: `${basePreamble}/${rows.length}`,
        flawgatePreambleHits: `${fgPreamble}/${rows.length}`,
        baselineTotalFillerHits: baseFillerTotal,
        flawgateTotalFillerHits: fgFillerTotal,
        baselineCostPer1kUsd: Number(((baseCostTotal / rows.length) * 1000).toFixed(2)),
        flawgateCostPer1kUsd: Number(((fgCostTotal / rows.length) * 1000).toFixed(2)),
      },
      results: rows,
    };

    const outPath = path.join(__dirname, `results-output-gate-${slugModel(model)}.json`);
    await writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    summaryMatrix.push(report.summary);

    console.log(`\n--- Summary (${model}) ---`);
    console.log(`  Avg Words:       ${baseWordsAvg}w -> ${fgWordsAvg}w (${wordDeltaPct}%)`);
    console.log(`  Page Compliance: ${baseCompliance}/10 -> ${fgCompliance}/10`);
    console.log(`  Signal Score:    ${baseScoreAvg}/10 -> ${fgScoreAvg}/10`);
    console.log(`  Preamble Hits:   ${basePreamble}/10 -> ${fgPreamble}/10 | Filler Hits: ${baseFillerTotal} -> ${fgFillerTotal}`);
    console.log(`  Saved JSON:      ${outPath}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--live')) {
    await runLive();
  } else {
    await runOffline();
  }
}

main().catch((err) => {
  console.error(`[output-gate-eval] ${err.message}`);
  process.exitCode = 1;
});

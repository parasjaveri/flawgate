#!/usr/bin/env node
/**
 * FlawGate Tiered Gated RSI CLI (`evals/rsi-loop.mjs`)
 *
 * Orchestrates the 4-stage deterministic Recursive Self-Improvement cycle:
 *   1. Ingest failure telemetry / blind-judge report (`--ingest <json>`) -> 7-signature taxonomy
 *   2. Synthesize adversarial mutations & bounded (<=140 tok/scope) lesson candidates
 *   3. Execute full 5-gate verification suite:
 *        - `npm run check` (ESM syntax check across all modules)
 *        - `npm test` (72 core deterministic, parser, DSL, MCP & Worker tests)
 *        - `npm run test:fuzz` (54 fuzz & lossless distiller invariants)
 *        - `npm run eval:gate:offline` (10 output-gate benchmarks)
 *        - `evals/adversarial-elon.json` (24 hard adversarial regression cases + synthesized mutants)
 *   4. Compute strict Promotion Gate (`regressions === 0` AND `adversarial_pass_delta > 0`)
 *      - `--dry-run`: zero writes to disk or git (default safe mode)
 *      - `--apply-lessons`: writes ONLY bounded scoped lessons to `--lessons-out <path>` or `~/.flawgate/lessons.json` when gate passes
 *      - `--propose-branch`: prints sandboxed git branch workflow without touching `main` or committing
 *      - `--baseline-root <dir>`: replay the same probes against a trusted previous checkout
 *      - `--json`: prints pure JSON report
 */

import { compareOutcomes, fingerprint, outcomeGate } from './supervision.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  ENGINE_VERSION,
  normalizeLessonsStore,
  runUniversalKernel,
  detectArena,
  getPack,
  evaluatePack,
  analyzeClarity,
  gradeOutputDraft,
  auditMarketingCopy,
} from '../core/index.mjs';
import {
  RSI_ENGINE_VERSION,
  FAILURE_SIGNATURES,
  ingestAuditTrace,
  synthesizeAdversarialMutations,
  extractBoundedLessonCandidates,
  evaluatePromotionGate,
  evaluateAdversarialCase,
} from './rsi.mjs';
import { loadShadowLogAsTrace } from '../cli/shadow-log.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, '..');
const ELON_SUITE_PATH = path.join(DIR, 'adversarial-elon.json');

function parseArgs(argv) {
  const args = {
    ingest: null,
    ingestShadow: false,
    shadowPath: null,
    dryRun: false,
    applyLessons: false,
    lessonsOut: null,
    proposeBranch: false,
    json: false,
    baselineRoot: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok==='--outcomes') {
      if (!argv[i+1] || argv[i+1].startsWith('--')) throw Error('Missing --outcomes file.');
      args.outcomes=argv[++i];
    } else if (tok === '--ingest' && argv[i + 1]) {
      args.ingest = argv[++i];
    } else if (tok === '--ingest-shadow') {
      args.ingestShadow = true;
    } else if (tok === '--shadow-path' && argv[i + 1]) {
      args.shadowPath = argv[++i];
    } else if (tok === '--dry-run') {
      args.dryRun = true;
    } else if (tok === '--apply-lessons') {
      args.applyLessons = true;
    } else if (tok === '--lessons-out' && argv[i + 1]) {
      args.lessonsOut = argv[++i];
    } else if (tok === '--propose-branch') {
      args.proposeBranch = true;
    } else if (tok === '--json') {
      args.json = true;
    } else if (tok === '--baseline-passed') {
      throw new Error('A pass count cannot verify lift. Use --baseline-root <trusted checkout>.');
    } else if (tok === '--baseline-root') {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error('Missing --baseline-root directory');
      args.baselineRoot = argv[++i];
    }
  }
  return args;
}

function runNpmScript(scriptName) {
  const started = Date.now();
  const isWin = process.platform === 'win32';
  const cmd = isWin ? 'cmd.exe' : 'npm';
  const cmdArgs = isWin ? ['/d', '/s', '/c', `npm run ${scriptName}`] : ['run', scriptName];
  try {
    const stdout = execFileSync(cmd, cmdArgs, {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const summaryLine = stdout
      .split(/\r?\n/)
      .reverse()
      .find((l) => /^\s*Summary:\s*\d+/i.test(l));
    const countMatch = summaryLine ? summaryLine.match(/(\d+)\s+passed,\s+(\d+)\s+failed|(\d+)\/(\d+)/i) : null;
    // npm test runs our scenario suite followed by Node's test runner (TAP or spec).
    const nodeCount = scriptName === 'test'
      ? Number(stdout.match(/^(?:#|ℹ)\s+pass\s+(\d+)\s*$/m)?.[1] || 0) : 0;
    const passed = countMatch ? nodeCount + Number(countMatch[1] || countMatch[3]) : null;
    const failed = countMatch ? Number(countMatch[2] || (Number(countMatch[4]) - Number(countMatch[3]))) : 0;
    return {
      ok: true,
      script: scriptName,
      durationMs: Date.now() - started,
      passed,
      failed,
      summary: nodeCount && passed !== null ? passed + ' passed including ' + nodeCount + ' Node tests' : summaryLine?.trim() || 'OK',
    };
  } catch (err) {
    const combined = `${err.stdout || ''}\n${err.stderr || ''}`.trim();
    const tail = combined.split(/\r?\n/).slice(-6).join(' | ');
    return {
      ok: false,
      script: scriptName,
      durationMs: Date.now() - started,
      passed: 0,
      failed: 1,
      summary: tail || err.message,
    };
  }
}

async function loadExistingLessons(targetPath) {
  try {
    const raw = await readFile(targetPath, 'utf8');
    return normalizeLessonsStore(JSON.parse(raw));
  } catch {
    return normalizeLessonsStore({});
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const startedAt = new Date().toISOString();
  const coreApi = {
    runUniversalKernel,
    detectArena,
    getPack,
    evaluatePack,
    analyzeClarity,
    gradeOutputDraft,
    auditMarketingCopy,
  };

  // Stage 1: Optional Trace / Judge Report Ingestion
  let ingestion = null;
  let synthesizedMutations = [];
  let lessonProposal = { candidates: [], maxTokensPerScope: 140, scopeTokenBudgets: {} };

  if (args.ingest || args.ingestShadow) {
    let rawJson = null;
    if (args.ingest) {
      const ingestPath = path.resolve(args.ingest);
      rawJson = JSON.parse(await readFile(ingestPath, 'utf8'));
    } else {
      const shadowLoaded = await loadShadowLogAsTrace(args.shadowPath);
      rawJson = shadowLoaded.trace;
    }
    ingestion = ingestAuditTrace(rawJson);
    synthesizedMutations = synthesizeAdversarialMutations(ingestion.classifiedFailures, { maxPerSignature: 2 });

    const defaultLessonsPath = args.lessonsOut
      ? path.resolve(args.lessonsOut)
      : path.join(os.homedir(), '.flawgate', 'lessons.json');
    const existingStore = await loadExistingLessons(defaultLessonsPath);
    lessonProposal = extractBoundedLessonCandidates(ingestion.classifiedFailures, existingStore);
  }

  // Stage 2: Execute Core Deterministic Verification Gates
  const gateCheck = runNpmScript('check');
  const gateUnit = runNpmScript('test');
  const gateFuzz = runNpmScript('test:fuzz');
  const gateOutput = runNpmScript('eval:gate:offline');

  // Stage 3: Execute Hard Adversarial Suite (`evals/adversarial-elon.json`) + Synthesized Mutants
  const elonCases = JSON.parse(await readFile(ELON_SUITE_PATH, 'utf8'));
  const elonResults = elonCases.map((tc) => evaluateAdversarialCase(tc, coreApi));
  const elonPassed = elonResults.filter((r) => r.passed).length;
  const elonFailed = elonResults.length - elonPassed;

  const mutantResults = synthesizedMutations.map((m) => evaluateAdversarialCase(m, coreApi));
  const mutantPassed = mutantResults.filter((r) => r.passed).length;
  const mutantFailed = mutantResults.length - mutantPassed;

  const totalAdv = elonResults.length + mutantResults.length;
  const totalAdvPassed = elonPassed + mutantPassed;
  const totalAdvFailed = elonFailed + mutantFailed;

  // Failure reports select probes. Only a paired run can measure improvement.
  const candidateResults = [...elonResults, ...mutantResults];
  let comparison = null;
  if (args.baselineRoot) {
    const source = path.resolve(args.baselineRoot, 'core/index.mjs');
    const previous = await import(pathToFileURL(source).href);
    const prior = [...elonCases, ...synthesizedMutations].map(tc => evaluateAdversarialCase(tc, previous));
    comparison = {
      engineVersion: previous.ENGINE_VERSION,
      total: prior.length,
      passed: prior.filter(r => r.passed).length,
      fixed: prior.filter((r, i) => !r.passed && candidateResults[i].passed).map(r => r.id),
      regressed: prior.filter((r, i) => r.passed && !candidateResults[i].passed).map(r => r.id),
      stillFailing: prior.filter((r, i) => !r.passed && !candidateResults[i].passed).map(r => r.id),
    };
  }

  // Stage 4: Strict Promotion Gate Calculation
  const engineeringGate = evaluatePromotionGate(
    {
      coreFailed: 0,
      fuzzFailed: 0,
      outputGateFailed: 0,
      adversarialPassed: comparison?.passed ?? totalAdvPassed,
      adversarialTotal: totalAdv,
    },
    {
      checkPassed: gateCheck.ok,
      corePassed: gateUnit.ok,
      coreFailed: gateUnit.failed,
      fuzzPassed: gateFuzz.ok,
      fuzzFailed: gateFuzz.failed,
      outputGatePassed: gateOutput.ok,
      outputGateFailed: gateOutput.failed,
      adversarialRegressions: comparison?.regressed.length ?? 0,
      adversarialPassed: totalAdvPassed,
      adversarialTotal: totalAdv,
    }
  );

  let outcomes=null;
  if (args.outcomes) {
    if (!args.baselineRoot) throw Error('--outcomes needs --baseline-root.');
    const builds={before:await fingerprint(args.baselineRoot),after:await fingerprint(path.resolve(DIR,'..'))};
    outcomes=compareOutcomes(JSON.parse(await readFile(args.outcomes,'utf8')),builds);
  }
  const promotionGate=outcomeGate(engineeringGate,outcomes);

  // Optional Action A: --apply-lessons (ONLY when explicitly flagged, NOT --dry-run, and ZERO regressions!)
  let lessonsApplyResult = { applied: false, reason: 'Flag --apply-lessons not set (read-only mode).' };
  if (args.applyLessons) {
    if (args.dryRun) {
      lessonsApplyResult = {
        applied: false,
        reason: '--dry-run active: skipped writing lessons to disk.',
        candidateCount: lessonProposal.candidates.length,
      };
    } else if (!comparison || !promotionGate.eligibleToPromote) {
      lessonsApplyResult = {
        applied: false,
        reason: `Blocked by Promotion Gate (${promotionGate.decision}): lessons require passing checks and measured lift against --baseline-root with --outcomes.`,
      };
    } else if (lessonProposal.candidates.length === 0) {
      lessonsApplyResult = {
        applied: false,
        reason: 'No new bounded lesson candidates to persist (pass --ingest <report.json> to extract).',
      };
    } else {
      const outPath = args.lessonsOut
        ? path.resolve(args.lessonsOut)
        : path.join(os.homedir(), '.flawgate', 'lessons.json');
      const current = await loadExistingLessons(outPath);
      const now = new Date().toISOString();
      for (const c of lessonProposal.candidates) {
        current.rules.push({
          id: c.id,
          scopeType: c.scopeType,
          scopeId: c.scopeId,
          text: c.text,
          createdAt: now,
        });
      }
      const normalized = normalizeLessonsStore(current);
      await mkdir(path.dirname(outPath), { recursive: true });
      await writeFile(outPath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
      lessonsApplyResult = {
        applied: true,
        targetPath: outPath,
        addedCount: lessonProposal.candidates.length,
        maxTokensPerScope: lessonProposal.maxTokensPerScope,
      };
    }
  }

  // Optional Action B: --propose-branch (sandboxed git branch workflow description without touching main!)
  let branchProposal = null;
  if (args.proposeBranch) {
    const stamp = startedAt.slice(0, 10).replace(/-/g, '');
    const branchName = `rsi/cycle-${stamp}-${totalAdvPassed}of${totalAdv}`;
    branchProposal = {
      sandboxed: true,
      touchedMain: false,
      recommendedBranch: branchName,
      gateDecision: promotionGate.decision,
      commands: [
        `git checkout -b ${branchName}`,
        `npm run rsi -- --dry-run`,
        `git status && git diff --stat`,
        `# Human review required before committing or merging to main`,
      ],
    };
  }

  const report = {
    ok: promotionGate.allCoreGreen && totalAdvFailed === 0,
    engineVersion: ENGINE_VERSION,
    rsiEngineVersion: RSI_ENGINE_VERSION,
    timestamp: startedAt,
    mode: args.dryRun ? 'dry-run' : args.applyLessons ? 'apply-lessons' : 'verify',
    gates: {
      check: gateCheck,
      unit: gateUnit,
      fuzz: gateFuzz,
      outputGate: gateOutput,
      adversarialElon: {
        ok: elonFailed === 0,
        passed: elonPassed,
        failed: elonFailed,
        total: elonResults.length,
        passRatePct: Math.round((elonPassed / elonResults.length) * 1000) / 10,
        failures: elonResults.filter((r) => !r.passed),
      },
      synthesizedMutants: {
        ok: mutantFailed === 0,
        passed: mutantPassed,
        failed: mutantFailed,
        total: mutantResults.length,
        failures: mutantResults.filter((r) => !r.passed),
      },
    },
    ingestion: ingestion
      ? {
          sourceType: ingestion.sourceMeta.sourceType,
          reportType: ingestion.sourceMeta.reportType,
          totalTraces: ingestion.totalTraces,
          failureCount: ingestion.failureCount,
          signatureCounts: ingestion.signatureCounts,
          synthesizedMutationCount: synthesizedMutations.length,
          boundedLessonCandidates: lessonProposal.candidates,
          scopeTokenBudgets: lessonProposal.scopeTokenBudgets,
        }
      : null,
    comparison,
    outcomes,
    promotionGate,
    lessonsApplyResult,
    branchProposal,
  };

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\n=== FlawGate v${ENGINE_VERSION} Tiered Gated RSI Verification Report (RSI v${RSI_ENGINE_VERSION}) ===\n`);
    console.log(`Mode: ${report.mode} | Decision: ${promotionGate.decision} | Regressions: ${promotionGate.regressions} | Adv Delta: ${promotionGate.adversarial_pass_delta >= 0 ? '+' : ''}${promotionGate.adversarial_pass_delta}`);
    if (comparison) console.log(`Baseline v${comparison.engineVersion}: ${comparison.passed}/${comparison.total}. Fixed ${comparison.fixed.length}, regressed ${comparison.regressed.length}.`);
    console.log(`Reason: ${promotionGate.reason}\n`);
    console.log(`| Gate | Status | Result | Duration |`);
    console.log(`| --- | --- | --- | --- |`);
    console.log(`| npm run check | ${gateCheck.ok ? 'PASS' : 'FAIL'} | ${gateCheck.summary} | ${gateCheck.durationMs}ms |`);
    console.log(`| npm test | ${gateUnit.ok ? 'PASS' : 'FAIL'} | ${gateUnit.passed ?? '?'}/${(gateUnit.passed ?? 0) + (gateUnit.failed ?? 0)} | ${gateUnit.durationMs}ms |`);
    console.log(`| npm run test:fuzz | ${gateFuzz.ok ? 'PASS' : 'FAIL'} | ${gateFuzz.passed ?? '?'}/${(gateFuzz.passed ?? 0) + (gateFuzz.failed ?? 0)} | ${gateFuzz.durationMs}ms |`);
    console.log(`| npm run eval:gate:offline | ${gateOutput.ok ? 'PASS' : 'FAIL'} | ${gateOutput.passed ?? '?'}/${(gateOutput.passed ?? 0) + (gateOutput.failed ?? 0)} | ${gateOutput.durationMs}ms |`);
    console.log(`| evals/adversarial-elon.json | ${elonFailed === 0 ? 'PASS' : 'FAIL'} | ${elonPassed}/${elonResults.length} (${report.gates.adversarialElon.passRatePct}%) | deterministic |`);
    if (mutantResults.length > 0) {
      console.log(`| RSI Synthesized Mutants | ${mutantFailed === 0 ? 'PASS' : 'FAIL'} | ${mutantPassed}/${mutantResults.length} | deterministic |`);
    }

    if (elonFailed > 0 || mutantFailed > 0) {
      console.log('\n--- Adversarial Failures ---');
      for (const fail of [...report.gates.adversarialElon.failures, ...report.gates.synthesizedMutants.failures]) {
        console.error(`  FAIL  ${fail.id}: ${fail.failures.join('; ')}`);
      }
    }

    if (ingestion) {
      console.log('\n--- Ingested Failure Taxonomy ---');
      for (const [sig, count] of Object.entries(ingestion.signatureCounts)) {
        if (count > 0) {
          console.log(`  - ${sig} (${FAILURE_SIGNATURES[sig].severity}): ${count} hit(s)`);
        }
      }
      console.log(`\nSynthesized ${synthesizedMutations.length} adversarial mutant(s) and ${lessonProposal.candidates.length} bounded lesson candidate(s) (cap <=${lessonProposal.maxTokensPerScope} tok/scope):`);
      for (const c of lessonProposal.candidates) {
        console.log(`  - [${c.scopeType}:${c.scopeId}] (${c.scopeBlockTokens}/${lessonProposal.maxTokensPerScope} tok) ${c.text}`);
      }
    }

    if (branchProposal) {
      console.log('\n--- Sandboxed Branch Proposal (main untouched) ---');
      console.log(`  Branch: ${branchProposal.recommendedBranch}`);
      for (const cmd of branchProposal.commands) console.log(`  $ ${cmd}`);
    }

    console.log('\n--- RSI Telemetry JSON ---');
    console.log(
      JSON.stringify(
        {
          ok: report.ok,
          decision: promotionGate.decision,
          regressions: promotionGate.regressions,
          adversarial_pass_delta: promotionGate.adversarial_pass_delta,
          totals: {
            unit: gateUnit.passed,
            fuzz: gateFuzz.passed,
            outputGate: gateOutput.passed,
            adversarialElon: `${elonPassed}/${elonResults.length}`,
            synthesizedMutants: `${mutantPassed}/${mutantResults.length}`,
          },
          lessonsApplied: lessonsApplyResult.applied,
        },
        null,
        2
      )
    );
  }

  if (!report.ok) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`[rsi-loop] ${err.message}`);
  process.exitCode = 1;
});

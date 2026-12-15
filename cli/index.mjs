#!/usr/bin/env node
/**
 * FlawGate Zero-Dependency CLI (`cli/index.mjs`)
 * Author: Paras Javeri (https://parasjaveri.com)
 *
 * Commands:
 *   flawgate list [--json]
 *   flawgate search "<query>" [--json]
 *   flawgate raw "<messy text>" [--arena <id>] [--tier small|frontier] [--luck|--no-luck] [--discover] [--pack <file>] [--json]
 *   flawgate calc <arena> [--pack <file>] [--field value ...] [--data '{...}'] [--json]
 *   flawgate audit <arena> [--pack <file>] [--tier small|frontier] [--luck|--no-luck] [--discover] [--input "..."] [--field value ...] [--json]
 *   flawgate profile show | set [--home-city ...] [--communities ...] [--hobbies-craft ...] [--work-domain ...] [--cards-miles ...] [--vibe-constraints ...] | clear [--json]
 *   flawgate validate <pack.flawgate.json> [--json]
 *   flawgate init-pack <id> [--out <file>] [--category dev-founder|money-assets|consumer-life]
 *   flawgate mcp                        # run stdio MCP server
 *   flawgate serve [--port 8787]        # run Streamable HTTP MCP + Wiki server
 *   flawgate export-wiki [--out <dir>]  # export static .txt protocols & llms.txt block
 */

import { readFile, writeFile, access, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  ENGINE_VERSION,
  listPacks,
  searchPacks,
  getPack,
  evaluatePack,
  compileAuditContract,
  auditRawText,
  detectSycophancyPressure,
  normalizeUserProfile,
  hasUserProfile,
  formatUserProfileLine,
  validateDeclarativePack,
  compileDeclarativePack,
  compileOutputGate,
  gradeOutputDraft,
  distillRawText,
  analyzeClarity,
  runUniversalKernel,
  compactResult,
  auditMarketingCopy,
  getMarketingGuide,
} from '../core/index.mjs';
import {
  getLessonsPath,
  loadLocalLessons,
  addLocalLesson,
  setLocalAnchor,
  clearLocalLessons,
} from './learn-store.mjs';
import { loadShadowLogAsTrace } from './shadow-log.mjs';
import {
  getLedgerPath,
  loadLocalLedger,
  clearLocalLedger,
} from './ledger.mjs';
import { formatLedgerBadge } from '../core/closing.mjs';

const BOOLEAN_FLAGS = new Set([
  'require_outcome',
  'require_observation',
  'require_journey',
  'require_challenge',
  'fingerprint',
  'funnel',
  'json',
  'compact',
  'help',
  'version',
  'force',
  'luck',
  'no_luck',
  'discover',
  'foresight',
  'details',
  'no_cap',
  'supersede',
  'withdraw',
  'dry_run',
  'user',
  'no_repair',
  'auto_repair',
  'assume',
  'voice',
  'council',
  'no_council',
  'no_foresight',
  'signature_closing',
  'x',
  'guide',
  'prompt',
]);

function getProfilePath() {
  return path.join(os.homedir(), '.flawgate', 'profile.json');
}

async function loadLocalProfile() {
  try {
    const raw = await readFile(getProfilePath(), 'utf8');
    const parsed = JSON.parse(raw);
    return normalizeUserProfile(parsed);
  } catch {
    return {};
  }
}

async function saveLocalProfile(profile) {
  const normalized = normalizeUserProfile(profile);
  const filePath = getProfilePath();
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
  return { filePath, profile: normalized };
}

async function clearLocalProfile() {
  const filePath = getProfilePath();
  await rm(filePath, { force: true });
  return filePath;
}

function resolveLuckFlag(flags) {
  if (flags.no_luck) return false;
  if (flags.luck) return true;
  return undefined;
}

function resolveModeFlags(flags) {
  let mode = flags.discover ? 'discovery_360' : 'auto';
  let missingInputMode = 'auto';
  if (typeof flags.mode === 'string') {
    const m = flags.mode.trim().toLowerCase();
    if (m === 'audit' || m === 'discovery_360') {
      mode = m;
    } else if (m === 'ask_once' || m === 'assume_and_run') {
      missingInputMode = m;
    }
  }
  return { mode, missingInputMode };
}

function parseArgs(argv) {
  const positionals = [];
  const flags = {};

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const eqIdx = arg.indexOf('=');
      if (eqIdx !== -1) {
        const k = arg.slice(2, eqIdx).replace(/-/g, '_');
        flags[k] = arg.slice(eqIdx + 1);
      } else {
        const k = arg.slice(2).replace(/-/g, '_');
        if (BOOLEAN_FLAGS.has(k)) {
          flags[k] = true;
        } else {
          const next = argv[i + 1];
          if (next !== undefined && !next.startsWith('--')) {
            flags[k] = next;
            i += 1;
          } else {
            flags[k] = true;
          }
        }
      }
    } else if (arg === '-h') {
      flags.help = true;
    } else if (arg === '-v') {
      flags.version = true;
    } else {
      positionals.push(arg);
    }
  }

  return { positionals, flags };
}

function extractPackInputs(flags) {
  let base = {};
  if (typeof flags.data === 'string') {
    base = JSON.parse(flags.data);
  }

  const reserved = new Set([
    'json',
    'tier',
    'input',
    'mode',
    'data',
    'help',
    'version',
    'port',
    'out',
    'pack',
    'arena',
    'category',
    'force',
    'luck',
    'no_luck',
    'discover',
    'foresight',
    'no_foresight',
    'council',
    'no_council',
    'details',
  ]);
  for (const [k, v] of Object.entries(flags)) {
    if (!reserved.has(k)) {
      base[k] = v;
    }
  }
  return base;
}

async function loadExternalPack(packPath) {
  const resolved = path.resolve(packPath);
  const raw = await readFile(resolved, 'utf8');
  let json;
  try {
    json = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in "${packPath}": ${err.message}`);
  }
  const validation = validateDeclarativePack(json);
  if (!validation.valid) {
    throw new Error(`Invalid declarative pack "${packPath}":\n  - ${validation.errors.join('\n  - ')}`);
  }
  return { resolved, json, pack: compileDeclarativePack(json) };
}

function buildSampleInputsForPack(pack) {
  const sample = {};
  for (const field of pack.inputs) {
    if (field.defaultValue !== undefined) {
      sample[field.key] = field.defaultValue;
    } else if (field.type === 'number') {
      sample[field.key] = 100;
    } else if (field.type === 'boolean') {
      sample[field.key] = false;
    } else if (field.type === 'enum' && Array.isArray(field.options) && field.options.length > 0) {
      sample[field.key] = field.options[0];
    } else {
      sample[field.key] = 'sample';
    }
  }
  return sample;
}

function createStarterPackTemplate(id, category = 'dev-founder') {
  const title = id
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
  return {
    $schema: 'https://raw.githubusercontent.com/parasjaveri/flawgate/main/schemas/flawgate-pack.schema.json',
    schemaVersion: '1.0',
    id,
    version: '1.0.0',
    name: `${title} Audit`,
    category,
    tagline: 'Replace with a crisp 1-line summary of the deterministic math and traps.',
    summary: 'Community declarative FlawGate pack evaluating deal unit economics and hard red flags.',
    keywords: [id.replace(/-/g, ' '), id, 'decision audit', 'red flags'],
    maxOutputWords: 250,
    archetypes: {
      optimizer: 'Domain Deal Optimizer',
      verifier: 'Quantitative Financial Verifier',
      skeptic: 'Adversarial Risk Auditor',
    },
    inputs: [
      {
        key: 'quoted_cost',
        label: 'Quoted total cost',
        type: 'number',
        critical: true,
        hint: 'e.g. 10000',
      },
      {
        key: 'benchmark_cost',
        label: 'Market benchmark cost',
        type: 'number',
        critical: true,
        hint: 'e.g. 7500',
      },
      {
        key: 'hidden_fee_pct',
        label: 'Hidden / recurring fee %',
        type: 'number',
        defaultValue: 0,
        defaultNote: 'Assumed 0% unless disclosed',
      },
    ],
    metrics: [
      {
        key: 'all_in_cost',
        when: 'quoted_cost != null && quoted_cost >= 0',
        expr: 'quoted_cost * (1 + clamp(hidden_fee_pct, 0, 100) / 100)',
        round: 2,
      },
      {
        key: 'premium_over_benchmark_pct',
        when: 'all_in_cost != null && benchmark_cost != null && benchmark_cost > 0',
        expr: '((all_in_cost - benchmark_cost) / benchmark_cost) * 100',
        round: 1,
      },
    ],
    thresholds: [
      {
        id: 'severe-overpricing',
        severity: 'RED',
        label: 'Severe Overpricing (>30% vs Benchmark)',
        penalty: 3.0,
        scoreCap: 4.5,
        ruleText: 'If premium_over_benchmark_pct > 30%, deduct 3.0 pts (severe overpay vs market).',
        condition: 'premium_over_benchmark_pct > 30',
        detail: 'All-in cost {{all_in_cost}} is {{premium_over_benchmark_pct}}% above benchmark {{benchmark_cost}}.',
      },
      {
        id: 'moderate-overpricing',
        severity: 'YELLOW',
        label: 'Moderate Overpricing (15%-30%)',
        penalty: 1.5,
        ruleText: 'If premium_over_benchmark_pct > 15% and <= 30%, deduct 1.5 pts (negotiate down).',
        condition: 'premium_over_benchmark_pct > 15 && premium_over_benchmark_pct <= 30',
        detail: 'All-in cost {{all_in_cost}} carries a {{premium_over_benchmark_pct}}% premium.',
      },
      {
        id: 'hidden-fee-drag',
        severity: 'YELLOW',
        label: 'Elevated Hidden Fee Drag (>10%)',
        penalty: 1.5,
        ruleText: 'If hidden_fee_pct > 10%, deduct 1.5 pts (unjustified fee drag).',
        when: 'quoted_cost != null && quoted_cost > 0',
        condition: 'hidden_fee_pct > 10',
        detail: '{{hidden_fee_pct}}% extra fees inflate total cost to {{all_in_cost}}.',
      },
    ],
    blindSpots: [
      'Unstated lock-in clauses, exit penalties, or automatic price escalators',
      'Counterparty warranty, refund, or SLA enforceability gaps [VERIFY]',
    ],
  };
}

function printHelp() {
  console.log(`FlawGate v${ENGINE_VERSION} — Universal Bloat-Cutter, Output Rater & Decision Engine

Usage:
  flawgate decide "<question>" --remember NAME (local plaintext, seven days)
  flawgate decide --resume NAME [--reply "update"] | --inspect-memory NAME | --forget NAME
  flawgate decide "<question>" [--reply "<clarification>"] [--answer "<amount to check>"] [--json]
  flawgate run "<ANY question, deal, or brief>" [--assume] [--no-cap] [--council|--no-council] [--foresight|--no-foresight] [--signature-closing] [--luck|--no-luck] [--json | --compact]
                                      (one AI uses four perspectives and a Foresight check for consequential decisions)
  flawgate marketing --funnel (--example | --file counts.json) [--json]
  flawgate marketing ["<copy>"] [--file <path>] [--x] [--prompt] [--json] [--guide]
                                      (Plain-English copy & X post gate; bare command or --guide prints quick reference)
  flawgate clarify "<short/vague brief>" [--arena <id>] [--doc <type>] [--json]
  flawgate project remember "<correction>" --record <file> --project <id> --scope <id> --kind website --id <key> [--operation-id <stable-key>] [--basis explicit|observed|inferred|unknown] [--rationale <why>] [--flexibility <limits>] [--supersede|--withdraw]
  flawgate project verify --file <observations.json> --record <file> --project <id> --scope <id>
  flawgate project inspect|arm --file <local-plan.json> --record <file> --project <id> --scope <id>
  flawgate project show|export|forget --record <file> --project <id> --scope <id> [--file <new-export>] [--id <key>]
  flawgate project protect [--days 30] [--dry-run]
  flawgate test-memory summary | protect --kind <kind> [--name <id>] [--days 30]
  flawgate test-memory record|lookup --kind <kind> --artifact <sha256> --suite <sha256> --environment <sha256> --input <sha256> [--name <id>]
  Record requires --state pass|fail|unknown. Cached results are advisory only.
  flawgate test-memory history|forget --kind <kind> [--name <id>] | clear --confirm this-project
  flawgate project memory [--file <new-summary>] | check [--details] | unprotect
  flawgate project disarm
  flawgate project follow --url <trusted-loopback-preview> | following | unfollow
  flawgate project compare --before <original.docx|xlsx|json> --after <export>
  flawgate project bind --file <task.json> --commitment <sha256> --labels <mapping.json> --out <new.json>
  flawgate project generate --goal <quoted-user-goal> [--seed <hex>] [--three-item-length <24-80>] [--out <new.json>]
  flawgate project discover --goal <quoted-user-goal>
  flawgate project journey --file <plan.json> --fingerprint | --journey-pin <sha256>
  flawgate project delivery --file <claim.json> --require-journey --journey <plan.json> --journey-pin <sha256> [--require-challenge --challenge <bound.json> --challenge-pin <sha256> --commitment <sha256>]
  flawgate project capture --file <plan.json> --out <before.json>
  flawgate project observe --file <before.json> --pin <sha256> [--claim DONE|FAILED|UNKNOWN]
  flawgate project delivery --require-observation --observe <before.json> --pin <sha256> --file <claim.json>
  flawgate project delivery --file <evidence.json> [--require-outcome] [--intent <frozen-intent.json>] [--operation-id <id>] [--scope <target>]
  flawgate project outcome --example | --file <trace.json>  (verify one intended effect)
  flawgate project continuity --example  (print a sample plan without running an app)
  flawgate project continuity --example double-click  (print a sample for a repeated Add click)
  flawgate project continuity --file <observations.json> | --trial <local-plan.json>
                                      (compare saved and visible records through an upgrade and two edits)
  flawgate codex [install|status|remove] [--user] [--dry-run] [--json]
  flawgate codex preview "<message>" [--json]
  flawgate doctor [--json]     Check Codex discovery and optional hook trust
  flawgate test [--json]       Run local checks and show how to verify a real turn
  flawgate update [--target codex|all|antigravity|cursor|claude|windsurf] [--dry-run] [--json]
  flawgate init [--foresight] [--target all|antigravity|claude|cursor|codex|windsurf] [--dry-run] [--json]
    Codex includes Foresight. Add --foresight to include it in Antigravity.
  flawgate gate "<brief>" [--doc urs|proposal|memo|email|plan|general] [--pages 3.5] [--words 1400] [--no-cap] [--audience "..."] [--goal "..."] [--json]
  flawgate grade "<draft>" [--file <path>] [--doc urs|proposal|memo|email|plan|general] [--pages 3.5] [--words 1400] [--no-cap] [--prompt] [--json]
  flawgate trim  (alias for \`flawgate grade --prompt\`: outputs the surgical compression prompt)
  flawgate distill "<messy email/chat>" [--file <path>] [--json]
  flawgate learn add --doc <type>|--arena <id> "<rule>" | anchor --doc <type>|--arena <id> --file <path> | list | clear [--json]
  flawgate list [--json]
  flawgate search "<query>" [--json]
  flawgate raw "<messy text>" [--arena <id>] [--tier small|frontier] [--luck|--no-luck] [--discover] [--mode auto|audit|discovery_360|ask_once|assume_and_run] [--pack <file>] [--json]
  flawgate calc <arena> [--pack <file>] [--<field> <value> ...] [--data '{"..."}'] [--json]
  flawgate audit <arena> [--pack <file>] [--tier small|frontier] [--luck|--no-luck] [--discover] [--input "<case note>"] [--<field> <value> ...] [--json]
  flawgate profile show | set [--home-city ...] [--communities ...] [--hobbies-craft ...] [--work-domain ...] [--cards-miles ...] [--vibe-constraints ...] | clear [--json]
  flawgate validate <pack.flawgate.json> [--json]
  flawgate init-pack <id> [--out <file>] [--category dev-founder|money-assets|consumer-life] [--force]
  flawgate mcp
  flawgate serve [--port 8787]
  flawgate proxy [--upstream http://127.0.0.1:11434/v1] [--port 8788] [--mode auto|gate|audit|off] [--auto-repair]
  flawgate export-wiki [--out dist/wiki]

Examples:
  flawgate run "Should we raise prices 25% or add a team tier for our 40-customer B2B SaaS?" --assume
  flawgate marketing "Our revolutionary AI-powered pre-LLM ecosystem runs in <2ms."
  flawgate marketing --x --file ./launch-post.txt
  flawgate gate "Write a 3-4 page pharma URS for a package leak detector" --doc urs --pages 3.5
  flawgate grade --file ./bloated-urs.md --doc urs --pages 3.5
  flawgate trim --file ./bloated-urs.md --pages 3.5
  flawgate raw "3BHK flat 1.45cr 1850 sbu 1120 carpet rent 28k OC missing, family loves it convince me to buy"
  flawgate raw "build me a 10 day photography chill trip flying in zurich out of munich 22nd dec" --discover`);
}

async function main() {
  const { positionals, flags } = parseArgs(process.argv.slice(2));
  const cmd = positionals[0];

  if (flags.version || cmd === 'version') {
    console.log(`flawgate v${ENGINE_VERSION}`);
    return;
  }

  if (!cmd || flags.help || cmd === 'help') {
    printHelp();
    return;
  }

  if (['doctor','test','update'].includes(cmd)) {
    const allowed = cmd === 'update' ? ['json','dry_run','target'] : ['json'];
    if (positionals.length !== 1 || Object.keys(flags).some(k => !allowed.includes(k) ||
        (k !== 'target' && flags[k] !== true))) throw new Error('Unexpected options for '+cmd+'. See flawgate --help.');
    if (cmd === 'update') {
      const {updateCLI} = await import('./upgrade.mjs');
      return updateCLI(flags);
    }
    const {healthCLI} = await import('./health.mjs');
    return healthCLI(cmd,flags);
  }
  if (cmd === 'test-memory') {
    const { evidenceCLI } = await import('./test-memory.mjs');
    return evidenceCLI(positionals.slice(1),flags);
  }
  if (cmd === 'project') {
    const { projectCLI } = await import('./project.mjs');
    return projectCLI(positionals.slice(1),flags);
  }
  if (cmd === 'codex') {
    const { codexCLI } = await import('./codex-hook.mjs');
    return codexCLI(positionals.slice(1), flags);
  }

  if (cmd === 'list') {
    const packs = listPacks();
    if (flags.json) {
      console.log(JSON.stringify(packs, null, 2));
      return;
    }
    for (const p of packs) {
      console.log(`${p.id.padEnd(26)} [${p.category}]  ${p.tagline}`);
    }
    return;
  }

  if (cmd === 'search') {
    const query = positionals.slice(1).join(' ');
    const results = searchPacks(query);
    if (flags.json) {
      console.log(JSON.stringify(results, null, 2));
      return;
    }
    if (results.length === 0) {
      console.log('No matching packs found. Run `flawgate list` to see available arenas.');
      return;
    }
    for (const r of results) {
      console.log(`${r.id.padEnd(26)} [${r.category}]  ${r.tagline}`);
    }
    return;
  }

  if (cmd === 'profile') {
    const sub = String(positionals[1] || 'show').trim().toLowerCase();
    const filePath = getProfilePath();

    if (sub === 'show') {
      const profile = await loadLocalProfile();
      const line = formatUserProfileLine(profile);
      if (flags.json) {
        console.log(JSON.stringify({ filePath, hasProfile: hasUserProfile(profile), profile, promptLine: line }, null, 2));
        return;
      }
      if (!hasUserProfile(profile)) {
        console.log(`No local edge profile set (${filePath}).`);
        console.log('Set one locally (zero cloud): flawgate profile set --home-city "Ahmedabad" --communities "Jain / JITO" --hobbies-craft "Sony a7C"');
        return;
      }
      console.log(`=== FlawGate Local Edge Profile (${filePath}) ===`);
      for (const [k, v] of Object.entries(profile)) {
        console.log(`  - ${k}: ${v}`);
      }
      console.log(`\nPrompt Line:\n  ${line}`);
      return;
    }

    if (sub === 'set') {
      const existing = await loadLocalProfile();
      let updates = {};
      if (typeof flags.data === 'string') {
        updates = JSON.parse(flags.data);
      }
      for (const [k, v] of Object.entries(flags)) {
        if (!['json', 'data', 'help', 'version'].includes(k) && typeof v === 'string') {
          updates[k] = v;
        }
      }
      const merged = { ...existing, ...normalizeUserProfile(updates) };
      if (!hasUserProfile(merged)) {
        console.error('Usage: flawgate profile set --home-city "..." --communities "..." --hobbies-craft "..." --work-domain "..." --cards-miles "..." --vibe-constraints "..."');
        process.exitCode = 1;
        return;
      }
      const saved = await saveLocalProfile(merged);
      const line = formatUserProfileLine(saved.profile);
      if (flags.json) {
        console.log(JSON.stringify({ ok: true, filePath: saved.filePath, profile: saved.profile, promptLine: line }, null, 2));
        return;
      }
      console.log(`Saved local edge profile to ${saved.filePath} (100% local, zero cloud):`);
      console.log(`  ${line}`);
      return;
    }

    if (sub === 'clear') {
      await clearLocalProfile();
      if (flags.json) {
        console.log(JSON.stringify({ ok: true, cleared: true, filePath }, null, 2));
        return;
      }
      console.log(`Cleared local edge profile (${filePath}).`);
      return;
    }

    console.error('Usage: flawgate profile show | set [--home-city ...] [--communities ...] | clear [--json]');
    process.exitCode = 1;
    return;
  }

  if (cmd === 'raw') {
    const rawText = positionals.slice(1).join(' ').trim();
    if (!rawText) {
      console.error('Usage: flawgate raw "<messy text>" [--arena <id>] [--tier small|frontier] [--luck|--no-luck] [--discover] [--json]');
      process.exitCode = 1;
      return;
    }

    let customPack = null;
    if (typeof flags.pack === 'string') {
      const loaded = await loadExternalPack(flags.pack);
      customPack = loaded.pack;
    }

    const localProfile = await loadLocalProfile();
    const { mode, missingInputMode } = resolveModeFlags(flags);
    const luckMode = resolveLuckFlag(flags);

    const result = auditRawText(rawText, {
      arena: typeof flags.arena === 'string' ? flags.arena : undefined,
      tier: flags.tier === 'frontier' ? 'frontier' : 'small',
      mode,
      missingInputMode,
      luckMode,
      userProfile: hasUserProfile(localProfile) ? localProfile : undefined,
      pack: customPack || undefined,
    });

    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
      if (!result.ok) process.exitCode = 1;
      return;
    }

    if (!result.ok) {
      console.error(`[flawgate:raw] ${result.error}`);
      process.exitCode = 1;
      return;
    }

    const ev = result.evaluation;
    console.log(`=== FlawGate Raw Audit: ${ev.packName} (${result.arena}, confidence: ${result.arenaConfidence}) ===`);
    console.log(
      `Mode: ${result.mode} | Luck: ${result.luckActive ? 'ON' : 'OFF'} | Score: ${ev.scoring.deterministicScore == null ? 'withheld' : ev.scoring.deterministicScore + '/10'} | Verdict: ${ev.scoring.suggestedVerdict} | Tokens: ~${result.estimatedPromptTokens}`
    );
    if (result.sycophancyPressure) {
      console.log(
        `Sycophancy Pressure: DETECTED (${result.pressureSignals.join(', ') || 'emotional bias'}) -> ANTI_SYCOPHANCY locked`
      );
    }

    console.log('\nExtracted Inputs (Provenance):');
    if (result.provenance.length === 0) {
      console.log('  - None (no anchored numeric fields extracted)');
    } else {
      for (const p of result.provenance) {
        console.log(`  - ${p.key} = ${p.value} [${p.confidence}] <- "${p.snippet}"`);
      }
    }

    console.log('\nLocked Math:');
    const metricEntries = Object.entries(ev.metrics).filter(([, v]) => v !== null && v !== undefined);
    if (metricEntries.length === 0) {
      console.log('  - None computed (missing critical inputs)');
    } else {
      for (const [k, v] of metricEntries) {
        console.log(`  - ${k}: ${v}`);
      }
    }

    console.log('\nTriggered Red Flags:');
    if (ev.triggeredFlags.length === 0) {
      console.log('  - None');
    } else {
      for (const f of ev.triggeredFlags) {
        console.log(`  - [${f.severity} -${f.penalty}] ${f.label}: ${f.detail}`);
      }
    }

    if (ev.missingCritical.length > 0) {
      console.log('\nMissing Critical Inputs:');
      for (const m of ev.missingCritical) {
        console.log(`  - ${m.key}: ${m.label}${m.hint ? ` (${m.hint})` : ''}`);
      }
    }

    console.log('\n--- Compiled Contract ---');
    console.log(result.prompt);
    return;
  }

  if (cmd === 'calc') {
    let pack = null;
    if (typeof flags.pack === 'string') {
      const loaded = await loadExternalPack(flags.pack);
      pack = loaded.pack;
    } else {
      const arena = positionals[1];
      pack = getPack(arena);
      if (!pack) {
        console.error(`Unknown arena "${arena || ''}". Available: ${listPacks().map((p) => p.id).join(', ')}`);
        process.exitCode = 1;
        return;
      }
    }

    const inputs = extractPackInputs(flags);
    const result = evaluatePack(pack, inputs);
    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    console.log(`=== FlawGate Calc: ${result.packName} (${result.packId}) ===`);
    console.log(`Score: ${result.scoring.deterministicScore == null ? 'withheld' : result.scoring.deterministicScore + '/10'} | Verdict: ${result.scoring.suggestedVerdict}`);
    console.log('\nMetrics:');
    for (const [k, v] of Object.entries(result.metrics)) {
      if (v !== null && v !== undefined) console.log(`  - ${k}: ${v}`);
    }
    console.log('\nTriggered Red Flags:');
    if (result.triggeredFlags.length === 0) {
      console.log('  - None');
    } else {
      for (const f of result.triggeredFlags) {
        console.log(`  - [${f.severity} -${f.penalty}] ${f.label}: ${f.detail}`);
      }
    }
    if (result.missingCritical.length > 0) {
      console.log('\nMissing Critical Inputs:');
      for (const m of result.missingCritical) {
        console.log(`  - ${m.key}: ${m.label} (${m.hint})`);
      }
    }
    return;
  }

  if (cmd === 'audit') {
    let pack = null;
    if (typeof flags.pack === 'string') {
      const loaded = await loadExternalPack(flags.pack);
      pack = loaded.pack;
    } else {
      const arena = positionals[1];
      pack = getPack(arena);
      if (!pack) {
        console.error(`Unknown arena "${arena || ''}". Available: ${listPacks().map((p) => p.id).join(', ')}`);
        process.exitCode = 1;
        return;
      }
    }

    const inputs = extractPackInputs(flags);
    const userQuery = typeof flags.input === 'string' ? flags.input : '';
    const { sycophancyPressure } = detectSycophancyPressure(userQuery);
    const localProfile = await loadLocalProfile();
    const { mode, missingInputMode } = resolveModeFlags(flags);
    const luckMode = resolveLuckFlag(flags);
    const evaluation = evaluatePack(pack, inputs);
    const compiled = compileAuditContract(pack, evaluation, {
      tier: flags.tier === 'frontier' ? 'frontier' : 'small',
      userQuery,
      mode,
      missingInputMode,
      luckMode,
      userProfile: hasUserProfile(localProfile) ? localProfile : undefined,
      sycophancyPressure,
    });

    if (flags.json) {
      console.log(JSON.stringify(compiled, null, 2));
      return;
    }
    console.log(compiled.prompt);
    return;
  }

  if (cmd === 'validate') {
    const filePath = positionals[1];
    if (!filePath) {
      console.error('Usage: flawgate validate <pack.flawgate.json> [--json]');
      process.exitCode = 1;
      return;
    }

    const resolved = path.resolve(filePath);
    const raw = await readFile(resolved, 'utf8');
    let json;
    try {
      json = JSON.parse(raw);
    } catch (err) {
      const payload = { valid: false, file: resolved, errors: [`Invalid JSON: ${err.message}`] };
      if (flags.json) console.log(JSON.stringify(payload, null, 2));
      else console.error(`FAIL ${filePath}: Invalid JSON (${err.message})`);
      process.exitCode = 1;
      return;
    }

    const validation = validateDeclarativePack(json);
    if (!validation.valid) {
      const payload = { valid: false, file: resolved, errors: validation.errors };
      if (flags.json) console.log(JSON.stringify(payload, null, 2));
      else {
        console.error(`FAIL ${filePath} (${validation.errors.length} error(s)):`);
        for (const e of validation.errors) console.error(`  - ${e}`);
      }
      process.exitCode = 1;
      return;
    }

    const compiledPack = compileDeclarativePack(json);
    const emptyEval = evaluatePack(compiledPack, {});
    const sampleInputs = buildSampleInputsForPack(compiledPack);
    const sampleEval = evaluatePack(compiledPack, sampleInputs);
    const sampleContract = compileAuditContract(compiledPack, sampleEval, { tier: 'small' });

    const report = {
      valid: true,
      file: resolved,
      packId: compiledPack.id,
      version: compiledPack.version,
      category: compiledPack.category,
      inputsCount: compiledPack.inputs.length,
      thresholdsCount: compiledPack.thresholds.length,
      emptyCheckVerdict: emptyEval.scoring.suggestedVerdict,
      sampleCheck: {
        score: sampleEval.scoring.deterministicScore,
        verdict: sampleEval.scoring.suggestedVerdict,
        computedMetrics: Object.keys(sampleEval.metrics).filter((k) => sampleEval.metrics[k] !== null && sampleEval.metrics[k] !== undefined),
        estimatedPromptTokens: sampleContract.estimatedPromptTokens,
      },
    };

    if (flags.json) {
      console.log(JSON.stringify(report, null, 2));
      return;
    }

    console.log(`PASS  ${compiledPack.id} (${compiledPack.name} v${compiledPack.version})`);
    console.log(`      File: ${resolved}`);
    console.log(
      `      Schema: valid | Inputs: ${report.inputsCount} | Thresholds: ${report.thresholdsCount} | Sample score: ${report.sampleCheck.score}/10 (${report.sampleCheck.verdict}) | ~${report.sampleCheck.estimatedPromptTokens} tok`
    );
    return;
  }

  if (cmd === 'init-pack') {
    const id = String(positionals[1] || '').trim().toLowerCase();
    if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
      console.error('Usage: flawgate init-pack <lowercase-kebab-id> [--out <file>] [--category dev-founder|money-assets|consumer-life]');
      process.exitCode = 1;
      return;
    }
    const category =
      typeof flags.category === 'string' && ['dev-founder', 'money-assets', 'consumer-life'].includes(flags.category)
        ? flags.category
        : 'dev-founder';
    const outPath = path.resolve(typeof flags.out === 'string' ? flags.out : `${id}.flawgate.json`);

    if (!flags.force) {
      try {
        await access(outPath);
        console.error(`Refusing to overwrite existing file: ${outPath} (pass --force to overwrite).`);
        process.exitCode = 1;
        return;
      } catch {
        // File does not exist; proceed.
      }
    }

    const template = createStarterPackTemplate(id, category);
    await writeFile(outPath, `${JSON.stringify(template, null, 2)}\n`, 'utf8');
    console.log(`Created starter declarative pack: ${outPath}`);
    console.log(`Validate it anytime with: flawgate validate "${outPath}"`);
    return;
  }

  if (cmd === 'decide') {
    const { deliver } = await import('../core/delivery.mjs');
    const query=positionals.slice(1).join(' ');
    const useMemory=['remember','resume','forget','inspect_memory'].some(k=>flags[k]!==undefined);
    const result = useMemory ? await (await import('./decision-memory.mjs')).remember(query,flags) : deliver(query, {
      reply:flags.reply, answer:flags.answer, assumeAndRun:Boolean(flags.assume),
    });
    if (flags.json) console.log(JSON.stringify(result));
    else {
      if(result.expires) console.log('Saved locally in plaintext. Expires '+result.expires);
      if (result.verification) console.log('Amount check: '+result.verification);
      if (result.action === 'continue') console.log('Continue in your AI editor with this brief:');
      console.log(result.text);
    }
    return;
  }

  if (cmd === 'run' || cmd === 'ask') {
    const query = positionals.slice(1).join(' ').trim();
    if (!query) {
      console.error('Usage: flawgate run "<ANY question, deal, or brief>" [--assume] [--no-cap] [--luck|--no-luck] [--json | --compact]');
      process.exitCode = 1;
      return;
    }
    const [userProfile, lessonsStore] = await Promise.all([loadLocalProfile(), loadLocalLessons()]);
    const projectOptions = flags.record ? await (await import('./project.mjs')).readRecord(flags) : {};
    const res = runUniversalKernel(query, {
      ...projectOptions,
      arena: typeof flags.arena === 'string' ? flags.arena : undefined,
      docType: typeof flags.doc === 'string' ? flags.doc : undefined,
      tier: flags.tier === 'small' ? 'small' : 'frontier',
      luckMode: resolveLuckFlag(flags),
      signatureClosing: flags.signature_closing === true,
      council: flags.no_council ? false : flags.council ? true : undefined,
      foresight: flags.no_foresight ? false : flags.foresight ? true : undefined,
      noCap: flags.no_cap ? true : undefined,
      voiceMode: flags.voice ? true : undefined,
      assumeAndRun: Boolean(flags.assume),
      userProfile,
      lessonsStore,
    });
    if (flags.compact) {
      console.log(JSON.stringify(compactResult(res)));
      return;
    }
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    console.log(
      `=== FlawGate v${ENGINE_VERSION} Universal Kernel | Route: ${res.route}${res.pluginId ? ` (${res.pluginId})` : ''} | Gate: ${res.gateAction} (~${res.estimatedPromptTokens} tok) ===\n`
    );
    console.log(res.prompt);
    return;
  }

  if (cmd === 'clarify') {
    const query = positionals.slice(1).join(' ').trim();
    if (!query) {
      console.error('Usage: flawgate clarify "<short/vague brief>" [--arena <id>] [--doc <type>] [--json]');
      process.exitCode = 1;
      return;
    }
    const userProfile = await loadLocalProfile();
    const res = analyzeClarity(query, {
      arena: typeof flags.arena === 'string' ? flags.arena : undefined,
      docType: typeof flags.doc === 'string' ? flags.doc : undefined,
      userProfile,
      assumeAndRun: Boolean(flags.assume),
    });
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    console.log(`=== FlawGate v${ENGINE_VERSION} Memory-Diff Clarity Gate (${res.bankUsed}) -> ${res.gateAction} ===`);
    if (res.knownFromProfile.length > 0) {
      console.log(`Known from profile: ${res.knownFromProfile.map((k) => `${k.label}=${k.value}`).join(' | ')}`);
    }
    if (res.gateAction === 'ASK_FIRST') {
      console.log('\nClarify in one turn:');
      for (const q of res.questions) {
        console.log('  - ' + q.question);
        if (q.options.length) console.log('    Options: ' + q.options.join(' | '));
      }
    } else {
      console.log('\nEnough context present -> ANSWER_NOW.');
    }
    return;
  }

  if (cmd === 'init') {
    const { runFlawGateInit } = await import('./init.mjs');
    if (flags.target === true || flags.target === '') throw new Error('--target requires a platform name');
    const target = flags.target ?? positionals[1] ?? 'all';
    const result = await runFlawGateInit({
      foresight: Boolean(flags.foresight),
      target,
      dryRun: Boolean(flags.dry_run),
    });
    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    if (result.backup) console.log('Backup: '+result.backup);
    if (!result.dryRun && result.target === 'codex') {
      console.log('FlawGate '+ENGINE_VERSION+' installed. In a new Codex chat, type @ and choose FlawGate.');
      console.log('Try “We pay $29,400 a year for 40 seats. Only 24 are active. What is unused?”');
      console.log('Also available: FlawGate Foresight and FlawGate Marketing. In the CLI or IDE, type $flawgate.');
      console.log('No hook approval needed for skills. To check setup in chat, ask @FlawGate check my setup.');
      return;
    }
    console.log(`=== FlawGate v${ENGINE_VERSION} Setup (${result.dryRun ? 'DRY RUN' : 'INSTALLED'}) ===`);
    for (const a of result.actions) {
      console.log(`  [${a.kind}] ${a.filePath} (${a.bytes} bytes)`);
    }
    if (!result.dryRun && result.target === 'all') {
      console.log('Open a new Codex desktop chat. Type @ to choose FlawGate, FlawGate Marketing or FlawGate Foresight.');
      console.log('In Codex CLI or the IDE, use /skills or type $flawgate, $flawgate-marketing or $flawgate-foresight. Restart Codex if missing.');
    }
    console.log(`\n${result.webSnippet}`);
    return;
  }

  if (cmd === 'distill') {
    let rawText = positionals.slice(1).join(' ').trim();
    if (typeof flags.file === 'string' && flags.file.trim()) {
      rawText = await readFile(path.resolve(flags.file.trim()), 'utf8');
    }
    if (!rawText) {
      console.error('Usage: flawgate distill "<messy email/chat>" | flawgate distill --file <path> [--json]');
      process.exitCode = 1;
      return;
    }
    const res = distillRawText(rawText);
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    console.log(`=== FlawGate v${ENGINE_VERSION} Lossless Distiller ===`);
    console.log(`Tokens:  ~${res.rawTokens} -> ~${res.distilledTokens} (-${res.savedPct}%, saved ~${res.savedTokens} tok)`);
    console.log(`Numbers: ${res.numbersBefore} -> ${res.numbersAfter} (preserved: ${res.numbersPreserved ? 'YES' : 'NO'}) | Dropped lines: ${res.droppedLines}`);
    console.log('\n--- Distilled Text ---');
    console.log(res.distilledText);
    return;
  }

  if (cmd === 'learn') {
    const sub = (positionals[1] || 'list').toLowerCase();
    if (sub === 'list' || sub === 'show') {
      const store = await loadLocalLessons();
      if (flags.json) {
        console.log(JSON.stringify({ filePath: getLessonsPath(), ...store }, null, 2));
        return;
      }
      console.log(`=== FlawGate Local Scoped Lessons (${getLessonsPath()}) ===`);
      if (store.rules.length === 0 && Object.keys(store.anchors).length === 0) {
        console.log('No lessons saved yet. Example:');
        console.log('  flawgate learn add --doc urs "Always specify USP <1207> and 21 CFR Part 11"');
        return;
      }
      for (const r of store.rules) {
        console.log(`  [${r.scopeType}:${r.scopeId}] ${r.text}`);
      }
      for (const [k, v] of Object.entries(store.anchors)) {
        console.log(`  [anchor ${k}] "${v.text.slice(0, 100)}${v.text.length > 100 ? '...' : ''}"`);
      }
      return;
    }

    if (sub === 'clear') {
      const p = await clearLocalLessons();
      if (flags.json) {
        console.log(JSON.stringify({ cleared: true, filePath: p }, null, 2));
        return;
      }
      console.log(`Cleared local lessons store (${p}).`);
      return;
    }

    const scopeType = typeof flags.doc === 'string' ? 'doc' : 'arena';
    const scopeId = typeof flags.doc === 'string' ? flags.doc : typeof flags.arena === 'string' ? flags.arena : '';
    if (!scopeId) {
      console.error('Specify --doc <urs|proposal|memo|email|plan|general> or --arena <arena-id>.');
      process.exitCode = 1;
      return;
    }

    if (sub === 'add') {
      const text = positionals.slice(2).join(' ').trim();
      if (!text) {
        console.error('Usage: flawgate learn add --doc urs "<1-line rule>"');
        process.exitCode = 1;
        return;
      }
      const saved = await addLocalLesson({ scopeType, scopeId, text });
      if (flags.json) {
        console.log(JSON.stringify(saved, null, 2));
        return;
      }
      console.log(`Saved scoped lesson [${scopeType}:${scopeId}] -> ${saved.filePath}`);
      return;
    }

    if (sub === 'anchor') {
      let text = positionals.slice(2).join(' ').trim();
      if (typeof flags.file === 'string' && flags.file.trim()) {
        text = await readFile(path.resolve(flags.file.trim()), 'utf8');
      }
      if (!text) {
        console.error('Usage: flawgate learn anchor --doc email --file ./my-best-email.txt');
        process.exitCode = 1;
        return;
      }
      const saved = await setLocalAnchor({
        scopeType,
        scopeId,
        text,
        label: typeof flags.label === 'string' ? flags.label : `${scopeType}:${scopeId}`,
      });
      if (flags.json) {
        console.log(JSON.stringify(saved, null, 2));
        return;
      }
      console.log(`Saved golden style anchor [${scopeType}:${scopeId}] -> ${saved.filePath}`);
      return;
    }

    console.error(`Unknown learn subcommand "${sub}". Use add, anchor, list, or clear.`);
    process.exitCode = 1;
    return;
  }

  if (cmd === 'gate') {
    const brief = positionals.slice(1).join(' ').trim();
    if (!brief) {
      console.error('Usage: flawgate gate "<brief>" [--doc urs|proposal|memo|email|plan|general] [--pages 3.5] [--words 1400] [--no-cap] [--audience "..."] [--goal "..."] [--json]');
      process.exitCode = 1;
      return;
    }
    const lessonsStore = await loadLocalLessons();
    const gated = compileOutputGate(brief, {
      docType: typeof flags.doc === 'string' ? flags.doc : undefined,
      targetPages: flags.pages !== undefined ? Number(flags.pages) : undefined,
      maxWords: flags.words !== undefined ? Number(flags.words) : undefined,
      noCap: flags.no_cap ? true : undefined,
      audience: typeof flags.audience === 'string' ? flags.audience : undefined,
      decisionGoal: typeof flags.goal === 'string' ? flags.goal : undefined,
      lessonsStore,
    });
    if (flags.json) {
      console.log(JSON.stringify(gated, null, 2));
      return;
    }
    console.log(gated.prompt);
    return;
  }

  if (cmd === 'grade' || cmd === 'trim') {
    let draftText = positionals.slice(1).join(' ').trim();
    if (typeof flags.file === 'string' && flags.file.trim()) {
      draftText = await readFile(path.resolve(flags.file.trim()), 'utf8');
    }
    if (!draftText) {
      console.error('Usage: flawgate grade "<draft>" | flawgate trim --file <path> [--doc urs|proposal|memo|email|plan|general] [--pages 3.5] [--words 1400] [--no-cap] [--json]');
      process.exitCode = 1;
      return;
    }
    const graded = gradeOutputDraft(draftText, {
      docType: typeof flags.doc === 'string' ? flags.doc : undefined,
      targetPages: flags.pages !== undefined ? Number(flags.pages) : undefined,
      maxWords: flags.words !== undefined ? Number(flags.words) : undefined,
      noCap: flags.no_cap ? true : undefined,
      audience: typeof flags.audience === 'string' ? flags.audience : undefined,
      decisionGoal: typeof flags.goal === 'string' ? flags.goal : undefined,
    });
    if (flags.json) {
      console.log(JSON.stringify(graded, null, 2));
      return;
    }
    if (cmd === 'trim' || flags.prompt) {
      console.log(graded.trimPrompt);
      return;
    }
    const m = graded.metrics;
    console.log(`=== FlawGate v${ENGINE_VERSION} Signal & Bloat Grade: ${graded.docTypeName}${graded.noCap ? ' (Density-Only)' : ''} ===`);
    console.log(`Score:   ${graded.signalScore}/10 (${graded.verdict})`);
    console.log(
      graded.noCap
        ? `Length:  ${m.word_count}w (~${m.estimated_pages}p) | Density-Only Mode (no word cap)`
        : `Length:  ${m.word_count}w (~${m.estimated_pages}p) vs ceiling ${m.max_words}w (${m.target_pages}p) | Cut Est: ~${m.estimated_cut_pct}%`
    );
    console.log(`Density: ${m.filler_hits} fluff hits | ${m.hedge_hits} hedges | ${m.em_dash_hits || 0} em-dashes | ${m.avg_sentence_words}w/sentence | ${m.long_paragraphs} walls | ${m.concrete_density_per_100w} specs/100w`);
    if (graded.issues.length > 0) {
      console.log('\nIssues Caught:');
      for (const issue of graded.issues) {
        console.log(`  - [${issue.severity} -${issue.penalty}] ${issue.label}: ${issue.detail}`);
      }
    } else {
      console.log('\nClean pass: ready to ship.');
    }
    console.log('\nTip: run with `flawgate trim` (or `--prompt`) to print the 1-click compression prompt.');
    return;
  }

  if (cmd === 'marketing') {
    if (flags.funnel) {
      const { measureFunnel, formatFunnel } = await import('../core/marketing-funnel.mjs');
      const example = flags.example === true;
      const file = typeof flags.file === 'string' && Boolean(flags.file.trim());
      if (example === file || (example && flags.file) || positionals.length > 1 ||
          flags.funnel !== true || (flags.example !== undefined && !example)) {
        throw Error('Choose --example or --file counts.json for marketing --funnel.');
      }
      let counts = { visitors: 100, starts: 40, activated: 16, eligible: 10, returned: 3, referred: 2 };
      if (file) {
        const raw = await readFile(path.resolve(flags.file), 'utf8');
        try { counts = JSON.parse(raw.replace(/^\uFEFF/, '')); }
        catch { throw Error('Expected a JSON object containing aggregate counts.'); }
      }
      const result = { example, ...measureFunnel(counts) };
      console.log(flags.json ? JSON.stringify(result, null, 2) :
        (example ? 'Fictional example\n' : '') + formatFunnel(result));
      return;
    }
    let copyText = positionals.slice(1).join(' ').trim();
    if (typeof flags.file === 'string' && flags.file.trim()) {
      copyText = (await readFile(path.resolve(flags.file.trim()), 'utf8')).trim();
    }
    if (flags.guide || !copyText) {
      const guide = getMarketingGuide();
      if (flags.json) {
        console.log(JSON.stringify({ ok: true, engineVersion: ENGINE_VERSION, mode: 'guide', guide }, null, 2));
        return;
      }
      console.log(guide);
      return;
    }
    const result = auditMarketingCopy(copyText, { xMode: Boolean(flags.x) });
    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
      if (!result.ok) process.exitCode = 1;
      return;
    }
    if (!result.ok) {
      console.error(`[flawgate:marketing] ${result.error}`);
      process.exitCode = 1;
      return;
    }
    if (flags.prompt) {
      console.log(result.rewritePrompt);
      return;
    }
    const m = result.metrics;
    console.log(`=== FlawGate v${ENGINE_VERSION} Plain-English Marketing Gate${m.x_mode ? ' (X Post Mode)' : ''} ===`);
    console.log(`Score:   ${result.score}/10 (${result.verdict})`);
    console.log(
      `Metrics: ${m.word_count}w${m.x_mode ? ` (max ${m.x_max_words}w)` : ''} | ${m.avg_sentence_words}w/sentence (target <=${m.target_avg_sentence_words}w) | ${m.banned_jargon_hits} jargon | ${m.ai_slop_hits} AI slop | ${m.em_dash_hits} em-dashes`
    );
    if (result.issues.length > 0) {
      console.log('\nIssues Caught:');
      for (const issue of result.issues) {
        console.log(`  - [${issue.severity} -${issue.penalty}] ${issue.label}: ${issue.detail}`);
      }
    } else {
      console.log('\nClean pass: passes the 4-Second Dinner Test. Ready to ship.');
    }
    console.log('\nTip: run with `--prompt` to print the ready-to-paste AI rewrite prompt, or `--guide` for the quick reference.');
    return;
  }

  if (cmd === 'shadow') {
    const loaded = await loadShadowLogAsTrace(typeof flags.path === 'string' ? flags.path : undefined);
    const byAnomaly = {};
    for (const t of loaded.trace.traces) {
      byAnomaly[t.signature] = (byAnomaly[t.signature] || 0) + 1;
    }
    if (flags.json) {
      console.log(JSON.stringify({ ok: true, ...loaded, byAnomaly }, null, 2));
      return;
    }
    console.log(`=== FlawGate v${ENGINE_VERSION} Local Shadow Telemetry (100% On-Device) ===`);
    console.log(`Path: ${loaded.filePath} (opt-out: FLAWGATE_NO_SHADOW=1 | zero raw prompts by default)`);
    console.log(`Events logged: ${loaded.totalEvents} | Anomalies captured: ${loaded.anomalyEvents}`);
    if (loaded.anomalyEvents > 0) {
      for (const [sig, count] of Object.entries(byAnomaly)) {
        console.log(`  - ${sig}: ${count}`);
      }
      console.log('\nFeed into RSI loop: node evals/rsi-loop.mjs --ingest-shadow --dry-run');
    }
    return;
  }

  if (cmd === 'ledger') {
    const sub = (positionals[1] || 'show').toLowerCase();
    if (sub === 'clear') {
      const removedPath = await clearLocalLedger();
      if (flags.json) {
        console.log(JSON.stringify({ ok: true, cleared: true, path: removedPath }, null, 2));
        return;
      }
      console.log(`Cleared private Wisdom Ledger (${removedPath}).`);
      return;
    }
    const ledger = await loadLocalLedger();
    const badge = formatLedgerBadge(ledger);
    if (flags.json) {
      console.log(JSON.stringify({ ok: true, path: getLedgerPath(), badge, ledger }, null, 2));
      return;
    }
    console.log(`=== FlawGate v${ENGINE_VERSION} Private Wisdom Ledger (100% On-Device) ===`);
    console.log(badge);
    console.log(`Stored locally at: ${getLedgerPath()} (zero cloud sync)`);
    return;
  }

  if (cmd === 'mcp') {
    const { startStdioServer } = await import('../mcp/stdio.mjs');
    startStdioServer();
    return;
  }

  if (cmd === 'serve') {
    const { startHttpServer } = await import('../mcp/http.mjs');
    const port = Number(flags.port || process.env.PORT || 8787);
    startHttpServer(port);
    return;
  }

  if (cmd === 'proxy') {
    const { startProxyServer } = await import('./proxy.mjs');
    const port = Number(flags.port || process.env.FLAWGATE_PROXY_PORT || 8788);
    const upstreamBaseUrl =
      typeof flags.upstream === 'string' && flags.upstream.trim()
        ? flags.upstream.trim()
        : process.env.FLAWGATE_UPSTREAM_URL || 'http://127.0.0.1:11434/v1';
    const mode = typeof flags.mode === 'string' ? flags.mode.trim().toLowerCase() : 'auto';
    const tier = flags.tier === 'small' ? 'small' : 'frontier';
    const lessonsStore = await loadLocalLessons();
    startProxyServer({ port, upstreamBaseUrl, mode, tier, autoRepair: flags.auto_repair === true && !flags.no_repair, lessonsStore });
    return;
  }

  if (cmd === 'export-wiki') {
    const { buildWiki } = await import('../scripts/build-wiki.mjs');
    const outDir = typeof flags.out === 'string' ? flags.out : undefined;
    await buildWiki({ outDir });
    return;
  }

  console.error(`Unknown command "${cmd}". Run \`flawgate --help\`.`);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(`[flawgate] ${err.message}`);
  process.exitCode = 1;
});

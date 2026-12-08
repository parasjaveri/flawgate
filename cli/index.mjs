#!/usr/bin/env node
/**
 * FlawGate Zero-Dependency CLI (`cli/index.mjs`)
 * Author: Paras Javeri (https://parasjaveri.com)
 *
 * Commands:
 *   flawgate list [--json]
 *   flawgate search "<query>" [--json]
 *   flawgate calc <arena> [--field value ...] [--data '{...}'] [--json]
 *   flawgate audit <arena> [--tier small|frontier] [--input "..."] [--field value ...] [--json]
 *   flawgate mcp                        # run stdio MCP server
 *   flawgate serve [--port 8787]        # run Streamable HTTP MCP + Wiki server
 *   flawgate export-wiki [--out <dir>]  # export static .txt protocols & llms.txt block
 */

import { ENGINE_VERSION, listPacks, searchPacks, getPack, evaluatePack, compileAuditContract } from '../core/index.mjs';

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
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('--')) {
          flags[k] = next;
          i += 1;
        } else {
          flags[k] = true;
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

  const reserved = new Set(['json', 'tier', 'input', 'mode', 'data', 'help', 'version', 'port', 'out']);
  for (const [k, v] of Object.entries(flags)) {
    if (!reserved.has(k)) {
      base[k] = v;
    }
  }
  return base;
}

function printHelp() {
  console.log(`FlawGate v${ENGINE_VERSION} — Deterministic Decision-Audit Engine (by Paras Javeri · parasjaveri.com)

Usage:
  flawgate list [--json]
  flawgate search "<query>" [--json]
  flawgate calc <arena> [--<field> <value> ...] [--data '{"..."}'] [--json]
  flawgate audit <arena> [--tier small|frontier] [--input "<case note>"] [--<field> <value> ...] [--json]
  flawgate mcp
  flawgate serve [--port 8787]
  flawgate export-wiki [--out dist/wiki]

Examples:
  flawgate calc real-estate-residential --quoted_price 1.45cr --super_built_up_sqft 1850 --carpet_sqft 1120 --monthly_rent_est 32000
  flawgate calc saas-vendor --seats 50 --active_seats 30 --monthly_price_per_seat 49 --annual_uplift_pct 10 --build_eng_weeks 6
  flawgate audit mens-shopping --tier small --price 8500 --synthetic_pct 35 --climate hot_humid --brand_tier hyped_logo`);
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

  if (cmd === 'calc') {
    const arena = positionals[1];
    const pack = getPack(arena);
    if (!pack) {
      console.error(`Unknown arena "${arena || ''}". Available: ${listPacks().map((p) => p.id).join(', ')}`);
      process.exitCode = 1;
      return;
    }
    const inputs = extractPackInputs(flags);
    const result = evaluatePack(pack, inputs);
    if (flags.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    console.log(`=== FlawGate Calc: ${result.packName} (${result.packId}) ===`);
    console.log(`Score: ${result.scoring.deterministicScore}/10 (Cap: ${result.scoring.scoreCap}/10) | Verdict: ${result.scoring.suggestedVerdict}`);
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
    const arena = positionals[1];
    const pack = getPack(arena);
    if (!pack) {
      console.error(`Unknown arena "${arena || ''}". Available: ${listPacks().map((p) => p.id).join(', ')}`);
      process.exitCode = 1;
      return;
    }
    const inputs = extractPackInputs(flags);
    const evaluation = evaluatePack(pack, inputs);
    const compiled = compileAuditContract(pack, evaluation, {
      tier: flags.tier === 'frontier' ? 'frontier' : 'small',
      userQuery: typeof flags.input === 'string' ? flags.input : '',
      missingInputMode: typeof flags.mode === 'string' ? flags.mode : 'auto',
    });

    if (flags.json) {
      console.log(JSON.stringify(compiled, null, 2));
      return;
    }
    console.log(compiled.prompt);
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

  if (cmd === 'export-wiki') {
    const { buildWiki } = await import('../wiki-gen/build.mjs');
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

/**
 * FlawGate One-Command Always-On & Slash-Command Installer (`cli/init.mjs`, v2.3.0)
 * Installs idempotent always-on auto-trigger rules and `/flawgate` slash commands across:
 *   - Antigravity (`~/.gemini/config/skills/flawgate/SKILL.md`)
 *   - Claude Code (`~/.claude/commands/flawgate.md` + guarded block in `~/.claude/CLAUDE.md`)
 *   - Cursor (`.cursor/rules/flawgate.mdc` with `alwaysApply: true` + `.cursor/commands/flawgate.md`)
 *   - Codex / Windsurf (`AGENTS.md` guarded block)
 *
 * Supports `--dry-run` (safe preview without writing files) and `--target all|antigravity|claude|cursor|codex`.
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINE_VERSION } from '../core/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const MARKER_START = '<!-- FLAWGATE:START -->';
const MARKER_END = '<!-- FLAWGATE:END -->';

export const ALWAYS_ON_RULE_BODY = `${MARKER_START}
## FlawGate Always-On Pre-LLM Gate (v${ENGINE_VERSION})
Code checks the facts and caps the bloat. AI does the thinking.
- Before drafting any URS, technical spec, RFQ, client proposal, SOW, executive memo, high-stakes email, or multi-day plan: call FlawGate \`gate_output_brief\` (or \`npx -y flawgate@latest gate\`) FIRST to lock intent, domain tolerances, and bloat rules. Use \`no_cap: true\` when deep exhaustive length is genuinely required.
- Before evaluating any deal, SaaS renewal, job/equity offer, flat/loan/plot, major purchase, or open-ended trip/decision: call FlawGate \`audit_raw_text\` (or \`npx -y flawgate@latest raw\`) FIRST and obey locked deterministic math and red flags without emotional flattery.
- Deliver calm, poised, human prose (<=18w avg sentences, zero em-dash spam, zero internal rubric tags or formula proofs).
- Remote MCP endpoint (zero local install): https://flawgate-mcp.parasjaveri.workers.dev/mcp
${MARKER_END}`;

export const SLASH_COMMAND_MD = `---
description: Run FlawGate v${ENGINE_VERSION} pre-LLM Output Gate, Bloat-Cutter, or 16-Arena Reality Check
---

Run FlawGate (\`gate_output_brief\`, \`grade_output_draft\`, \`audit_raw_text\`, or \`distill_raw_text\` via FlawGate MCP or \`npx -y flawgate@latest\`) on the user's request BEFORE answering:
1. Drafting a deliverable -> call \`gate_output_brief\` first (set \`no_cap: true\` if full deep depth is requested).
2. Trimming/grading an existing draft -> call \`grade_output_draft\` first, then deliver the tightened version.
3. Auditing a deal, quote, or open-ended trip/plan -> call \`audit_raw_text\` first and execute its contract invisibly under the hood.
4. Long messy email/chat/contract paste -> call \`distill_raw_text\` first to strip wrappers without dropping numbers or negations.

Deliver calm, poised prose with zero chatbot preambles, zero em-dash spam, and zero internal rubric labels.
`;

export const CURSOR_RULE_MDC = `---
description: FlawGate v${ENGINE_VERSION} Always-On Pre-LLM Output Gate & Reality Check
alwaysApply: true
---

${ALWAYS_ON_RULE_BODY}
`;

export const WEB_ALWAYS_ON_SNIPPET = `Always-On FlawGate Instructions (paste ONCE into a Gemini Gem, Claude Project, or ChatGPT Custom Instructions):
--------------------------------------------------------------------------------
Before drafting specs/proposals/memos/emails or evaluating deals/trips:
1) Read https://parasjaveri.com/flawgate/index.txt (or use FlawGate MCP at https://flawgate-mcp.parasjaveri.workers.dev/mcp).
2) Lock reader, single decision goal, exact numbers, and mandatory tolerances before writing token 1.
3) Never flatter bad numbers; cut chatbot preambles, corporate filler, and em-dash spam. Deliver calm, poised prose.
--------------------------------------------------------------------------------`;

function upsertGuardedBlock(existingContent, block) {
  const startIdx = existingContent.indexOf(MARKER_START);
  const endIdx = existingContent.indexOf(MARKER_END);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    return (
      existingContent.slice(0, startIdx) +
      block +
      existingContent.slice(endIdx + MARKER_END.length)
    );
  }
  const sep = existingContent && !existingContent.endsWith('\n') ? '\n\n' : existingContent ? '\n' : '';
  return `${existingContent}${sep}${block}\n`;
}

async function readTextSafe(filePath) {
  try {
    return await readFile(filePath, 'utf8');
  } catch {
    return '';
  }
}

export async function runFlawGateInit({
  target = 'all',
  dryRun = false,
  cwd = process.cwd(),
  homeDir = os.homedir(),
} = {}) {
  const t = String(target || 'all').trim().toLowerCase();
  const actions = [];

  async function writeOrPlan(filePath, content, kind) {
    actions.push({ filePath, kind, bytes: Buffer.byteLength(content, 'utf8'), dryRun });
    if (!dryRun) {
      await mkdir(path.dirname(filePath), { recursive: true });
      await writeFile(filePath, content, 'utf8');
    }
  }

  // 1. Antigravity Skill (`/flawgate`)
  if (t === 'all' || t === 'antigravity') {
    const skillSrc = await readTextSafe(path.join(REPO_ROOT, 'skills', 'flawgate', 'SKILL.md'));
    if (skillSrc) {
      const dest = path.join(homeDir, '.gemini', 'config', 'skills', 'flawgate', 'SKILL.md');
      await writeOrPlan(dest, skillSrc, 'antigravity-skill');
    }
  }

  // 2. Claude Code (`/flawgate` slash command + always-on `~/.claude/CLAUDE.md`)
  if (t === 'all' || t === 'claude') {
    const cmdPath = path.join(homeDir, '.claude', 'commands', 'flawgate.md');
    await writeOrPlan(cmdPath, SLASH_COMMAND_MD, 'claude-slash-command');

    const claudeMdPath = path.join(homeDir, '.claude', 'CLAUDE.md');
    const existing = await readTextSafe(claudeMdPath);
    await writeOrPlan(claudeMdPath, upsertGuardedBlock(existing, ALWAYS_ON_RULE_BODY), 'claude-always-on-rule');
  }

  // 3. Cursor (`.cursor/rules/flawgate.mdc` alwaysApply + `.cursor/commands/flawgate.md`)
  if (t === 'all' || t === 'cursor') {
    await writeOrPlan(path.join(cwd, '.cursor', 'rules', 'flawgate.mdc'), CURSOR_RULE_MDC, 'cursor-always-on-rule');
    await writeOrPlan(path.join(cwd, '.cursor', 'commands', 'flawgate.md'), SLASH_COMMAND_MD, 'cursor-slash-command');
  }

  // 4. Codex / Windsurf (`AGENTS.md` guarded block)
  if (t === 'all' || t === 'codex' || t === 'windsurf') {
    const agentsPath = path.join(cwd, 'AGENTS.md');
    const existing = await readTextSafe(agentsPath);
    await writeOrPlan(agentsPath, upsertGuardedBlock(existing, ALWAYS_ON_RULE_BODY), 'agents-md-always-on-rule');
  }

  return {
    ok: true,
    version: ENGINE_VERSION,
    target: t,
    dryRun,
    actions,
    webSnippet: WEB_ALWAYS_ON_SNIPPET,
  };
}

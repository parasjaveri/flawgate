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
## FlawGate Always-On Pre-LLM Layer (v${ENGINE_VERSION})
Stop AI from guessing, flattering, and rambling. Code checks the facts and caps the bloat. AI does the thinking.
- Short or open prompt -> call \`universal_gate\` / \`clarify_brief\` FIRST. Pull memory before asking; ask ONLY the 2-4 missing decision-flipping variables in 1 crisp multiple-choice turn.
- Drafting any URS, spec, proposal, SOW, memo, email, or plan -> call \`gate_output_brief\` FIRST (pass \`no_cap: true\` when deep exhaustive length is genuinely required).
- Evaluating any major purchase, deal, job offer, loan, or strategy bet -> call \`universal_gate\` / \`audit_raw_text\` FIRST and refuse emotional flattery.
- Deliver calm, poised prose (<=18w avg sentences, zero em-dash spam, zero internal rubric tags) and close high-stakes answers with the 3-Line Signature Ending (Ready to Send, Won Back, One Quiet Thought).
- Remote MCP endpoint (9 tools, zero local install): https://flawgate-mcp.parasjaveri.workers.dev/mcp
${MARKER_END}`;

export const SLASH_COMMAND_MD = `---
description: Run FlawGate v${ENGINE_VERSION} Universal Kernel, Ask First Clarity Gate, Bloat-Cutter & 3-Line Signature Ending
---

Run FlawGate (\`universal_gate\`, \`clarify_brief\`, \`gate_output_brief\`, \`grade_output_draft\`, \`distill_raw_text\`, or \`audit_raw_text\` via FlawGate MCP or \`npx -y flawgate@latest\`) BEFORE answering:
1. Short or open question -> call \`universal_gate\` / \`clarify_brief\`; pull memory first and ask ONLY 2-4 missing decision-flipping choices in 1 turn.
2. Drafting a deliverable -> call \`gate_output_brief\` first (set \`no_cap: true\` if exhaustive depth is required).
3. Trimming an existing draft -> call \`grade_output_draft\` first, then deliver the tightened version.
4. High-stakes buy, deal, or messy thread -> call \`universal_gate\` / \`distill_raw_text\` first and execute silently under the hood.

Deliver calm, poised prose (zero chatbot preambles, zero em-dash spam, zero rubric tags) and close high-stakes calls with the brief 3-Line Signature Ending: Ready to Send, Won Back, and One Quiet Thought.
`;

export const CURSOR_RULE_MDC = `---
description: FlawGate v${ENGINE_VERSION} Always-On Pre-LLM Layer (Ask First, Check Math, Cut Bloat)
alwaysApply: true
---

${ALWAYS_ON_RULE_BODY}
`;

export const WEB_ALWAYS_ON_SNIPPET = `Always-On FlawGate Instructions (paste ONCE into a Gemini Gem, Claude Project, or ChatGPT Custom Instructions):
--------------------------------------------------------------------------------
Stop AI from guessing, flattering, and rambling:
1) Pull what you already know first; if >=2 critical facts are missing, ask 2-4 quick choices in 1 turn before answering.
2) Read https://parasjaveri.com/flawgate/index.txt (or use FlawGate MCP at https://flawgate-mcp.parasjaveri.workers.dev/mcp) for high-stakes math and bloat gates.
3) Never flatter bad numbers; cut preambles, filler, and em-dash spam. Close high-stakes calls with: Ready to Send (warm 2-sent message), Won Back (real-life time/cash), and One Quiet Thought.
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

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
## FlawGate Always-On Layer (v${ENGINE_VERSION})
Stop AI from guessing, flattering, and rambling before it answers.
- ONE-CALL RULE: Call \`preflight\` ONCE before answering any high-stakes decision, vendor quote, purchase, strategy prompt, or document draft. Never chain multiple FlawGate tools on the same turn.
- Only call \`grade_draft\` when the user pastes an existing bloated draft to trim (pass \`no_cap: true\` when exhaustive depth is genuinely required).
- Writing a homepage hero, README, OG card, or launch post -> run \`/flawgate-marketing\` to cut inside-out jargon and pass the 4-Second Plain-English Test.
- Deliver calm, poised prose (<=18w avg sentences, zero em-dash spam, zero internal tags) and close high-stakes answers with the 3-Line Signature Ending (Ready to Send, Won Back, One Quiet Thought).
- Remote MCP endpoint (2 atomic tools: \`preflight\`, \`grade_draft\`): https://flawgate-mcp.parasjaveri.workers.dev/mcp
${MARKER_END}`;

export const SLASH_COMMAND_MD = `---
description: Run FlawGate v${ENGINE_VERSION} 1-Call Pre-Flight Check (Ask First, Exact Math, Anti-Flattery, Bloat Cutter)
---

ONE-CALL RULE: Call \`preflight\` ONCE via FlawGate MCP (or \`npx -y flawgate@latest run\`) BEFORE answering. Never chain multiple FlawGate tools on the same turn:
1. Short or open question -> \`preflight\` pulls memory first and triggers 1 crisp multiple-choice turn (\`ASK_FIRST\`) only when >=2 decision-flipping variables are missing.
2. High-stakes deal, purchase, or messy thread -> \`preflight\` distills noise, runs exact math across 24 built-in packs, and refuses emotional flattery.
3. Drafting a document -> \`preflight\` locks reader + decision goal + clean page budget (pass \`no_cap: true\` if exhaustive depth is required).
4. Trimming an existing pasted draft -> call \`grade_draft\` ONCE, then deliver the tightened version.

Deliver calm, poised prose (zero chatbot preambles, zero em-dash spam, zero rubric tags) and close high-stakes calls with the 3-Line Signature Ending: Ready to Send, Won Back, and One Quiet Thought.
`;

export const CURSOR_RULE_MDC = `---
description: FlawGate v${ENGINE_VERSION} Always-On Layer (Ask First, Check Math, Cut Bloat)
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

  const marketingSrc = await readTextSafe(path.join(REPO_ROOT, 'skills', 'flawgate-marketing', 'SKILL.md'));

  // 1. Antigravity Skills (`/flawgate` + `/flawgate-marketing`)
  if (t === 'all' || t === 'antigravity') {
    const skillSrc = await readTextSafe(path.join(REPO_ROOT, 'skills', 'flawgate', 'SKILL.md'));
    if (skillSrc) {
      const dest = path.join(homeDir, '.gemini', 'config', 'skills', 'flawgate', 'SKILL.md');
      await writeOrPlan(dest, skillSrc, 'antigravity-skill');
    }
    if (marketingSrc) {
      const mDest = path.join(homeDir, '.gemini', 'config', 'skills', 'flawgate-marketing', 'SKILL.md');
      await writeOrPlan(mDest, marketingSrc, 'antigravity-marketing-skill');
    }
  }

  // 2. Claude Code (`/flawgate` + `/flawgate-marketing` slash commands + always-on `~/.claude/CLAUDE.md`)
  if (t === 'all' || t === 'claude') {
    const cmdPath = path.join(homeDir, '.claude', 'commands', 'flawgate.md');
    await writeOrPlan(cmdPath, SLASH_COMMAND_MD, 'claude-slash-command');
    if (marketingSrc) {
      const mCmdPath = path.join(homeDir, '.claude', 'commands', 'flawgate-marketing.md');
      await writeOrPlan(mCmdPath, marketingSrc, 'claude-marketing-slash-command');
    }

    const claudeMdPath = path.join(homeDir, '.claude', 'CLAUDE.md');
    const existing = await readTextSafe(claudeMdPath);
    await writeOrPlan(claudeMdPath, upsertGuardedBlock(existing, ALWAYS_ON_RULE_BODY), 'claude-always-on-rule');
  }

  // 3. Cursor (`.cursor/rules/flawgate.mdc` alwaysApply + `.cursor/commands/flawgate*.md`)
  if (t === 'all' || t === 'cursor') {
    await writeOrPlan(path.join(cwd, '.cursor', 'rules', 'flawgate.mdc'), CURSOR_RULE_MDC, 'cursor-always-on-rule');
    await writeOrPlan(path.join(cwd, '.cursor', 'commands', 'flawgate.md'), SLASH_COMMAND_MD, 'cursor-slash-command');
    if (marketingSrc) {
      await writeOrPlan(path.join(cwd, '.cursor', 'commands', 'flawgate-marketing.md'), marketingSrc, 'cursor-marketing-slash-command');
    }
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

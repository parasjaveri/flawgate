/** Install native FlawGate skills, commands and guarded instructions. */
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
- A FlawGate preflight from a Codex submission hook counts as the check for this turn. Skip duplicate calls.
- ONE-CALL RULE: Call \`preflight\` ONCE before answering any high-stakes decision, vendor quote, purchase, strategy prompt, or document draft. Never chain multiple FlawGate tools on the same turn.
- Only call \`grade_draft\` when the user pastes an existing bloated draft to trim (pass \`no_cap: true\` when exhaustive depth is genuinely required).
- Writing a homepage hero, README, OG card, or launch post -> run \`/flawgate-marketing\` to cut inside-out jargon and pass the 4-Second Plain-English Test.
- Answer useful requests directly. Ask only for a missing source, a fact that changes the decision, or questions the user requested. Respect the requested format without extra closings.
- Remote MCP endpoint (2 atomic tools: \`preflight\`, \`grade_draft\`): https://flawgate-mcp.parasjaveri.workers.dev/mcp
${MARKER_END}`;

export const SLASH_COMMAND_MD = `---
description: Run FlawGate v${ENGINE_VERSION} 1-Call Pre-Flight Check (Ask First, Exact Math, Anti-Flattery, Bloat Cutter)
---

ONE-CALL RULE: Call \`preflight\` ONCE via FlawGate MCP (or \`npx -y flawgate@latest run\`) BEFORE answering. Never chain multiple FlawGate tools on the same turn:
1. Answer directly when possible. For ASK_FIRST, check existing context, then ask only for the specific missing information. Respect any question limit.
2. High-stakes deal, purchase, or messy thread -> \`preflight\` distills noise, runs exact math across 24 built-in packs, and refuses emotional flattery.
3. Drafting a document -> \`preflight\` locks reader + decision goal + clean page budget (pass \`no_cap: true\` if exhaustive depth is required).
4. Trimming an existing pasted draft -> call \`grade_draft\` ONCE, then deliver the tightened version.

Use plain language. Match the requested format and length. Keep optional suggestions out of copy-ready replies.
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
1) Read the request and known facts. Ask only for missing evidence or facts that change the answer. Respect any requested question count.
2) Read https://flawgate-mcp.parasjaveri.workers.dev/index.txt (or use FlawGate MCP at https://flawgate-mcp.parasjaveri.workers.dev/mcp) for high-stakes math and bloat gates.
3) Challenge unsupported claims. Give the requested output directly, without extra headings or sign-offs.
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

async function readIfPresent(filePath) {
  try {
    return await readFile(filePath, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return '';
  }
}

export async function runFlawGateInit({
  target = 'all',
  dryRun = false,
  cwd = process.cwd(),
  homeDir = os.homedir(),
} = {}) {
  const t = String(target).trim().toLowerCase();
  const targets = ['all', 'antigravity', 'claude', 'cursor', 'codex', 'windsurf'];
  if (!targets.includes(t)) throw new Error('Unknown init target. Choose ' + targets.join(', '));
  const actions = [];

  async function writeOrPlan(filePath, content, kind) {
    actions.push({ filePath, kind, bytes: Buffer.byteLength(content, 'utf8'), dryRun });
    if (!dryRun && (await readIfPresent(filePath)) !== content) {
      await mkdir(path.dirname(filePath), { recursive: true });
      await writeFile(filePath, content, 'utf8');
    }
  }

  const loadSkill = async (name) => {
    const source = await readFile(path.join(REPO_ROOT, 'skills', name, 'SKILL.md'), 'utf8');
    if (!source.startsWith('---') || !source.replaceAll('\r\n', '\n').includes('name: ' + name + '\n')) {
      throw new Error('Invalid bundled skill: ' + name);
    }
    return source;
  };
  const [main, marketing] = await Promise.all(['flawgate', 'flawgate-marketing'].map(loadSkill));
  const includes = (platform) => t === 'all' || t === platform;

  // User skills are shared across projects. Never add a second project copy.
  for (const [platform, root] of [
    ['codex', path.join(homeDir, '.agents', 'skills')],
    ['antigravity', path.join(homeDir, '.gemini', 'config', 'skills')],
  ]) {
    if (!includes(platform)) continue;
    await writeOrPlan(path.join(root, 'flawgate', 'SKILL.md'), main, platform + '-skill');
    await writeOrPlan(path.join(root, 'flawgate-marketing', 'SKILL.md'), marketing, platform + '-marketing-skill');
    for (const name of ['flawgate', 'flawgate-marketing']) {
      for (const resource of ['assets/logo.svg', 'agents/openai.yaml']) {
        const content = await readFile(path.join(REPO_ROOT, 'skills', name, resource), 'utf8');
        await writeOrPlan(path.join(root, name, resource), content, platform + '-' + name + '-branding');
      }
    }
  }

  // Keep existing command paths on upgrades so each name appears only once.
  for (const [platform, root, kind] of [
    ['claude', path.join(homeDir, '.claude', 'commands'), 'slash-command'],
    ['cursor', path.join(cwd, '.cursor', 'commands'), 'slash-command'],
    ['windsurf', path.join(cwd, '.windsurf', 'workflows'), 'workflow'],
  ]) {
    if (!includes(platform)) continue;
    await writeOrPlan(path.join(root, 'flawgate.md'), SLASH_COMMAND_MD, platform + '-' + kind);
    await writeOrPlan(path.join(root, 'flawgate-marketing.md'), marketing, platform + '-marketing-' + kind);
  }

  async function installRules(file, kind) {
    const existing = await readIfPresent(file);
    await writeOrPlan(file, upsertGuardedBlock(existing, ALWAYS_ON_RULE_BODY), kind);
  }
  if (includes('claude')) {
    await installRules(path.join(homeDir, '.claude', 'CLAUDE.md'), 'claude-always-on-rule');
  }
  if (includes('cursor')) {
    await writeOrPlan(path.join(cwd, '.cursor', 'rules', 'flawgate.mdc'), CURSOR_RULE_MDC, 'cursor-always-on-rule');
  }
  if (includes('codex') || includes('windsurf')) {
    await installRules(path.join(cwd, 'AGENTS.md'), 'agents-md-always-on-rule');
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

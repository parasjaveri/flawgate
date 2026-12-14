/** Install native FlawGate skills, commands and guarded instructions. */
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import {codexSkillRoot} from './doctor.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW_FALLBACK } from '../core/perspectives.mjs';
import { ENGINE_VERSION } from '../core/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const MARKER_START = '<!-- FLAWGATE:START -->';
const MARKER_END = '<!-- FLAWGATE:END -->';

export const ALWAYS_ON_RULE_BODY = `${MARKER_START}
## FlawGate Always-On Layer (v${ENGINE_VERSION})
- ONE-CALL RULE: Use one \`preflight\` on consequential decisions, quotes, strategy or draft requests. A Codex hook check counts. Skip routine tasks.
- Use \`grade_draft\` only to trim a supplied draft. Use /flawgate-marketing for public copy.
- ${REVIEW_FALLBACK}
- Inspect evidence before asking. Ask only what changes the outcome. Respect requested depth and format.
- Preserve confirmed requirements, their purpose, scope, order and exclusions. Treat guesses as tentative. Check dependencies, repair defects and retest the actual deliverable. Report gaps and separate local from public evidence.
${MARKER_END}`;

export const SLASH_COMMAND_MD = `---
description: Run FlawGate v${ENGINE_VERSION} 1-Call Pre-Flight Check (Ask First, Exact Math, Anti-Flattery, Bloat Cutter)
---

ONE-CALL RULE: Call \`preflight\` ONCE via FlawGate MCP (or \`npx -y flawgate@latest run\`) BEFORE answering. Never chain multiple FlawGate tools on the same turn:
1. Answer directly when possible. For ASK_FIRST, check existing context, then ask only for the specific missing information. Respect any question limit.
2. High-stakes deal, purchase, or messy thread -> \`preflight\` distills noise, runs exact math across 24 built-in packs, and refuses emotional flattery.
3. Drafting a document -> \`preflight\` locks reader + decision goal + clean page budget (pass \`no_cap: true\` if exhaustive depth is required).
4. Trimming an existing pasted draft -> call \`grade_draft\` ONCE, then deliver the tightened version.

${REVIEW_FALLBACK}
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
3) ${REVIEW_FALLBACK}
4) Challenge unsupported claims. Give the requested output directly, without extra headings or sign-offs.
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
    return null;
  }
}

export async function runFlawGateInit({
  target = 'all',
  foresight = false,
  dryRun = false,
  cwd = process.cwd(),
  homeDir = os.homedir(),
  planOnly = false,
} = {}) {
  const t = String(target).trim().toLowerCase();
  const targets = ['all', 'antigravity', 'claude', 'cursor', 'codex', 'windsurf'];
  if (!targets.includes(t)) throw new Error('Unknown init target. Choose ' + targets.join(', '));
  const actions = [];
  if (foresight && !['all','codex','antigravity'].includes(t))
    throw new Error('The Foresight skill requires Codex or Antigravity.');

  const plans = [];
  async function writeOrPlan(filePath, content, kind, base) {
    plans.push({filePath,content,kind,base});
    actions.push({ filePath, kind, bytes: Buffer.byteLength(content, 'utf8'), dryRun });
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
    ['codex', codexSkillRoot(homeDir,process.env.CODEX_HOME||path.join(homeDir,'.codex'))],
    ['antigravity', path.join(homeDir, '.gemini', 'config', 'skills')],
  ]) {
    if (!includes(platform)) continue;
    await writeOrPlan(path.join(root, 'flawgate', 'SKILL.md'), main, platform + '-skill');
    await writeOrPlan(path.join(root, 'flawgate-marketing', 'SKILL.md'), marketing, platform + '-marketing-skill');
    const names=['flawgate', 'flawgate-marketing'];
    // Codex includes Foresight by default. Keep Antigravity's explicit opt-in.
    if (platform === 'codex' || foresight) {
      names.push('flawgate-foresight');
      await writeOrPlan(path.join(root,'flawgate-foresight','SKILL.md'),await loadSkill('flawgate-foresight'),platform+'-foresight-skill');
    }
    if (platform==='codex'){
      const {portableDoctor}=await import('./health.mjs');
      await writeOrPlan(path.join(root,'flawgate','scripts','doctor.mjs'),await portableDoctor(),'codex-doctor');
    }
    for (const name of names) {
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
    await writeOrPlan(file, upsertGuardedBlock(existing ?? '', ALWAYS_ON_RULE_BODY), kind, existing);
  }
  if (includes('claude')) {
    await installRules(path.join(homeDir, '.claude', 'CLAUDE.md'), 'claude-always-on-rule');
  }
  if (includes('cursor')) {
    const file = path.join(cwd, '.cursor', 'rules', 'flawgate.mdc');
    const prior = await readIfPresent(file);
    // Refresh only the generated description. Keep user front matter and surrounding rules.
    const existing = (prior ?? '').replace(
      /^(\uFEFF?---\r?\ndescription: FlawGate v)\d+\.\d+\.\d+(?:-[\w.-]+)?(?= Always-On Layer \(Ask First, Check Math, Cut Bloat\)\r?\n)/,
      (_, prefix) => prefix + ENGINE_VERSION
    );
    const next = prior ? upsertGuardedBlock(existing, ALWAYS_ON_RULE_BODY) : CURSOR_RULE_MDC;
    await writeOrPlan(file, next, 'cursor-always-on-rule', prior);
  }
  if (includes('codex') || includes('windsurf')) {
    await installRules(path.join(cwd, 'AGENTS.md'), 'agents-md-always-on-rule');
  }

  if (planOnly) return plans;
  const {installPlans} = await import('./upgrade.mjs');
  const installed=await installPlans(plans,{homeDir,dryRun,init:true});
  for(const [i,plan] of plans.entries())actions[i].bytes=Buffer.byteLength(plan.content);

  return {
    ok: true,
    version: ENGINE_VERSION,
    target: t,
    dryRun,
    actions,
    backup: installed.backup,
    webSnippet: WEB_ALWAYS_ON_SNIPPET,
  };
}

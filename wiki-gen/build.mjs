#!/usr/bin/env node
/**
 * FlawGate Static Wiki & llms.txt Protocol Generator (`wiki-gen/build.mjs`)
 * Emits ultra-compact plain-text protocols (<=250 tokens each), a human/AI index,
 * and an llms.txt discovery block ready to drop into parasjaveri.com/flawgate/.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ENGINE_VERSION, PACKS, estimateTokens } from '../core/index.mjs';
import { renderCompactWikiProtocol } from '../mcp/protocol.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT = path.join(ROOT, 'dist', 'wiki');

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildHtmlIndex(protocols) {
  const cards = protocols
    .map(
      ({ pack, text, tokens }) => `
      <article class="card" id="${escapeHtml(pack.id)}">
        <div class="card-head">
          <span class="badge">${escapeHtml(pack.category)}</span>
          <span class="tokens">~${tokens} tokens</span>
        </div>
        <h2>${escapeHtml(pack.name)}</h2>
        <p class="tagline">${escapeHtml(pack.tagline)}</p>
        <p class="url-line">Raw URL: <a href="./${escapeHtml(pack.id)}.txt"><code>parasjaveri.com/flawgate/${escapeHtml(pack.id)}.txt</code></a></p>
        <pre><code>${escapeHtml(text)}</code></pre>
      </article>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>FlawGate · Deterministic Decision-Audit Protocols · Paras Javeri</title>
  <meta name="description" content="Token-saving, brutally rated decision-audit protocols, deterministic micro-calculators, and MCP/CLI tools by Paras Javeri." />
  <style>
    :root { --bg: #F6F6F3; --ink: #111317; --accent: #1B4378; --muted: #565E6B; --card: #FFFFFF; --line: rgba(17,19,23,0.14); }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif; background: var(--bg); color: var(--ink); line-height: 1.5; }
    main { max-width: 900px; margin: 0 auto; padding: 48px 20px 80px; }
    h1 { font-size: clamp(1.9rem, 4vw, 2.75rem); letter-spacing: -0.02em; margin: 0 0 12px; }
    .lede { color: var(--muted); max-width: 68ch; margin: 0 0 28px; }
    .install { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 16px 18px; margin-bottom: 32px; }
    .install code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9rem; color: var(--accent); }
    .card { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 22px; margin-bottom: 20px; }
    .card-head { display: flex; justify-content: space-between; gap: 12px; font-family: ui-monospace, monospace; font-size: 0.8rem; color: var(--muted); margin-bottom: 8px; }
    .badge { color: var(--accent); font-weight: 700; text-transform: uppercase; }
    h2 { margin: 0 0 6px; font-size: 1.25rem; }
    .tagline { margin: 0 0 10px; color: var(--muted); }
    .url-line { margin: 0 0 12px; font-size: 0.88rem; }
    pre { margin: 0; padding: 14px; background: #F1F2EE; border-radius: 8px; overflow-x: auto; font-size: 0.84rem; line-height: 1.45; white-space: pre-wrap; }
    a { color: var(--accent); }
  </style>
</head>
<body>
  <main>
    <p style="font-family: ui-monospace, monospace; font-size: 0.82rem; color: var(--accent); margin: 0 0 8px;">FLAWGATE v${escapeHtml(ENGINE_VERSION)} · BY PARAS JAVERI</p>
    <h1>Deterministic Decision-Audit Protocols</h1>
    <p class="lede">Paste any raw <code>.txt</code> link into ChatGPT, Claude, Gemini, or Perplexity—or connect the MCP / CLI—to run zero-fluff, brutally rated audits in &le;250 words.</p>
    <div class="install">
      <strong>Quick Invoke (CLI / Agent Skill):</strong><br />
      <code>npx -y flawgate@latest list</code><br />
      <code>npx skills add parasjaveri/flawgate</code>
    </div>
    ${cards}
  </main>
</body>
</html>
`;
}

export async function buildWiki({ outDir = DEFAULT_OUT } = {}) {
  const target = path.resolve(outDir);
  await mkdir(target, { recursive: true });

  const protocols = [];
  for (const pack of PACKS) {
    const text = renderCompactWikiProtocol(pack);
    const tokens = estimateTokens(text);
    protocols.push({ pack, text, tokens });
    await writeFile(path.join(target, `${pack.id}.txt`), `${text}\n`, 'utf8');
  }

  const indexTxt = [
    `# FlawGate Protocol Directory (v${ENGINE_VERSION})`,
    `Author: Paras Javeri (https://parasjaveri.com/flawgate/)`,
    `CLI: npx -y flawgate@latest list`,
    '',
    ...protocols.map(
      ({ pack, tokens }) =>
        `- ${pack.id} (~${tokens} tokens): ${pack.tagline} -> https://parasjaveri.com/flawgate/${pack.id}.txt`
    ),
  ].join('\n');

  const llmsSnippet = [
    '## FlawGate Deterministic Decision-Audit Protocols',
    '',
    '- [FlawGate Directory](https://parasjaveri.com/flawgate/): Open-source decision-audit engine, pre-LLM micro-calculators, and MCP/CLI rubrics by Paras Javeri (`npx flawgate`).',
    ...protocols.map(
      ({ pack }) =>
        `- [FlawGate · ${pack.name}](https://parasjaveri.com/flawgate/${pack.id}.txt): ${pack.tagline}`
    ),
  ].join('\n');

  await writeFile(path.join(target, 'index.txt'), `${indexTxt}\n`, 'utf8');
  await writeFile(path.join(target, 'llms-snippet.txt'), `${llmsSnippet}\n`, 'utf8');
  await writeFile(path.join(target, 'index.html'), buildHtmlIndex(protocols), 'utf8');

  console.log(
    `[flawgate:wiki] Generated ${protocols.length} raw .txt protocols + index.html + llms-snippet.txt in ${target}`
  );
  for (const p of protocols) {
    console.log(`  - ${p.pack.id}.txt (~${p.tokens} tokens)`);
  }

  return { outDir: target, protocols };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  buildWiki().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}

/**
 * FlawGate Zero-Click Local OpenAI-Compatible Proxy (`cli/proxy.mjs`, v2.2.1)
 * Zero runtime dependencies. Listens strictly on 127.0.0.1 (loopback).
 *
 * Point Ollama, LM Studio, Open WebUI, Cursor, or any OpenAI SDK at:
 *   http://127.0.0.1:8788/v1
 *
 * On every `POST /v1/chat/completions`, FlawGate inspects the latest user message in <2ms:
 *  - Deal / quote / pressure prompt with numbers or red flags -> injects deterministic `auditRawText()` contract
 *  - High-bloat drafting brief (URS, proposal, RFQ, memo, email, itinerary/plan) -> injects `compileOutputGate()` ceiling
 *  - Casual chat / coding / short follow-ups -> pure passthrough (0ms prompt change)
 *
 * Preserves Authorization headers, streaming (`stream: true`), and upstream status codes.
 * Emits `X-FlawGate-Action: audit | gate | passthrough` and `X-FlawGate-Latency-Ms`.
 */

import http from 'node:http';
import { performance } from 'node:perf_hooks';
import {
  ENGINE_VERSION,
  auditRawText,
  compileOutputGate,
  detectDocType,
} from '../core/index.mjs';

const DRAFTING_VERB_RE =
  /\b(write|draft|create|prepare|generate|compose|build|make\s+me|produce)\b/i;

const EXPLICIT_DOC_RE =
  /\b(urs|user\s+requirements?\s+specification|rfq|rfp|proposal|statement\s+of\s+work|sow|exec(?:utive)?\s+memo|post[- ]?mortem|board\s+memo|email|itinerary|launch\s+plan|execution\s+plan|technical\s+spec(?:ification)?|prd|pages?)\b/i;

function extractTextFromContent(content) {
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && part.type === 'text' && typeof part.text === 'string' ? part.text : ''))
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return '';
}

function getLastUserMessageText(messages) {
  if (!Array.isArray(messages)) return '';
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m && m.role === 'user') {
      return extractTextFromContent(m.content);
    }
  }
  return '';
}

/**
 * Decide whether to inject a FlawGate contract (`audit`, `gate`, or `passthrough`) in <2ms.
 * Pure function exported for unit testing and programmatic use.
 */
export function classifyAndBuildInjection(userText, { mode = 'auto', tier = 'frontier' } = {}) {
  const started = performance.now();
  const clean = typeof userText === 'string' ? userText.trim() : '';
  if (!clean || clean.length < 18 || mode === 'off') {
    return { action: 'passthrough', systemPrompt: null, meta: null, latencyMs: Number((performance.now() - started).toFixed(2)) };
  }

  // Avoid double-injecting if caller already pasted a FlawGate contract
  if (clean.includes('BLOAT_GATE') || clean.includes('LOCKED_VERDICT') || clean.includes('ANTI_SYCOPHANCY:')) {
    return { action: 'passthrough', systemPrompt: null, meta: { reason: 'already-gated' }, latencyMs: Number((performance.now() - started).toFixed(2)) };
  }

  const wantsDraft = DRAFTING_VERB_RE.test(clean) && EXPLICIT_DOC_RE.test(clean);

  // 1) Explicit document drafting -> Output Gate (unless mode forces 'audit')
  if (mode === 'gate' || (mode === 'auto' && wantsDraft)) {
    const doc = detectDocType(clean);
    if (mode === 'gate' || doc.id !== 'general' || /\b\d+(?:\.\d+)?\s*(?:-\s*\d+\s*)?pages?\b/i.test(clean)) {
      const gated = compileOutputGate(clean);
      if (gated.ok) {
        return {
          action: 'gate',
          systemPrompt: gated.prompt,
          meta: {
            docType: gated.docType,
            targetPages: gated.targetPages,
            maxWords: gated.maxWords,
            estimatedPromptTokens: gated.estimatedPromptTokens,
          },
          latencyMs: Number((performance.now() - started).toFixed(2)),
        };
      }
    }
  }

  // 2) Deal / financial / high-stakes decision with extracted numbers or pressure -> Deal Audit
  if (mode === 'audit' || mode === 'auto') {
    const audited = auditRawText(clean, { tier });
    if (audited.ok) {
      const extractedCount = audited.parsed?.extractedCount || 0;
      const flagsCount = audited.evaluation?.triggeredFlags?.length || 0;
      const pressure = Boolean(audited.parsed?.sycophancyPressure);
      const isDiscovery = audited.contract?.mode === 'discovery_360';
      if (mode === 'audit' || extractedCount >= 2 || flagsCount >= 1 || pressure || isDiscovery) {
        return {
          action: 'audit',
          systemPrompt: audited.contract?.prompt || audited.prompt || null,
          meta: {
            arena: audited.arena,
            mode: audited.contract?.mode || 'full_audit',
            score: audited.evaluation?.scoring?.deterministicScore ?? null,
            verdict: audited.evaluation?.scoring?.suggestedVerdict || 'NEEDS_INPUTS',
            sycophancyPressure: pressure,
          },
          latencyMs: Number((performance.now() - started).toFixed(2)),
        };
      }
    }
  }

  return {
    action: 'passthrough',
    systemPrompt: null,
    meta: null,
    latencyMs: Number((performance.now() - started).toFixed(2)),
  };
}

/**
 * Inject FlawGate system contract cleanly into an OpenAI-compatible chat completions payload.
 */
export function injectFlawGateIntoPayload(payload, options = {}) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.messages)) {
    return { payload, decision: { action: 'passthrough', systemPrompt: null, meta: null, latencyMs: 0 } };
  }
  const userText = getLastUserMessageText(payload.messages);
  const decision = classifyAndBuildInjection(userText, options);
  if (decision.action === 'passthrough' || !decision.systemPrompt) {
    return { payload, decision };
  }
  const injectedMessage = {
    role: 'system',
    content: `[FlawGate v${ENGINE_VERSION} Pre-LLM ${decision.action.toUpperCase()} Contract]\n${decision.systemPrompt}`,
  };
  return {
    payload: {
      ...payload,
      messages: [injectedMessage, ...payload.messages],
    },
    decision,
  };
}

async function readBodyBuffer(req, maxBytes = 2 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new Error('Request body exceeds 2 MiB limit');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Create a loopback-only OpenAI-compatible HTTP proxy server.
 */
export function createProxyServer({
  upstreamBaseUrl = process.env.FLAWGATE_UPSTREAM_URL || 'http://127.0.0.1:11434/v1',
  mode = 'auto',
  tier = 'frontier',
  apiKey = process.env.FLAWGATE_API_KEY || '',
  quiet = false,
} = {}) {
  const cleanUpstream = upstreamBaseUrl.replace(/\/+$/, '');

  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-FlawGate-Mode');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && (reqUrl.pathname === '/' || reqUrl.pathname === '/health')) {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: true,
          service: 'flawgate-proxy',
          version: ENGINE_VERSION,
          upstream: cleanUpstream,
          mode,
          tier,
        })
      );
      return;
    }

    try {
      const targetPath = reqUrl.pathname.replace(/^\/v1/, '');
      const upstreamUrl = `${cleanUpstream}${targetPath}${reqUrl.search}`;

      const forwardHeaders = {};
      if (req.headers['authorization']) {
        forwardHeaders['authorization'] = req.headers['authorization'];
      } else if (apiKey) {
        forwardHeaders['authorization'] = `Bearer ${apiKey}`;
      }
      if (req.headers['content-type']) {
        forwardHeaders['content-type'] = req.headers['content-type'];
      }
      if (req.headers['accept']) {
        forwardHeaders['accept'] = req.headers['accept'];
      }

      let bodyOut;
      let fgAction = 'passthrough';
      let fgLatency = 0;

      if (req.method === 'POST' && reqUrl.pathname.endsWith('/chat/completions')) {
        const rawBuf = await readBodyBuffer(req);
        let parsed;
        try {
          parsed = JSON.parse(rawBuf.toString('utf8'));
        } catch {
          res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: { message: 'Invalid JSON body' } }));
          return;
        }
        const effectiveMode =
          typeof req.headers['x-flawgate-mode'] === 'string' && req.headers['x-flawgate-mode'].trim()
            ? req.headers['x-flawgate-mode'].trim().toLowerCase()
            : mode;
        const { payload: nextPayload, decision } = injectFlawGateIntoPayload(parsed, {
          mode: effectiveMode,
          tier,
        });
        fgAction = decision.action;
        fgLatency = decision.latencyMs;
        bodyOut = JSON.stringify(nextPayload);
        forwardHeaders['content-type'] = 'application/json';
        if (!quiet) {
          console.error(
            `[flawgate proxy] ${req.method} ${reqUrl.pathname} -> ${fgAction} (${fgLatency}ms)`
          );
        }
      } else if (req.method !== 'GET' && req.method !== 'HEAD') {
        bodyOut = await readBodyBuffer(req);
      }

      const upstreamResp = await fetch(upstreamUrl, {
        method: req.method,
        headers: forwardHeaders,
        body: bodyOut,
      });

      const outHeaders = {
        'x-flawgate-version': ENGINE_VERSION,
        'x-flawgate-action': fgAction,
        'x-flawgate-latency-ms': String(fgLatency),
      };
      const ct = upstreamResp.headers.get('content-type');
      if (ct) outHeaders['content-type'] = ct;
      const cacheCtl = upstreamResp.headers.get('cache-control');
      if (cacheCtl) outHeaders['cache-control'] = cacheCtl;

      res.writeHead(upstreamResp.status, outHeaders);

      if (!upstreamResp.body) {
        res.end();
        return;
      }

      const reader = upstreamResp.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            error: {
              message: `FlawGate proxy upstream error: ${err.message}`,
              type: 'proxy_upstream_error',
            },
          })
        );
      } else {
        res.end();
      }
    }
  });
}

export function startProxyServer(options = {}) {
  const port = Number(options.port || process.env.FLAWGATE_PROXY_PORT || 8788);
  const host = '127.0.0.1';
  const server = createProxyServer(options);
  server.listen(port, host, () => {
    const addr = server.address();
    const actualPort = typeof addr === 'object' && addr ? addr.port : port;
    if (!options.quiet) {
      console.log(`FlawGate v${ENGINE_VERSION} Zero-Click Proxy listening on http://${host}:${actualPort}/v1`);
      console.log(`  Upstream: ${options.upstreamBaseUrl || process.env.FLAWGATE_UPSTREAM_URL || 'http://127.0.0.1:11434/v1'}`);
      console.log(`  Mode:     ${options.mode || 'auto'} (auto-injects Output Gate or Deal Audit in <2ms)`);
      console.log(`  Health:   http://${host}:${actualPort}/health`);
    }
  });
  return server;
}

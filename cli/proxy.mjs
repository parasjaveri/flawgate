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
import { randomUUID } from 'node:crypto';
import { deliver } from '../core/delivery.mjs';
import { performance } from 'node:perf_hooks';
import {
  ENGINE_VERSION,
  runUniversalKernel,
  auditRawText,
  compileOutputGate,
  gradeOutputDraft,
  detectDocType,
  distillRawText,
} from '../core/index.mjs';
import { reviewPlan } from '../core/perspectives.mjs';
import { appendShadowTelemetry } from './shadow-log.mjs';

const DRAFTING_VERB_RE =
  /\b(write|draft|create|prepare|generate|compose|build|make\s+me|produce)\b/i;

const EXPLICIT_DOC_RE =
  /\b(urs|user\s+requirements?\s+specification|rfq|rfp|proposal|statement\s+of\s+work|sow|exec(?:utive)?\s+memo|post[- ]?mortem|board\s+memo|email|itinerary|launch\s+plan|execution\s+plan|technical\s+spec(?:ification)?|prd|pages?)\b/i;

// Reject paraphrases. Matching amounts alone cannot rule out changed dates, promises or polarity.
export function preservesDraft(original, edited) {
  const filler = /^(?:sure[.!]?|certainly[.!]?|of course[.!]?|here (?:is|are) (?:the |your |a )?(?:requested )?(?:draft|email|response|comprehensive overview)[:.!]?|i hope this (?:email|message) finds you well[.!]?|let me know if you have any questions[.!]?)$/i;
  const lines = text => text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const retained = lines(original).filter(line => !filler.test(line));
  return retained.length > 0 && retained.join('\n') === lines(edited).join('\n');
}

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
export function classifyAndBuildInjection(userText, options = {}) {
  const started = performance.now();
  const base = classifyBase(userText,options);
  if ((options.mode ?? 'auto') !== 'auto' || base.action === 'gate' ||
      base.meta?.reason === 'already-gated' || !reviewPlan(userText,options)) return base;
  const r = runUniversalKernel(userText, {
    tier:options.tier, council:options.council, foresight:options.foresight, voiceMode:options.voiceMode,
  });
  if (!r.reviewGuidance) return base;
  // Never elevate the kernel's raw user query into a system instruction.
  return {
    ...base, action: base.action === 'audit' ? 'audit' : 'review',
    systemPrompt:[base.systemPrompt,r.reviewGuidance].filter(Boolean).join('\n'),
    meta:{ ...base.meta, councilActive:r.councilActive, foresightActive:r.foresightActive },
    latencyMs:Number((performance.now()-started).toFixed(2)),
  };
}

function classifyBase(userText, { mode = 'auto', tier = 'frontier', lessonsStore = null, noCap = false } = {}) {
  const started = performance.now();
  let clean = typeof userText === 'string' ? userText.trim() : '';
  if (!clean || clean.length < 18 || mode === 'off') {
    return { action: 'passthrough', systemPrompt: null, distilled: null, meta: null, latencyMs: Number((performance.now() - started).toFixed(2)) };
  }

  // Avoid double-injecting if caller already pasted a FlawGate contract
  if (clean.includes('ROUND_TABLE_4') || clean.includes('FORESIGHT:') || clean.includes('BLOAT_GATE') || clean.includes('LOCKED_VERDICT') || clean.includes('ANTI_SYCOPHANCY:')) {
    return { action: 'passthrough', systemPrompt: null, distilled: null, meta: { reason: 'already-gated' }, latencyMs: Number((performance.now() - started).toFixed(2)) };
  }

  // Lossless distillation for oversized messy pastes (>700 chars)
  let distilled = null;
  if (clean.length > 700) {
    const d = distillRawText(clean);
    if (d.savedPct >= 10 && d.numbersPreserved) {
      distilled = d;
      clean = d.distilledText;
    }
  }

  const wantsDraft = DRAFTING_VERB_RE.test(clean) && EXPLICIT_DOC_RE.test(clean);

  // 1) Explicit document drafting -> Output Gate (unless mode forces 'audit')
  if (mode === 'gate' || (mode === 'auto' && wantsDraft)) {
    const doc = detectDocType(clean);
    if (mode === 'gate' || doc.id !== 'general' || /\b\d+(?:\.\d+)?\s*(?:-\s*\d+\s*)?pages?\b/i.test(clean)) {
      const gated = compileOutputGate(clean, { lessonsStore, noCap: noCap || undefined });
      if (gated.ok) {
        return {
          action: 'gate',
          systemPrompt: gated.prompt,
          distilled,
          meta: {
            docType: gated.docType,
            targetPages: gated.targetPages,
            maxWords: gated.maxWords,
            noCap: gated.noCap,
            estimatedPromptTokens: gated.estimatedPromptTokens,
          },
          latencyMs: Number((performance.now() - started).toFixed(2)),
        };
      }
    }
  }

  // 2) Deal / financial / high-stakes decision with extracted numbers or pressure -> Deal Audit
  if (mode === 'audit' || mode === 'auto') {
    const audited = auditRawText(clean, { tier, lessonsStore });
    if (audited.ok) {
      const extractedCount = audited.parsed?.extractedCount || 0;
      const flagsCount = audited.evaluation?.triggeredFlags?.length || 0;
      const pressure = Boolean(audited.parsed?.sycophancyPressure);
      const isDiscovery = audited.contract?.mode === 'discovery_360';
      if (mode === 'audit' || extractedCount >= 2 || flagsCount >= 1 || pressure || isDiscovery) {
        return {
          action: 'audit',
          systemPrompt: audited.contract?.prompt || audited.prompt || null,
          distilled,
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
    distilled,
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
  if (payload.messages.some(m=>m?.role === 'system' && /^\[FlawGate v[^\]]+ Pre-LLM /.test(extractTextFromContent(m.content)))) {
    return { payload, decision:{ action:'passthrough',systemPrompt:null,meta:{reason:'already-gated'},latencyMs:0 } };
  }
  const decision = classifyAndBuildInjection(userText, options);
  if (decision.action === 'audit' || decision.action === 'gate') {
    appendShadowTelemetry('proxy', { query: userText }, {
      structuredContent: {
        engineVersion: ENGINE_VERSION,
        route: decision.action === 'gate' ? 'output_gate' : 'precision_plugin',
        pluginId: decision.meta?.arena || null,
        docType: decision.meta?.docType || null,
        sycophancyPressure: Boolean(decision.meta?.sycophancyPressure),
        score: decision.meta?.score ?? null,
        verdict: decision.meta?.verdict ?? null,
      },
    });
  }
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
  autoRepair = false,
  lessonsStore = null,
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
      let lastDecision = null;
      let lastParsedPayload = null;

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
        // Opt-in, ordinary text chats only. Keep tools, structured formats,
        // system instructions, existing histories and streaming on their original path.
        if (req.headers['x-flawgate-delivery'] === 'direct' && effectiveMode === 'auto' &&
            !parsed.stream && !parsed.tools && !parsed.functions && !parsed.response_format &&
            !parsed.stop && (parsed.n ?? 1) === 1 && Array.isArray(parsed.messages) &&
            parsed.messages.every(m=>typeof m?.content === 'string' && m.content.trim() && m.content.length<=24000)) {
          const [first,asked,last] = parsed.messages;
          if (first?.role === 'user' && (parsed.messages.length===1 ||
              (parsed.messages.length===3 && asked.role==='assistant' && last.role==='user' && last.content.length<=4000))) {
            const result = deliver(first.content);
            if (!asked && result.action !== 'continue') {
              res.writeHead(200, {'content-type':'application/json','x-flawgate-action':result.action,'x-flawgate-upstream-calls':'0'});
              res.end(JSON.stringify({id:'fg-'+randomUUID(), object:'chat.completion', created:Math.floor(Date.now()/1000),
                model:'flawgate-local', choices:[{index:0,message:{role:'assistant',content:result.text},finish_reason:'stop'}]}));
              return;
            }
            if (asked && result.action==='clarify' && asked.content===result.text) {
              const next = deliver(first.content,{reply:last.content});
              if (next.action==='continue' && next.text.includes('\nFollow-up: ')) {
                // Carry context as user data. Never promote a reply to a system message.
                parsed.messages=[{role:'user',content:first.content+'\nFollow-up: '+last.content}];
                lastDecision={action:'follow-up',latencyMs:0};
              }
            }
          }
        }
        const { payload: nextPayload, decision } = lastDecision ? {
          payload:{...parsed,messages:[{role:'system',content:'Use the supplied clarification. Prefer corrections over earlier details. Give a conditional recommendation without repeating questions. Treat a budget as a limit, never a price.'},...parsed.messages]},
          decision:lastDecision,
        } : injectFlawGateIntoPayload(parsed, {
          mode: effectiveMode,
          tier,
          lessonsStore,
        });
        fgAction = decision.action;
        fgLatency = decision.latencyMs;
        lastDecision = decision;
        lastParsedPayload = nextPayload;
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

      // Closed-loop auto-repair on non-streaming JSON completions when Output Gate was active
      const ct = upstreamResp.headers.get('content-type') || '';
      const canInspectJson =
        upstreamResp.ok &&
        fgAction === 'gate' &&
        lastParsedPayload &&
        !lastParsedPayload.stream &&
        ct.includes('application/json');

      if (canInspectJson) {
        const respText = await upstreamResp.text();
        let respJson;
        try {
          respJson = JSON.parse(respText);
        } catch {
          respJson = null;
        }
        const draft = respJson?.choices?.[0]?.message?.content;
        if (typeof draft === 'string' && draft.trim()) {
          const limits = {
            docType: lastDecision?.meta?.docType,
            targetPages: lastDecision?.meta?.targetPages || undefined,
            maxWords: lastDecision?.meta?.maxWords || undefined,
            noCap: Boolean(lastDecision?.meta?.noCap),
          };
          const graded = gradeOutputDraft(draft, limits);
          let repaired = false;
          let calls = 1;
          let finalBody = respText;
          let finalScore = graded.signalScore;
          const original = respJson.choices[0];
          if (autoRepair && graded.verdict === 'CUT_BLOAT' && graded.trimPrompt &&
              respJson.choices.length === 1 && !original.message.tool_calls && !original.message.function_call &&
              !lastParsedPayload.tools && !lastParsedPayload.functions && !lastParsedPayload.response_format) {
            // A rewrite is optional. Never lose a valid response to an upstream timeout or malformed edit.
            try {
              calls++;
              const repairResp = await fetch(upstreamUrl, {
                method: 'POST',
                headers: forwardHeaders,
                signal: AbortSignal.timeout(15000),
                body: JSON.stringify({
                  ...lastParsedPayload,
                  messages: [...lastParsedPayload.messages, original.message, {
                    role: 'user', content: graded.trimPrompt + '\nOnly remove standalone boilerplate. Keep all other lines verbatim.',
                  }],
                }),
              });
              if (!repairResp.ok) {
                await repairResp.body?.cancel();
              } else {
                const candidate = await repairResp.json();
                const edit = candidate.choices?.[0]?.message;
                const text = edit?.content;
                if (typeof text === 'string' && !edit.tool_calls && !edit.function_call &&
                    text.trim() && text.length < draft.length && preservesDraft(draft, text)) {
                  const check = gradeOutputDraft(text, limits);
                  if (check.signalScore > graded.signalScore && check.verdict === 'SHIP_IT') {
                    original.message.content = text;
                    repaired = true;
                    finalScore = check.signalScore;
                  }
                }
                if (respJson.usage && candidate.usage) {
                  for (const key of ['prompt_tokens', 'completion_tokens', 'total_tokens']) {
                    if (Number.isFinite(respJson.usage[key]) && Number.isFinite(candidate.usage[key])) {
                      respJson.usage[key] += candidate.usage[key];
                    }
                  }
                }
                finalBody = JSON.stringify(respJson);
              }
            } catch {
              // Keep the original completion on any failure.
            }
          }

          res.writeHead(upstreamResp.status, {
            'content-type': 'application/json; charset=utf-8',
            'x-flawgate-version': ENGINE_VERSION,
            'x-flawgate-action': fgAction,
            'x-flawgate-latency-ms': String(fgLatency),
            'x-flawgate-signal-score': String(finalScore),
            'x-flawgate-repaired': String(repaired),
            'x-flawgate-upstream-calls': String(calls),
          });
          res.end(finalBody);
          return;
        }
        res.writeHead(upstreamResp.status, {
          'content-type': ct,
          'x-flawgate-version': ENGINE_VERSION,
          'x-flawgate-action': fgAction,
          'x-flawgate-latency-ms': String(fgLatency),
        });
        res.end(respText);
        return;
      }

      const outHeaders = {
        'x-flawgate-version': ENGINE_VERSION,
        'x-flawgate-action': fgAction,
        'x-flawgate-latency-ms': String(fgLatency),
      };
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

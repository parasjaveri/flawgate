/**
 * FlawGate Cloudflare Worker / Edge Remote MCP & OpenAPI REST Connector (`mcp/worker.mjs`)
 * Zero Node-specific dependencies: deploys globally on Cloudflare Workers free tier
 * for ChatGPT Connectors, ChatGPT Custom GPT Actions, Claude Remote MCP, Cursor, VS Code, and Antigravity.
 *
 * Deploy: npx wrangler deploy
 */

import {
  ENGINE_VERSION,
  listPacks,
  getPack,
  auditRawText,
  compileOutputGate,
  gradeOutputDraft,
  distillRawText,
  analyzeClarity,
  runUniversalKernel,
  DEFAULT_RATES,
  listDocTypes,
} from '../core/index.mjs';
import {
  handleMcpMessage,
  renderCompactWikiProtocol,
  renderWikiIndex,
  SERVER_INFO,
  TOOLS,
  SINGLE_CALL_PREFLIGHT_DIRECTIVE,
} from './protocol.mjs';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, mcp-session-id',
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS_HEADERS,
      'content-type': 'application/json; charset=utf-8',
    },
  });
}

function buildOpenApiSpec(origin) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'FlawGate Pre-LLM Output Gate & Reality Check API',
      version: ENGINE_VERSION,
      description:
        'Check a quote, identify missing details or set a draft length. Requests are processed by this hosted service.',
    },
    servers: [{ url: origin, description: 'FlawGate Cloudflare Edge' }],
    paths: {
      '/api/preflight': {
        post: {
          operationId: 'preflightWithFlawGate',
          'x-openai-isConsequential': false,
          summary: 'Check a question or quote and prepare instructions for the assistant',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: TOOLS.find(t => t.name === 'preflight').inputSchema } },
          },
          responses: {
            '200': {
              description: 'Routing, clarification and any applicable calculations.',
              content: { 'application/json': { schema: {
                type: 'object',
                properties: {
                  prompt: { type: 'string' }, gateAction: { type: 'string' },
                  route: { type: 'string' }, evaluation: { type: 'object', additionalProperties: true },
                },
                additionalProperties: true,
              } } },
            },
            '400': { description: 'Missing query or invalid JSON.' },
          },
        },
      },
      '/api/audit': {
        post: {
          operationId: 'auditWithFlawGate',
          'x-openai-isConsequential': false,
          summary: 'Run deterministic FlawGate deal audit or 360-degree Discovery on raw messy text',
          description:
            'Extracts anchored numbers with provenance, computes exact deal math, triggers red-flag thresholds, detects emotional validation pressure, and compiles a strict execution contract (full_audit <=250w, execute_plan, or discovery_360 with 3 contrasting starters and 4th Lens Luck hooks).',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AuditRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Deterministic audit result and compiled execution contract.',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/AuditResponse' },
                },
              },
            },
          },
        },
      },
      '/api/gate': {
        post: {
          operationId: 'gateOutputWithFlawGate',
          'x-openai-isConsequential': false,
          summary: 'Lock intent and enforce a strict page/word ceiling BEFORE drafting a document',
          description:
            'Auto-detects deliverable type (URS, proposal, memo, email, plan, general), locks reader and single decision goal, and compiles a tight pre-generation contract so AI delivers dense 3-4 page specs with zero chatbot preamble or corporate filler.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/GateRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Compiled Universal Output Gate contract.',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/GateResponse' },
                },
              },
            },
          },
        },
      },
      '/api/grade': {
        post: {
          operationId: 'gradeDraftWithFlawGate',
          'x-openai-isConsequential': false,
          summary: 'Grade any AI draft 0-10 on bloat, filler, and missing specs and return a trim contract',
          description:
            'Deterministically scores length overshoot, chatbot preambles, corporate filler, hedging slack, wall-of-text paragraphs, and missing domain tolerances in under 2ms.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/GradeRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Deterministic signal score, bloat breakdown, and compression prompt.',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/GradeResponse' },
                },
              },
            },
          },
        },
      },
      '/api/arenas': {
        get: {
          operationId: 'listFlawGateArenas',
          'x-openai-isConsequential': false,
          summary: 'List all 16 FlawGate audit arenas',
          responses: {
            '200': {
              description: 'Available FlawGate arenas.',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ArenasResponse' },
                },
              },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        AuditRequest: {
          type: 'object',
          required: ['raw_text'],
          properties: {
            raw_text: {
              type: 'string',
              description: 'Raw messy quote, offer, broker pitch, renewal email, or open-ended trip/decision prompt.',
            },
            arena: {
              type: 'string',
              description: 'Optional arena slug override (leave empty to auto-detect across 16 arenas).',
            },
            mode: {
              type: 'string',
              enum: ['auto', 'audit', 'discovery_360', 'execute_plan'],
              description: 'Default auto. Use discovery_360 for open-ended planning with 3 contrasting starters, or execute_plan for hour-by-hour day schedules.',
            },
            luck_mode: {
              type: 'boolean',
              description: 'Optional toggle for 4th Lens Luck Architect (auto-on for travel, career, negotiation, wardrobe, health, research).',
            },
            user_profile: {
              type: 'object',
              description: 'Optional user edge context (home_city, communities, hobbies_craft, work_domain, cards_miles, vibe_constraints).',
              properties: {
                home_city: { type: 'string' },
                communities: { type: 'string' },
                hobbies_craft: { type: 'string' },
                work_domain: { type: 'string' },
                cards_miles: { type: 'string' },
                vibe_constraints: { type: 'string' },
              },
            },
          },
        },
        AuditResponse: {
          type: 'object',
          properties: {
            ok: { type: 'boolean' },
            version: { type: 'string' },
            mode: { type: 'string' },
            packId: { type: 'string' },
            packName: { type: 'string' },
            score: { type: 'number', nullable: true },
            verdict: { type: 'string' },
            sycophancyPressure: { type: 'boolean' },
            metrics: { type: 'object', additionalProperties: true },
            triggeredFlags: { type: 'array', items: { type: 'object', additionalProperties: true } },
            compiledPrompt: { type: 'string' },
          },
        },
        GateRequest: {
          type: 'object',
          required: ['brief'],
          properties: {
            brief: { type: 'string', description: 'What document or deliverable the user wants to draft.' },
            doc_type: { type: 'string', enum: ['urs', 'proposal', 'memo', 'email', 'plan', 'general'] },
            target_pages: { type: 'number', description: 'Optional page budget override (e.g. 3.5).' },
            max_words: { type: 'number', description: 'Optional hard word ceiling override.' },
            audience: { type: 'string', description: 'Target reader (e.g. Pharma QA Director).' },
            decision_goal: { type: 'string', description: 'Single decision this document must enable.' },
          },
        },
        GateResponse: {
          type: 'object',
          properties: {
            ok: { type: 'boolean' },
            version: { type: 'string' },
            docType: { type: 'string' },
            docTypeName: { type: 'string' },
            targetPages: { type: 'number' },
            maxWords: { type: 'number' },
            audience: { type: 'string' },
            decisionGoal: { type: 'string' },
            estimatedPromptTokens: { type: 'number' },
            prompt: { type: 'string' },
          },
        },
        GradeRequest: {
          type: 'object',
          required: ['draft_text'],
          properties: {
            draft_text: { type: 'string', description: 'Full draft text to grade for bloat, filler, hedging, and missing domain tolerances.' },
            doc_type: { type: 'string', enum: ['urs', 'proposal', 'memo', 'email', 'plan', 'general'] },
            target_pages: { type: 'number' },
            max_words: { type: 'number' },
            audience: { type: 'string' },
            decision_goal: { type: 'string' },
          },
        },
        GradeResponse: {
          type: 'object',
          properties: {
            ok: { type: 'boolean' },
            version: { type: 'string' },
            docType: { type: 'string' },
            signalScore: { type: 'number' },
            verdict: { type: 'string' },
            metrics: { type: 'object', additionalProperties: true },
            issues: { type: 'array', items: { type: 'object', additionalProperties: true } },
            missingEssentials: { type: 'array', items: { type: 'string' } },
            trimPrompt: { type: 'string' },
          },
        },
        ArenasResponse: {
          type: 'object',
          properties: {
            ok: { type: 'boolean' },
            version: { type: 'string' },
            arenas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  category: { type: 'string' },
                  tagline: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
  };
}

const PRIVACY_TEXT = `FlawGate Edge API & Remote MCP — Privacy Policy
Publisher: Paras Javeri (https://parasjaveri.com/flawgate/)
Source: https://github.com/parasjaveri/flawgate (MIT Open Source)

1. Zero Data Storage: FlawGate processes your request text statelessly in memory on Cloudflare Workers solely to compute deterministic math, red flags, and a structured audit contract in the immediate HTTP response.
2. Zero Logging of User Prompts: FlawGate does not store, sell, share, train on, or persist your submitted text, numbers, or optional user_profile fields in any database.
3. Zero Third-Party API Calls: All 16 calculators and parsers run deterministically in pure JavaScript inside the worker without forwarding your inputs to external analytics, ad networks, or LLM providers.
4. Contact: https://github.com/parasjaveri/flawgate/issues
`;

function renderMcpStatusHtml(origin) {
  const mcpUrl = `${origin}/mcp`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>FlawGate Remote MCP (v${ENGINE_VERSION}) · Live</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; background: #F7F3EB; color: #231E18; line-height: 1.55; padding: 32px 18px; }
  .card { max-width: 680px; margin: 24px auto; background: #FFFFFF; border: 1px solid #E5DAC8; border-radius: 16px; padding: 32px 28px; box-shadow: 0 8px 28px rgba(35,30,24,0.06); }
  .badge { display: inline-flex; align-items: center; gap: 8px; background: #F2E9D8; color: #5C3B1A; font-size: 13px; font-weight: 600; padding: 5px 12px; border-radius: 999px; letter-spacing: 0.01em; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: #7A5026; display: inline-block; }
  h1 { font-size: 26px; line-height: 1.22; margin: 16px 0 8px; letter-spacing: -0.02em; color: #231E18; }
  .sub { color: #5E5448; margin: 0 0 22px; font-size: 15px; }
  .url-box { display: flex; gap: 10px; align-items: center; background: #F7F3EB; border: 1px solid #DFD2BE; border-radius: 10px; padding: 10px 12px; margin: 14px 0 20px; flex-wrap: wrap; }
  .url-box code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13.5px; color: #231E18; flex: 1 1 260px; word-break: break-all; }
  .btn { appearance: none; border: 0; background: #3B2818; color: #DFC59B; font-weight: 600; font-size: 13.5px; padding: 9px 15px; border-radius: 8px; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
  .btn:hover { background: #5C3B1A; }
  .btn-ghost { background: #F7F3EB; color: #3B2818; border: 1px solid #DFD2BE; }
  .btn-ghost:hover { background: #EFE8DA; }
  .steps { margin: 0 0 22px; padding-left: 18px; color: #3B332A; font-size: 14.5px; }
  .steps li { margin: 7px 0; }
  .tools { display: flex; flex-wrap: wrap; gap: 7px; margin: 0 0 24px; }
  .pill { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; background: #F7F3EB; border: 1px solid #E5DAC8; color: #5C3B1A; padding: 4px 9px; border-radius: 6px; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; padding-top: 18px; border-top: 1px solid #EFE8DA; }
  .meta { margin-top: 16px; font-size: 12.5px; color: #695F52; }
  .meta a { color: #7A5026; text-decoration: none; }
  .meta a:hover { text-decoration: underline; }
</style>
</head>
<body>
  <main class="card">
    <span class="badge"><span class="dot" aria-hidden="true"></span> FlawGate Remote MCP · v${ENGINE_VERSION} Live</span>
    <h1>Code checks the facts and caps the bloat. AI does the thinking.</h1>
    <p class="sub">This is a live stateless Streamable HTTP MCP endpoint (<code>POST /mcp</code>). Paste the URL below into your AI app's Connectors / MCP config to unlock all 6 FlawGate tools in under 2ms.</p>

    <div class="url-box">
      <code id="mcp-url">${mcpUrl}</code>
      <button class="btn" id="copy-btn" type="button">Copy MCP URL</button>
    </div>

    <ol class="steps">
      <li><strong>Claude (Web, Desktop &amp; Mobile):</strong> Settings &rarr; Connectors &rarr; Add custom connector &rarr; paste URL above.</li>
      <li><strong>ChatGPT (Plus / Pro Connectors):</strong> Settings &rarr; Connectors &rarr; New MCP Server &rarr; paste URL above.</li>
      <li><strong>Cursor / Windsurf / Antigravity:</strong> Add as a Streamable HTTP MCP server using the URL above, or run <code>npx skills add parasjaveri/flawgate</code>.</li>
    </ol>

    <div class="tools" aria-label="Available MCP tools">
      <span class="pill">universal_gate</span>
      <span class="pill">clarify_brief</span>
      <span class="pill">gate_output_brief</span>
      <span class="pill">grade_output_draft</span>
      <span class="pill">distill_raw_text</span>
      <span class="pill">audit_raw_text</span>
      <span class="pill">run_audit_rubric</span>
      <span class="pill">calculate_deal_math</span>
      <span class="pill">list_arenas</span>
    </div>

    <div class="actions">
      <a class="btn" href="https://parasjaveri.com/flawgate/">Open Live Browser Checker &rarr;</a>
      <a class="btn btn-ghost" href="https://parasjaveri.github.io/flawgate/">Docs &amp; Benchmarks</a>
      <a class="btn btn-ghost" href="${origin}/health">Health JSON</a>
      <a class="btn btn-ghost" href="${origin}/openapi.json">OpenAPI Spec</a>
    </div>

    <p class="meta">Zero storage · Zero prompt logging · MIT open source by <a href="https://parasjaveri.com/">Paras Javeri</a> · <a href="${origin}/privacy">Privacy</a></p>
  </main>
  <script>
    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
    document.getElementById('copy-btn').addEventListener('click', async function () {
      var btn = this;
      var text = document.getElementById('mcp-url').textContent;
      var done = function () {
        btn.textContent = 'Copied ✓';
        setTimeout(function () { btn.textContent = 'Copy MCP URL'; }, 1800);
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          done();
          return;
        }
      } catch (e) {}
      if (fallbackCopy(text)) done();
      else window.prompt('Copy FlawGate MCP URL:', text);
    });
  </script>
</body>
</html>`;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return jsonResponse({
        ok: true,
        server: SERVER_INFO,
        version: ENGINE_VERSION,
        mcpEndpoint: `${url.origin}/mcp`,
        restRunEndpoint: `${url.origin}/api/run`,
        restClarifyEndpoint: `${url.origin}/api/clarify`,
        restAuditEndpoint: `${url.origin}/api/audit`,
        restGateEndpoint: `${url.origin}/api/gate`,
        restGradeEndpoint: `${url.origin}/api/grade`,
        restDistillEndpoint: `${url.origin}/api/distill`,
        restRatesEndpoint: `${url.origin}/api/rates`,
        restBotReplyEndpoint: `${url.origin}/api/bot-reply`,
        openApiSpec: `${url.origin}/openapi.json`,
        privacyPolicy: `${url.origin}/privacy`,
        docTypes: listDocTypes(),
        arenas: listPacks().map((p) => ({
          id: p.id,
          name: p.name,
          protocolUrl: `${url.origin}/${p.id}.txt`,
        })),
      });
    }

    if (request.method === 'GET' && url.pathname === '/openapi.json') {
      return jsonResponse(buildOpenApiSpec(url.origin), 200);
    }

    if (request.method === 'GET' && url.pathname === '/privacy') {
      return new Response(PRIVACY_TEXT, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, max-age=3600',
        },
      });
    }

    if (request.method === 'GET' && url.pathname === '/api/arenas') {
      return jsonResponse({
        ok: true,
        version: ENGINE_VERSION,
        arenas: listPacks().map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          tagline: p.tagline,
        })),
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/audit') {
      let body;
      try {
        body = await request.json();
      } catch (err) {
        return jsonResponse({ ok: false, error: `Invalid JSON body: ${err.message}` }, 400);
      }

      const rawText = typeof body?.raw_text === 'string' ? body.raw_text.trim() : '';
      if (!rawText) {
        return jsonResponse({ ok: false, error: 'Missing required field "raw_text".' }, 400);
      }

      const result = auditRawText(rawText, {
        arena: typeof body.arena === 'string' && body.arena.trim() ? body.arena.trim() : undefined,
        tier: body.tier === 'small' ? 'small' : 'frontier',
        mode: typeof body.mode === 'string' ? body.mode : 'auto',
        luckMode: typeof body.luck_mode === 'boolean' ? body.luck_mode : undefined,
        userProfile: body.user_profile && typeof body.user_profile === 'object' ? body.user_profile : undefined,
      });

      if (!result.ok) {
        return jsonResponse({ ok: false, error: result.error || 'Could not detect arena.' }, 422);
      }

      return jsonResponse({
        ok: true,
        version: ENGINE_VERSION,
        mode: result.contract?.mode || 'full_audit',
        packId: result.evaluation.packId,
        packName: result.evaluation.packName,
        score: result.evaluation.scoring?.deterministicScore ?? null,
        verdict: result.evaluation.scoring?.suggestedVerdict || 'NEEDS_INPUTS',
        sycophancyPressure: Boolean(result.parsed?.sycophancyPressure),
        pressureSignals: result.parsed?.pressureSignals || [],
        metrics: result.evaluation.metrics || {},
        triggeredFlags: result.evaluation.triggeredFlags || [],
        missingCritical: result.evaluation.missingCritical || [],
        activeLenses: result.activeLenses || [],
        luckActive: Boolean(result.luckActive),
        discovery: result.discovery || null,
        compiledPrompt: result.contract?.prompt || '',
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/gate') {
      let body;
      try {
        body = await request.json();
      } catch (err) {
        return jsonResponse({ ok: false, error: `Invalid JSON body: ${err.message}` }, 400);
      }
      const brief = typeof body?.brief === 'string' ? body.brief.trim() : '';
      if (!brief) {
        return jsonResponse({ ok: false, error: 'Missing required field "brief".' }, 400);
      }
      const gated = compileOutputGate(brief, {
        docType: typeof body.doc_type === 'string' ? body.doc_type : undefined,
        targetPages: typeof body.target_pages === 'number' ? body.target_pages : undefined,
        maxWords: typeof body.max_words === 'number' ? body.max_words : undefined,
        noCap: typeof body.no_cap === 'boolean' ? body.no_cap : undefined,
        audience: typeof body.audience === 'string' ? body.audience : undefined,
        decisionGoal: typeof body.decision_goal === 'string' ? body.decision_goal : undefined,
      });
      return jsonResponse({ ...gated, version: ENGINE_VERSION });
    }

    if (request.method === 'POST' && url.pathname === '/api/grade') {
      let body;
      try {
        body = await request.json();
      } catch (err) {
        return jsonResponse({ ok: false, error: `Invalid JSON body: ${err.message}` }, 400);
      }
      const draftText = typeof body?.draft_text === 'string' ? body.draft_text.trim() : '';
      if (!draftText) {
        return jsonResponse({ ok: false, error: 'Missing required field "draft_text".' }, 400);
      }
      const graded = gradeOutputDraft(draftText, {
        docType: typeof body.doc_type === 'string' ? body.doc_type : undefined,
        targetPages: typeof body.target_pages === 'number' ? body.target_pages : undefined,
        maxWords: typeof body.max_words === 'number' ? body.max_words : undefined,
        noCap: typeof body.no_cap === 'boolean' ? body.no_cap : undefined,
        audience: typeof body.audience === 'string' ? body.audience : undefined,
        decisionGoal: typeof body.decision_goal === 'string' ? body.decision_goal : undefined,
      });
      return jsonResponse({ ...graded, version: ENGINE_VERSION });
    }

    if (request.method === 'POST' && (url.pathname === '/api/run' || url.pathname === '/api/preflight')) {
      let body;
      try {
        body = await request.json();
      } catch (err) {
        return jsonResponse({ ok: false, error: `Invalid JSON body: ${err.message}` }, 400);
      }
      const query = typeof body?.query === 'string' ? body.query.trim() : typeof body?.raw_text === 'string' ? body.raw_text.trim() : '';
      if (!query) {
        return jsonResponse({ ok: false, error: 'Missing required field "query".' }, 400);
      }
      const res = runUniversalKernel(query, {
        arena: typeof body.arena === 'string' ? body.arena : undefined,
        inputs: body.inputs && typeof body.inputs === 'object' ? body.inputs : undefined,
        docType: typeof body.doc_type === 'string' ? body.doc_type : undefined,
        targetPages: typeof body.target_pages === 'number' ? body.target_pages : undefined,
        maxWords: typeof body.max_words === 'number' ? body.max_words : undefined,
        audience: typeof body.audience === 'string' ? body.audience : undefined,
        decisionGoal: typeof body.decision_goal === 'string' ? body.decision_goal : undefined,
        assumeAndRun: Boolean(body.assume_and_run),
        noCap: typeof body.no_cap === 'boolean' ? body.no_cap : undefined,
        voiceMode: typeof body.voice_mode === 'boolean' ? body.voice_mode : undefined,
        luckMode: typeof body.luck_mode === 'boolean' ? body.luck_mode : undefined,
        council: typeof body.council === 'boolean' ? body.council : undefined,
        mode: typeof body.mode === 'string' ? body.mode : undefined,
        userProfile: body.user_profile && typeof body.user_profile === 'object' ? body.user_profile : undefined,
      });
      const isPreflight = url.pathname === '/api/preflight';
      return jsonResponse({
        ...res,
        ...(isPreflight
          ? { singleCallComplete: true, prompt: `${SINGLE_CALL_PREFLIGHT_DIRECTIVE}\n${res.prompt}` }
          : {}),
        version: ENGINE_VERSION,
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/clarify') {
      let body;
      try {
        body = await request.json();
      } catch (err) {
        return jsonResponse({ ok: false, error: `Invalid JSON body: ${err.message}` }, 400);
      }
      const query = typeof body?.query === 'string' ? body.query.trim() : '';
      if (!query) {
        return jsonResponse({ ok: false, error: 'Missing required field "query".' }, 400);
      }
      const res = analyzeClarity(query, {
        arena: typeof body.arena === 'string' ? body.arena : undefined,
        docType: typeof body.doc_type === 'string' ? body.doc_type : undefined,
        assumeAndRun: Boolean(body.assume_and_run),
        userProfile: body.user_profile && typeof body.user_profile === 'object' ? body.user_profile : undefined,
      });
      return jsonResponse({ ...res, version: ENGINE_VERSION });
    }

    if (request.method === 'POST' && url.pathname === '/api/distill') {
      let body;
      try {
        body = await request.json();
      } catch (err) {
        return jsonResponse({ ok: false, error: `Invalid JSON body: ${err.message}` }, 400);
      }
      const rawText = typeof body?.raw_text === 'string' ? body.raw_text.trim() : '';
      if (!rawText) {
        return jsonResponse({ ok: false, error: 'Missing required field "raw_text".' }, 400);
      }
      return jsonResponse({ ...distillRawText(rawText), version: ENGINE_VERSION });
    }

    if (request.method === 'GET' && url.pathname === '/api/rates') {
      return jsonResponse({ ok: true, ...DEFAULT_RATES, version: ENGINE_VERSION });
    }

    if (request.method === 'POST' && url.pathname === '/api/bot-reply') {
      let body;
      try {
        body = await request.json();
      } catch (err) {
        return jsonResponse({ ok: false, error: `Invalid JSON body: ${err.message}` }, 400);
      }
      const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
      if (!rawText) {
        return jsonResponse({ ok: false, error: 'Missing required field "text".' }, 400);
      }
      const distilled = distillRawText(rawText);
      const res = auditRawText(distilled.distilledText || rawText, { mode: 'audit', tier: 'small' });
      if (!res.ok) {
        return jsonResponse({
          ok: true,
          version: ENGINE_VERSION,
          reply: 'Paste concrete numbers (price, area, seats, rate, tenure) and I will run exact <2ms math + red-flag checks: https://parasjaveri.com/flawgate/',
        });
      }
      const score = res.evaluation.scoring?.deterministicScore;
      const verdict = res.evaluation.scoring?.suggestedVerdict || 'CHECK';
      const topFlag = res.evaluation.triggeredFlags?.[0]?.label || 'No major red flags triggered';
      const topMetrics = Object.entries(res.evaluation.metrics || {})
        .filter(([k, v]) => k !== 'currency' && v !== null && v !== undefined)
        .slice(0, 2)
        .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
        .join(' | ');
      const parts = [
        `FlawGate (${res.packId}): ${verdict} (${score == null ? 'score withheld' : score + '/10'}).`,
        topMetrics ? `${topMetrics}.` : '',
        `Top flag: ${topFlag}.`,
        'Verify free: https://parasjaveri.com/flawgate/',
      ].filter(Boolean);
      const reply = parts.join(' ').slice(0, 275);
      return jsonResponse({
        ok: true,
        version: ENGINE_VERSION,
        arena: res.packId,
        score,
        verdict,
        reply,
      });
    }

    if (request.method === 'GET' && (url.pathname === '/index.txt' || url.pathname === '/wiki/index.txt')) {
      return new Response(renderWikiIndex(url.origin), {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, max-age=300',
        },
      });
    }

    const wikiMatch = url.pathname.match(/^\/(?:wiki\/)?([a-z0-9-]+)\.txt$/);
    if (request.method === 'GET' && wikiMatch) {
      const pack = getPack(wikiMatch[1]);
      if (!pack) return jsonResponse({ error: `Unknown arena "${wikiMatch[1]}".` }, 404);
      return new Response(renderCompactWikiProtocol(pack), {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, max-age=300',
        },
      });
    }

    if (request.method === 'GET' && url.pathname === '/mcp') {
      const accept = (request.headers.get('accept') || '').toLowerCase();
      if (accept.includes('text/event-stream') && !accept.includes('text/html')) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: 'Stateless Streamable HTTP MCP server does not open GET SSE streams. Send JSON-RPC requests via POST /mcp.',
            endpoint: `${url.origin}/mcp`,
          }),
          {
            status: 405,
            headers: {
              ...CORS_HEADERS,
              allow: 'POST, OPTIONS',
              'content-type': 'application/json; charset=utf-8',
            },
          }
        );
      }

      if (accept.includes('text/html')) {
        return new Response(renderMcpStatusHtml(url.origin), {
          status: 200,
          headers: {
            ...CORS_HEADERS,
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'public, max-age=300',
          },
        });
      }

      return jsonResponse({
        ok: true,
        service: 'flawgate-mcp',
        version: ENGINE_VERSION,
        transport: 'streamable-http',
        endpoint: 'POST /mcp',
        url: `${url.origin}/mcp`,
        tools: 2,
        primaryTools: ['preflight', 'grade_draft'],
        legacyToolAliases: 9,
        arenas: listPacks().length,
        liveChecker: 'https://parasjaveri.com/flawgate/',
        docs: 'https://parasjaveri.github.io/flawgate/',
        health: `${url.origin}/health`,
        openApi: `${url.origin}/openapi.json`,
      });
    }

    if (request.method === 'POST' && url.pathname === '/mcp') {
      let payload;
      try {
        payload = await request.json();
      } catch (err) {
        return jsonResponse(
          { jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${err.message}` } },
          400
        );
      }

      if (Array.isArray(payload)) {
        const responses = payload.map((m) => handleMcpMessage(m)).filter(Boolean);
        return jsonResponse(responses, 200);
      }

      const response = handleMcpMessage(payload);
      if (!response) {
        return new Response(null, { status: 202, headers: CORS_HEADERS });
      }
      return jsonResponse(response, 200);
    }

    return jsonResponse({ error: 'Not found. Connect MCP clients to POST /mcp or REST/GPT Actions to POST /api/audit.' }, 404);
  },
};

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
  listDocTypes,
} from '../core/index.mjs';
import { handleMcpMessage, renderCompactWikiProtocol, renderWikiIndex, SERVER_INFO } from './protocol.mjs';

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
      title: 'FlawGate AI Reality Check API',
      version: ENGINE_VERSION,
      description:
        'Deterministic pre-LLM Universal Output Gate (cut 14-page bloat to 3-4 pages and rate AI drafts), red-flag deal audits, 360-degree Discovery Mode, and 4th Lens Luck Architect across 16 life and work arenas. Runs zero-storage, stateless calculations in under 2ms.',
    },
    servers: [{ url: origin, description: 'FlawGate Cloudflare Edge' }],
    paths: {
      '/api/audit': {
        post: {
          operationId: 'auditWithFlawGate',
          summary: 'Run deterministic FlawGate audit or 360-degree Discovery on raw messy text',
          description:
            'Extracts anchored numbers with provenance, computes exact math, triggers red-flag thresholds, detects emotional validation pressure, and compiles a strict execution contract (full_audit <=250w or discovery_360 with 3 contrasting starters and 4th Lens Luck hooks).',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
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
                      description: 'Optional user edge context (communities, hobbies_craft, cards_miles, vibe_constraints, home_city).',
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
              },
            },
          },
          responses: {
            '200': {
              description: 'Deterministic audit result and compiled execution contract.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      ok: { type: 'boolean' },
                      version: { type: 'string' },
                      mode: { type: 'string' },
                      packId: { type: 'string' },
                      packName: { type: 'string' },
                      score: { type: 'number' },
                      verdict: { type: 'string' },
                      sycophancyPressure: { type: 'boolean' },
                      metrics: { type: 'object' },
                      triggeredFlags: { type: 'array', items: { type: 'object' } },
                      compiledPrompt: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/api/gate': {
        post: {
          operationId: 'gateOutputWithFlawGate',
          summary: 'Lock intent and enforce a strict page/word ceiling BEFORE drafting with a frontier model',
          description:
            'Auto-detects deliverable type (URS, proposal, memo, email, plan, general), locks reader and single decision goal, and compiles a tight pre-generation contract so top-tier high-thinking models deliver dense 3-4 page specs with zero preamble or fluff.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['brief'],
                  properties: {
                    brief: { type: 'string' },
                    doc_type: { type: 'string', enum: ['urs', 'proposal', 'memo', 'email', 'plan', 'general'] },
                    target_pages: { type: 'number' },
                    max_words: { type: 'number' },
                    audience: { type: 'string' },
                    decision_goal: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            '200': {
              description: 'Compiled Universal Output Gate contract.',
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
      '/api/grade': {
        post: {
          operationId: 'gradeDraftWithFlawGate',
          summary: 'Grade any AI draft 0-10 on bloat, filler, and missing specs and return a 1-click compression prompt',
          description:
            'Deterministically scores length overshoot, chatbot preambles, corporate filler, hedging slack, wall-of-text paragraphs, and missing domain tolerances in under 2ms.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['draft_text'],
                  properties: {
                    draft_text: { type: 'string' },
                    doc_type: { type: 'string', enum: ['urs', 'proposal', 'memo', 'email', 'plan', 'general'] },
                    target_pages: { type: 'number' },
                    max_words: { type: 'number' },
                    audience: { type: 'string' },
                    decision_goal: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            '200': {
              description: 'Deterministic signal score, bloat breakdown, and compression prompt.',
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
      '/api/arenas': {
        get: {
          operationId: 'listFlawGateArenas',
          summary: 'List all 16 FlawGate audit arenas',
          responses: {
            '200': {
              description: 'Available FlawGate arenas.',
              content: { 'application/json': { schema: { type: 'object' } } },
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
        restAuditEndpoint: `${url.origin}/api/audit`,
        restGateEndpoint: `${url.origin}/api/gate`,
        restGradeEndpoint: `${url.origin}/api/grade`,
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
        audience: typeof body.audience === 'string' ? body.audience : undefined,
        decisionGoal: typeof body.decision_goal === 'string' ? body.decision_goal : undefined,
      });
      return jsonResponse({ ...graded, version: ENGINE_VERSION });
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

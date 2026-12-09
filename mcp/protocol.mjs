/**
 * FlawGate Zero-Dependency MCP JSON-RPC 2.0 Protocol Handler (`mcp/protocol.mjs`)
 * Pure ESM (no Node `fs`/`http` imports) so it runs identically on:
 * - Local stdio (`mcp/stdio.mjs`)
 * - Local Node HTTP (`mcp/http.mjs`)
 * - Cloudflare Workers / Vercel Edge (`mcp/worker.mjs`)
 */

import {
  ENGINE_VERSION,
  listPacks,
  searchPacks,
  getPack,
  evaluatePack,
  compileAuditContract,
  auditRawText,
  detectSycophancyPressure,
  getLuckConfig,
  PACKS,
} from '../core/index.mjs';

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export const SERVER_INFO = {
  name: 'flawgate',
  version: ENGINE_VERSION,
  title: 'FlawGate Decision-Audit Engine (by Paras Javeri)',
  websiteUrl: 'https://parasjaveri.com/flawgate/',
};

export function renderCompactWikiProtocol(pack) {
  const luck = getLuckConfig(pack.id);
  const rules = pack.thresholds.map((t) => `- [${t.severity} -${t.penalty}] ${t.ruleText}`).join('\n');
  const criticals = pack.inputs
    .filter((f) => f.critical)
    .map((f) => `${f.key} (${f.hint || f.label})`)
    .join(', ');

  return [
    `# FlawGate Protocol: ${pack.name} (${pack.id})`,
    `Author: Paras Javeri (https://parasjaveri.com/flawgate/${pack.id}.txt)`,
    `Roles: ${pack.archetypes.optimizer} + ${pack.archetypes.verifier} + ${pack.archetypes.skeptic} + ${luck.luckArchitect} (Luck Auto-On: ${luck.luckAutoOn ? 'YES' : 'OPT-IN'})`,
    `Critical Inputs: ${criticals}`,
    `Hard Thresholds:`,
    rules,
    `Blind Spots: ${pack.blindSpots.join(' | ')}`,
    `Output Contract (<=250w Audit | <=320w 360° Discovery, zero fluff, Compute->Attack->Verdict):`,
    `1. Math & Checks | 2. Assumptions & Gaps | 3. Disqualifiers & Traps | 4. Score X/10 | 5. Verdict (BUY/NEGOTIATE/WALK) | 6. One Clean Plan | 7. Flaw Teardown${luck.luckAutoOn ? ' | 8. Luck Surface [VERIFY]' : ''}`,
    `Never guess live facts/laws or invent event dates: tag unverified figures [VERIFY].`,
  ].join('\n');
}

const TOOLS = [
  {
    name: 'list_arenas',
    description:
      'Discover all 16 FlawGate v2.1.0 decision-audit arenas (SaaS/vendor, startup job offer & equity, LLM API cost, negotiation, career bets, deep research, residential/land/commercial real estate, home loan EMI, investing, shopping, travel, gadgets, cars, health) including 4th Lens Luck Architect defaults. Pass an optional query to filter.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Optional 2-5 word search query (e.g. "buying a flat", "saas contract", "job offer equity", "llm api cost", "home loan emi", "linen shirt").',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'calculate_deal_math',
    description:
      'Run FlawGate v2.1.0 deterministic pre-LLM calculators and hard red-flag thresholds on partial or complete numbers across all 16 arenas. Returns exact locked math, triggered penalties, score cap, and missing critical inputs without failing on partial data.',
    inputSchema: {
      type: 'object',
      required: ['arena'],
      properties: {
        arena: {
          type: 'string',
          description: 'Arena pack id or alias (e.g. "saas-vendor", "job-offer-equity", "llm-api-cost", "home-loan-emi", "real-estate-residential", "land-plots", "real-estate-commercial", "investing-portfolio", "mens-shopping", "travel-planning", "gadgets-gear", "cars-motorcycles", "negotiation-war-room", "health-fitness", "career-business-bet", "deep-research").',
        },
        inputs: {
          type: 'object',
          description: 'Partial or complete numeric/string fields for the arena.',
          additionalProperties: true,
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'run_audit_rubric',
    description:
      'Execute deterministic math + red-flag scoring AND compile a Smart 2-Path FlawGate v2.1.0 contract: Path A (<=250w Compute->Attack->Verdict + optional 4th Lens Luck Surface) or Path B (<=320w 4-Lens 360° Discovery Architect with 3 contrasting starters, verifiable [VERIFY] Luck Surface Area, and Fork Questions).',
    inputSchema: {
      type: 'object',
      required: ['arena'],
      properties: {
        arena: {
          type: 'string',
          description: 'Arena pack id or alias (call list_arenas to discover all 16 arenas).',
        },
        inputs: {
          type: 'object',
          description: 'Structured deal numbers (optional/partial safe).',
          additionalProperties: true,
        },
        user_query: {
          type: 'string',
          description: 'Raw messy user context or pasted offer text.',
        },
        tier: {
          type: 'string',
          enum: ['small', 'frontier'],
          description: 'Model calibration tier. Defaults to "small" for tightest anti-drift structure.',
        },
        missing_input_mode: {
          type: 'string',
          enum: ['auto', 'ask_once', 'assume_and_run'],
          description: 'Controls missing-input behavior without multi-turn interrogation.',
        },
        mode: {
          type: 'string',
          enum: ['auto', 'audit', 'discovery_360'],
          description: 'Contract path: "auto" (switches to discovery_360 on open-ended planning prompts with missing inputs), "audit" (strict <=250w teardown), or "discovery_360" (4-Lens <=320w 3-starter + Luck Surface + Fork Questions).',
        },
        luck_mode: {
          type: 'boolean',
          description: 'Enable/disable 4th Lens (Luck Architect). Omit for smart default (auto-on for travel/career/negotiation/research/health/wardrobe; opt-in for strict financial quotes).',
        },
        user_profile: {
          type: 'object',
          description: 'Optional local user edge profile ({ homeCity, communities, hobbiesCraft, workDomain, cardsMiles, vibeConstraints } — camelCase or snake_case) for tailored Luck Surface Area collisions.',
          additionalProperties: true,
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'audit_raw_text',
    description:
      'Zero-LLM raw-text audit & 360° Discovery across all 16 FlawGate v2.1.0 arenas: paste raw messy WhatsApp/email/offer text or an open-ended planning request directly. Auto-detects arena, extracts anchored figures with provenance, detects sycophancy & discovery intent, runs deterministic calculators, and compiles Path A (<=250w audit) or Path B (<=320w 4-Lens 360° Discovery).',
    inputSchema: {
      type: 'object',
      required: ['raw_text'],
      properties: {
        raw_text: {
          type: 'string',
          description: 'Raw messy WhatsApp pitch, renewal email, job offer, listing, deal note, or open-ended trip/career planning request.',
        },
        arena: {
          type: 'string',
          description: 'Optional arena pack id or alias override. Omit to auto-detect from all 16 arenas.',
        },
        tier: {
          type: 'string',
          enum: ['small', 'frontier'],
          description: 'Model calibration tier. Defaults to "small" for tightest anti-drift structure.',
        },
        missing_input_mode: {
          type: 'string',
          enum: ['auto', 'ask_once', 'assume_and_run'],
          description: 'Controls missing-input behavior without multi-turn interrogation.',
        },
        mode: {
          type: 'string',
          enum: ['auto', 'audit', 'discovery_360'],
          description: 'Contract path: "auto" (default), "audit" (strict <=250w teardown), or "discovery_360" (4-Lens <=320w 3-starter + Luck Surface + Fork Questions).',
        },
        luck_mode: {
          type: 'boolean',
          description: 'Enable/disable 4th Lens (Luck Architect). Omit for smart pack default.',
        },
        user_profile: {
          type: 'object',
          description: 'Optional local user edge profile ({ homeCity, communities, hobbiesCraft, workDomain, cardsMiles, vibeConstraints }) for tailored Luck Surface Area collisions.',
          additionalProperties: true,
        },
      },
      additionalProperties: false,
    },
  },
];

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function jsonRpcError(id, code, message, data) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  return { jsonrpc: '2.0', id: id ?? null, error: err };
}

/**
 * Handle a single JSON-RPC 2.0 MCP message object.
 * Returns null for notifications (no `id`), or a JSON-RPC response object.
 *
 * @param {object} msg
 */
export function handleMcpMessage(msg) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return jsonRpcError(msg?.id ?? null, -32600, 'Invalid JSON-RPC 2.0 request.');
  }

  const { id, method, params = {} } = msg;

  // Notifications have no id and require no response
  if (id === undefined || id === null) {
    if (method.startsWith('notifications/')) return null;
  }

  switch (method) {
    case 'initialize':
      return jsonRpcResult(id, {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: {
          tools: { listChanged: false },
          prompts: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
        },
        serverInfo: SERVER_INFO,
        instructions:
          'Use FlawGate tools to compute deterministic deal math and red-flag thresholds BEFORE writing an audit. Never contradict LOCKED_MATH or exceed the deterministic score cap.',
      });

    case 'ping':
      return jsonRpcResult(id, {});

    case 'tools/list':
      return jsonRpcResult(id, { tools: TOOLS });

    case 'tools/call': {
      const name = params?.name;
      const args = params?.arguments || {};

      if (name === 'list_arenas') {
        const arenas = args.query ? searchPacks(args.query) : listPacks();
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(arenas, null, 2) }],
          structuredContent: { arenas },
        });
      }

      if (name === 'calculate_deal_math') {
        const pack = getPack(args.arena);
        if (!pack) {
          return jsonRpcResult(id, {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Unknown arena "${args.arena}". Available: ${listPacks().map((p) => p.id).join(', ')}`,
              },
            ],
          });
        }
        const evaluation = evaluatePack(pack, args.inputs || {});
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(evaluation, null, 2) }],
          structuredContent: evaluation,
        });
      }

      if (name === 'run_audit_rubric') {
        const pack = getPack(args.arena);
        if (!pack) {
          return jsonRpcResult(id, {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Unknown arena "${args.arena}". Available: ${listPacks().map((p) => p.id).join(', ')}`,
              },
            ],
          });
        }
        const userQuery = typeof args.user_query === 'string' ? args.user_query : '';
        const { sycophancyPressure } = detectSycophancyPressure(userQuery);
        const evaluation = evaluatePack(pack, args.inputs || {});
        const compiled = compileAuditContract(pack, evaluation, {
          tier: args.tier === 'frontier' ? 'frontier' : 'small',
          userQuery,
          missingInputMode: args.missing_input_mode || 'auto',
          mode: args.mode || 'auto',
          luckMode: typeof args.luck_mode === 'boolean' ? args.luck_mode : undefined,
          userProfile: args.user_profile && typeof args.user_profile === 'object' ? args.user_profile : undefined,
          sycophancyPressure,
        });
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: compiled.prompt }],
          structuredContent: compiled,
        });
      }

      if (name === 'audit_raw_text') {
        if (typeof args.raw_text !== 'string' || !args.raw_text.trim()) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'raw_text must be a non-empty string.' }],
          });
        }
        const audited = auditRawText(args.raw_text, {
          arena: typeof args.arena === 'string' ? args.arena : undefined,
          tier: args.tier === 'frontier' ? 'frontier' : 'small',
          missingInputMode: args.missing_input_mode || 'auto',
          mode: args.mode || 'auto',
          luckMode: typeof args.luck_mode === 'boolean' ? args.luck_mode : undefined,
          userProfile: args.user_profile && typeof args.user_profile === 'object' ? args.user_profile : undefined,
        });
        if (!audited.ok) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: audited.error }],
            structuredContent: audited,
          });
        }
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: audited.prompt }],
          structuredContent: audited,
        });
      }

      return jsonRpcError(id, -32602, `Unknown tool "${name}".`);
    }

    case 'prompts/list':
      return jsonRpcResult(id, {
        prompts: PACKS.map((p) => ({
          name: `flawgate-${p.id}`,
          description: `${p.name} — ${p.tagline}`,
          arguments: [
            { name: 'user_query', description: 'Raw offer text or decision details', required: false },
            { name: 'tier', description: 'small | frontier (default small)', required: false },
          ],
        })),
      });

    case 'prompts/get': {
      const promptName = String(params?.name || '');
      const packId = promptName.replace(/^flawgate-/, '');
      const pack = getPack(packId);
      if (!pack) {
        return jsonRpcError(id, -32602, `Unknown prompt "${promptName}".`);
      }
      const pArgs = params?.arguments || {};
      const evaluation = evaluatePack(pack, {});
      const compiled = compileAuditContract(pack, evaluation, {
        tier: pArgs.tier === 'frontier' ? 'frontier' : 'small',
        userQuery: pArgs.user_query || '',
      });
      return jsonRpcResult(id, {
        description: pack.tagline,
        messages: [
          {
            role: 'user',
            content: { type: 'text', text: compiled.prompt },
          },
        ],
      });
    }

    case 'resources/list':
      return jsonRpcResult(id, {
        resources: PACKS.map((p) => ({
          uri: `flawgate://protocol/${p.id}.txt`,
          name: `${p.name} Compact Protocol`,
          description: p.tagline,
          mimeType: 'text/plain',
        })),
      });

    case 'resources/read': {
      const uri = String(params?.uri || '');
      const match = uri.match(/^flawgate:\/\/protocol\/([a-z0-9-]+)\.txt$/);
      const pack = match ? getPack(match[1]) : null;
      if (!pack) {
        return jsonRpcError(id, -32602, `Unknown resource URI "${uri}".`);
      }
      return jsonRpcResult(id, {
        contents: [
          {
            uri,
            mimeType: 'text/plain',
            text: renderCompactWikiProtocol(pack),
          },
        ],
      });
    }

    default:
      return jsonRpcError(id, -32601, `Method not found: ${method}`);
  }
}

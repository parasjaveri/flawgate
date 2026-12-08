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
  const rules = pack.thresholds.map((t) => `- [${t.severity} -${t.penalty}] ${t.ruleText}`).join('\n');
  const criticals = pack.inputs
    .filter((f) => f.critical)
    .map((f) => `${f.key} (${f.hint || f.label})`)
    .join(', ');

  return [
    `# FlawGate Protocol: ${pack.name} (${pack.id})`,
    `Author: Paras Javeri (https://parasjaveri.com/flawgate/${pack.id}.txt)`,
    `Roles: ${pack.archetypes.optimizer} + ${pack.archetypes.verifier} + ${pack.archetypes.skeptic}`,
    `Critical Inputs: ${criticals}`,
    `Hard Thresholds:`,
    rules,
    `Blind Spots: ${pack.blindSpots.join(' | ')}`,
    `Output Contract (<=250 words, zero intro/outro, Compute->Attack->Verdict):`,
    `1. Math & Checks | 2. Assumptions & Gaps (if critical inputs missing: emit 1-shot <=3-field fill-in OR run with explicit assumptions) | 3. Disqualifiers & Traps | 4. Score X/10 | 5. Verdict (BUY/NEGOTIATE/WALK) | 6. One Clean Plan | 7. Flaw Teardown`,
    `Never guess live facts/laws: tag unverified figures [VERIFY].`,
  ].join('\n');
}

const TOOLS = [
  {
    name: 'list_arenas',
    description:
      'Discover all 13 FlawGate decision-audit arenas (SaaS/vendor, negotiation, career bets, deep research, residential/land/commercial real estate, investing, shopping, travel, gadgets, cars, health). Pass an optional query to filter.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Optional 2-5 word search query (e.g. "buying a flat", "saas contract", "linen shirt", "car tco").',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'calculate_deal_math',
    description:
      'Run FlawGate deterministic pre-LLM calculators and hard red-flag thresholds on partial or complete numbers. Returns exact locked math, triggered penalties, score cap, and missing critical inputs without failing on partial data.',
    inputSchema: {
      type: 'object',
      required: ['arena'],
      properties: {
        arena: {
          type: 'string',
          description: 'Arena pack id or alias (e.g. "saas-vendor", "real-estate-residential", "land-plots", "real-estate-commercial", "investing-portfolio", "mens-shopping", "travel-planning", "gadgets-gear", "cars-motorcycles", "negotiation-war-room", "health-fitness", "career-business-bet", "deep-research").',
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
      'Execute deterministic math + red-flag scoring AND compile a token-budgeted <=250-word Compute->Attack->Verdict execution contract calibrated for small or frontier models.',
    inputSchema: {
      type: 'object',
      required: ['arena'],
      properties: {
        arena: {
          type: 'string',
          description: 'Arena pack id or alias (call list_arenas to discover all 13 arenas).',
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
        const evaluation = evaluatePack(pack, args.inputs || {});
        const compiled = compileAuditContract(pack, evaluation, {
          tier: args.tier === 'frontier' ? 'frontier' : 'small',
          userQuery: typeof args.user_query === 'string' ? args.user_query : '',
          missingInputMode: args.missing_input_mode || 'auto',
        });
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: compiled.prompt }],
          structuredContent: compiled,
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

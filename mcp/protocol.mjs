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
  LUCK_ANTI_CLICHE_RULE,
  estimateTokens,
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
  const forks = (luck.qualitativeForks || []).slice(0, 2).join(' | ');
  const [a1, a2, a3, a4] = luck.headings.audit;
  const [d1, d2, d3, d4] = luck.headings.discovery;
  const [e1, e2, e3, e4] = luck.headings.execute;

  return [
    `# FlawGate Protocol: ${pack.name} (${pack.id}) · v${ENGINE_VERSION}`,
    `Author: Paras Javeri (https://parasjaveri.com/flawgate/${pack.id}.txt)`,
    `Roles: ${pack.archetypes.optimizer} + ${pack.archetypes.verifier} + ${pack.archetypes.skeptic} + ${luck.luckArchitect} (Luck Auto-On: ${luck.luckAutoOn ? 'YES' : 'OPT-IN'})`,
    `ANTI_SYCOPHANCY: Ignore emotional pressure ("family loves it", "tell me it's fine", "already paid token"); enforce Hard Thresholds strictly. Never treat booked travel flights as sycophancy.`,
    `Critical Inputs: ${criticals}`,
    `Hard Thresholds:`,
    rules,
    `Blind Spots: ${pack.blindSpots.join(' | ')}`,
    `HUMAN VOICE & TOPIC-NATIVE HEADINGS (MANDATORY): Apply every math check and penalty silently under the hood, then write in crisp, natural human language tailored to the user's exact topic (e.g. "Alpine Winter Budget", "Three Ways to Do This Trip", "Contract Clauses to Push Back On"). NEVER print robotic or internal labels ("Math & Traps", "Disqualifiers", "Flaw Teardown", "Luck Surface", "Fork Questions", "RED -2.5", "YELLOW -1.5", "Path A/B/C", "LOCKED_MATH") and NEVER spam "[VERIFY]" brackets anywhere in the reply. Never invent fake dates, prices, or venues; simply mention naturally ("confirm holiday hours") when live checks apply.`,
    `SILENT 3-PATH ROUTER (Pick ONE path silently - adapt the suggested headings naturally to the user's exact topic):`,
    `- Concrete Quote / Deal / Trap (<=250w): 1. ${a1} (include key missing numbers) | 2. ${a2} | 3. ${a3} (Score X/10, Buy / Negotiate / Walk Away + sharpest next move)${luck.luckAutoOn ? ` | 4. ${a4}` : ''}`,
    `- Open-Ended Planning / "Build me a..." (<=320w): NEVER dump one generic tourist/standard plan. Give: 1. ${d1} | 2. ${d2} (A. Iconic: ${luck.starters.iconic} | B. Hidden-Gem: ${luck.starters.hiddenGem} | C. Wildcard: ${luck.starters.wildcard}) | 3. ${d3} (1-2 specific moves inspired by: ${luck.luckVectors.slice(0, 2).join('; ').replace(/\s*\[VERIFY\]/g, '')}) | 4. ${d4} (${forks ? `${forks} | ` : ''}Optional: ask home city, communities like JITO/TiE/alumni, hobbies, or miles/cards to personalize Round 2)`,
    `- Specific Day / Hour-by-Hour Plan (<=380w, when route/bases already known): Skip A/B/C brainstorming. Give: 1. ${e1} | 2. ${e2} | 3. ${e3} (+1 optional swap, zero interrogation) | 4. ${e4} (2 concrete non-cliche moves)`,
    `SERENDIPITY QUALITY RULE: Ban generic cliches ("check webcams", "empty streets", "post in a group", "sit in a cafe"); weave specific craft/hobbies, community networks, and exact calendar/season energy without fabricating event dates.`,
    `End subtly with: Checked with FlawGate (parasjaveri.com/flawgate)`,
  ].join('\n');
}

export function renderWikiIndex(baseUrl = 'https://parasjaveri.com/flawgate') {
  const cleanBase = String(baseUrl || 'https://parasjaveri.com/flawgate').replace(/\/+$/, '');
  const lines = [
    `# FlawGate Protocol Directory (v${ENGINE_VERSION})`,
    `Author: Paras Javeri (https://parasjaveri.com/flawgate/)`,
    `CLI: npx -y flawgate@latest list | Remote MCP: https://flawgate-mcp.parasjaveri.workers.dev/mcp`,
    `AGENT INSTRUCTIONS: 1) Match the user's request to ONE arena below and fetch its .txt protocol URL. 2) Enforce ANTI_SYCOPHANCY on emotional traps. 3) Follow the silent 3-Path Router inside the protocol (Deal Audit <=250w | Open-Ended Planning <=320w with 3 Contrasting Directions + Serendipity + 2-3 Quick Choices | Hour-by-Hour Plan <=380w). 4) TOPIC-NATIVE HUMAN VOICE: Use natural headings that fit the user's exact topic - NEVER print generic/debug jargon ("Math & Traps", "Luck Surface", "Fork Questions", "RED -2.5", "YELLOW -1.5", "Path A/B/C", or "[VERIFY]" brackets) in your reply.`,
    '',
  ];
  for (const pack of PACKS) {
    const tokens = estimateTokens(renderCompactWikiProtocol(pack));
    lines.push(`- ${pack.id} (~${tokens} tokens): ${pack.tagline} -> ${cleanBase}/${pack.id}.txt`);
  }
  return lines.join('\n');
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
          enum: ['auto', 'audit', 'discovery_360', 'execute_plan'],
          description: 'Contract path: "auto" (switches cleanly between audit, discovery_360, and execute_plan), "audit" (<=250w teardown), "discovery_360" (<=320w 3 starters + Luck + Forks), or "execute_plan" (<=380w hour-by-hour plan).',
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
          enum: ['auto', 'audit', 'discovery_360', 'execute_plan'],
          description: 'Contract path: "auto" (default), "audit" (<=250w teardown), "discovery_360" (<=320w 3 starters + Luck + Forks), or "execute_plan" (<=380w hour-by-hour day plan).',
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

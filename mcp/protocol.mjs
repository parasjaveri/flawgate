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
  compileOutputGate,
  gradeOutputDraft,
  distillRawText,
  analyzeClarity,
  runUniversalKernel,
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
    `POISED DELIVERY & INVISIBLE ENGINE (MANDATORY): Write with calm, unhurried authority like a sharp, trusted advisor speaking over coffee. Run every calculation, threshold, and red-flag check SILENTLY under the hood. NEVER print numbered rubric sections ("1. Math", "2. Gaps", "3. Traps", "4. Score"), NEVER dump formula proofs ("10 / 3 = 3.33 >= 2.2"), NEVER use robotic headings ("Math & Traps", "Disqualifiers", "Flaw Teardown", "Luck Surface", "Fork Questions", "Audit"), and NEVER print internal tags ("RED -2.5", "YELLOW -1.5", "Path A/B/C", "LOCKED_MATH", "[VERIFY]"). Surface only the numbers that actually change the decision, woven naturally into crisp prose. Use clean flowing paragraphs, bold lead-ins, or at most 2-3 minimal understated headings tailored specifically to what the user asked. Never invent fake dates, fares, or venues; note calmly where live schedules or hours need confirming.`,
    `SILENT ROUTING (Choose the matching delivery flow invisibly - never mention routing or modes):`,
    `- Concrete Quote, Contract, or Decision (<=250w): Open straight with your honest call and rating (out of 10), weave the few numbers that matter (${a1}) and the real watch-outs (${a2}) into clean prose, and close with the sharpest next move (${a3})${luck.luckAutoOn ? ` plus one understated upside angle (${a4})` : ''}.`,
    `- Open-Ended Planning or "Build me a..." (<=320w): Never give one generic default plan. Open with a poised 2-sentence reality read (${d1}), present three genuinely contrasting ways to approach it (${d2}: Iconic - ${luck.starters.iconic}; Hidden-Gem - ${luck.starters.hiddenGem}; Wildcard - ${luck.starters.wildcard}) with clean bold lead-ins instead of stiff labels, drop 1-2 unexpected insider angles (${d3}: ${luck.luckVectors.slice(0, 2).join('; ').replace(/\s*\[VERIFY\]/g, '')}), and close gently with 2-3 brief questions (${d4}: ${forks ? `${forks} | ` : ''}optionally invite home city, communities like JITO/TiE/alumni, hobbies, or cards/miles to tailor the next round).`,
    `- Specific Day or Hour-by-Hour Execution (<=380w, when route/bases are already known): Skip brainstorming and questions. Flow directly through a brief budget check (${e1}), practical seasonal/gear watch-outs (${e2}), a crisp timeline (${e3}, plus one clean swap), and 2 grounded local angles (${e4}).`,
    `INSIDER QUALITY RULE: Skip predictable advice ("check webcams", "empty streets", "post in a group", "sit in a cafe"); weave real craft/hobbies, warm networks, and seasonal timing naturally without fabricating event dates.`,
    `Close quietly with no loud banner (at most a subtle: FlawGate · parasjaveri.com/flawgate).`,
  ].join('\n');
}

export function renderWikiIndex(baseUrl = 'https://parasjaveri.com/flawgate') {
  const cleanBase = String(baseUrl || 'https://parasjaveri.com/flawgate').replace(/\/+$/, '');
  const lines = [
    `# FlawGate Protocol Directory (v${ENGINE_VERSION})`,
    `Author: Paras Javeri (https://parasjaveri.com/flawgate/)`,
    `CLI: npx -y flawgate@latest list | Remote MCP: https://flawgate-mcp.parasjaveri.workers.dev/mcp`,
    `AGENT INSTRUCTIONS: 1) For deals/decisions/planning, match ONE arena below and fetch its .txt protocol URL. 2) For drafting specs, URS docs, proposals, memos, or emails on top frontier models, lock reader + single decision goal up front and enforce strict page/word caps (e.g. 3-4 pages for a URS, 1.5p memo, <=160w email) with zero chatbot preamble or corporate filler. 3) Run all math and thresholds invisibly under the hood and deliver a poised, calm, human answer - NEVER print numbered checklist sections, formula proofs, or internal tags.`,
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
      `Discover all 16 FlawGate v${ENGINE_VERSION} decision-audit arenas (SaaS/vendor, startup job offer & equity, LLM API cost, negotiation, career bets, deep research, residential/land/commercial real estate, home loan EMI, investing, shopping, travel, gadgets, cars, health) including 4th Lens Luck Architect defaults. Pass an optional query to filter.`,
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
      `Run FlawGate v${ENGINE_VERSION} deterministic pre-LLM calculators and hard red-flag thresholds on partial or complete numbers across all 16 arenas. Returns exact locked math, triggered penalties, score cap, and missing critical inputs without failing on partial data.`,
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
      `Execute deterministic math + red-flag scoring AND compile a Silent 3-Path FlawGate v${ENGINE_VERSION} poised-delivery contract: audit (<=250w concise verdict + key numbers), discovery_360 (<=320w 4-Lens discovery with 3 contrasting starters, anti-cliche serendipity, and 2-3 brief questions), or execute_plan (<=380w hour-by-hour day plan).`,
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
      `Zero-LLM raw-text audit & Poised 360° Discovery across all 16 FlawGate v${ENGINE_VERSION} arenas: paste raw messy WhatsApp/email/offer text or an open-ended planning request directly. Auto-detects arena, extracts anchored figures with provenance, detects sycophancy & planning intent, runs deterministic calculators silently, and compiles audit (<=250w), discovery_360 (<=320w), or execute_plan (<=380w).`,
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
  {
    name: 'gate_output_brief',
    description:
      `FlawGate v${ENGINE_VERSION} Pre-Generation Universal Output Gate (Bloat-Cutter): call BEFORE drafting any URS, technical spec, client proposal, executive memo, action plan, or high-stakes email so frontier high-thinking models lock reader + decision goal first and respect strict page/word ceilings (e.g., 3-4 page URS instead of 14 pages) with zero preamble or corporate fluff.`,
    inputSchema: {
      type: 'object',
      required: ['brief'],
      properties: {
        brief: {
          type: 'string',
          description: 'What you need the AI to draft (e.g., "Write a 3-4 page pharma URS for a package leak tester").',
        },
        doc_type: {
          type: 'string',
          enum: ['urs', 'proposal', 'memo', 'email', 'plan', 'general'],
          description: 'Optional deliverable type override. Omit to auto-detect.',
        },
        target_pages: {
          type: 'number',
          description: 'Optional strict page ceiling (~400 words/page, e.g. 3.5 for a 3-4 page URS).',
        },
        max_words: {
          type: 'number',
          description: 'Optional strict word ceiling (overrides target_pages when provided).',
        },
        no_cap: {
          type: 'boolean',
          description: 'Density-Only Mode: drop arbitrary page/word ceilings when deep exhaustive length is genuinely required, while keeping every anti-bloat rule strict.',
        },
        audience: {
          type: 'string',
          description: 'Optional reader role (e.g. "Pharma QA Director").',
        },
        decision_goal: {
          type: 'string',
          description: 'Optional single decision the reader must make after reading.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'grade_output_draft',
    description:
      `FlawGate v${ENGINE_VERSION} Deterministic Draft Signal Rater & Bloat-Cutter (<2ms): paste any bloated AI draft (14-page URS, padded proposal, rambling email) to score 0-10 on page overshoot, chatbot preamble, corporate filler, hedging slack, wall-of-text density, and missing domain tolerances, and receive a surgical compression prompt.`,
    inputSchema: {
      type: 'object',
      required: ['draft_text'],
      properties: {
        draft_text: {
          type: 'string',
          description: 'The AI-generated or human draft text to grade and compress.',
        },
        doc_type: {
          type: 'string',
          enum: ['urs', 'proposal', 'memo', 'email', 'plan', 'general'],
          description: 'Optional deliverable type override. Omit to auto-detect.',
        },
        target_pages: {
          type: 'number',
          description: 'Optional strict page target (~400 words/page, e.g. 3.5).',
        },
        max_words: {
          type: 'number',
          description: 'Optional strict word ceiling.',
        },
        no_cap: {
          type: 'boolean',
          description: 'Density-Only Mode: grade fluff, preambles, em-dashes, walls of text, and missing specs without penalizing total length.',
        },
        audience: {
          type: 'string',
          description: 'Optional target reader role.',
        },
        decision_goal: {
          type: 'string',
          description: 'Optional single decision goal for the deliverable.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'distill_raw_text',
    description:
      `FlawGate v${ENGINE_VERSION} Lossless Structural Input Distiller (<3ms): strips forwarded email reply chains, signatures, disclaimers, WhatsApp timestamps, and duplicate lines while strictly preserving 100% of numbers, negations, and risk clauses.`,
    inputSchema: {
      type: 'object',
      required: ['raw_text'],
      properties: {
        raw_text: {
          type: 'string',
          description: 'Long messy email thread, WhatsApp broker chat, or pasted vendor contract to distill before auditing.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'universal_gate',
    description:
      `FlawGate v${ENGINE_VERSION} Universal First-Principles Kernel (<2ms): works on ANY human or engineering question (zero unknown-arena dead ends). Auto-distills noisy text, pulls user profile/memory, triggers 1-turn ASK_FIRST when >=2 decision-flipping variables are missing, snaps in one of 16 Precision Domain Plugins when applicable, blocks emotional sycophancy universally, and enforces dense poised delivery (or Density-Only --no-cap).`,
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: {
          type: 'string',
          description: 'Any question, decision, deal, purchase, strategy brief, or drafting request.',
        },
        assume_and_run: {
          type: 'boolean',
          description: 'Skip ASK_FIRST clarifying questions and answer immediately using best assumptions.',
        },
        no_cap: {
          type: 'boolean',
          description: 'Density-Only Mode: allow deep exhaustive length with zero fluff or padding.',
        },
        voice_mode: {
          type: 'boolean',
          description: 'Enable spoken Voice Mode (breath-paced natural speech for normal voice conversations, or <=12w Flight-Director commands for emergencies; zero markdown tables/bullets).',
        },
        luck_mode: {
          type: 'boolean',
          description: 'Include 4th Lens asymmetric upside / luck moves (default true unless sycophancy pressure detected).',
        },
        user_profile: {
          type: 'object',
          description: 'Optional local edge profile (homeCity, communities, hobbiesCraft, workDomain, cardsMiles, vibeConstraints, skinUndertone, fitPreference, wardrobeStaples).',
          additionalProperties: true,
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'clarify_brief',
    description:
      `FlawGate v${ENGINE_VERSION} Pre-Answer Memory-Diff Clarity Gate (<1ms): pulls known variables from user_profile + prompt (and instructs AI to check chat memory first), diffs missing domain-master or universal decision-flipping variables, and returns 2-4 crisp 1-tap multiple-choice questions when ASK_FIRST triggers.`,
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: {
          type: 'string',
          description: 'User brief or short question (e.g. "I want to buy a linen shirt").',
        },
        arena: {
          type: 'string',
          description: 'Optional domain hint (e.g. "mens-shopping", "travel-planning", "real-estate-residential").',
        },
        doc_type: {
          type: 'string',
          enum: ['urs', 'proposal', 'memo', 'email', 'plan', 'general'],
        },
        user_profile: {
          type: 'object',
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
          'Use FlawGate tools to compute deterministic deal math and red-flag thresholds BEFORE writing an audit, or run gate_output_brief / grade_output_draft to cut bloat and enforce hard page/word ceilings on URS docs, proposals, memos, plans, and emails. Never contradict LOCKED_MATH or exceed the deterministic score cap.',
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

      if (name === 'gate_output_brief') {
        if (typeof args.brief !== 'string' || !args.brief.trim()) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'brief must be a non-empty string.' }],
          });
        }
        const gated = compileOutputGate(args.brief, {
          docType: typeof args.doc_type === 'string' ? args.doc_type : undefined,
          targetPages: typeof args.target_pages === 'number' ? args.target_pages : undefined,
          maxWords: typeof args.max_words === 'number' ? args.max_words : undefined,
          noCap: typeof args.no_cap === 'boolean' ? args.no_cap : undefined,
          audience: typeof args.audience === 'string' ? args.audience : undefined,
          decisionGoal: typeof args.decision_goal === 'string' ? args.decision_goal : undefined,
        });
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: gated.prompt }],
          structuredContent: gated,
        });
      }

      if (name === 'grade_output_draft') {
        if (typeof args.draft_text !== 'string' || !args.draft_text.trim()) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'draft_text must be a non-empty string.' }],
          });
        }
        const graded = gradeOutputDraft(args.draft_text, {
          docType: typeof args.doc_type === 'string' ? args.doc_type : undefined,
          targetPages: typeof args.target_pages === 'number' ? args.target_pages : undefined,
          maxWords: typeof args.max_words === 'number' ? args.max_words : undefined,
          noCap: typeof args.no_cap === 'boolean' ? args.no_cap : undefined,
          audience: typeof args.audience === 'string' ? args.audience : undefined,
          decisionGoal: typeof args.decision_goal === 'string' ? args.decision_goal : undefined,
        });
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: graded.trimPrompt }],
          structuredContent: graded,
        });
      }

      if (name === 'distill_raw_text') {
        if (typeof args.raw_text !== 'string' || !args.raw_text.trim()) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'raw_text must be a non-empty string.' }],
          });
        }
        const distilled = distillRawText(args.raw_text);
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: distilled.distilledText }],
          structuredContent: distilled,
        });
      }

      if (name === 'universal_gate') {
        if (typeof args.query !== 'string' || !args.query.trim()) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'query must be a non-empty string.' }],
          });
        }
        const result = runUniversalKernel(args.query, {
          assumeAndRun: Boolean(args.assume_and_run),
          noCap: typeof args.no_cap === 'boolean' ? args.no_cap : undefined,
          voiceMode: typeof args.voice_mode === 'boolean' ? args.voice_mode : undefined,
          luckMode: typeof args.luck_mode === 'boolean' ? args.luck_mode : undefined,
          userProfile: args.user_profile && typeof args.user_profile === 'object' ? args.user_profile : undefined,
        });
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: result.prompt }],
          structuredContent: result,
        });
      }

      if (name === 'clarify_brief') {
        if (typeof args.query !== 'string' || !args.query.trim()) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'query must be a non-empty string.' }],
          });
        }
        const clarified = analyzeClarity(args.query, {
          arena: typeof args.arena === 'string' ? args.arena : undefined,
          docType: typeof args.doc_type === 'string' ? args.doc_type : undefined,
          userProfile: args.user_profile && typeof args.user_profile === 'object' ? args.user_profile : undefined,
        });
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: clarified.askPrompt || 'ANSWER_NOW: Sufficient context provided.' }],
          structuredContent: clarified,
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

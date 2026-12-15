/**
 * FlawGate Zero-Dependency MCP JSON-RPC 2.0 Protocol Handler (`mcp/protocol.mjs`)
 * Pure ESM (no Node `fs`/`http` imports) so it runs identically on:
 * - Local stdio (`mcp/stdio.mjs`)
 * - Local Node HTTP (`mcp/http.mjs`)
 * - Cloudflare Workers / Vercel Edge (`mcp/worker.mjs`)
 */

import {
  verifyOutcome,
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
  compactResult,
} from '../core/index.mjs';

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export const SERVER_INFO = {
  name: 'flawgate',
  version: ENGINE_VERSION,
  title: 'FlawGate Pre-Flight Check',
  websiteUrl: 'https://parasjaveri.com/flawgate/',
};

export const SINGLE_CALL_PREFLIGHT_DIRECTIVE =
  'SINGLE_CALL_COMPLETE: Do NOT call any other FlawGate tool on this turn. Answer the user directly using the contract below.';

export const SINGLE_CALL_GRADE_DIRECTIVE =
  'SINGLE_CALL_COMPLETE: Apply these surgical trims directly without calling another FlawGate tool.';

// All network transports normalize the same options and use the same response policy.
import { checkMetric } from '../core/metric-check.mjs';
import { decisionTurn, seatEvidence, verifySeatAnswer } from '../core/delivery.mjs';

export function runRequest(args, preflight = true) {
  const result = decisionTurn(args.query, args.clarification, {
    arena: typeof args.arena === 'string' ? args.arena : undefined,
    inputs: args.inputs && typeof args.inputs === 'object' ? args.inputs : undefined,
    docType: typeof args.doc_type === 'string' ? args.doc_type : undefined,
    targetPages: typeof args.target_pages === 'number' ? args.target_pages : undefined,
    maxWords: typeof args.max_words === 'number' ? args.max_words : undefined,
    audience: typeof args.audience === 'string' ? args.audience : undefined,
    decisionGoal: typeof args.decision_goal === 'string' ? args.decision_goal : undefined,
    assumeAndRun: Boolean(args.assume_and_run),
    noCap: typeof args.no_cap === 'boolean' ? args.no_cap : undefined,
    voiceMode: typeof args.voice_mode === 'boolean' ? args.voice_mode : undefined,
    luckMode: typeof args.luck_mode === 'boolean' ? args.luck_mode : undefined,
    council: typeof args.council === 'boolean' ? args.council : undefined,
    foresight: typeof args.foresight === 'boolean' ? args.foresight : undefined,
    mode: typeof args.mode === 'string' ? args.mode : undefined,
    userProfile: args.user_profile && typeof args.user_profile === 'object' ? args.user_profile : undefined,
  });
  const response = args.compact === true ? compactResult(result) : result;
  if (!preflight) return response;
  const proof = seatEvidence(args.query,result);
  const direct = result.decision?.ask ? result.decision.question : proof?.text;
  const verification = args.answer_to_check === undefined ? undefined :
    typeof args.answer_to_check==='string' && args.answer_to_check.includes('=') ?
      checkMetric(result,args.answer_to_check) : verifySeatAnswer(proof,args.answer_to_check);
  if (verification) response.verification = verification;
  if (direct) response.directReply = direct;
  return {
    ...response,
    singleCallComplete: true,
    prompt: SINGLE_CALL_PREFLIGHT_DIRECTIVE + '\n' + result.prompt,
  };
}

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

export const TOOLS = [
  {
    name: 'preflight',
    description:
      `FlawGate v${ENGINE_VERSION} Single-call check: call ONCE before a redesign, migration, release, high-stakes decision, deal, strategy query or document draft. For trade-offs, weigh four perspectives and use Foresight for one practical check. Keep routine work direct. Carry exact requirements across revisions and verify the delivered artifact. Distills text, checks missing variables (ASK_FIRST), runs exact math across 24 packs, blocks sycophancy, caps bloat, and supports voice_mode. Never chain multiple FlawGate tools on one turn.`,
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string', description: 'User question, pasted quote/offer/email, or document brief.' },
        clarification: {type:'string',maxLength:4000,description:'One reply to the selection in query. No storage.'},
        answer_to_check: {type:'string',description:'metric=value or annual unused-seat amount.'},
        compact: { type: 'boolean', description: 'Return the instructions once in text, with a smaller structured summary. Defaults to false.' },
        arena: { type: 'string', description: 'Optional pack id across 24 packs (omit to auto-route).' },
        inputs: { type: 'object', description: 'Optional structured numbers/fields.', additionalProperties: true },
        doc_type: { type: 'string', enum: ['urs', 'proposal', 'memo', 'email', 'plan', 'general'] },
        target_pages: { type: 'number', description: 'Optional page ceiling (~400w/page).' },
        max_words: { type: 'number', description: 'Optional strict word ceiling.' },
        audience: { type: 'string', description: 'Optional target reader role.' },
        decision_goal: { type: 'string', description: 'Optional single decision goal.' },
        no_cap: { type: 'boolean', description: 'Density-Only Mode: deep length allowed, zero fluff.' },
        voice_mode: { type: 'boolean', description: 'Spoken audio cadence, zero tables/bullets.' },
        luck_mode: { type: 'boolean', description: 'Include 4th Lens upside moves.' },
        council: { type: 'boolean', description: 'Use four perspectives in one response. Automatic for consequential trade-offs. False disables the paired review unless Foresight is requested separately.' },
        foresight: { type: 'boolean', description: 'Check a material assumption or handoff with one practical test. Automatic for decisions and risky changes.' },
        assume_and_run: { type: 'boolean', description: 'Skip ASK_FIRST and answer immediately.' },
        mode: { type: 'string', enum: ['auto', 'audit', 'discovery_360', 'execute_plan'] },
        user_profile: { type: 'object', description: 'Optional user edge profile.', additionalProperties: true },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'grade_draft',
    description:
      `FlawGate v${ENGINE_VERSION} Post-Draft Bloat & Spec Linter (<2ms): call ONLY when the user pastes an existing bloated draft to score 0-10 on bloat, filler, hedging, and missing tolerances and return surgical trims.`,
    inputSchema: {
      type: 'object',
      required: ['draft_text'],
      properties: {
        draft_text: { type: 'string', description: 'Existing draft text to grade and trim.' },
        doc_type: { type: 'string', enum: ['urs', 'proposal', 'memo', 'email', 'plan', 'general'] },
        target_pages: { type: 'number', description: 'Optional page target (~400w/page).' },
        max_words: { type: 'number', description: 'Optional strict word ceiling.' },
        no_cap: { type: 'boolean', description: 'Density-Only Mode: grade fluff without length penalty.' },
        audience: { type: 'string' },
        decision_goal: { type: 'string' },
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
          'ONE-CALL RULE: Call `preflight` ONCE before answering any high-stakes decision, deal, strategy prompt, or document draft. It runs distillation, missing-variable clarity checks, exact math across 24 packs, anti-sycophancy, and output budgeting in one <2ms call. Never chain multiple FlawGate tools on the same turn. Only call `grade_draft` when the user pastes an existing bloated draft to trim. Never contradict LOCKED_MATH or exceed the deterministic score cap.',
      });

    case 'ping':
      return jsonRpcResult(id, {});

    case 'tools/list':
      return jsonRpcResult(id, { tools: TOOLS });

    case 'tools/call': {
      const name = params?.name;
      const args = params?.arguments || {};

      if(name==='verify_outcome'){
        const verdict=verifyOutcome(args)
        return jsonRpcResult(id,{content:[{type:'text',text:JSON.stringify(verdict)}],structuredContent:verdict})
      }
      if (name === 'preflight') {
        if (typeof args.query !== 'string' || !args.query.trim()) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'query must be a non-empty string.' }],
          });
        }
        let response;
        try { response = runRequest(args); }
        catch { return jsonRpcResult(id,{isError:true,content:[{type:'text',text:'Check the question length and supply clarification only for an open selection question.'}]}); }
        const { prompt, ...summary } = response;
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: prompt }],
          structuredContent: args.compact === true ? summary : response,
        });
      }

      if (name === 'grade_draft' || name === 'grade_output_draft') {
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
        const textOut =
          name === 'grade_draft' ? `${SINGLE_CALL_GRADE_DIRECTIVE}\n${graded.trimPrompt}` : graded.trimPrompt;
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: textOut }],
          structuredContent: { ...graded, singleCallComplete: true },
        });
      }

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
          council: typeof args.council === 'boolean' ? args.council : undefined,
          foresight: typeof args.foresight === 'boolean' ? args.foresight : undefined,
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

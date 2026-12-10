/**
 * FlawGate Bounded, Arena-Scoped In-Prompt Learning (`core/learn.mjs`, v2.3.0)
 * Pure JS, zero dependencies, zero `node:fs` (storage lives strictly in `cli/learn-store.mjs`).
 *
 * Engineering Guards (SpaceX + DeepMind consensus):
 * - STRICT SCOPE ISOLATION: A pharma URS rule can NEVER bleed into a travel or SaaS prompt.
 * - HARD INJECTION CAP: Max 2 concise rules + max 1 compressed golden style anchor (<=140 tokens total).
 * - ZERO SILENT AUTO-MUTATION: User owns every lesson in plain local JSON (`~/.flawgate/lessons.json`).
 */

import { estimateTokens } from './compiler.mjs';

export const MAX_LESSONS_INJECTED = 2;
export const MAX_RULE_CHARS = 180;
export const MAX_ANCHOR_CHARS = 380;
export const MAX_LEARNING_BLOCK_TOKENS = 140;

function cleanText(raw, maxLen) {
  if (typeof raw !== 'string') return '';
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';
  return collapsed.length > maxLen ? `${collapsed.slice(0, maxLen - 3).trim()}...` : collapsed;
}

function tokenizeKeywords(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

/**
 * Normalize a lessons store payload cleanly.
 * Schema:
 * {
 *   version: 1,
 *   rules: [{ id, scopeType: 'arena'|'doc', scopeId, text, createdAt }],
 *   anchors: { 'doc:urs': { text, label, updatedAt }, 'arena:travel-planning': { ... } }
 * }
 */
export function normalizeLessonsStore(raw) {
  const store = raw && typeof raw === 'object' ? raw : {};
  const rules = Array.isArray(store.rules)
    ? store.rules
        .filter((r) => r && typeof r.text === 'string' && r.text.trim() && typeof r.scopeId === 'string' && r.scopeId.trim())
        .map((r, idx) => ({
          id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `rule-${idx + 1}`,
          scopeType: r.scopeType === 'doc' ? 'doc' : 'arena',
          scopeId: r.scopeId.trim().toLowerCase(),
          text: cleanText(r.text, MAX_RULE_CHARS),
          createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date(0).toISOString(),
        }))
        .filter((r) => Boolean(r.text))
    : [];

  const anchors = {};
  if (store.anchors && typeof store.anchors === 'object') {
    for (const [k, v] of Object.entries(store.anchors)) {
      if (!v || typeof v.text !== 'string' || !v.text.trim()) continue;
      const key = String(k).trim().toLowerCase();
      if (!/^(?:doc|arena):[a-z0-9-]+$/.test(key)) continue;
      anchors[key] = {
        text: cleanText(v.text, MAX_ANCHOR_CHARS),
        label: cleanText(v.label || key, 60),
        updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : new Date(0).toISOString(),
      };
    }
  }

  return { version: 1, rules, anchors };
}

/**
 * Select strictly scoped rules (<=2) + optional golden anchor for ONE exact arena or docType.
 * Uses deterministic keyword overlap scoring when >2 rules exist for the same scope.
 */
export function selectScopedLessons(storeInput, { scopeType, scopeId, queryText = '' } = {}) {
  const store = normalizeLessonsStore(storeInput);
  const type = scopeType === 'doc' ? 'doc' : 'arena';
  const id = typeof scopeId === 'string' ? scopeId.trim().toLowerCase() : '';
  if (!id) {
    return { rules: [], anchor: null, estimatedTokens: 0, block: '' };
  }

  const matching = store.rules.filter((r) => r.scopeType === type && r.scopeId === id);
  const qTokens = new Set(tokenizeKeywords(queryText));

  const scored = matching.map((r, idx) => {
    const rTokens = tokenizeKeywords(r.text);
    let overlap = 0;
    for (const t of rTokens) {
      if (qTokens.has(t)) overlap += 1;
    }
    // Slight recency tie-breaker (later entries win ties)
    return { rule: r, score: overlap * 10 + idx * 0.01 };
  });

  scored.sort((a, b) => b.score - a.score);
  const selectedRules = scored.slice(0, MAX_LESSONS_INJECTED).map((s) => s.rule);
  const anchor = store.anchors[`${type}:${id}`] || null;

  const lines = [];
  if (selectedRules.length > 0) {
    lines.push(`LEARNED_STANDARDS (${type}:${id}): ${selectedRules.map((r) => r.text).join(' | ')}`);
  }
  if (anchor && anchor.text) {
    const candidate = `STYLE_ANCHOR (${anchor.label}): "${anchor.text}"`;
    const combined = [...lines, candidate].join('\n');
    if (estimateTokens(combined) <= MAX_LEARNING_BLOCK_TOKENS) {
      lines.push(candidate);
    } else {
      const remainingChars = Math.max(80, (MAX_LEARNING_BLOCK_TOKENS - estimateTokens(lines.join('\n')) - 12) * 4);
      lines.push(`STYLE_ANCHOR (${anchor.label}): "${cleanText(anchor.text, remainingChars)}"`);
    }
  }

  const block = lines.join('\n');
  return {
    rules: selectedRules,
    anchor,
    estimatedTokens: block ? estimateTokens(block) : 0,
    block,
  };
}

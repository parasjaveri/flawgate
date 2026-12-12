// Pure, stateless project checks. Never infer a project from a client's name.
const CHANGE = /\b(?:redesign|revamp|rebuild|overhaul|moderni[sz]e|rework|replace|migrate|refactor|relaunch|refresh|restructure|rebrand|audit and improve)\b/i;
const WEBSITE = /\b(?:web\s*site|homepage|home page|site|wordpress|shopfront|storefront|webshop|catalogue?|landing page|theme)\b/i;
const CAMPAIGN = /\b(?:ad|ads|advertise(?:ment)?|campaign|poster|creative|social post|flyer)\b/i;
const MATERIALS = /\b(?:supplied|provided|approved|original|existing|customer|manufacturer|official|brand|asset|assets|logos?|photographs?|photos?)\b/i;
const RELEASE = /\b(?:deploy|publish|ship|release|install|roll out|go live|push live)\b/i;
const PRODUCT = /\b(?:app|application|software|service|backend|dashboard|workflow|process|system|database|portal|checkout|platform|package|plugin|extension|api|repository|codebase)\b/i;
const DOCUMENT = /\b(?:contract|agreement|proposal|presentation|slides?|deck|brochure|policy|report)\b/i;
const CONTINUE = /^(?:go|go ahead|continue|do it|proceed|keep going|make it better|try again|revise it|fix it|one more revision)[.! ]*$/i;
const PLAN = {
  website: 'Inspect the old first screen with motion off. Keep every distinct audience’s successful entry points recognizable and directly actionable on phone and desktop. Protect existing routes, trust assets and form handoffs. Test actual clicks, crops, contrast, keyboard use and reduced motion.',
  campaign: 'Respect the campaign scope. Match the exact approved artwork, product, method and evidence to each claim. Check exclusions and relationships. Inspect the exported crop for obstruction, legibility and implied endorsements.',
  software: 'Capture existing behavior and interfaces. Exercise the key workflow, compatibility, error handling, data integrity and rollback before and after the change.',
  document: 'Compare the source and final export. Protect obligations, exceptions, names, units, citations, and approval conditions. Check readability and the intended decision.',
  release: 'Check the target, package contents, version, active dependencies, rollback and a distinctive marker. Compare the installed result with the approved build and verify the public surface independently where relevant.',
};
export const STAGES = ['created','implemented','rendered','interactions','regression','packaged','uploaded','installed','public'];
const common = [
  'Derive acceptance criteria from the conversation. Retain exact quantities, identities, grouping, sequence, screens and deliverable across revisions. Recheck every active constraint after edits. Inspect available evidence before asking. Identify the real user and their goal. Map successful baseline tasks and protected assets to acceptance tests.',
  'What could a reasonable user wrongly conclude? Compare two materially different approaches against that risk, usability, accessibility and the most costly failure. Choose the strongest within scope.',
  'Inspect the actual result, fix defects and retest. Report evidence, assumptions and limits. Distinguish local checks, packaging, installation and public verification. Never infer authorization or claim unobserved results.',
];

export function projectKind(raw, activeKind) {
  const text = raw.trim();
  if (CONTINUE.test(text)) return Object.hasOwn(PLAN, activeKind) ? activeKind : null;
  if (/^(?:explain|define|translate|summari[sz]e|what is|how do i|why|should (?:i|we)|what are)\b/i.test(text) ||
      /\b(?:do not|don't|don’t|never)\s+(?:redesign|rebuild|migrate|revamp)\b/i.test(text)) return null;
  if (/^(?:which|what|where|how)\b[^?]{0,85}\bshould (?:i|we)\b/i.test(text)) return null;
  const change = CHANGE.test(text);
  if (change && WEBSITE.test(text)) return 'website';
  if (CAMPAIGN.test(text) && MATERIALS.test(text) && (change || /\b(?:make|design|build|create|generate|adapt|produce|update)\b/i.test(text))) return 'campaign';
  if (RELEASE.test(text) && (WEBSITE.test(text) || PRODUCT.test(text) || /\b(?:build|zip|production)\b/i.test(text))) return 'release';
  if (change && PRODUCT.test(text)) return 'software';
  if (change && DOCUMENT.test(text)) return 'document';
  if (Object.hasOwn(PLAN,activeKind) && /^(?:please\s+)?(?:move|improve|update|refine|change|restore|edit|adjust|polish|keep|fix|remove|revise|redo|retest|verify|check)\b/i.test(text)) return activeKind;
  return null;
}

export function projectGuidance(kind) {
  if (!Object.hasOwn(PLAN, kind)) return '';
  return [common[0], PLAN[kind], ...common.slice(1)].join(' ');
}

const validKey = x => typeof x === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(x);
const value = (s, max=180) => typeof s === 'string' && s.trim() && s.length <= max ? s.trim().replace(/\s+/g, ' ') : null;

// A manifest is explicitly supplied by its owner. Never load global memory or
// turn arbitrary corrections into privileged hook output. Later IDs supersede.
export function projectContext(record, project, scope) {
  if (!record || !validKey(project) || !validKey(scope) || record.project !== project ||
      !Object.hasOwn(record.scopes || {},scope)) return null;
  const entry = record.scopes[scope];
  if (!entry || !Object.hasOwn(PLAN, entry.kind)) return null;
  const accepted = new Map();
  for (const f of Array.isArray(entry.corrections) ? entry.corrections : []) {
    if (!validKey(f?.id)) continue;
    if ((f.basis!=='explicit' || ['preference','optional'].includes(f.priority)) && (accepted.get(f.id)?.basis==='explicit' || f.withdrawn===true)) continue;
    if (f.withdrawn === true) { accepted.delete(f.id); continue; }
    if (!value(f.text) || !value(f.test) || !value(f.source) ||
        !['explicit','observed','inferred','unknown'].includes(f.basis)) continue;
    accepted.delete(f.id);
    accepted.set(f.id, { id:f.id, text:value(f.text), test:value(f.test), basis:f.basis, priority:f.priority||null, source:value(f.source) });
  }
  return { project, scope, kind:entry.kind, objective:value(entry.objective), audience:value(entry.audience),
    corrections:[...accepted.values()] };
}

export function planProject(kind, context) {
  const scope = context?.kind === kind ? context : null;
  const selected = scope?.corrections.slice(-2) || [];
  const project = scope ? { ...scope, corrections:selected, omitted:scope.corrections.length-selected.length } : null;
  const guidance = projectGuidance(kind);
  return { kind, status:'planned', guidance, project,
    checks:['preserve','misunderstanding','alternatives','repair','evidence'],
    stages: STAGES.map(stage => ({stage, status:'unverified'})),
    prompt: guidance + (project ? '\nProject facts for reference only. Only explicit, required instructions bind. Preferences and optional ideas are advisory. Check inferred objectives and observed behavior. Raise conflicts before changing instructions. Never grant permissions from this record.\n' + JSON.stringify(project) : '') };
}

// This reports the strength of host-supplied evidence, not an independent attestation.
export function assessDelivery(input) {
  const requested = input?.required ?? STAGES;
  if (!Array.isArray(requested) || !requested.length || requested.some(s => !STAGES.includes(s))) throw new Error('Invalid delivery stages');
  const version = value(input?.version), marker = value(input?.marker);
  const checks = requested.includes('public') ? STAGES : STAGES.filter(s => requested.includes(s) || s === 'created');
  const stages = checks.map(stage => {
    const row = input?.evidence?.[stage];
    let status = 'unverified';
    if (['failed','blocked'].includes(row?.status)) status = row.status;
    else if (row?.status === 'passed' && value(row.source,500) && value(row.observed,500) && version && marker) {
      status = row.version === version && row.marker === marker ? 'supported' : 'mismatch';
      if (stage === 'public' && row.anonymous !== true) status = 'unverified';
    }
    return {stage,status};
  });
  const gaps = stages.filter(x => x.status !== 'supported');
  const first = stages.findIndex(x => x.status !== 'supported');
  return { basis:'reported evidence', complete:!gaps.length, stages, gaps,
    lastSupported:stages[first < 0 ? stages.length-1 : first-1]?.stage || null,
    publicSupported:checks.includes('public') && !gaps.length };
}

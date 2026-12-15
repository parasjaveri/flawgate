import { verifyOutcome } from './outcome.mjs';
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
  website: 'Inspect the old first screen with motion off. Keep every distinct audience’s successful entry points recognizable and directly actionable on phone and desktop. Start with the visitor’s words. Test a suitable result and carry the selection into the form. Distinguish a prepared message from confirmed receipt. Test actual clicks, crops, contrast, keyboard use and reduced motion.',
  campaign: 'Respect the campaign scope. Match the exact approved artwork, product, method and evidence to each claim. Check exclusions and relationships. Inspect the exported crop for obstruction, legibility and implied endorsements.',
  software: 'Capture existing behavior and interfaces. Exercise the key workflow, compatibility, error handling, data integrity and rollback before and after the change. For writes, bind a stable operation ID to the intended target and payload. Check one exact effect at the destination. Reconcile lost replies before retrying.',
  document: 'Compare the source and final export. Protect obligations, exceptions, names, units, citations, and approval conditions. Check readability and the intended decision.',
  release: 'Check the target, package contents, version, active dependencies, rollback and a distinctive marker. Compare the installed build with the approved one. Check every affected public entry independently for stale versions.',
};
export const STAGES = ['created','implemented','rendered','interactions','regression','packaged','uploaded','installed','public'];
const common = [
  'Derive acceptance tests from the user’s goal and baseline. Protect quantities, identities, order, grouping, surfaces and deliverables across edits.',
  'What could users wrongly conclude? Compare different approaches against the costliest failure and accessibility needs.',
  'Inspect evidence before asking. Repair and retest. Separate local checks, packaging, installation and public verification. Report gaps. Never infer authorization.',
];

const cosmeticEdit = /^(?:(?:please|just|can you|could you) )?(?:keep everything else the same|tidy (?:it|this) up|give (?:it|this) a (?:cleaner|fresh|new) look|(?:change|improve|simplify) (?:the )?(?:design|layout|spacing|interface)(?: only)?|make (?:it|this|the (?:layout|buttons?|screen|text|interface)) (?:look better|look nicer|cleaner|simpler|bigger|easier to (?:read|use)))(?:[, ]+(?:and |but )?keep everything else the same)?[.!?]*$/i;

export const isCosmeticEdit = text => cosmeticEdit.test(text.trim().replace(/\s+/g,' '));

// For an explicitly selected software scope, match the object of the edit.
// A word like "button" elsewhere in a sentence is not enough to replay a record.
function softwareFollowUp(text) {
  if (isCosmeticEdit(text)) return true;
  const edit = text.replace(/\s+/g,' ').match(/^(?:(?:please|can you|could you) )?(?:move|improve|update|refine|change|restore|edit|adjust|polish|keep|fix|remove|revise|redo|retest|verify|check|add)(?: (.*?))?[.!?]*$/i);
  if (!edit) return false;
  const object = edit[1] || '';
  if (!object || /^(?:it|this|again)$/i.test(object)) return true;
  if (/\b(?:in|on|to|of|from|for) (?:this|our|the) (?:app|application|tool|tracker|interface|software)$/i.test(object)) return true;
  const subject = object.replace(/^(?:this|the|my|our) /i,'')
    .replace(/ (?:intact|unchanged|as is|only|(?:to|at|on) the (?:top|bottom|left|right))$/i,'');
  if (/\b(?:about|regarding|of|for|in|on|from|under|with|another|different|unrelated)\b/i.test(subject)) return false;
  return /^(?:[\w-]+ ){0,3}(?:data|entries|records|history|storage|localstorage|database|backups?|offline mode|screens?|layout|interface|ui|theme|colou?r scheme|spacing|fonts?|navigation|menu|tabs?|buttons?|controls?|inputs?|forms?|box|fields?|filters?|search|export|import|option|settings|columns?|rows?|categories|category|features?|dashboard|tracker|app|software|api|workflow|codebase)$/i.test(subject);
}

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
  if (activeKind === 'software') return softwareFollowUp(text) ? 'software' : null;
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
export function assessDelivery(input,policy={}) {
  const requested = input?.required ?? STAGES;
  if (!Array.isArray(requested) || !requested.length || requested.some(s => !STAGES.includes(s))) throw new Error('Invalid delivery stages');
  const version = value(input?.version), marker = value(input?.marker);
  const checks = requested.includes('public') ? STAGES : STAGES.filter(s => requested.includes(s) || s === 'created');
  const targets=input.publicTargets ?? [];
  if (!Array.isArray(targets) || targets.length>256 || new Set(targets).size!==targets.length ||
      targets.some(key=>!value(key) || key.trim()!==key) || (targets.length && !checks.includes('public')))
    throw Error('Specify unique public targets and include the public stage.');
  function assess(row,publicStage) {
    if (['failed','blocked'].includes(row?.status)) return row.status;
    if (!version || !marker || row?.status!=='passed' || !value(row.source,500) || !value(row.observed,500) ||
        row.stale===true || row.timedOut===true || (publicStage && row.anonymous!==true)) return 'unverified';
    return row.version===version && row.marker===marker ? 'supported' : 'mismatch';
  }
  const stages = checks.map(stage => {
    const row = input?.evidence?.[stage];
    const status=assess(row,stage==='public');
    if (stage!=='public') return {stage,status};
    if (!targets.length) {
      // Observed pages alone do not establish which targets were required.
      return {stage,status:row?.targets!=null && status==='supported'?'unverified':status};
    }
    const pages=targets.map(target=>{
      const matches=Array.isArray(row?.targets)?row.targets.filter(r=>r?.target===target):[];
      return {target,status:matches.length===1?assess(matches[0],true):'unverified'};
    });
    const states=[status,...pages.map(p=>p.status)];
    const worst=['failed','blocked','mismatch','unverified'].find(s=>states.includes(s));
    return {stage,status:worst || 'supported',targets:pages};
  });
  let outcome;
  if (policy.requireOutcome===true || Object.hasOwn(policy,'id') || Object.hasOwn(policy,'scope') || Object.hasOwn(policy,'intent') || Object.hasOwn(input,'outcome') || Object.hasOwn(input,'requireOutcome') && input.requireOutcome !== false) {
    outcome=verifyOutcome(input.outcome,policy)
    if(outcome.complete && (version!==input.outcome.intent.version || marker!==input.outcome.intent.marker))
      outcome={...outcome,complete:false,status:'mismatch',next:'The outcome belongs to another delivery.'}
    stages.push({stage:'outcome',status:outcome.complete?'supported':outcome.status})
  }
  if(policy.requireObservation===true||input.requireObservation===true)
    stages.push({stage:'independent_observation',status:'unverified'})
  if(input.requireJourney===true||policy.requireJourney===true)stages.push({stage:'user_journey',status:'unverified'})
  const gaps = stages.filter(x => x.status !== 'supported');
  const first = stages.findIndex(x => x.status !== 'supported');
  return { ...(outcome?{outcome}:{}), basis:'reported evidence', complete:!gaps.length, stages, gaps,
    lastSupported:stages[first < 0 ? stages.length-1 : first-1]?.stage || null,
    publicSupported:checks.includes('public') && !gaps.length };
}

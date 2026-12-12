import { typedRules } from './constraints.mjs';
// A requirement is an obligation. An observation describes one artifact at one size.
// Absence of evidence never counts as a pass. Keep user data out of hook instructions.
const quantity = '(one|two|three|four|five|six|seven|eight|nine|ten|\\d{1,3})';
const words = 'zero one two three four five six seven eight nine ten'.split(' ');
const number = s => /^\d+$/.test(s) ? Number(s) : words.indexOf(s);
const clean = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const unit=s=>typeof s==='string'?clean(s).replace(/^(?:microns?|[μu]m)$/,'µm'):null;
const rules = {
  journey: 'Try an ordinary user description without a product name. Verify the appropriate selection and the details actually carried into the form. Simulation cannot prove receipt.',
  gallery: 'Verify the original items, count, grouping and exact visible order at each required size in the actual deliverable. Check image content and controls.',
  ownership: 'Compare ownership costs over the full requested term, including recurring costs. Never substitute purchase price alone.',
  resolution: 'Verify the measured quantity, units and source. Resolution and accuracy are different specifications.',
  artwork: 'Compare exported artwork against the approved original and verify placement. Do not redraw the mark.',
  flight: 'Check the actual itinerary for connections. For nonstop travel, also check intermediate stops.',
  conditions: 'Compare every protected condition against the original after shortening. Verify scope, exceptions and dependencies.',
};

export function deriveRequirements(raw, baseline={}) {
  const s = clean(raw).replace(/[’]/g,"'");
  // Keep independent positive statements even when another sentence is an exclusion.
  // Unsupported exclusions remain open for review in a saved record.
  const clauses=s.split(/(?<=[.!?;])\s+/);
  const negative=part=>/\b(?:never|avoid|do not|don't|must not|exclude|forbid|not allowed)\b/.test(part) ||
    /\b(?:not|no)\s+(?:before|after|above|below|photos?|images?|logos?|gallery)\b/.test(part);
  if (clauses.length>1 && clauses.some(negative)) {
    const retained=deriveRequirements(clauses.filter(part=>!negative(part)).join(' '),baseline);
    if (retained.length) retained.push({id:'manual',check:'Review the excluded changes separately against the original instruction.'});
    return retained;
  }
  // Never invert an exclusion into a positive assertion. Until its scope can be
  // represented, a saved negative instruction requires a manual check.
  if (negative(s)) return [];
  const result = typedRules(s);
  const surfaces=['desktop','mobile'].filter(x=>s.includes(x));
  if (/\b(?:request (?:a )?quot(?:e|ation)|enquir(?:y|ies)|inquir(?:y|ies)|quote form)\b/.test(s) &&
      /\b(?:buyer|customer|visitor|selected product|selected model|selected item)\b/.test(s) &&
      /\b(?:let|ensure|keep|allow|verify|must|preserve|check|test|make sure|enable)\b/.test(s) &&
      !/^(?:explain|what|how|why|suppose|imagine)\b/.test(s)) {
    const fields=['product'];
    if (/\bsamples?\b/.test(s)) fields.push('sample');
    if (/\b(?:and test|test method|type of test|selected test)\b/.test(s)) fields.push('test');
    const receipt=/\b(?:receiv(?:e[ds]?|ing)|receipt|delivered to|reaches? (?:the )?(?:inbox|sales|recipient))\b/.test(s);
    add('journey',{fields,receipt,surfaces});
  }
  function add(id, fields) { result.push({id, ...fields, check:rules[id]}); }
  if (/\b(?:installation|operator|machine|gallery|photographs?|photos?|images?)\b/.test(s) &&
      /\b(?:gallery|photos?|photographs?|images?)\b/.test(s) &&
      /\b(?:right after|after|before|below|above|keep|preserve|together|entire|all|complete|directly|immediately|retain|swipe|swiping|side by side|next to each other|one row)\b/.test(s)) {
    const desktopRow = /\bdesktop\b/.test(s) && /\b(?:next to (?:each|one) other|side[ -]by[ -]side|(?:a|single|one|1) (?:horizontal )?row)\b/.test(s);
    const mobileSwipe = /\b(?:mobile|phone|phones|smartphone)\b/.test(s) && /\bswip(?:e|es|ing|eable|able)\b/.test(s);
    const count = s.match(new RegExp('\\b'+quantity+' (?:\\w+ ){0,3}(?:photos?|photographs?|images?)\\b'));
    const relation = s.match(/\b(?:(immediately|right|directly|just) )?(after|before|below|above) (?:the )?([\w-]+(?: (?:section|banner|strip))?)/);
    const anchor = relation?.[3]?.replace(/ section$/,'');
    const position = relation ? (relation[1] ? 'immediately_' : '') + (['after','below'].includes(relation[2])?'after':'before') : null;
    const items = Array.isArray(baseline?.items) ? [...new Set(baseline.items.filter(x=>typeof x==='string' && x))] : [];
    const controls = s.match(new RegExp('\\b'+quantity+' (?:interactive )?(?:controls?|hotspots?|points?)\\b'));
    const original = /\b(?:all|original|existing|approved|complete|entire|retain|preserve)\b/.test(s);
    add('gallery', {subject:'gallery', count:count ? number(count[1]) : items.length || null,
      original, items, together:/\b(?:gallery|together|group|all|complete|entire)\b/.test(s), position, anchor:anchor || null,
      controls:controls ? number(controls[1]) : /\b(?:controls?|hotspots?|interactive points?)\b/.test(s) ? baseline?.controls ?? 'unknown' : null,
      preserve:['operator','machinery','technical'].filter((k,i)=>[/\b(?:operators?|people|faces?|humans?)\b/,/\b(?:machines?|machinery|equipment)\b/,/\btechnical\b/][i].test(s)),
      ...(desktopRow?{desktopRow:true}:{}), ...(mobileSwipe?{mobileSwipe:true}:{}),
      surfaces:mobileSwipe && !surfaces.includes('mobile')?[...surfaces,'mobile']:surfaces, packageRequired:/\b(?:zip|deploy(?:ed|ment)?|package|theme)\b/.test(s) });
  }
  if (/\b(?:ownership|tco|total cost of owning|cost of ownership)\b/.test(s)) {
    const term=s.match(new RegExp('\\b'+quantity+'[- ]years?\\b'));
    if (term) add('ownership',{years:number(term[1])});
  }
  if (/\bresolution\b/.test(s) && /\b(?:measurement|position|microns?|accuracy|specs?|µm|mm)\b/.test(s)) {
    const numeric=s.match(/\bresolution\s*(?:(?:of|is|at|to)\s*|[:=]\s*)?(\d+(?:\.\d+)?)\s*(mm|[µμu]m|microns?|nm)\b/) ||
      s.match(/\b(\d+(?:\.\d+)?)\s*(mm|[µμu]m|microns?|nm)\s+(?:measurement )?resolution\b/);
    add('resolution',{quantity:'resolution',surfaces,...(numeric?{value:Number(numeric[1]),unit:unit(numeric[2])}:{})});
  }
  if (/\blogos?\b/.test(s) && /\b(?:original|unchanged|approved|supplied|unmodified|provided)\b/.test(s)) {
    const plural=/\blogos\b/.test(s);
    const hashes=baseline?.logoHashes;
    const expected=Array.isArray(hashes) && hashes.every(x=>typeof x==='string' && x.trim()) ? [...new Set(hashes)] : [];
    const amount=s.match(new RegExp('\\b'+quantity+' (?:\\w+ ){0,2}logos\\b'));
    const count=amount?number(amount[1]):/\bboth\b/.test(s)?2:null;
    const placement=/\b(?:in place|position|placement|where they are)\b/.test(s);
    add('artwork',{surfaces,placement,...(plural || hashes ? {approvedItems:expected,count} : {approved:baseline?.logoHash || null})});
  }
  if (/\b(?:direct|non[- ]?stop)[- ](?:flights?|routes?|itinerar\w+|only)\b|\b(?:no|without) (?:connections?|layovers?)\b/.test(s))
    add('flight',{connections:0,nonstop:/\bnon[- ]?stop\b/.test(s)});
  if (/\b(?:shorten|trim|condense|edit|rewrite)\b/.test(s) && /\b(?:contract\w*|agreement|proposal|conditions?|clauses?|obligations?)\b/.test(s))
    add('conditions',{clauses:Array.isArray(baseline?.clauses) ? baseline.clauses : []});
  return result;
}

// Preserve the user's wording separately from interpretations and constraints.
// A recorded reason can explain a trade-off. It never authorizes a replacement.
const bases = new Set(['explicit','observed','inferred','unknown']);
const brief = x => typeof x==='string' && x.trim() && x.length<=300 ? x.trim() : null;

export function preserve(entries, project, scope) {
  const active=new Map(), suggestions=[], history=[];
  if (!project || !scope || !Array.isArray(entries)) return {requirements:[],suggestions,history};
  for (const e of entries) {
    if (e?.project!==project || e.scope!==scope || !e.id || !e.source) continue;
    if (!e.withdrawn && (typeof e.text!=='string' || !e.text.trim())) throw Error('Missing recorded requirement text.');
    // Legacy entries predate basis and came from explicit CLI corrections.
    const basis = e.basis===undefined?'explicit':bases.has(e.basis)?e.basis:'unknown';
    const why=typeof e.text==='string' && e.text.match(/\b(?:because|so that|in order to)\s+(.{1,280})$/i);
    const rationale=brief(e.rationale) || brief(why?.[1]);
    const priority=basis!=='explicit'?'proposed':['preference','optional'].includes(e.priority)?e.priority:'required';
    const provenance={id:e.id,source:e.source,basis,recordedAt:e.recordedAt||null,requestedBy:basis==='explicit'?'user':basis,
      evidence:brief(e.evidence),objective:brief(e.objective),rationale,
      rationaleBasis:!rationale?'unknown':brief(e.rationale)?'recorded':'extracted',
      priority,changeAuthority:'user',flexibility:brief(e.flexibility)};
    if (priority!=='required') {
      suggestions.push({...provenance,statement:e.text});
      continue;
    }
    if (e.withdrawn===true) {
      active.delete(e.id);
      history.push({...provenance,action:'withdraw'});
      continue;
    }
    const derived=deriveRequirements(e.text,e.baseline);
    if (!derived.length) derived.push({id:'manual', text:e.text, check:'Verify this correction against the final deliverable.'});
    const list=e.supersedes===true ? [] : active.get(e.id) || [];
    if (!e.baseline && list.some(x=>clean(x.statement)===clean(e.text) && x.provenance.rationale===rationale &&
        x.provenance.flexibility===provenance.flexibility && x.provenance.objective===provenance.objective)) continue;
    const rules=derived.map(r=>({...r,source:e.source,statement:e.text,provenance}));
    active.set(e.id,[...list,...rules]);
    history.push({...provenance,action:e.supersedes===true?'replace':'add'});
  }
  return {requirements:[...active.values()].flat(),suggestions,history};
}

export function replayRequirements(entries, project, scope) {
  return preserve(entries,project,scope).requirements;
}

function conflicts(requirements) {
  const seen=new Map(), collisions=new Set();
  for (const r of requirements) {
    const fields={gallery:['count','controls','position','anchor'],ownership:['years'],
      payment:['days'],response:['statusCode'],artwork:['approved'],resolution:['unit','value']}[r.id];
    if (!Array.isArray(fields)) continue;
    // Only declarations about the same scoped requirement can conflict here.
    for (const key of fields) {
      if (r[key]==null || r[key]==='unknown' || !r.provenance?.id) continue;
      const id=r.provenance.id+':'+key;
      if (key==='position' && seen.has(id) && seen.get(id).replace('immediately_','')===r[key].replace('immediately_','')) continue;
      if (seen.has(id) && seen.get(id)!==r[key]) collisions.add(key);
      seen.set(id,r[key]);
    }
  }
  return [...collisions];
}

export function verifyRequirements(requirements, observations, { artifact, surfaces, revision, routes=[] }={}) {
  if (!Array.isArray(requirements) || !requirements.length) throw new Error('No recognized requirements to verify.');
  if (!Array.isArray(observations) || !artifact || !revision) throw new Error('Identify the artifact, revision and observations.');
  const checks=[];
  const usable=row=>typeof row?.source==='string' && !!row.source.trim() &&
    (!Object.hasOwn(row,'evidenceKind') || ['supplied','measured'].includes(row.evidenceKind)) &&
    row.stale!==true && row.timedOut!==true && !['failed','blocked','unverified'].includes(row.status);
  for (const r of requirements) {
    if (r.applicable===false && r.excludedBy==='user' && brief(r.reason)) {
      checks.push({id:r.id,status:'not_applicable',state:'not_applicable',issues:[],unknown:[],reason:r.reason});
      continue;
    }
    if (surfaces && !Array.isArray(surfaces)) throw new Error('Specify surfaces as an array.');
    const targets=[...new Set([...(surfaces || []),...(r.surfaces || [])])];
    if (!targets.length) targets.push('delivery');
    for (const surface of targets) {
      const rows=observations.filter(x=>x?.surface===surface && x.artifact===artifact && x.revision===revision);
      const row=rows.length===1 ? rows[0] : null;
      const issues=[],unknown=[];
      const test=(actual,expected,field)=>{
        if (actual==null || expected==null || expected==='unknown') unknown.push(field);
        else if (actual!==expected) issues.push(field);
      };
      if (!usable(row)) unknown.push('unique evidence for requested revision and surface');
      else if (r.id==='gallery') {
        const g=row.gallery;
        if (r.packageRequired) test(row.packageVerified,true,'package');
        if (r.position) {
          const order=row.visibleOrder;
          if (!Array.isArray(order)) unknown.push('visible order');
          else {
            const a=order.indexOf(r.anchor), b=order.indexOf(r.subject);
            const distance=(b-a)*(r.position.endsWith('after')?1:-1);
            test(a>=0 && b>=0 && order.lastIndexOf(r.anchor)===a && order.lastIndexOf(r.subject)===b && (r.position.startsWith('immediately')?distance===1:distance>0),true,'visible order');
          }
        }
        const ids=Array.isArray(g?.items)?g.items:null;
        if (r.count!=null || r.original) test(ids?.length,r.count,'visible count');
        else if (!ids?.length) unknown.push('visible content');
        if (r.together) test(g?.groups,1,'grouping');
        if (r.original) {
          if (!r.items.length || !ids) unknown.push('original assets');
          else test(r.items.length===ids.length && r.items.every(k=>ids.includes(k)),true,'original assets');
        }
        if (surface==='desktop' && r.desktopRow) test(g?.singleRow,true,'desktop photo row');
        if (surface==='mobile' && r.mobileSwipe) {
          const path=g?.swipe;
          const n=r.count??ids?.length;
          if (!path || !Number.isInteger(n) || n<2 || !Array.isArray(path.forward) ||
              !Array.isArray(path.backward) || !ids) unknown.push('mobile swipe');
          else {
            // A hidden slide with a valid image URL must not count as a reachable photo.
            const f=path.forward, b=path.backward;
            test(f.length===n && b.length===n && ids.length===n &&
              new Set(f).size===n && f.every((id,i)=>typeof id==='string' && !!id &&
                ids.includes(id) && b[n-1-i]===id),true,'mobile swipe');
          }
        }
        if (r.controls!=null) test(g?.workingControls,r.controls,'working controls');
        for (const key of r.preserve) test(g?.review?.[key],true,key);
      } else if (r.id==='ownership') {
        test(row.years,r.years,'term'); test(row.includesRecurring,true,'recurring costs');
      } else if (r.id==='resolution') {
        test(row.quantity,r.quantity,'measured quantity');
        if (r.value!=null) {
          test(row.value,r.value,'resolution value');
          test(unit(row.unit),r.unit,'resolution unit');
          if (!brief(row.technicalSource)) unknown.push('technical source');
        }
      } else if (r.id==='artwork') {
        if (r.approvedItems) {
          const approved=r.approvedItems;
          if (approved.length<2 || (r.count!=null && approved.length!==r.count) || !Array.isArray(row.logoHashes))
            unknown.push('approved artwork inventory');
          else test(approved.length===row.logoHashes.length && approved.every(x=>row.logoHashes.includes(x)),true,'approved artwork inventory');
        } else test(row.logoHash,r.approved,'approved artwork');
        if (r.placement) test(row.placementVerified,true,'artwork placement');
      } else if (r.id==='journey') {
        const j=row.journey;
        test(j?.fromNeed,true,'starting knowledge');
        test(j?.matched,true,'appropriate result');
        test(j?.selected,true,'product selection');
        for (const key of r.fields) test(j?.carried?.[key],true,'form '+key);
        if (r.receipt) {
          if (row.simulated || j?.simulated || j?.receipt?.simulated || !usable(j?.receipt)) unknown.push('independent receipt');
          else {
            test(j.receipt.received,true,'recipient confirmation');
            test(j.receipt.matched,true,'received details');
          }
        }
      }
      else if (r.id==='flight') {
        test(row.connections,0,'connections');
        if (r.nonstop) test(row.intermediateStops,0,'intermediate stops');
      } else if (r.id==='conditions') {
        if (!r.clauses.length || !Array.isArray(row.clauses)) unknown.push('clause comparison');
        else for (const key of r.clauses) test(row.clauses.includes(key),true,'clause '+key);
      } else if (r.id==='payment') test(row.paymentDays,r.days,'calendar days');
      else if (r.id==='response') test(row.statusCode,r.statusCode,'response code');
      else if (r.id==='formulas') test(row.formulasPreserved,true,'original formulas');
      else if (r.id==='manual') {
        test(r.source ? row.manual?.[r.source] : undefined,true,'manual review');
      } else unknown.push('unsupported requirement');
      checks.push({id:r.id,surface,status:issues.length?'failed':unknown.length?'unverified':'supported',issues,unknown});
    }
  }
  if (!Array.isArray(routes) || routes.some(path=>typeof path!=='string' || !path.startsWith('/'))) throw Error('Specify routes as local paths.');
  const routeSurfaces=[...new Set(checks.map(c=>c.surface).filter(Boolean))];
  if (routes.length) {
    for (const surface of routeSurfaces) {
      const matches=observations.filter(x=>x?.surface===surface && x.artifact===artifact && x.revision===revision);
      const row=matches.length===1 && usable(matches[0]) ? matches[0] : null;
      const known=Array.isArray(row?.visibleRoutes);
      const missing=known ? routes.filter(path=>!row.visibleRoutes.includes(path)) : [];
      checks.push({id:'routes',surface,status:!known?'unverified':missing.length?'failed':'supported',
        issues:missing.length?['visible links']:[],unknown:known?[]:['visible links'],missing});
    }
  }
  for (const c of checks) c.state=c.status==='supported'?'passed':c.status;
  const applicable=checks.filter(c=>c.state!=='not_applicable');
  const conflictFields=conflicts(requirements.filter(r=>r.applicable!==false || r.excludedBy!=='user' || !brief(r.reason)));
  const complete=!conflictFields.length && applicable.length>0 && applicable.every(x=>x.state==='passed');
  const decision=complete?'accept':conflictFields.length?'escalate':checks.some(x=>x.status==='failed')?'repair':'escalate';
  return {artifact,revision,basis:'supplied observations',decision,conflictFields,complete,checks};
}

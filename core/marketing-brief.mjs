/** A brief is one audience, one task and one outcome. No user data leaves this process. */
const text = v => typeof v === 'string' && !!v.trim();
const fields = {
  audience: 'Who runs into this problem?',
  problem: 'What goes wrong in their own words?',
  alternative: 'How do they solve it today?',
  consequence: 'What does that mistake cost them?',
  claim: 'What single improvement can you show?',
  action: 'What should they do first?',
  outcome: 'What visible event means the task is complete?',
  copy: 'Supply the actual message to test.'
};

export function reviewBrief(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw Error('Expected one marketing brief object.');
  const issues = [];
  const flag = (id, fix) => issues.push({id, fix});
  for (const [key, question] of Object.entries(fields)) if (!text(b[key])) flag(key, question);
  const copy = text(b.copy) ? b.copy : '';
  for (const key of ['claim','action']) {
    if (text(b[key]) && !copy.includes(b[key]))
      flag('copy.'+key, 'Use the exact '+key+' from the draft so reviewers can find it.');
  }
  const p = b.proof ?? {};
  if (!text(p.source) || !text(p.observation)) flag('proof.source','Attach a source and the specific observation it supports.');
  if (!['demo','observed'].includes(p.kind)) flag('proof.kind','Identify a demonstration or an observation.');
  if (p.kind === 'demo' && !/\b(demo|example|simulation|illustration|sample)\b/i.test(copy))
    flag('proof.label','Label the demonstration in the message.');
  if (b.copy !== p.reviewedCopy) flag('proof.revision','The draft changed. Review the new wording and record the exact copy that was checked.');
  if (p.claim !== b.claim || p.outcome !== b.outcome)
    flag('proof.scope','Tie evidence to the exact promise and completion event. Narrow the promise if needed.');
  const path = b.path ?? {};
  if (b.invite && path.firstResult!==b.firstResult) flag('path.firstResult','The promised first result differs from the observed one.');
  if (path.setup !== b.setup || path.action !== b.action || path.result !== b.outcome || path.fresh !== true || !text(path.record))
    flag('path','Try the advertised action from a fresh session and record the actual final result.');
  if (typeof b.invite !== 'boolean') flag('invite','Specify whether the message invites a first use.');
  if (b.invite === true) {
    for (const key of ['setup','firstResult']) if (!text(b[key]) || !copy.includes(b[key]))
      flag('invite.'+key, key==='setup'?'Include the working entry point and any prerequisite.':'Show the first result a new user can recognize.');
  }
  let comparison = null;
  if (b.comparison !== undefined) {
    const {baseline:a, candidate:c, guardrail, window} = b.comparison ?? {};
    const valid = arm => Number.isSafeInteger(arm?.users) && arm.users>0 &&
      ['completed','harmed'].every(k=>Number.isSafeInteger(arm[k]) && arm[k]>=0 && arm[k]<=arm.users);
    if (!text(guardrail) || !text(window) || !valid(a) || !valid(c)) {
      flag('comparison.data','Supply distinct users, completions and harms per arm, a harm definition and a complete window.');
    } else {
      for (const k of ['audience','problem','outcome']) if (a[k]!==b[k] || c[k]!==b[k])
        flag('comparison.'+k,'Use the same '+k+' in both arms and the brief.');
      if (a.window!==window || c.window!==window) flag('comparison.window','Use the same completed window in both arms.');
      if (a.method!==b.alternative || !text(c.method) || a.method===c.method)
        flag('comparison.method','Compare the current alternative with a distinct proposed method.');
      if (p.kind!=='observed') flag('comparison.proof','Keep simulated examples separate from measured outcomes.');
      if (!issues.some(i=>i.id.startsWith('comparison.'))) {
        const delta = k => Number(((c[k]/c.users-a[k]/a.users)*100).toFixed(6));
        comparison={completionPoints:delta('completed'),harmPoints:delta('harmed'),interpretation:'Descriptive only. No causal or statistical conclusion.'};
        if (comparison.harmPoints>0) flag('comparison.harm','Investigate the higher harm rate before scaling.');
        if (comparison.completionPoints<=0) flag('comparison.noGain','Report the tie or loss and revisit the original problem.');
      }
    }
  }
  return {ok:!issues.length, status:issues.length?'REVISE':'REVIEW', issues, comparison,
    next:issues[0]?.fix ?? 'Have a newcomer try it unaided. Verify sources and every additional claim before publication.',
    scope:'Checks supplied relationships only. Does not authenticate evidence, read external links or approve publication.'};
}

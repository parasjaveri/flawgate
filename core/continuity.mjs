// Compare caller-supplied observations. No access to the app, project or storage.
// A supported trace is evidence about one journey, never a delivery certificate.
const complete = ['before', 'openFirst', 'openSecond', 'saveFirst', 'saveSecond', 'restart'];
const recovered = ['before', 'openFirst', 'openSecond', 'saveFirst', 'blocked', 'recover', 'restart'];
const key = s => typeof s === 'string' && !!s.trim() && s.length <= 256;
const record = r => r && key(r.id) && Number.isSafeInteger(r.value);
function sameRows(expected, actual) {
  return expected.size === actual.size && [...expected].every(([id, v]) => actual.get(id) === v);
}
function index(rows) {
  if (!Array.isArray(rows) || rows.length > 10000 || !rows.every(record)) return null;
  const items = new Map(rows.map(r => [r.id, r.value]));
  return items.size === rows.length ? items : null;
}

// Optional extra properties on reported storage rows are evidence too.
// Compare JSON values by type and content, independent of object key order.
// Unsupported precision or nesting must never produce a successful match.
function detailValue(value, depth=0) {
  if (depth > 16) throw RangeError();
  if (value === null || typeof value==='string' || typeof value==='boolean' ||
      Number.isSafeInteger(value)) return value;
  if (Array.isArray(value)) return value.map(x=>detailValue(x,depth+1));
  if (typeof value!=='object' || ![Object.prototype,null].includes(Object.getPrototypeOf(value)))
    throw TypeError();
  return Object.fromEntries(Object.keys(value).sort().map(k=>[k,detailValue(value[k],depth+1)]));
}
function storedDetails(events) {
  const retained=new Map();
  let checked=false;
  for (const {stage,stored,writes=[]} of events) {
    try {
      for (const rows of [...writes,stored]) {
        for (const row of rows) {
          const earlier=retained.get(row.id);
          if (earlier) {
            for (const [key,expected] of earlier) {
              if (!Object.hasOwn(row,key) || JSON.stringify(detailValue(row[key]))!==expected)
                return {changed:stage};
            }
          } else if (rows===stored) {
            const attrs=Object.keys(row).filter(k=>k!=='id' && k!=='value');
            if (attrs.length) checked=true;
            retained.set(row.id,attrs.map(k=>[k,JSON.stringify(detailValue(row[k]))]));
          }
        }
      }
    } catch { return {unsupported:stage}; }
  }
  return {checked};
}

// A missing observation is not evidence of an empty display. Match extra
// text by field and record, even if the list has been rearranged.
function displayedDetails(events) {
  const shown=new Map();
  const clean=s=>s.trim().replace(/\s+/gu,' ');
  let checked=false;
  for (const {stage,visible} of events) {
    for (const row of visible) {
      const earlier=shown.get(row.id);
      if (!earlier) {
        const names=Object.keys(row).filter(k=>k!=='id' && k!=='value' &&
          typeof row[k]==='string' && clean(row[k]));
        shown.set(row.id,names.map(k=>[k,clean(row[k])]));
        continue;
      }
      for (const [key,text] of earlier) {
        if (!Object.hasOwn(row,key) || typeof row[key]!=='string') return {missing:stage};
        if (clean(row[key])!==text) return {changed:stage};
        checked=true;
      }
    }
  }
  return {checked};
}

export function verifyContinuity(trace) {
  const report = (status, stage, reason) => ({
    basis: 'reported observations', status, stage, reason, complete: status === 'preserved',
  });
  const unknown = (step, why) => report('unverified', step, why);
  const events = trace?.events;
  const a = trace?.first, b = trace?.second;
  const removing = a?.remove !== undefined;
  const validFirst = removing ? key(a.remove) && Object.keys(a).length === 1 : record(a);
  if (!validFirst || !record(b) || b.remove !== undefined || a.id === b.id || !Array.isArray(events))
    return unknown('input', 'Supply one addition or removal, a distinct addition and ordered observations.');
  const conflict = events[4]?.stage === 'blocked';
  const sequence = conflict ? recovered : complete;
  if (events.length !== sequence.length || !sequence.every((s,i) => events[i]?.stage === s))
    return unknown('input', 'Missing or unordered observations.');
  const repeated = trace.secondGesture === 'doubleClick';
  if ((Object.hasOwn(trace,'secondGesture') && !repeated) ||
      events.some((e,i)=>Object.hasOwn(e,'pressesOnAdd') && (!repeated || i!==4)))
    return unknown('input', 'Use doubleClick only for the second addition and report presses on that attempt.');
  if (repeated && events[4].pressesOnAdd !== 2)
    return unknown(events[4].stage, 'Could not confirm two presses on the same Add control.');
  const duplicate = rows => repeated && Array.isArray(rows) && rows.length<=10000 &&
    rows.every(record) && rows.filter(r=>r.id===b.id && r.value===b.value).length>1;
  const doubled = stage => report('duplicate', stage, 'The second addition appeared more than once in stored records, even if later repaired.');
  const expected = index(events[0].stored);
  if (!expected?.size || expected.has(b.id) || (removing ? !expected.has(a.remove) : expected.has(a.id)))
    return unknown('before', 'Check prior IDs. Additions need new IDs and removals need an existing ID.');
  let removed = false, staleAtWarning = false;
  const returned = stage => report('reappeared', stage, 'A removed record returned to storage, even if only briefly.');
  const store = events[0].store;
  const origin = events[0].origin;
  const checkTotal = events.some(e => Object.hasOwn(e, 'total'));
  const openings = [events[0], events[1], events[2], events.at(-1)].map(e => e.view);
  if (!openings.every(key) || new Set(openings).size !== openings.length)
    return unknown('input', 'Give the original, both open documents and restart distinct view identities.');
  if (!key(store) || !key(origin) || events[3].view !== events[1].view ||
      events[4].view !== events[2].view || events.at(-1).cold !== true)
    return unknown('input', 'Identify the origin, storage and distinct views, and verify a cold restart.');
  for (const e of events) {
    const stage = e.stage;
    if (['saveFirst','saveSecond','blocked'].includes(stage) && e.reloaded === true)
      return unknown(stage, 'Reloading a view before its write invalidates the two-view test.');
    if (['saveFirst','saveSecond','recover'].includes(stage) && e.writePrevented === true)
      return unknown(stage, 'A blocked write cannot establish that this edit was saved.');
    if (stage === 'recover' && staleAtWarning &&
        (e.view !== events[2].view || e.reloaded === true || !Array.isArray(e.writes) || !e.writes.length))
      return unknown(stage, 'Observe the retry write in the same blocked view before checking the restart.');
    if (e.origin !== origin || e.store !== store)
      return unknown(stage, 'Storage or origin changed without an independently checked mapping.');
    if (['saveSecond','recover','restart'].includes(stage) && duplicate(e.stored)) return doubled(stage);
    const stored = index(e.stored), visible = index(e.visible);
    if (!stored || !visible)
      return unknown(stage, 'Missing, duplicate or invalid row evidence.');
    // Only the selected row may disappear on a removal. Check every
    // other row including equal-value neighbors across intermediate writes.
    if (removing && stage === 'saveFirst') expected.delete(a.remove);
    // Either document may drop an earlier record, then restore the
    // final total. Compare any independent storage events to the prior state.
    if (Object.hasOwn(e, 'writes')) {
      if (!['saveFirst','saveSecond','blocked','recover'].includes(stage) ||
          !Array.isArray(e.writes) || e.writes.length > 100)
        return unknown(stage, 'Unexpected storage event sequence.');
      if (stage === 'blocked' && e.writes.length)
        return unknown(stage, 'A write preceded the reported blocking conflict.');
      for (const snapshot of e.writes) {
        if (['saveSecond','recover'].includes(stage) && duplicate(snapshot)) return doubled(stage);
        const during = index(snapshot);
        if (!during) return unknown(stage, 'Invalid intervening write evidence.');
        if (removing) {
          if (removed && during.has(a.remove)) return returned(stage);
          if (stage === 'saveFirst' && !during.has(a.remove)) removed = true;
        }
        if (!removing && stage !== 'saveFirst' && !during.has(a.id) && during.get(b.id) === b.value)
          return report('overwritten', stage, 'An intervening save replaced the first addition even if it was later restored.');
        for (const [id, value] of expected) {
          if (during.get(id) !== value)
            return report('storage_mismatch', stage, 'An intervening write removed or changed an earlier record.');
        }
      }
      if (stage === 'recover' && !e.writes.length)
        return unknown(stage, 'No recovery write was observed after the warning.');
      if (e.writes.length && !sameRows(index(e.writes.at(-1)), stored))
        return unknown(stage, 'The observed writes and the reported storage snapshot disagree.');
    }
    if (removed && stored.has(a.remove)) return returned(stage);
    if (stage === 'saveFirst') {
      if (removing) removed = true;
      else expected.set(a.id, a.value);
    }
    if (stage === 'saveSecond' || stage === 'recover') expected.set(b.id, b.value);
    if (!sameRows(expected, stored)) {
      if (!removing && stage === 'saveSecond' && !stored.has(a.id) && stored.get(b.id) === b.value)
        return report('overwritten', stage, 'The first addition disappeared from the same store on the second write.');
      return report('storage_mismatch', stage, 'Stored identities or values differ from the expected state.');
    }
    if (stage === 'blocked' && (e.warningVisible !== true || e.writePrevented !== true))
      return unknown(stage, 'A blocking conflict must be visible before any overwrite.');
    // A warning may leave the original list in place until the user retries.
    // Only allow that exact earlier view, with intact current storage above.
    if (!sameRows(expected, visible)) {
      if (stage !== 'blocked' || !sameRows(index(events[2].visible),visible))
        return report('view_mismatch', stage, 'Stored records are intact but the observed view differs.');
      if (!Array.isArray(e.writes) || e.writes.length)
        return unknown(stage, 'A stale display needs an observed interval with no write before the warning.');
      staleAtWarning = true;
    }
    if (checkTotal || Object.hasOwn(e,'total')) {
      if (!Number.isSafeInteger(e.total)) return unknown(stage, 'Missing or invalid observed total.');
      const sum = [...visible.values()].reduce((n,v) => n + BigInt(v), 0n);
      if (sum !== BigInt(e.total)) return report('total_mismatch', stage, 'The observed total differs from the records.');
    }
  }
  const details=storedDetails(events);
  if (details.unsupported)
    return unknown(details.unsupported, 'Extra stored fields require JSON with safe integers and up to 16 levels of nesting.');
  if (details.changed)
    return report('field_mismatch',details.changed,'A supplied field outside the ID and amount changed or disappeared. Check the observations and any intended conversion.');
  const display=displayedDetails(events);
  if (display.missing)
    return unknown(display.missing,'Include each previously reported visible text field. Use an empty string only if the display was observed to be blank.');
  if (display.changed)
    return report('display_mismatch',display.changed,'The reported text beside a record differs. Check whether it moved, changed format or is missing from the screen.');
  const result = conflict
    ? report('recovered', 'restart', 'Preservation required an explicit conflict and recovery.')
    : report('preserved', 'restart', removing
      ? 'The removed row stayed absent. Other records and the new addition match after restart.'
      : 'Prior records and both additions match after restart.');
  // Only describe a sequence once its restart observations have passed.
  if (staleAtWarning) result.reason += ' The warning still showed the original list. The retry refreshed it.';
  if (!checkTotal) result.reason += ' No displayed total was checked.';
  return { ...result, checked:{ edits:[removing ? 'remove' : 'add','add'], displayedTotal:checkTotal,
    ...(display.checked ? {displayedDetails:true} : {}),
    ...(details.checked ? {storedDetails:true} : {}),
    ...(staleAtWarning ? {staleAtWarning:true} : {}),
    ...(repeated ? {secondGesture:'doubleClick'} : {}) } };
}

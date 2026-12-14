// Identify the job before choosing a calculator. The hook receives static text only.
const SELECT = /\b(?:which|what)\s+(?:[\w-]+\s+){0,6}(?:(?:should|can|would)\s+(?:i|we|you)\s+(?:buy|get|choose|pick|recommend)|to\s+(?:buy|get|choose|pick))\b|\b(?:help (?:us|me) (?:choose|pick|buy)|recommend (?:me |us )?(?:an?|the best|some)|(?:i|we) (?:want|need) to (?:buy|choose|pick))\b/i;
const COMPUTE = /\b(?:macbooks?|laptops?|computers?|workstations?|macs?|desktop pcs?)\b/i;
const NO_ASK = /\b(?:no (?:more |follow[- ]?up |clarifying )?questions?|without asking|(?:do not|don't|don’t) ask|just (?:answer|recommend)|make assumptions)\b/i;

export function selection(text, intent, options) {
  if (!SELECT.test(text) || intent.output || intent.followUp && intent.followUp.id !== 'choice' ||
      /\b(?:emergency|injury|medication|diagnosis|symptoms|investments?|stocks?|loan|mortgage|insurance|rewrite|proofread|translate|spelling|fictional)\b/i.test(text)) return;
  // Keep creative requests and ordinary non-purchase advice out of selection.
  if (!/\b(?:buy|purchase|shop|budget|spend|afford|macbook|computer|laptop|camera|headset|phone|appliance|crm|software|printer|bike|washer|dishwasher|machine)\b/i.test(text)) return;
  if (/\b(?:buy|choose|pick) (?:this|that|the following)\b/i.test(text)) return;
  const compute = COMPUTE.test(text);
  const crm = /\bcrm\b/i.test(text);
  const appliance = /\b(?:washing machine|washer|dishwasher|fridge|refrigerator|dryer)\b/i.test(text);
  if (/\b(?:quoted?|seller|listed|price tag|offer)\b/i.test(text) && /\b(?:this|that)\s+(?:macbook|laptop|phone|camera)\b/i.test(text)) return;
  const context = options.userProfile?.decision_context;
  // Only explicit, per-request context. Never infer a workflow from a brand or profession.
  const known = key => typeof context?.[key] === 'string' && Boolean(context[key].trim());
  const budget = /\b(?:budget|spend|limit|under|up to|maximum|ceiling|at most|cap)\b[^.!?\n]{0,22}\d|(?:[$£€₹]|\b(?:usd|inr|gbp|eur|rs)\s*)[\d,.]+\s*(?:max|budget|limit)\b/i.test(text) || known('budget');
  const use = known('workload') || /\b(?:docker|xcode|builds|compil(?:e|ing)|video editing|gaming|browsing|spreadsheets?|local (?:ai|models?)|cloud (?:ai|tools?)|api (?:calls|requests)|photoshop|coding|web development|inference)\b/i.test(text);
  const constraint = known('constraint') || /\b(?:slow|lags?|freezes?|bottleneck|memory pressure|must have|portability|battery life|overheats?|only need|struggl\w*)\b/i.test(text);
  const fitKnown = (crm && /\b(?:migrat\w*|integration|import|sync)\b/i.test(text) && /\b(?:sales|leads?|pipeline|invoices?)\b/i.test(text)) ||
    (appliance && /\d+\s*(?:cm|inches|mm)\b/i.test(text) && /\d+\s*(?:kg|place settings)\b/i.test(text));
  const ask = !fitKnown && !options.assumeAndRun && options.askFirst !== false && !NO_ASK.test(text) &&
    !(use && (constraint || (budget && !compute)));
  const computingQuestion = use ? 'Which part of the workload slows you down?'
    : constraint ? 'Which parts of your workload run locally versus in the cloud?'
    : 'What runs on your computer versus in the cloud, and where is the bottleneck?';
  const topic = compute ? computingQuestion
    : crm ? 'Which sales workflow must work on day one, and what data or integrations must move?'
    : appliance ? 'What space, connections and capacity must it fit?'
    : /\bcamera\b/i.test(text) ? 'What will you photograph most, and how much weight can you carry?'
    : /\bcoffee machine\b/i.test(text) ? 'How many cups do you need at peak times, and who will clean the machine?'
    : 'What is the main use and which constraint would rule out an option?';
  const question = topic + (budget ? '' : ' What is your budget?');
  const guidance = ask
    ? 'Check known constraints first. If a deciding fact is missing, ask only the unanswered part and wait. Otherwise answer directly. Suggested question: ' + question
    : 'Give a conditional recommendation without asking questions. ' + (compute
      ? 'Check the bottleneck first. A faster laptop may not fix cloud latency.'
      : 'Explain the deciding constraint and the cheapest way to test fit.');
  return {stage:'select', ask, question:ask ? question : null, guidance};
}

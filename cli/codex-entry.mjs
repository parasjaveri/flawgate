// Lightweight dispatch for the installed command. Keep the synchronous preSubmit API.
import { pathToFileURL } from 'node:url';

export function isRoutine(raw) {
  if (typeof raw!=='string' || raw.length>110) return false;
  const s=raw.trim();
  // Only short standalone transformations. Compound requests always use the kernel.
  if (/[\r\n;$€£₹]|\b(?:and|then|if|except|must|before|after|without|emergency|urgent|injury|suicide|overdose|bleeding|contract|invoice|quote|money|medical|financial|approve|permission|password|deploy|attached|uploaded|sent|shared|question|lease|only)\b/i.test(s)) return false;
  return /^(?:(?:fix|correct) (?:the )?(?:spelling|typo)|translate|(?:write|compose|give me) (?:a |an )?(?:short |brief )?(?:poem|rhyme|haiku|limerick)|how (?:to|do i) (?:center|align|style) .{1,32} in (?:css|html)|what is [\d.]+ (?:minus|plus|times|[+*/-]) [\d.]+|make (?:this|it) more polite:\s*|what does [a-z]+ stand for|sort [a-z ]+: [\d, ]+|capitalize|lowercase|uppercase)\b[^.!?]*[.?!]?$/i.test(s);
}

export async function dispatch() {
  let output = {};
  try {
    let raw = '';
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) {
      raw += chunk;
      if (raw.length > 256000) throw new Error('oversize');
    }
    const event = JSON.parse(raw);
    if (event?.hook_event_name==='Stop') output=await (await import('./codex-stop.mjs')).onStop(event);
    else if (event?.hook_event_name==='UserPromptSubmit' && !isRoutine(event.prompt))
    {
      output=(await import('./codex-submit.mjs')).preSubmit(event);
      if (event.session_id && event.cwd && event.turn_id) {
        try { output=await (await import('./follow.mjs')).capture(event,output); }
        catch { output.systemMessage='FlawGate could not prepare local verification. Check the result separately.'; }
      }
    }
  } catch {
    // No transcript reads, user text in logs, remote fallback or blocking on malformed input.
  }
  process.stdout.write(JSON.stringify(output));
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) dispatch();

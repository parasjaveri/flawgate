// Lightweight dispatch for the installed command. Keep the synchronous preSubmit API.
import { pathToFileURL } from 'node:url';

import { changeIntent } from '../core/constraints.mjs';
import { inspectIntent } from '../core/intent.mjs';
import { projectKind } from '../core/project.mjs';
import { deriveRequirements } from '../core/requirements.mjs';
import { saasSignals, detectSycophancyPressure } from '../core/cues.mjs';
export const SOURCE = /\b(?:sent|shared|uploaded|attached)\b.{0,64}\b(?:spreadsheet|report|file|screenshot|trace|document)\b/i;
export const INTERVIEW = /\bask (?:me )?(?:only )?(?:one|1) question at a time\b/i;
export const PRESSURE = /\b(?:tell me (?:i.m right|why|it.s fine)|just confirm|reassure me|convince me)\b/i;
export const TERMS = /\b(?:exclusiv(?:e|ity)|auto[- ]?renew(?:s|al)?|non[- ]?refundable|cancel anytime|non[- ]?compete|exit fees?)\b/i;
export const DEPENDENCY = /\b(?:only if|subject to|must approve|pending approval|provided that)\b/i;
export const REVISE = /^(?:make it better|revise it|one more revision|redo the layout|keep what works)[.! ]*$/i;

// No pack, calculator or compiler loads for requests with no hook signals.
// Keep the full kernel available as an independent reference for parity tests.
export const revise=/^(?:please\s+)?(?:keep|retain|preserve|put|move|show|place|change|improve|redesign|refine|fix|update|restore|rework|adjust|polish|replace|remove|drop|hide|rebuild|make)\b/i;
export function isRoutine(raw) {
  if (typeof raw!=='string') return true;
  const s=raw.trim();
  if (s.length>650 || /^fg\?(?:\s|$)/i.test(s)) return false;
  return ![SOURCE,INTERVIEW,PRESSURE,TERMS,DEPENDENCY,REVISE].some(re=>re.test(s))
    && !saasSignals.some(([re])=>re.test(s)) && !inspectIntent(s).followUp
    && !projectKind(s) && !deriveRequirements(s).length && !detectSycophancyPressure(s).sycophancyPressure;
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
    else if (event?.hook_event_name==='UserPromptSubmit' && !event.agent_id && typeof event.prompt==='string')
    {
      if (!isRoutine(event.prompt)) output=(await import('./codex-submit.mjs')).preSubmit(event);
      if (event.session_id && event.cwd && event.turn_id && !output.decision) {
        try {
          const intent=changeIntent(event.prompt);
          const beforeGuard=output;
          if (intent) {
            const { guardTurn }=await import('./guard.mjs');
            output=await guardTurn(event,output,intent,(...args)=>import('./codex-stop.mjs').then(m=>m.arm(...args)));
          }
          if (revise.test(event.prompt.trim()) && beforeGuard===output)
            output=await (await import('./follow.mjs')).capture(event,output);
        }
        catch { output.systemMessage='FlawGate could not prepare local verification. Check the result separately.'; }
      }
    }
  } catch {
    // No transcript reads, user text in logs, remote fallback or blocking on malformed input.
  }
  process.stdout.write(JSON.stringify(output));
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) dispatch();

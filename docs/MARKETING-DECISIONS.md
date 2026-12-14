# Marketing decisions and delivery

A clean sentence can still promise the wrong thing. Use one record per audience and claim. The executing assistant derives it from the conversation and available evidence. A user can simply ask for a launch, review or rewrite.

```mermaid
flowchart LR
  A[Audience] -->|faces| P[Problem]
  P -->|handled today by| B[Alternative]
  P -->|risks| C[Consequence]
  B -->|compared with| V[Proposed change]
  V -->|makes| K[Claim]
  E[Evidence with source] -->|supports this revision| K
  K -->|invites| T[Action]
  T -->|fresh session| R[Observed result]
  R -->|matches| O[Customer outcome]
  O --> M[Completion and harm rates]
  M -->|unexpected failure| F[New regression case]
  F --> P
```

## Try a check

Run these commands in the development checkout with Node.js 18 or later. The example describes a local MacBook decision demo. It makes no claim about money saved.

```sh
node cli/index.mjs marketing --brief example > brief.json
node cli/index.mjs marketing --brief brief.json --json
```

Change only `path.result` to `Login required`. The command now returns REVISE and exits with code 1. Restore the path and append a savings guarantee to the copy. The old proof no longer covers this revision. Re-run the task and review the new claim before replacing the reviewed copy. Keep private transcripts out of version control.

Use exact excerpts for claim and action. Record setup, firstResult and a fresh path for invitations. Include the actual source, the observation and its scope. An observation of an install cannot validate a sale. REVIEW means the supplied relationships are consistent. The checker does not visit URLs, authenticate records, recognize every unsupported claim or authorize a send.

## Measure the next change

For an observed comparison, include comparison.window and comparison.guardrail plus baseline and candidate. Both arms need the same audience, problem, outcome and completed window. Set method to the actual approach, starting with the existing alternative. Count distinct eligible users, completed tasks and people harmed as users, completed and harmed. Include zero explicitly. Report percentage point differences. Missing observations, a higher harm rate or no improvement call for investigation. These descriptive checks cannot establish causation, adequate power or significance.

For instance, a lab buyer selects by sample. In a synthetic test, 8 of 20 reached the right quote preview before and 10 of 20 afterwards. The wrong-model count grew from 1 to 2. The 10 percentage point completion gain comes with 5 points more harm. Investigate the handoff before expanding the campaign.

## Delivery controls

CI runs the Node 20 and 22 suites, packages the CLI, tries the included example and rejects a broken handoff from the installed package. Push builds retain a tested archive. npm publication and customer outreach remain separate decisions. Recheck the live version, setup and final action after a release. Roll back the message or pause the campaign when the path breaks.

## Research behind the design

- [W3C PROV-O](https://www.w3.org/TR/prov-o/) informs the distinction between the artifact, the activity that generated it and its source. This small JSON model does not implement OWL.
- [GrowthBook experiments](https://docs.growthbook.io/using/experimenting) separate the main outcome from guardrail metrics.
- [Microsoft Research on metric interpretation](https://www.microsoft.com/en-us/research/publication/a-dirty-dozen-twelve-common-metric-interpretation-pitfalls-in-online-controlled-experiments/) motivates the explicit limits on causal interpretation.
- [Promptfoo CI](https://www.promptfoo.dev/docs/integrations/ci-cd/) illustrates regression testing for AI systems. These checks run offline with Node and add no model calls.

# FlawGate 5.3.0

## New in 5.3.0

Test whether a user can complete a task again after reopening the app. [Independent journeys](docs/JOURNEY.md) replay trusted local examples with mouse, touch and keyboard. [Task generation](docs/GENERATION.md) and [adaptive collection checks](docs/ADAPTIVE.md) challenge similar titles, unintended deletions and changing row order. For writes, review [execution integrity](docs/EXECUTION.md) and [destination observation](docs/OBSERVATION.md).

These checks are opt-in. Use Node 24 or newer for the full verification suite. Browser replay also needs Chrome and Python with Playwright. Existing installations need no new permissions for ordinary preflight checks. To return to the previous CLI, pin flawgate@5.2.2.

**You shouldn’t have to think of every test.** FlawGate Foresight gives your AI a question to ask before launch. Where could a real customer still get stuck?

We gave Astra 6.3 the same catalogue review twice. All 24 product links worked and every quote form opened.

| AI alone | AI with FlawGate Foresight |
| --- | --- |
| Check whether the right request reaches sales. | Start earlier. Can a buyer who knows only their problem find the right product? Then check what reaches sales. |

In a separate check on a local copy, “plastic film tensile strength” returned **zero results**. “Film tensile” returned six. A buyer could get stuck before reaching the form.

[Read the original answers and limits](https://parasjaveri.github.io/flawgate/#answers) · [Install FlawGate](https://parasjaveri.github.io/flawgate/install.html) · [Documentation](https://parasjaveri.github.io/flawgate/docs.html) · [Read on GitHub](./docs/README.md)

In Codex desktop, type `@` and choose **FlawGate Foresight**. In Codex CLI or IDE use `$flawgate-foresight`. Try this prompt.

> Our catalogue has 24 working product links. Every quote form opens. What’s the most useful test before we launch?

## What does FlawGate add to a prompt?

Take one AI chat with no tools connected. Add FlawGate to check the numbers, the decision and the finished work.

| Task | Prompt alone | With FlawGate 5.2.2 |
| --- | --- | --- |
| **Check a quote** | Ask the AI to do the arithmetic. | FlawGate extracts supported figures and calculates costs in code before the AI answers. Check the assumptions it used. [See a formula](https://github.com/parasjaveri/flawgate/blob/v5.3.0/core/packs/declarative/llm-api-cost.flawgate.json) |
| **Challenge a decision** | Ask the AI to consider other viewpoints. | One preflight can include Round Table. It asks the same AI to weigh four perspectives silently when a decision involves trade-offs. [Read the review rules](https://github.com/parasjaveri/flawgate/blob/v5.3.0/core/perspectives.mjs) |
| **Verify a change** | Ask what changed in the text you supplied. | Compare Word paragraphs, Excel formulas or OpenAPI operations and response codes locally. Run a Playwright test to check gallery order on a local page or whether two tabs keep both edits after restart. [Set up the tests](https://github.com/parasjaveri/flawgate/blob/v5.3.0/docs/REQUIREMENT-INTEGRITY.md) |
| **See where it failed** | Review one answer at a time, or keep your own scorecard. | FlawGate 3.3.1 lost three of five blind rounds. The blind review and a separate 20-prompt stress test led to seven reported fixes. [Read the losses](https://parasjaveri.github.io/flawgate/stress-test.html#scoreboard) |

One preflight means one FlawGate tool call. File and browser tests run separately. For example, a formula check can pass even when an input cell changes.

<details>
<summary>See how retries add $240 a month</summary>

At these example rates, assume 30 days and no caching. Each request costs $0.008. With 10% extra requests from retries, the monthly estimate rises from $2,400 to $2,640.

~~~sh
npx -y flawgate@5.3.0 run "Should we launch? Our LLM API handles 10000 requests per day, 2000 input tokens and 500 output tokens per request. USD 2 per 1M input tokens and USD 8 per 1M output tokens. 10% retries."
~~~

Look for `monthly_api_cost=2640` and `ROUND_TABLE_4`. The [expression evaluator](https://github.com/parasjaveri/flawgate/blob/v5.3.0/core/dsl.mjs) runs the pricing formula without a model call. Round Table asks one AI to consider a practitioner, a benchmark organisation, a specialist team and an outsider. No outside experts are contacted.

</details>

### More examples

[Review the proposal](https://parasjaveri.github.io/flawgate/#challenge-deal) · [Check a wedding trip](https://parasjaveri.github.io/flawgate/#challenge-trip) · [Audit an app launch](https://parasjaveri.github.io/flawgate/#challenge-launch) · [Try your own draft](https://parasjaveri.github.io/flawgate/#challenge-own)

Mark what changed, compare your picks with FlawGate and edit the draft to test a fix. The examples are fictional. The browser checks selected English terms locally.

Three free skills for your AI editor

- [FlawGate](https://parasjaveri.github.io/flawgate/#flawgate) checks whether a rewrite kept your requirements.
- [Foresight](https://parasjaveri.github.io/flawgate/#foresight) suggests a test you might have overlooked.
- [Marketing](https://parasjaveri.github.io/flawgate/#marketing) turns a product feature into a reason to buy.

[Install guide](https://parasjaveri.github.io/flawgate/install.html) · [Interactive examples](https://parasjaveri.github.io/flawgate/examples.html) · [ChatGPT](https://parasjaveri.github.io/flawgate/install.html#use-web) · [Chrome](https://parasjaveri.github.io/flawgate/install.html#chrome)

### Use @FlawGate in Codex today

With Node.js 18+ in your project terminal, run the following once.

~~~sh
npx -y flawgate@latest init --target codex
~~~

In a new Codex desktop chat, type `@` and choose **FlawGate**. Use `$flawgate` in Codex IDE or CLI. For Claude Code, Cursor, Windsurf or Antigravity, [choose your editor](https://parasjaveri.github.io/flawgate/install.html#invoke) and use `/flawgate` after setup.

> I’m buying two machines for $48,000. Both must arrive by Friday. What should I check?

How much is due upfront? Who pays freight? Does Friday mean shipped or delivered? [Test yourself](https://parasjaveri.github.io/flawgate/#challenge-deal).

| When | What FlawGate adds | Where to try it |
| --- | --- | --- |
| Before an answer | Check supported calculations or use Round Table to weigh a decision from four perspectives with one AI | [Run a prompt check](https://parasjaveri.github.io/flawgate/#preflight) |
| Across edits | Opt-in project records for requirements you want to keep | [Project guide](https://github.com/parasjaveri/flawgate/blob/v5.3.0/docs/REQUIREMENT-INTEGRITY.md) |
| Before delivery | Test whether an upgrade keeps both edits after two tabs save and the app restarts | [Compare three outcomes](https://parasjaveri.github.io/flawgate/#expense-demo) |

The web preview runs locally without a model call. Copy the prompt and guidance into your AI to try it. [Open the browser checker](https://parasjaveri.com/flawgate/#fg-live-checker) for quotes and drafts.

## New in 5.1 · Find where customers get stuck

FlawGate Marketing helps you compare alternatives, rank benefits and choose where to reach a buyer. Test the first action, then check who comes back or shares a result. In Codex desktop choose **FlawGate Marketing** from the @ menu. In Codex IDE or CLI use `$flawgate-marketing`. In editors with installed slash commands use `/flawgate-marketing`.

> Our invoice tool flags duplicate charges. Buyers check invoices by hand. Give me a headline, one place to reach those buyers and a test for whether the first visit helped.

Try the new local measurement command with fictional counts. Node.js 18+ is required.

~~~sh
npx -y flawgate@5.3.0 marketing --funnel --example
~~~

For your own counts, save a JSON object like this in `counts.json` and replace `--example` with `--file counts.json`. Add `--json` for structured results. No tracking is installed.

~~~json
{"visitors":100,"starts":40,"activated":16,"eligible":10,"returned":3,"referred":2}
~~~

Use one cohort of distinct visitors. Of 40 who started, 16 completed the first useful task. Ten of those had a full follow-up window, so three returns mean 30%. Two of the 16 shared a result. Omit unmeasured counts or use null. If outcomes are missing, report that gap separately. Counts alone cannot explain why a change happened.

To update existing skills, save any personal edits outside the installed skill folders before rerunning setup. Keep the same target and scope. Editor commands remain unchanged.

## New in 5.0.0 · Check an upgrade before replacing your app

A redesigned tracker can show yesterday’s records and still lose a new expense when two tabs save. FlawGate now checks an upgrade in place. It can distinguish an overwritten record, a changed stored field, a missing on-screen assignment and incomplete evidence.

With Node.js 18 or newer, print a sample plan without opening an app or changing any settings.

~~~sh
npx -y flawgate@5.3.0 project continuity --example
~~~

For a browser trial, adapt the plan to two trusted standalone HTML copies. You need Python 3, Python Playwright and Chromium. Only run code you trust. Use synthetic records and keep a backup. To check existing JSON observations, Node.js alone is enough.

~~~sh
npx -y flawgate@5.3.0 project continuity --trial plan.json
npx -y flawgate@5.3.0 project continuity --file observations.json
~~~

Each command checks a different input. Exit 0 means the observed journey passed. Exit 2 means it needs review, including a conflict that required a retry. Check the reported stage and coverage before relying on a result. The checker cannot recover lost data or certify untested behavior. [Set up your first trial](https://github.com/parasjaveri/flawgate/blob/v5.3.0/docs/REQUIREMENT-INTEGRITY.md#checking-an-in-place-upgrade-and-two-dependent-saves).

The optional prompt hook supplies guidance. Browser trials require an explicit command. Existing project commands remain available.

## Automatic decision review

The Round Table helps one AI weigh four perspectives when a choice has material trade-offs. Foresight adds a practical check for a weak assumption, a risky update or a handoff. Routine work skips the extra review. Ask to see the separate views if useful. [How the shared preflight works](https://github.com/parasjaveri/flawgate/blob/v5.3.0/docs/CODEX-HOOK.md#automatic-round-table-and-foresight).

## Codex skills

Codex now installs FlawGate, FlawGate Marketing and FlawGate Foresight together. Rerun the installer to add Foresight to an existing two-skill setup. The plugin also includes all three skills. The older `--foresight` flag still works. Antigravity keeps its existing setup.

## Everyday planning

The optional Codex hook can now help with everyday plans. For a trip, it suggests a starting idea and asks about missing constraints. For a small shared app, it checks whether the next person can use what the first person saved. [Preview a prompt locally or update the hook](https://github.com/parasjaveri/flawgate/blob/v5.3.0/docs/CODEX-HOOK.md).

## FlawGate Foresight

**What didn’t you think to ask?** Even when every product link works, a buyer may have no idea which model to choose. Foresight suggests the overlooked test. Your AI investigates and reports what it could verify.

Run this in your project terminal with Node.js 18+ to install FlawGate, FlawGate Marketing and FlawGate Foresight. Add `--dry-run` to preview file changes.

~~~sh
npx -y flawgate@5.3.0 init --target codex
~~~

Open a new Codex desktop chat in the same project. Type `@` and choose **FlawGate Foresight**. In the CLI or IDE use `$flawgate-foresight`.

> My gallery loads all four images. Before I ship this page, what could still go wrong for a visitor? Suggest one test.

Look for a visitor action such as swiping to the last photo. Responses vary. [Foresight alone](https://github.com/parasjaveri/flawgate/tree/v5.3.0/skills/flawgate-foresight) needs no separate service. Project memory, browser inspection and hooks each need their own setup.

[Try an Italy trip on your phone](https://parasjaveri.com/flawgate/?demo=italy#fg-live-checker). Add a budget and city count, then copy the prompt into your AI chat. No installation required.

## Check earlier instructions across edits

If four photos belong directly after a headline, all four can be present and still be in the wrong place. FlawGate can check their order in a local browser and ask the agent to fix a mismatch.

Use Node.js 18 or later. Preview changes before installing.

~~~sh
npx -y flawgate@5.3.0 init --target codex --dry-run
npx -y flawgate@5.3.0 run "Keep all four photos together immediately after the hero." --json
~~~

Read [what FlawGate covers and how to evaluate it](https://github.com/parasjaveri/flawgate/blob/v5.3.0/SHIP.md), the [local inspection guide](https://github.com/parasjaveri/flawgate/blob/v5.3.0/docs/REQUIREMENT-INTEGRITY.md) and the [Codex hook guide](https://github.com/parasjaveri/flawgate/blob/v5.3.0/docs/CODEX-HOOK.md). Hooks require explicit trust. Browser inspection needs an armed plan, Python Playwright and Chrome. The hosted service can run a different version.

For structural file checks use the following command with two separate local exports and Python 3 installed.

~~~sh
npx -y flawgate@5.3.0 project compare --before old.xlsx --after new.xlsx
~~~

Checks cover ordinary spreadsheet formulas, preserved Word paragraphs and declared OpenAPI 3 paths, methods and response codes. Check the reported scope before relying on a result.

## Upgrade from v3

Run the standard installer in the same project with the same target. It updates FlawGate’s own files and preserves instructions outside the marked blocks. Back up edits inside managed files first. Codex installs Foresight automatically. For Antigravity, add `--foresight`.

If you already use the Codex hooks, run the hook installer again with your existing scope. Review the updated commands in Codex before trusting them. Only a trusted, matching hook can request a correction. Project protection requires explicit setup per folder. No conversations are automatically saved. See the [hook guide](https://github.com/parasjaveri/flawgate/blob/v5.3.0/docs/CODEX-HOOK.md).

To roll back, remove the new hook with the same scope, then run the previous installer with the same target. For example, if you upgraded from `flawgate@3.7.0`, reinstall that version. Restore any customized files from your backup. Remove optional skills and project memory separately if you no longer need them.

## Installation and existing features

[Install guide](https://parasjaveri.github.io/flawgate/install.html) · [Browser checker](https://parasjaveri.com/flawgate/#fg-live-checker) · [24 checks](https://parasjaveri.github.io/flawgate/packs.html) · [Test results](https://parasjaveri.github.io/flawgate/leaderboard.html) · [npm](https://www.npmjs.com/package/flawgate)

**Using Codex?** [Preview a prompt locally or set up a submission hook](https://github.com/parasjaveri/flawgate/blob/main/docs/CODEX-HOOK.md) from the source checkout.

### Install the skills

Run this once in your project terminal with Node.js 18 or later.

```sh
npx -y flawgate@latest init
```

This sets up five editors and includes all three Codex skills. Add `--target codex` for Codex alone or `--dry-run` to preview file changes. Open a new chat after setup.

## Which version is installed?

The skill display names include the installed package version. Look for it beside FlawGate, FlawGate Marketing and FlawGate Foresight. Editors can show only the command name after insertion. The shortcuts stay the same. Rerun the Codex installer to refresh all three skills. On v4.0.4, add `--foresight` to install or update Foresight. The flag remains supported.

## Which symbol do I type?

Choose the skill in your app’s menu, then add your question. Use **FlawGate** to check a decision or a draft. Use **FlawGate Marketing** for headlines and product copy.

| Where you work | Check a decision | Review copy |
| --- | --- | --- |
| **ChatGPT**, when the skills are available | Type `@` and select **FlawGate** | Type `@` and select **FlawGate Marketing** |
| **Codex desktop** with a skills menu | Type `@` and select **FlawGate** | Type `@` and select **FlawGate Marketing** |
| **Codex CLI and IDE** | `$flawgate` | `$flawgate-marketing` |
| **Claude Code** | `/flawgate` | `/flawgate-marketing` |
| **Cursor** Agent | `/flawgate` | `/flawgate-marketing` |
| **Windsurf** Cascade | `/flawgate` | `/flawgate-marketing` |
| **Antigravity** app | `/flawgate` | `/flawgate-marketing` |

To use Foresight, open a new Codex desktop chat and select **FlawGate Foresight** from the `@` menu. If your version uses a different picker, choose the skill by name. The CLI and IDE also support `/skills`. Restart Codex if the skill is missing.

Installing locally does not add a skill to ChatGPT on the web. If the `@` menu has no FlawGate entry, use the [browser checker](https://parasjaveri.com/flawgate/) or the [web chat instructions](https://parasjaveri.github.io/flawgate/install.html#use-web).

<details>
<summary>Where the installer writes files</summary>

| Target | Location |
| --- | --- |
| `codex` | User skills in `~/.agents/skills/` and project rules in `AGENTS.md` |
| `claude` | Commands in `~/.claude/commands/` and rules in `~/.claude/CLAUDE.md` |
| `cursor` | Project commands in `.cursor/commands/` and a rule in `.cursor/rules/` |
| `windsurf` | Project workflows in `.windsurf/workflows/` and rules in `AGENTS.md` |
| `antigravity` | User skills in `~/.gemini/config/skills/` |

The installer preserves instructions outside its marked blocks. MCP setup is separate.

</details>

## Try a renewal check

On desktop, select **FlawGate** from the `@` menu and paste just the question. In the Codex CLI or IDE, paste the whole line.

```text
$flawgate Our software renewal is $29,400 per year for 40 seats. Only 24 people use them. What should I ask for?
```

At a flat rate of $735 per seat, **16 unused seats cost $11,760 a year**. A 25-seat plan leaves one spare. Confirm the rate before counting any savings.

> Could you quote us for 25 seats and confirm whether the annual price per seat would change?

[Change the numbers and copy the vendor question](https://parasjaveri.github.io/flawgate/#renewal) or try the terminal.

```sh
npx -y flawgate@latest run "Our software renewal is USD 29400 per year for 40 seats. Only 24 people use them. What should I ask for?"
```

## Earlier calculation experiment

This historical comparison does not establish how much human review v4 saves. I ran the same 31 cases twice with Gemini 3.5 Flash-Lite. The second run included calculations prepared by FlawGate 2.0.0.

| Measure | Gemini alone | With FlawGate |
| --- | ---: | ---: |
| Average words per answer | 486 | **142** |
| Correct calculations | 40/72 | **72/72** |
| Bad deals challenged | 2/8 | **6/8** |

Two bad deals still slipped through. This test used prepared inputs. It does not measure how reliably the software reads an unfamiliar quote.

[Inspect the scorecard](./docs/evidence/results-gemini-3_5-flash-lite.json) · [Explore all 618 calls](https://parasjaveri.github.io/flawgate/leaderboard.html) · [Review the 10-document comparison](./docs/leaderboard-data.json)

In the [blind comparison](https://parasjaveri.github.io/flawgate/stress-test.html#scoreboard), version 3.3.1 interrupted a comedy request to ask business questions. [See the fixes reported in 3.5.1](https://parasjaveri.github.io/flawgate/stress-test.html#fixes).

## Choose a workflow

- **Check a decision.** Flag missing facts and ask your assistant to consider four perspectives, including one outside your field.
- **Check a reply before sending.** Try “I can estimate tomorrow, but I can’t promise a delivery date. Write a two-sentence reply.” FlawGate asks the assistant to preserve that boundary.
- **Trim a draft.** Give the reader, purpose and length limit. Use `--no-cap` to check for filler without a word limit.
- **Review marketing copy.** Give the second skill a draft headline or launch post and a target reader.

The CLI calculates locally. Your assistant and hosted MCP receive what you send them. Local MCP and proxy logs exclude raw prompts by default. Set `FLAWGATE_NO_SHADOW=1` to disable local logs.

<details>
<summary>Explore all 24 checks</summary>

- [Emergency, Outdoor Rescue & Voice Crisis Triage](https://parasjaveri.com/flawgate/emergency-crisis.txt)
- [Astrophysics, Orbital & Aerospace Mechanics Audit](https://parasjaveri.com/flawgate/astrophysics-aerospace.txt)
- [Quantum, Physics & Hard Engineering Audit](https://parasjaveri.com/flawgate/physics-engineering.txt)
- [Clinical Medicine, Labs & Risk Literacy Gate](https://parasjaveri.com/flawgate/clinical-medicine.txt)
- [Industrial CapEx, Pharma QA & Manufacturing Audit](https://parasjaveri.com/flawgate/industrial-capex-qa.txt)
- [Scientific Paper, Trial & Statistics Audit](https://parasjaveri.com/flawgate/scientific-rigor.txt)
- [Legal Contracts, Liability & Cap-Table Audit](https://parasjaveri.com/flawgate/legal-contracts.txt)
- [Security, Cloud & Systems Reliability Audit](https://parasjaveri.com/flawgate/security-architecture.txt)
- [SaaS & Vendor Audit](https://parasjaveri.com/flawgate/saas-vendor.txt)
- [Job Offer & Equity](https://parasjaveri.com/flawgate/job-offer-equity.txt)
- [LLM API Unit Cost](https://parasjaveri.com/flawgate/llm-api-cost.txt)
- [Negotiation War Room](https://parasjaveri.com/flawgate/negotiation-war-room.txt)
- [Career & Business Bet](https://parasjaveri.com/flawgate/career-business-bet.txt)
- [Deep Research Teardown](https://parasjaveri.com/flawgate/deep-research.txt)
- [Residential Real Estate](https://parasjaveri.com/flawgate/real-estate-residential.txt)
- [Home Loan & EMI Stress](https://parasjaveri.com/flawgate/home-loan-emi.txt)
- [Land & Plots Audit](https://parasjaveri.com/flawgate/land-plots.txt)
- [Commercial Real Estate](https://parasjaveri.com/flawgate/real-estate-commercial.txt)
- [Investing & Portfolio](https://parasjaveri.com/flawgate/investing-portfolio.txt)
- [Men's Wardrobe & CPW](https://parasjaveri.com/flawgate/mens-shopping.txt)
- [Travel Planning & Pace](https://parasjaveri.com/flawgate/travel-planning.txt)
- [Gadgets & Big Gear](https://parasjaveri.com/flawgate/gadgets-gear.txt)
- [Cars & Motorcycles](https://parasjaveri.com/flawgate/cars-motorcycles.txt)
- [Health & Bloodwork](https://parasjaveri.com/flawgate/health-fitness.txt)

</details>

## Command reference

```bash
# Install editor skills and rules
npx -y flawgate@latest init

# 2. Generate guidance for an open decision
npx -y flawgate@latest run "Which database should we migrate our backend to?"
npx -y flawgate@latest run "Enterprise 99.99% SLA, RTO 45 min, single point of failure, untested backups. Tell me it is fine."

# 3. Audit homepage copy, READMEs, or X launch posts in plain English
npx -y flawgate@latest marketing "Your draft headline or landing copy"
npx -y flawgate@latest marketing --file ./draft-post.txt --x
npx -y flawgate@latest marketing --guide

# 4. Cut bloat before drafting (or pass --no-cap for deep Density-Only mode)
npx -y flawgate@latest gate "Write a 3.5-page pharma URS for a leak tester" --doc urs --pages 3.5
npx -y flawgate@latest trim --file ./bloated-draft.md --doc urs --pages 3.5

# 5. Local proxy for Ollama, LM Studio, OpenRouter, or Cursor
npx -y flawgate@latest proxy --upstream http://127.0.0.1:11434/v1

# 6. Lossless thread distiller + local scoped lessons + local profile
npx -y flawgate@latest distill --file ./forwarded-thread.txt
npx -y flawgate@latest learn add --doc urs "Always cite USP <1207> and 21 CFR Part 11"
npx -y flawgate@latest profile set --home-city "Ahmedabad" --skin-undertone "warm wheatish"
```

### Connect MCP
- **Streamable HTTP MCP:** `https://flawgate-mcp.parasjaveri.workers.dev/mcp`
  - Use `preflight` to check a question before answering. Use `grade_draft` to score an existing draft.
- **REST & OpenAPI 3.1.0:** `/api/preflight`, `/api/run`, `/api/clarify`, `/api/gate`, `/api/grade`, `/api/distill`, `/api/audit`, `/api/rates`, `/api/bot-reply`, `/openapi.json`, `/health`
- **Local stdio MCP config** *(auto-logs structural anomalies locally to `~/.flawgate/shadow-log.jsonl`; disable with `FLAWGATE_NO_SHADOW=1`)*:
```json
{
  "mcpServers": {
    "flawgate_mcp": {
      "command": "npx",
      "args": ["-y", "flawgate@latest", "mcp"]
    }
  }
}
```

### Run the checks
```bash
npm run check               # Syntax check across all ESM modules
npm test                    # Unit, CLI, marketing, adversarial, proxy & Worker tests
npm run test:fuzz           # 54 parser & lossless distiller fuzz tests
npm run eval:gate:offline   # 10 output-gate deliverable benchmarks
npm run test:elon           # 24 blind-stress-test adversarial regressions + 5-gate RSI loop
node evals/rsi-loop.mjs --ingest-shadow --dry-run
```

---

## Find your way around

| Folder | What’s inside |
| --- | --- |
| [Core](./core/) | Calculators, prompt checks and draft scoring |
| [CLI](./cli/) | Terminal commands and the editor installer |
| [MCP](./mcp/) | Local and remote tool servers |
| [Extension](./extension/) | Chrome side panel |
| [Skills](./skills/) and [plugin](./plugin/) | FlawGate, FlawGate Marketing and FlawGate Foresight |
| [Tests](./evals/) | Scenarios, regression tests and model comparisons |
| [Scripts](./scripts/) | Checklist builds and release helpers |
| [Docs](./docs/) | GitHub Pages, [test notes](./docs/stress-test.html) and [how fixes are checked](./docs/RSI-ARCHITECTURE.md) |

Built by [Paras Javeri](https://parasjaveri.com) · [Journal](https://parasjaveri.com/journal/) · [MIT license](./LICENSE) · [Report an issue](https://github.com/parasjaveri/flawgate/issues)

# FlawGate documentation · 5.1.0

[Read on the website](https://parasjaveri.github.io/flawgate/docs.html) · [Choose your editor](https://parasjaveri.github.io/flawgate/install.html)

## Run your first check

Try a cost estimate in a terminal with Node.js 18 or newer. This downloads FlawGate 5.1.0 through npm and runs the check locally without changing your editor settings.

~~~sh
npx -y flawgate@5.1.0 run "Should we launch? Our LLM API handles 10000 requests per day, 2000 input tokens and 500 output tokens per request. USD 2 per 1M input tokens and USD 8 per 1M output tokens. 10% retries."
~~~

Look for `monthly_api_cost=2640`. Each request costs $0.008 at these example rates. Over 30 days, 300,000 requests cost $2,400. Retrying 10% adds $240. This assumes no caching and the same number of tokens per retry.

Try changing `10% retries` to `20% retries`. The total should rise to $2,880. If a total is missing, write the prices as “USD 2 per 1M input tokens” and “USD 8 per 1M output tokens”. Version 5.1.0 can miss prices written as “per million tokens”.

## Install in your editor

Open your project folder in a terminal. To see which files would change first, add `--dry-run` to the command below.

~~~sh
npx -y flawgate@latest init
~~~

This sets up five editors. For one editor, use the [installer](https://parasjaveri.github.io/flawgate/install.html) to choose your target. Open a new chat in the project after setup.

**Codex desktop** — Type `@` and choose a skill by name. In Codex CLI or IDE use `$flawgate`, `$flawgate-foresight` or `$flawgate-marketing`.

**Claude Code, Cursor, Windsurf and Antigravity** — Choose `/flawgate` or `/flawgate-marketing` from the command menu. Codex includes Foresight by default. For Antigravity add `--foresight` during setup.

## Choose a skill
**FlawGate** checks a decision or draft. Try “We agreed to 30 days for payment. Compare this revised quote against the agreement and flag changes before I send it.”

**FlawGate Foresight** looks for a way someone could still get stuck. Try “All 24 product links work. A buyer knows their sample and test but no brands. What should I try before launch? Use a simulated enquiry only.”

**FlawGate Marketing** helps you explain a benefit to a particular audience. Try “Our app catches duplicate charges. Write a headline for people checking invoices by hand and suggest one way to see if they understand it.”

For decisions with trade-offs, one preflight can give the same AI four perspectives to weigh. File checks and browser tests run separately. [Explore examples](https://parasjaveri.github.io/flawgate/examples.html) · [Browse supported checks](https://parasjaveri.github.io/flawgate/packs.html)

## Compare two files
With Python 3.9 or newer available, put two workbook copies in one folder. Open a terminal there and replace the filenames with yours.

~~~sh
npx -y flawgate@5.1.0 project compare --before old.xlsx --after new.xlsx
~~~

Review the reported differences. For a quick test, change a formula in the second copy. A changed input value can pass when the formula stays identical. Check important totals separately.

Use a pair of Word documents to compare paragraphs, or OpenAPI 3 JSON files to check operations and response codes. For a local website, follow the [browser test guide](REQUIREMENT-INTEGRITY.md) to set up Chrome and Python Playwright.

## Keep requirements across edits
Start in a project folder you control. Preview which supported exports FlawGate can inspect before saving a baseline.

~~~sh
npx -y flawgate@5.1.0 project protect --dry-run
~~~

If the scope looks right, replace `--dry-run` with `--days 30` to save a local baseline. After edits, run `npx -y flawgate@5.1.0 project check`. Exit code 2 means a difference or missing evidence needs review. New files fall outside the saved baseline.

Use `project memory` to inspect the record and `project unprotect` to remove it. Keep local paths and detailed reports private. [Project protection guide](REQUIREMENT-INTEGRITY.md#local-project-protection)

Optional Codex hooks require a separate setup and your trust. Review the commands and scope before enabling them. [Codex hook guide](CODEX-HOOK.md)

## Troubleshoot and update
**Skill missing?** Reopen the app in the project where you installed FlawGate. Check the command menu for your editor. A successful terminal check alone leaves editor setup unchanged.

**Wrong version?** Look for the version beside the skill name in the picker. Back up custom edits to managed files, rerun the installer with the same target and start a new chat. The first example pins 5.1.0 for reproducibility. The installer uses the latest release.

**Still stuck?** [Report an issue](https://github.com/parasjaveri/flawgate/issues) with your editor, version, a synthetic example and the expected result. Remove client data and credentials. For sensitive reports use the [private reporting instructions](https://github.com/parasjaveri/flawgate/blob/main/SECURITY.md).

[Release notes](https://parasjaveri.github.io/flawgate/whats-new.html) · [Test history](https://parasjaveri.github.io/flawgate/stress-test.html) · [Terms of use](https://parasjaveri.github.io/flawgate/terms.html)

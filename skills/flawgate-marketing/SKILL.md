---
name: flawgate-marketing
description: |
  FlawGate Plain-English Marketing, Positioning & Copy Gate (by Paras Javeri).
  Use BEFORE writing or editing ANY homepage hero, GitHub README, GitHub About description, OG social card, X/LinkedIn launch post, product page, or pitch deck so you nail human, high-converting positioning on the FIRST draft instead of burning 30 back-and-forth turns on buzzword copy.
  Enforces the Plain-English 4-Second Test (Elon Musk, Mark Cuban, Tim Ferriss, Simon Sinek, Mitchell Hashimoto) + 6 Cinema Framing Laws (Mad Men, Air, The Founder, Thank You for Smoking, The Social Network).
---

# FlawGate Marketing & Positioning Skill

Stop burning hours rewriting buzzword copy. Run this checklist **before** drafting any hero, README, social card, GitHub About blurb, or X post.

## Existing sites: preserve the buyer's path

Before changing a page, inspect the previous version and earlier user corrections. Identify what a buyer must recognize, trust and do. Record the evidence that already serves each need. Ask what the new first screen might wrongly imply. When the hero makes a claim, put the strongest relevant proof near it. Do not assume a logo strip proves a real installation.

Carry the full requirement across revisions: **which content, how much, where, relative to what, on which screens and in which deliverable**. Preserve explicit order and grouping until the user changes them. “Immediately after” means the next visible block, with no intervening navigation, ticker or other section. Do not silently weaken it to “somewhere near the top”. A single example does not replace an existing gallery. Never count assets merely present in the source as visible evidence.

For example, if an equipment supplier wants installation photos directly after its hero, keep the complete installation group there, with genuine operators and machines visible. Put other requested proof after it. This is a project example, not a universal layout.

After each edit, recheck the previous constraints as well as the new one. Inspect the rendered transition between sections on phone and desktop, including crops, loaded media, reading order and the first click. Check the actual delivery artifact. Fix failures before handoff. If rendering or deployment is unavailable, name the unverified step instead of assigning a high score.

---

## 1. The Banned Inside-Out Jargon List (Delete on Sight)

Engineers instinctively sell *how* the engine works instead of *what pain disappears*. **Never** put these in a headline, subheadline, GitHub About box, OG card, or first two lines of an X post:

- `"deterministic"` / `"neuro-symbolic"` / `"pre-LLM"` / `"<2ms"` / `"micro-calculators"`
- `"first principles"` / `"honest software"` / `"reproducible model benchmarks"` (in a hero — save benchmarks for receipts below the fold)
- `"revolutionary"` / `"next-gen"` / `"AI-powered"` / `"seamless"` / `"ecosystem"` / `"synergy"`
- `"pre-flight check"` (borderline — only use if paired with concrete human pain; plain verbs beat metaphors)
- `"It's not X, it's Y"` or `"No X, no Y, no Z"` (instant AI-slop tell)

**The 4-Second Dinner Test (Mark Cuban + Elon Musk):**
Read the headline aloud to a smart non-technical friend at dinner. If they ask *"Wait, what does it actually do?"*, delete it and rewrite in Grade-8 plain English.

---

## 2. The Five-Advisor Filter (Run All 5 Silently Before Shipping)

| Advisor | Core Question | Pass Condition |
|---|---|---|
| **Elon Musk** | What is the raw physical truth — and what can we delete? | One visceral before/after contrast (`4,808 words -> 1,698 words`, `14 pages -> 3.5 pages`). Cut every adjective that does not carry weight. Never pitch "free tier AND pro tier" like a brochure. |
| **Mark Cuban** | Do I get the payoff in 4 seconds — and see real life won back? | Plain English value in line 1. Translate numbers into life currency (`$86,640` wasted seats, `15 minutes saved`, `runway protected`), not abstract percentages. |
| **Tim Ferriss / Mitchell Hashimoto** | Does this sound like a real human builder or a corporate landing page? | Personal sites open as a person (`I'm [Name]. I build [X] so [plain outcome].`), never a SaaS slogan. Show what broke when you tested it on yourself — honesty converts developers 10x faster than polish. |
| **Simon Sinek** | Does the reader feel calmer and respected when they close the tab? | Name the quiet human tension (dreading a bloated doc, feeling alone on a hard decision, wanting to say no without burning a bridge). Never preach or lecture. |
| **Cinema Framing Laws** | Are we selling a feature, or reframing the category? | Apply at least 2 of the 6 Cinema Laws below before publishing. |

---

## 3. The 6 Cinema Framing Laws (How Words Change Trajectory)

1. **Name the Category After a Daily Habit (*The Founder*):** Anchor the unfamiliar next to something everyone already does every day.
   - *Example:* `ESLint before git push. FlawGate before AI answers.`
2. **Own the Standard Process as Your Signature (*Mad Men* — "It's Toasted"):** Make the clean habit itself the memorable badge.
   - *Example:* `Checked before token one.`
3. **Never Attack What the User Already Loves (*Air* — Nike + Jordan):** Never dunk on ChatGPT, Claude, or Gemini. People identify with their tools. Make their favorite tool better.
   - *Example:* `Keep whichever AI you already use. Stop sending raw prompts to it.`
4. **Sell the Feeling, Not the Specs (*Mad Men* — "The Carousel"):** Specs prove it works; the human relief makes them install it.
   - *Example:* *"Stop getting 14-page walls of fluff and polite yes-man answers."*
5. **Flip the Critic's Objection Into Your Proof (*Thank You for Smoking*):** Publish your own flaws and fixes openly.
   - *Example:* *"Our own blind A/B test caught 5 tool calls/turn — so we deleted 7 tools and collapsed it into 1."*
6. **Kill Negative Social Proof at the Front Door (*The Social Network*):** Never let a default `0 Stars · 0 Forks` GitHub fallback card or ugly screenshot represent your product on X or WhatsApp. Ship a custom `1200x630` OG card showing the crisp headline + 3 concrete receipts + 1-line install command.

---

## 4. One-Shot Templates (Zero Back-and-Forth)

### A. Personal Website Hero (Person, Not Brochure)
```text
H1: I'm [Your Name].
Sub: I build [Product] so [plain-English pain disappears]. I also [1-2 real things you actually publish/do].
Action: $ [1-line copyable install command] + 2 crisp links (Product / Writing)
```

### B. Product Hero / GitHub About / OG Social Card
- **GitHub About (`<=120 chars`):**
  `Stop AI from guessing, flattering, and rambling before it answers. Works with Claude, ChatGPT, Cursor, Antigravity, and Ollama.`
- **Product H1 (`<=10 words`):**
  `Stop AI from guessing, flattering, and rambling.`
- **Product Sub (`<=28 words`):**
  `Keep whichever AI you already use. [Product] checks your prompt locally so AI asks what is missing, checks the math, pushes back when you are wrong, and cuts bloat.`

### C. High-Converting X Launch Post (Receipt-First Structure)
1. **Line 1-2 (Category Hook):** Familiar habit vs. your tool (no jargon, no `<2ms`, no `"deterministic"`).
2. **Line 3-6 (One Real Before/After Receipt):** Exact measured numbers from a real messy case (`4,808 words -> 1,698 words`, `173-word essay -> 69-word WhatsApp text`).
3. **Line 7-8 (Honest Flaw You Fixed):** One real bug your own test exposed + how you fixed it.
4. **Line 9 (1-Line Action):** Plain command (`npx -y ...`) + attach the custom `1200x630` OG card directly to Post 1.
5. **Self-Reply:** Links (GitHub, Docs, Live URL) + 1 warm question inviting real feedback (*"Try it on one messy decision today and tell me the first thing that breaks."*).

---

## 5. Pre-Publish 60-Second Gate (Pass All 6 Before Hitting Post)

- [ ] **Zero banned jargon** (`deterministic`, `pre-LLM`, `<2ms`, `neuro-symbolic`, `first principles`) in the headline, subhead, GitHub About, or OG card?
- [ ] **4-Second Dinner Test passed** — would a smart non-coder understand what it does immediately?
- [ ] **Zero anti-AI dunking** — respects whichever AI model the reader already uses?
- [ ] **One real empirical receipt** (not a vague claim) visible above the fold?
- [ ] **Custom `1200x630` OG social card uploaded** on GitHub Settings & website (never showing default `0 Stars` card)?
- [ ] **Average sentence <=18 words**, zero em-dash spam, zero chatbot preambles?

---

## 6. The X Viral Slash-Command Playbook (Observed from 782K–18.9M View Posts)

Distilled from live analysis of `@tivollem` (782K–5.4M), `@Remotion` (18.9M), `@ericzakariasson` (1.2M), `@mirku21` (866K), and `@dani_avila7` (237K):

1. **Stay under 25–45 words total in Post 1 (NEVER trigger `"Show more"`):**
   - Short 3–4 line posts with blank lines between every line outperform 140-word launch essays by 10x.
2. **NEVER put an external URL in Post 1 — put the isolated copy-paste command instead:**
   - Put `$ npx -y <pkg>@latest init` or `/command` on its own blank-separated line in Post 1. Zero outbound-link algorithm penalty + drives **1.5x–2.0x Bookmarks-to-Likes** (the #1 X distribution signal).
   - Drop the GitHub/website link in the **first self-reply** (`github.com/... 👈`).
3. **Never post a marketing brochure banner as your X media:**
   - People scroll straight past static logo banners. They stop for:
     - **Option A (Best):** An **8–20s square (`1:1`) or `16:9` dark-mode looping screen recording** showing the `/command` catching a real mistake in real time (zero intro slide, zero logo bumper).
     - **Option B (Fastest):** A **dark-mode `1:1` raw terminal / side-by-side before-vs-after proof screenshot** showing real measured numbers (`4,808 words -> 1,698 words`, `Total Commands Invoked: 258`).
4. **Drop the "founder pitching my startup" tone — use the "insider tip" voice:**
   - Bad: *"Excited to announce v3.3 of my open-source pre-LLM framework!"*
   - Good (lowercase insider, 1.2M pattern): *"this is the slash command i run before every AI prompt to stop 16-page fluff and yes-man answers"*
   - Good (shock benchmark, 782K pattern): *"my AI went from 4,808 words to 1,698 words on the exact same prompt 😭 / free & open source / `npx -y flawgate@latest init`"*
5. **Explicit Bookmark Trigger:** On multi-step or utility drops, close with one quiet line (*"save this before your next big AI prompt"*).
6. **X 7-Day Card Cache-Bust Trick (`?v=3`):** After updating a GitHub Social Preview or website OG image, append `?v=3` to the shared URL (e.g. `github.com/user/repo?v=3`) so X fetches the fresh card immediately instead of serving a stale cached `0 Stars` preview.

---

## 7. Signature Brand Verb & Sign-Off (90-Day Consistency Lock)

Turn **FlawGate** into a repeatable habit verb (same mechanic as `"Keep swarming!"`):

- **Replies & viral hooks:** `Never prompt raw. Gate it first.` (*"Did you gate it first?"* / *"Code gets linted. Prompts get gated."*)
- **Release notes, tweets & community sign-off:** `Keep gating.`
- **Hero / OG quality stamp:** `Checked before token one.`

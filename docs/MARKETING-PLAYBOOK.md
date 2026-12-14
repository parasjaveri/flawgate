# FlawGate Plain-English Marketing & Viral X Playbook

*Distilled from real shipping iterations and live X research (`@tivollem`, `@Remotion`, `@ericzakariasson`, `@mirku21`, `@dani_avila7`) so builders never burn 30 turns drifting into `<2ms deterministic pre-LLM` buzzwords or dead 200-view launch threads.*

---

## Part 1: Why Most Developer Tools Get Ignored

Builders naturally describe **architecture** (*"deterministic `<2ms` pre-LLM micro-calculators"*). Buyers only care about **what pain disappears in 4 seconds** (*"Stop AI from guessing, flattering, and rambling before it answers"*).

### The 5 Positioning Rules That Pass Every Room

1. **Ban inside-out jargon in headlines, bios, and OG cards (Elon Musk + Mark Cuban).**
   - Cut `deterministic`, `pre-LLM`, `<2ms`, `neuro-symbolic`, `first principles`, and `reproducible benchmarks` from your front door. Put engineering specs in the Receipts / Architecture section below the fold.
2. **Personal sites sound like a human, not a SaaS brochure (Tim Ferriss + Mitchell Hashimoto).**
   - Open as a person (`I'm Paras Javeri. I build FlawGate so AI stops guessing, flattering, and rambling.`), not a corporate slogan.
3. **Anchor to a daily habit, never dunk on tools people love (*The Founder* + *Air*).**
   - `ESLint before git push. FlawGate before AI answers.`
   - `Keep whichever AI you already use. Stop sending raw prompts to it.`
4. **Show one real before/after receipt + one flaw you caught yourself (*Thank You for Smoking*).**
   - Real receipt beats ten adjectives: `4,808 words -> 1,698 words (-64.7%)`, `173-word WhatsApp essay -> 69-word text`, plus the real bug caught (`9 tools -> 5 calls/turn`) fixed the same afternoon (`2 tools -> 1 call/turn`).
5. **Kill negative social proof at the front door (*The Social Network*).**
   - Never ship GitHub's default `0 Stars · 0 Forks` fallback image. Always upload a custom `1200x630` OG card showing the plain-English promise, 3 receipts, and the 1-line install command.

---

## Part 2: The Live X Viral Launch Exercise (What Actually Gets 782K–18.9M Views)

We audited `@tivollem` (Liquid Glass `782.4K` views, Organic `5.4M` views, MoneyPrinterTurbo `79.6K`, Floorplan `70.9K`, 6-Step Claude Setup `52.5K`) alongside top viral AI `/command` drops (`@Remotion` `18.9M`, `@ericzakariasson` `1.2M`, `@mirku21` `866K`, `@dani_avila7` `237K`).

### What Kills Reach vs. What Goes Viral

| What Kills Reach (Typical Founder Tweet) | What Actually Spikes (`782K`–`18.9M` Views) |
|---|---|
| 140-word mini-essay hitting `"Show more"` | **20–45 words total** across 3–4 short lines with blank lines between them |
| Outbound URL in Post 1 (X throttles link posts) | **Zero URL in Post 1.** Put the isolated `$ npx ...` or `/command` on its own line; drop `github.com/... 👈` in **Reply 1** |
| Static promotional logo banner | **8–20s dark-mode `1:1` looping demo clip** OR **dark-mode `1:1` raw before-vs-after proof screenshot** (`4,808 -> 1,698 words`) |
| "Excited to announce v3.3 of my tool!" | **Insider tip / shock discovery voice** (*"this is the `/flawgate` slash command i run before every AI prompt..."*) |
| Chasing Likes | **Optimizing for Bookmarks > Likes** (`1.5x–2.0x` bookmark-to-like ratio is the #1 distribution multiplier on dev X) |

### The 3 Proven Viral Post Templates (Copy-Paste Ready)

#### 1. The Lowercase Insider Slash-Command Drop (`@ericzakariasson` — `1.2M` views, `1.88x` bookmarks)
**Post 1 (zero link + attach `1:1` dark before/after proof screenshot):**
```text
this is the /flawgate slash command i run before every AI prompt to stop 16-page fluff, blind guessing, and yes-man answers

cut the exact same 6-turn chat from 4,808 words to 1,698 words (-64.7%) and caught 4 hidden contract traps normal AI missed

$ npx -y flawgate@latest init
```
**Self-Reply (10 seconds later):**
```text
free & open source (works with claude, chatgpt, cursor, antigravity, ollama):

github.com/parasjaveri/flawgate?v=3 👈
```

#### 2. The 4-Line Shock Benchmark (`@tivollem` — `782K` views)
**Post 1 (zero link + attach 10–15s dark square clip or `1:1` A/B proof card):**
```text
damn, running /flawgate before AI speaks cut my replies from 4,808 words to 1,698 words on the exact same prompt 😭

free and open source (1 command):

npx -y flawgate@latest init

save this before your next big prompt
```

#### 3. The Pure `npx` Command Drop (`@Remotion` — `18.9M` views)
**Post 1 (zero link + attach 8–15s demo clip):**
```text
You can now add /flawgate to Claude Code, Cursor, Antigravity, or ChatGPT in 10 seconds.

$ npx -y flawgate@latest init

Same model. Same prompt. 64.7% fewer words, zero flattery 👇
```

---

## Part 3: Launch-Day Gotchas & Operational Checklist (Hard-Won Receipts)

1. **Bust X's 7-Day OpenGraph Card Cache Instantly (`?v=3`):**
   - X caches link preview cards per exact URL string for ~7 days. Even after uploading a new GitHub Social Preview (`Settings -> Social preview -> Edit`), pasting bare `github.com/user/repo` will keep showing the old `0 Stars` fallback card.
   - **Fix:** Append `?v=3` (e.g. `github.com/parasjaveri/flawgate?v=3`) in your reply or tweet. X treats it as an unseen URL and fetches your brand-new custom OG card immediately.
2. **Never Post Without Visual Proof Attached:**
   - If a tweet accidentally publishes text-only, either use X Premium's 1-hour Edit window or delete and repost fresh with your `1080x1080` dark proof card (`docs/flawgate-ab-proof.png`) so the first 15 minutes of feed impressions actually stop thumbs.
3. **Keep Your Proof Asset Separate From Your OG Card:**
   - **OG Card (`1200x630`, `docs/og-flawgate-v4.png`):** Clean Apple Black & White identity card for link previews (GitHub Settings, WhatsApp, LinkedIn, website `<meta property="og:image">`).
   - **X Feed Media (`1080x1080`, `docs/flawgate-ab-proof.png`):** Dark Obsidian side-by-side numeric receipt (`4,808` vs `1,698` words) built strictly to stop scrolling in a fast feed.

---

## Part 4: Signature Brand Verb & Sign-Off (The "Keep Swarming!" Play)

Every category tool needs one 2-word verb people repeat without feeling like an ad. Lock this pair for 90 days across all tweets, replies, release notes, and demos:

- **In replies & hooks:** **`Never prompt raw. Gate it first.`** (Reply when someone posts AI fluff or bad math: *"Did you gate it first?"*)
- **As your human sign-off:** **`Built with love :)`** + **`Keep gating.`** (Warmth beats cold polish in friend DMs, release notes, footers, and community replies.)
- **Product quality stamp (hero/OG badge only):** **`Checked before token one.`**

---

## Use This Automatically in Your Agent

This full playbook is packaged as an installable agent skill at [`skills/flawgate-marketing/SKILL.md`](../skills/flawgate-marketing/SKILL.md) (auto-installed via `npx -y flawgate@latest init`). Run `/flawgate-marketing` before drafting any hero, README, OG card, or X launch post.

See [Marketing decisions and delivery](MARKETING-DECISIONS.md) for the evidence model, CLI example and regression workflow.

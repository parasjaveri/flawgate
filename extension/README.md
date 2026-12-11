# FlawGate: AI Reality Check — Chrome Extension (v3.4.0, Manifest V3)

**Stop AI from guessing, flattering, and rambling before it answers.**

Keep whichever AI you already use. Highlight any vendor quote, job offer, property listing, WhatsApp pitch, or bloated AI draft in Chrome, right-click **"Check with FlawGate"** or **"Cut Bloat with FlawGate"**, and get a private reality check in Chrome's Side Panel with **zero cloud calls**, **zero API keys**, and optional on-device **Chrome Built-in AI (`Gemini Nano`)**.

## What's New in v3.4.0

- **Zero Dead Ends (Universal Kernel + 24 Precision Packs):** Handles any decision or question in Chrome, backed by 24 specialized calculators (SaaS, job offers, real estate, loans, investing, travel, legal contracts, security, clinical, engineering, crisis, and more).
- **Cut Bloat Mode (0–10 Signal Score + Trim Prompt):** Right-click **"Cut Bloat with FlawGate"** on any padded email, proposal, URS, or ChatGPT wall of text to spot filler, hedging, length overshoot, and missing specs, then copy a 1-click Trim Prompt.
- **Ask First Clarity Gate:** Flags the exact missing decision-flipping variables before you paste into AI so AI stops guessing.
- **3-Line Signature Ending:** Generates a calm *Ready to Send* reply (1-click copy), *Won Back* real-life gain, and *One Quiet Thought*.
- **Private On-Device Impact Ledger:** Quietly tracks clear calls, traps caught, and pages of noise cut locally in `chrome.storage.local` (never leaves your device).

## Build the Extension

From the repository root:

```bash
npm run ext:build
```

This bundles `extension/panel.js` with `core/index.mjs` (v3.4.0) into `extension/dist/panel.bundle.js`, verifies that `extension/manifest.json` matches the core package version, checks strict MV3 CSP and zero `<all_urls>` permissions, and writes a ready-to-load build into `extension/dist/`.

## Load Unpacked in Chrome

1. Open `chrome://extensions` in Google Chrome (or any Chromium browser supporting MV3 Side Panel).
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select `extension/dist`.
4. Pin **FlawGate** to your Chrome toolbar (optional).

## Usage

1. **Right-click Check Decision:** Highlight any quote, listing, renewal email, or offer -> right-click -> **Check with FlawGate**.
2. **Right-click Cut Bloat:** Highlight any bloated email, spec, or AI answer -> right-click -> **Cut Bloat with FlawGate**.
3. **1-Click Copy Prompt:** Copies the checked prompt (locked numbers, missing facts, anti-flattery guard, or trim instructions) ready to paste into ChatGPT, Claude, or Gemini.
4. **1-Click On-Device Nano Verdict:** When Chrome Built-in AI (`Gemini Nano`) is available, streams an offline verdict directly in the Side Panel.

## Privacy & Minimal Permissions

FlawGate requests **zero host permissions** (no `<all_urls>`) and makes **zero external network requests**:

| Permission | Why It Is Needed |
| --- | --- |
| `activeTab` | Reads the current tab's title/URL only when you click a FlawGate right-click action. |
| `contextMenus` | Registers the right-click **Check with FlawGate** and **Cut Bloat with FlawGate** menu items. |
| `clipboardWrite` | Powers 1-click copy buttons for prompts, WhatsApp/Slack summaries, and Ready-to-Send notes. |
| `storage` | Passes highlighted text to the Side Panel via `chrome.storage.session` and stores your private on-device Impact Ledger in `chrome.storage.local`. |
| `sidePanel` | Opens the FlawGate Side Panel cleanly alongside the page you are reading. |

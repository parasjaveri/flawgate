# FlawGate: AI Reality Check — Chrome Extension (Manifest V3)

AI tells you what you want to hear. FlawGate catches the trap before AI speaks.

Highlight any property listing, SaaS quote, WhatsApp broker pitch, job offer, or home-loan quote on any webpage, right-click **"Check with FlawGate"**, and run **16 red-flag audits** locally in under 1 millisecond inside Chrome's Side Panel — with **zero cloud calls**, **zero API keys**, and optional on-device **Chrome Built-in AI (`Gemini Nano`)** verdicts.

## Build the Extension

From the repository root:

```bash
node extension/build.mjs
```

This bundles `extension/panel.js` together with FlawGate's v2.0 `core/index.mjs` (all 16 red-flag audits + raw text parser) into `extension/dist/panel.bundle.js` and copies all static Manifest V3 assets and PNG icons into `extension/dist/`.

## Load Unpacked in Chrome

1. Open `chrome://extensions` in Google Chrome (or any Chromium browser supporting MV3 Side Panel).
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked**.
4. Select the **`extension/dist`** folder inside this repository.
5. Pin **FlawGate** to your Chrome toolbar (optional).

## Usage

1. **Right-click workflow**: Highlight any messy quote, listing, renewal email, or offer on any webpage -> right-click -> **Check with FlawGate**. The Side Panel opens immediately with the highlighted text audited locally in `<1ms`.
2. **Paste workflow**: Click the FlawGate toolbar icon to open the Side Panel, paste any WhatsApp message or pitch, optionally override the audit type dropdown (or keep `Auto-detect (16 red-flag audits)`), and click **Run Reality Check** (or press `Ctrl+Enter` / `Cmd+Enter`).
3. **1-Click Copy Prompt for ChatGPT / Claude / Gemini**: Copies the token-budgeted `tier: 'small'` prompt (locked real numbers + triggered red flags + anti-sycophancy guard) to your clipboard so AI cannot flatter you into a bad deal.
4. **1-Click Copy Summary (WhatsApp / Slack)**: Copies a crisp 5-line reality-check summary ready to share with a partner, co-founder, or team.
5. **1-Click On-Device Nano Verdict**: When Chrome Built-in AI (`Gemini Nano`) is available on your device, streams a `<=250`-word verdict completely offline with zero network calls.

## Enabling On-Device Gemini Nano (Optional)

FlawGate works 100% locally in **Private · Offline** mode without Gemini Nano. To unlock 1-click on-device AI verdicts in Chrome (Chrome 138+ desktop):

1. Open `chrome://flags/#optimization-guide-on-device-model` -> set to **Enabled BypassPerfRequirement** (or **Enabled**).
2. Open `chrome://flags/#prompt-api-for-gemini-nano` -> set to **Enabled**.
3. Relaunch Chrome.
4. Open the FlawGate Side Panel — the status badge in the top-right will switch from **Private · Offline** to **Built-in AI Available** or **Built-in AI Ready**.

## Privacy & Minimal Permissions

FlawGate requests **zero host permissions** (no `<all_urls>`) and makes **zero external network requests**:

| Permission | Why It Is Needed |
| --- | --- |
| `activeTab` | Reads the current tab's title/URL only at the moment you right-click **Check with FlawGate**. |
| `contextMenus` | Registers the right-click **Check with FlawGate** menu item on selected text. |
| `clipboardWrite` | Powers 1-click **Copy Prompt for ChatGPT / Claude / Gemini**, **Copy Summary (WhatsApp / Slack)**, and **Copy** buttons. |
| `storage` | Passes your highlighted text from the background worker to the Side Panel via `chrome.storage.session` (fallback: `chrome.storage.local`). |
| `sidePanel` | Opens the FlawGate AI Reality Check panel cleanly alongside the webpage you are inspecting. |

## Security & CSP

- Strict Manifest V3 CSP: `script-src 'self'; object-src 'self'`.
- Zero inline `<script>` tags or inline event handlers.
- Zero `eval()`, `new Function()`, or `innerHTML` with untrusted content (all dynamic UI rendering uses `document.createElement` and `textContent`).

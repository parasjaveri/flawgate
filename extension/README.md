# FlawGate Chrome Extension (Manifest V3)

Highlight any property listing, SaaS quote, WhatsApp broker pitch, job offer, or home-loan quote on any webpage, right-click **"Audit with FlawGate"**, and get an instant `<2ms` deterministic math & red-flag audit right inside Chrome's Side Panel — with **zero cloud calls**, **zero API keys**, and optional on-device **Chrome Built-in AI (`Gemini Nano`)** teardowns.

## Build the Extension

From the repository root:

```bash
node extension/build.mjs
```

This bundles `extension/panel.js` together with FlawGate's v2.0 `core/index.mjs` (all 16 packs + raw text parser + deterministic calculators) into `extension/dist/panel.bundle.js` and copies all static Manifest V3 assets and PNG icons into `extension/dist/`.

## Load Unpacked in Chrome

1. Open `chrome://extensions` in Google Chrome (or any Chromium browser supporting MV3 Side Panel).
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked**.
4. Select the **`extension/dist`** folder inside this repository.
5. Pin **FlawGate** to your Chrome toolbar (optional).

## Usage

1. **Right-click workflow**: Highlight any messy quote, listing, renewal email, or offer on any webpage -> right-click -> **Audit with FlawGate**. The Side Panel opens immediately with the highlighted text audited locally in `<2ms`.
2. **Paste workflow**: Click the FlawGate toolbar icon to open the Side Panel, paste any WhatsApp message or offer, optionally override the arena dropdown (or keep `Auto-detect`), and click **Audit Now** (or press `Ctrl+Enter` / `Cmd+Enter`).
3. **1-Click Copy FlawGate Contract**: Copies the token-budgeted `tier: 'small'` contract (locked math + triggered red flags + anti-sycophancy guard) to your clipboard so you can paste straight into ChatGPT, Claude, Gemini, or Perplexity.
4. **1-Click On-Device Nano Teardown**: When Chrome Built-in AI (`Gemini Nano`) is available on your device, streams a `<=250`-word verdict completely offline with zero network calls.

## Enabling On-Device Gemini Nano (Optional)

FlawGate works 100% locally in **Local Math Mode** without Gemini Nano. To unlock 1-click on-device AI teardowns in Chrome (Chrome 138+ desktop):

1. Open `chrome://flags/#optimization-guide-on-device-model` -> set to **Enabled BypassPerfRequirement** (or **Enabled**).
2. Open `chrome://flags/#prompt-api-for-gemini-nano` -> set to **Enabled**.
3. Relaunch Chrome.
4. Open the FlawGate Side Panel — the status badge in the top-right will switch from **Local Math Mode** to **Nano Downloadable** or **Gemini Nano Ready**.

## Privacy & Minimal Permissions

FlawGate requests **zero host permissions** (no `<all_urls>`) and makes **zero external network requests**:

| Permission | Why It Is Needed |
| --- | --- |
| `activeTab` | Reads the current tab's title/URL only at the moment you right-click **Audit with FlawGate**. |
| `contextMenus` | Registers the right-click **Audit with FlawGate** menu item on selected text. |
| `clipboardWrite` | Powers 1-click **Copy FlawGate Contract** and **Copy** teardown buttons. |
| `storage` | Passes your highlighted text from the background worker to the Side Panel via `chrome.storage.session` (fallback: `chrome.storage.local`). |
| `sidePanel` | Opens the FlawGate audit instrument cleanly alongside the webpage you are inspecting. |

## Security & CSP

- Strict Manifest V3 CSP: `script-src 'self'; object-src 'self'`.
- Zero inline `<script>` tags or inline event handlers.
- Zero `eval()`, `new Function()`, or `innerHTML` with untrusted content (all dynamic UI rendering uses `document.createElement` and `textContent`).

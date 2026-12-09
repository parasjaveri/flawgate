# FlawGate: AI Reality Check — Privacy Policy

**Effective Date:** December 9, 2026  
**Publisher:** Paras Javeri (`https://parasjaveri.com`)  
**Repository:** `https://github.com/parasjaveri/flawgate`

## Summary

**FlawGate does not collect, transmit, store remotely, sell, or share any personal or browsing data.**

## How FlawGate Processes Text

1. **100% Local Execution:** When you highlight text and click *"Check with FlawGate"* (or paste text into the Side Panel), the text parser and all 16 red-flag audits run **entirely inside your local Chrome browser**.
2. **Zero External Network Calls:** The extension makes **zero** network requests to external servers, analytics endpoints, ad networks, or third-party APIs.
3. **Optional On-Device Gemini Nano:** If you click *"Get Instant AI Verdict (Free · On-Device)"*, FlawGate invokes Chrome's local built-in AI (`LanguageModel` API), which runs on-device without sending your text to FlawGate servers.
4. **Minimal Temporary Storage:** Selected text is stored temporarily in `chrome.storage.session` (or `chrome.storage.local` fallback) solely to populate the Side Panel UI after clicking the context menu. It is never transmitted off your device.

## Permissions Used

- **`activeTab`:** Grants temporary access only when you explicitly invoke the extension.
- **`contextMenus`:** Adds the *"Check with FlawGate"* right-click menu item when text is selected.
- **`sidePanel`:** Displays the local FlawGate AI Reality Check card (16 red-flag audits) in Chrome's Side Panel.
- **`storage`:** Passes your highlighted text from the context menu handler into the Side Panel UI locally.
- **`clipboardWrite`:** Powers the one-click *"Copy Prompt for ChatGPT / Claude / Gemini"* and *"Copy Summary (WhatsApp / Slack)"* buttons.

## Contact

Questions or issues: open an issue at `https://github.com/parasjaveri/flawgate/issues` or visit `https://parasjaveri.com/`.

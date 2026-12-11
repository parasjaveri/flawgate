# FlawGate: AI Reality Check — Privacy Policy

**Effective Date:** December 11, 2026  
**Version:** 3.4.0  
**Publisher:** Paras Javeri (`https://parasjaveri.com`)  
**Repository:** `https://github.com/parasjaveri/flawgate`

## Summary

**FlawGate does not collect, transmit, store remotely, sell, or share any personal or browsing data.**

## How FlawGate Processes Text

1. **100% Local Execution:** When you highlight text and click *"Check with FlawGate"* or *"Cut Bloat with FlawGate"* (or paste text into the Side Panel), the text parser, Universal Kernel, all 24 built-in calculators, and the Draft Bloat-Cutter run **entirely inside your local Chrome browser**.
2. **Zero External Network Calls:** The extension makes **zero** network requests to external servers, analytics endpoints, ad networks, or third-party APIs.
3. **Optional On-Device Gemini Nano:** If you click *"Get Instant AI Verdict (Free · On-Device)"*, FlawGate invokes Chrome's local built-in AI (`LanguageModel` API), which runs on-device without sending your text to FlawGate servers.
4. **Local-Only Storage:**
   - Selected text is held temporarily in `chrome.storage.session` (or `chrome.storage.local` fallback) solely to populate the Side Panel UI after clicking a context menu action.
   - Aggregate counters for your private on-device Impact Ledger (clear calls, traps caught, pages of noise cut) are stored locally in `chrome.storage.local` and can be cleared anytime via the **Reset** button. None of this data ever leaves your device.

## Permissions Used

- **`activeTab`:** Grants temporary access only when you explicitly invoke the extension.
- **`contextMenus`:** Adds the *"Check with FlawGate"* and *"Cut Bloat with FlawGate"* right-click menu items when text is selected.
- **`sidePanel`:** Displays FlawGate's local check and bloat-cutter panel cleanly in Chrome's Side Panel.
- **`storage`:** Passes highlighted text locally to the Side Panel and stores local Impact Ledger counts.
- **`clipboardWrite`:** Powers the one-click *"Copy Prompt for ChatGPT / Claude / Gemini"*, *"Copy Summary (WhatsApp / Slack)"*, and *"Copy Note"* buttons.

## Contact

Questions or issues: open an issue at `https://github.com/parasjaveri/flawgate/issues` or visit `https://parasjaveri.com/`.

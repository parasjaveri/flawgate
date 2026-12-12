# FlawGate for Chrome

A customer asks for delivery by Friday. The reply promises to ship on Friday. Both mention the same date. **Foresight** asks whether the order will reach the customer in time.

## Try it

Open FlawGate in the Chrome toolbar and choose **Delivery**. The request, reply and a question appear together. Edit the reply to say “We will deliver the units by Friday.” Click **Compare reply** to recheck.

To use your own text, paste a request and a reply, or work across two tabs in the same Chrome window.

1. Select the original message and right-click **FlawGate → Use as request**. Keep the side panel open.
2. Select the proposed answer and right-click **FlawGate → Check as reply**.
3. Read the flagged terms and choose **Copy question** if useful. Check any values in the question before sharing. FlawGate never sends it.

A request alone can suggest a question about cost, delivery, travel or a file. For unusual terms, select up to 100 characters inside **Original request** and choose **Keep selected words**. This checks the literal phrase, including capitalization. Changing the draft invalidates the previous result. A new request replaces the prior pair. Use **Clear** before switching customers.

**Decision** still checks one offer or question. **Cut bloat** reviews a draft for filler and produces editing instructions. Their right-click actions remain available. Chrome’s optional on-device AI is separate from the Foresight comparison.

## What the comparison covers

Foresight uses local rules for short English passages, up to 12,000 characters per field. It compares selected prices and billing periods, calendar deadlines, clock times, quantities, durations and model codes. It checks who pays for freight and can flag a reply that reports sending, publishing or submitting something after an explicit prohibition. A statement in a reply is not proof of an external action. It can flag separate charges, timing changes, a connection on a nonstop trip and an accuracy claim in place of resolution. It associates values with a subject when the wording is clear enough.

Ambiguous wording, complex lists, time zones, conflicting context and paraphrases can cause missed or unnecessary questions. Minutes, hours and seconds are compared as elapsed time. Calendar and work days remain distinct. No finding means only that these rules found no specific difference. Verify facts, attachments, final delivery and receipt separately. This panel does not watch typing, intercept Send or run an AI agent.

## Build and load

Use Chrome 120 or later. From the repository root, run the following.

```sh
npm run ext:build
```

For a Chrome Web Store update, run `node extension/build.mjs --store`. This build uses a fourth version component to keep the Chrome update distinct from the earlier GitHub ZIP. For an unpacked preview with a separate version label, use `node extension/build.mjs --preview`. Open `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Select the folder containing the built manifest, normally `extension/dist`. For a ZIP, extract it to a permanent folder first. Reload an existing unpacked copy from the same folder to keep its local counters. A store installation updates through the Chrome Web Store. A preview loaded alongside it has separate storage.

## Test

```sh
node --test extension/foresight.test.mjs extension/commitments.test.mjs extension/background.test.mjs
python extension/panel_test.py
```

The panel test needs Python Playwright with Chromium installed. It opens the built extension page in a temporary browser profile. It simulates menu handoffs and clipboard success and failure. For a manual check, use the two tab workflow above and confirm the right-click menu, window and copied question.

See [privacy and permissions](PRIVACY.md).

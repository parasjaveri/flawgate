# FlawGate for Chrome privacy notice

Updated 12 December 2026 for the Foresight build. Published by Paras Javeri.

## Text you choose

The extension processes text pasted into its panel or sent through its selection menus on your device. It does not read the rest of the page, collect page addresses or titles, monitor what you type elsewhere or send your text to FlawGate. The extension has no host permissions, analytics or advertising. Foresight uses local rules without downloading an AI model.

## What remains on the device

- A right-click selection travels through Chrome’s session storage with a window identifier, action and time. The panel removes the pending record when it reads it and ignores entries older than one minute. Unconsumed entries can remain until window closure or the end of the browser session.
- The visible request, reply and any chosen wording stay in the panel while it is open, including across tabs in that window. Clear the relevant workspace or close the panel before switching customers. An upgrade removes the earlier extension’s saved pending selection.
- Decision and Cut bloat keep aggregate counters in local extension storage. Use **Reset** on the counter bar to clear them.
- Copy buttons write only the indicated content to your system clipboard. A question may include prices, dates, references or the wording you selected. Your device’s clipboard settings and any service where you paste the content apply separately.

## Optional AI

Decision and Cut bloat can offer Chrome’s on-device language model on supported computers. Chrome may download model files if you choose this option. Foresight comparison does not require it.

## Permissions

**Context menus** adds selection actions. **Side panel** shows the workspace. **Storage** handles temporary transfers and local counters. **Clipboard write** copies content when you choose a copy button.

[Contact the maintainer](https://github.com/parasjaveri/flawgate/issues). Avoid posting sensitive text in public issues.

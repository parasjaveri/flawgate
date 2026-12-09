/**
 * FlawGate MV3 Background Service Worker (`extension/background.js`)
 * Privacy-first: zero host permissions, zero network calls, zero persistent global state.
 * - Registers right-click context menu: "Check deal with FlawGate" on text selections.
 * - Saves selection metadata to chrome.storage.session (fallback: chrome.storage.local).
 * - Opens the Chrome Side Panel on context menu click and extension toolbar click.
 */

const MENU_ID = 'flawgate-audit-selection';
const STORAGE_KEY = 'flawgatePendingSelection';

/**
 * Persist the pending selection to chrome.storage.session (preferred, ephemeral)
 * with graceful fallback to chrome.storage.local.
 *
 * @param {{ selectedText: string, pageTitle: string, pageUrl: string, timestamp: number }} payload
 */
async function savePendingSelection(payload) {
  try {
    if (chrome.storage?.session) {
      await chrome.storage.session.set({ [STORAGE_KEY]: payload });
      return;
    }
  } catch (err) {
    console.warn('[FlawGate] storage.session unavailable, falling back to storage.local:', err);
  }
  await chrome.storage.local.set({ [STORAGE_KEY]: payload });
}

/**
 * Configure toolbar icon click to open the Side Panel directly.
 */
async function configureSidePanelBehavior() {
  if (chrome.sidePanel?.setPanelBehavior) {
    try {
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    } catch (err) {
      console.warn('[FlawGate] Failed to set sidePanel behavior:', err);
    }
  }
}

/**
 * Register the selection context menu idempotently.
 */
async function registerContextMenus() {
  try {
    await chrome.contextMenus.removeAll();
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Check deal with FlawGate',
      contexts: ['selection'],
    });
  } catch (err) {
    console.warn('[FlawGate] Context menu setup error:', err);
  }
}

/**
 * Brief visual confirmation badge on the action icon when selection is captured.
 */
async function flashCaptureBadge(tabId) {
  try {
    if (!chrome.action?.setBadgeText) return;
    await chrome.action.setBadgeBackgroundColor({ color: '#0F172A' });
    await chrome.action.setBadgeText({ text: 'FG', tabId });
  } catch {
    // Non-fatal UI enhancement
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await Promise.allSettled([configureSidePanelBehavior(), registerContextMenus()]);
});

chrome.runtime.onStartup.addListener(async () => {
  await configureSidePanelBehavior();
});

// Fallback if setPanelBehavior({ openPanelOnActionClick: true }) is unsupported
chrome.action.onClicked.addListener(async (tab) => {
  if (!chrome.sidePanel?.open) return;
  try {
    if (tab?.windowId != null) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } else if (tab?.id != null) {
      await chrome.sidePanel.open({ tabId: tab.id });
    }
  } catch (err) {
    console.error('[FlawGate] Unable to open side panel on action click:', err);
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return;

  const payload = {
    selectedText: String(info.selectionText || '').trim(),
    pageTitle: String(tab?.title || '').trim(),
    pageUrl: String(info.pageUrl || tab?.url || '').trim(),
    timestamp: Date.now(),
  };

  // Trigger sidePanel.open synchronously inside the user-gesture turn before awaiting storage
  let openPromise = Promise.resolve();
  if (chrome.sidePanel?.open) {
    if (tab?.id != null) {
      openPromise = chrome.sidePanel.open({ tabId: tab.id });
    } else if (tab?.windowId != null) {
      openPromise = chrome.sidePanel.open({ windowId: tab.windowId });
    }
  }

  const results = await Promise.allSettled([
    openPromise,
    savePendingSelection(payload),
    flashCaptureBadge(tab?.id),
  ]);

  for (const res of results) {
    if (res.status === 'rejected') {
      console.warn('[FlawGate] Context menu handler partial failure:', res.reason);
    }
  }
});

// Clear capture badge once the side panel confirms receipt
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'FLAWGATE_CLEAR_BADGE') {
    (async () => {
      try {
        if (chrome.action?.setBadgeText) {
          await chrome.action.setBadgeText({ text: '' });
        }
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: String(err) });
      }
    })();
    return true;
  }
  return false;
});

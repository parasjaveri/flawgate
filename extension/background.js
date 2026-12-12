// Chrome MV3. Open the window's panel while the context menu gesture is active.
// Only the selected passage moves between the worker and the panel.
const menus = new Map([
  ['flawgate-request', ['request', 'Use as request']],
  ['flawgate-reply', ['reply', 'Check as reply']],
  ['flawgate-audit-selection', ['audit', 'Check with FlawGate']],
  ['flawgate-grade-selection', ['grade', 'Cut Bloat with FlawGate']],
]);
const prefix = 'flawgate:selection:';

async function configure() {
  await chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true});
  // Erase old releases' persistent fallback and their unscoped selection.
  await Promise.all([chrome.storage.local.remove('flawgatePendingSelection'),
    chrome.storage.session.remove('flawgatePendingSelection')]);
}

async function install() {
  await chrome.contextMenus.removeAll();
  for (const [id,[,title]] of menus) chrome.contextMenus.create({id,title,contexts:['selection']});
  await configure();
}
chrome.runtime.onInstalled.addListener(install);
chrome.runtime.onStartup.addListener(configure);

chrome.contextMenus.onClicked.addListener(async (info,tab) => {
  const action = menus.get(info.menuItemId);
  const selectedText = info.selectionText?.trim();
  const windowId = tab?.windowId;
  if (!action || !selectedText || windowId == null) return;
  const opening = chrome.sidePanel.open({windowId});
  const key = prefix + windowId + ':' + crypto.randomUUID();
  try {
    await Promise.all([opening, chrome.storage.session.set({
      [key]: {mode:action[0], selectedText, timestamp:Date.now()},
    })]);
  } catch {
    await chrome.storage.session.remove(key);
    console.warn('FlawGate could not transfer the selection. Paste it into the panel.');
  }
});

chrome.windows.onRemoved.addListener(async id=>{
  const keys = Object.keys(await chrome.storage.session.get(null));
  await chrome.storage.session.remove(keys.filter(key=>key.startsWith(prefix+id+':')));
});

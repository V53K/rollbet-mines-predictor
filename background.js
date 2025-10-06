// Nyx Vault: Silent watcher
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getData') {
    chrome.storage.local.get(['gameData'], (res) => sendResponse(res.gameData || []));
  } else if (request.action === 'clearData') {
    chrome.storage.local.set({ gameData: [] });
  }
  return true; // Async response
});
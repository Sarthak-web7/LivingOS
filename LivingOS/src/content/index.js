// Content script: runs in every page matched in manifest.json.
// Chrome loads it as a classic script, so it must not import other modules.

const MSG = { GET_PAGE_INFO: 'GET_PAGE_INFO' }

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === MSG.GET_PAGE_INFO) {
    sendResponse({ title: document.title, url: location.href })
  }
  return false
})

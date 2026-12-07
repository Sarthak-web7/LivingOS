// Message types shared by the popup, options page, background and content script.
// Content scripts can't use ES module imports at runtime, so the content script
// keeps its own copy of the strings it needs; keep the two in sync.
export const MSG = {
  PING: 'PING',
  GET_PAGE_INFO: 'GET_PAGE_INFO',
}

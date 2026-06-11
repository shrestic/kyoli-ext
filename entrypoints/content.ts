export default defineContentScript({
  matches: ['<all_urls>'],
  async main() {
    // Content-script behavior is implemented in Tasks 9–12.
    console.debug('[kyoli] content script loaded');
  },
});

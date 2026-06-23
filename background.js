chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !tab.url?.startsWith("https://www.douban.com/group/")) {
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "DOUBAN_RENTAL_TOGGLE" });
  } catch {
    // The content script may not be ready yet; the in-page launcher remains available.
  }
});

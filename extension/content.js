(() => {
  "use strict";

  const TAG = "dpt-share-capture";

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== TAG || typeof data.text !== "string") return;

    try {
      chrome.runtime.sendMessage({
        type: "share-text",
        kind: String(data.kind || ""),
        text: data.text.slice(0, 5000),
        url: location.href,
      }).catch(() => {});
    } catch {
      
    }
  });
})();

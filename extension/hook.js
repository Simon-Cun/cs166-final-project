(() => {
  "use strict";

  const TAG = "dpt-share-capture";
  if (window[TAG]) return; 
  Object.defineProperty(window, TAG, { value: true });


  const post = window.postMessage.bind(window);
  const origin = window.location.origin;

  function emit(kind, text) {
    if (typeof text !== "string" || !text.trim()) return;
    try {
      post({ source: TAG, kind, text }, origin);
    } catch {

    }
  }


  function wrap(proto, name, report) {
    const original = proto && proto[name];
    if (typeof original !== "function") return;
    const wrapped = {
      [name](...args) {
        try {
          report(args);
        } catch {
          
        }
        return original.apply(this, args);
      },
    }[name];
    Object.defineProperty(proto, name, {
      value: wrapped,
      writable: true,
      configurable: true,
      enumerable: false,
    });
  }


  wrap(window.Clipboard && Clipboard.prototype, "writeText", ([text]) => {
    emit("clipboard.writeText", String(text));
  });

  
  wrap(window.Clipboard && Clipboard.prototype, "write", ([items]) => {
    if (!items) return;
    for (const item of items) {
      if (!item || !item.types || !item.types.includes("text/plain")) continue;
      Promise.resolve(item.getType("text/plain"))
        .then((blob) => blob.text())
        .then((text) => emit("clipboard.write", text))
        .catch(() => {});
    }
  });


  wrap(window.Navigator && Navigator.prototype, "share", ([data]) => {
    if (!data) return;
    const text = data.text || "";

    emit("navigator.share", data.url && !text.includes(data.url) ? `${text}\n${data.url}` : text);
  });


  window.addEventListener(
    "copy",
    () => {
      const el = document.activeElement;
      let text = "";
      if (el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT") &&
          typeof el.selectionStart === "number") {
        text = el.value.slice(el.selectionStart, el.selectionEnd);
      }
      if (!text) {
        const sel = document.getSelection();
        text = sel ? sel.toString() : "";
      }
      emit("copy.selection", text);
    },
    true,
  );

  window.addEventListener("copy", (event) => {
    const data = event.clipboardData && event.clipboardData.getData("text/plain");
    emit("copy.clipboardData", data);
  });
})();

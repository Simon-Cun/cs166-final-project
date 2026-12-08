const accountEl = document.getElementById("account");
const list = document.getElementById("list");

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}



function renderAccount(session) {
  accountEl.replaceChildren();

  if (session) {
    const out = el("button", { type: "button", className: "btn-outline", textContent: "Sign out" });
    out.addEventListener("click", async () => {
      out.disabled = true;
      await chrome.runtime.sendMessage({ type: "logout" });
    });
    const name = session.player.username;
    accountEl.append(el("div", { className: "row" },
      el("div", { className: "who" },
        el("span", { className: "mono-square", textContent: name.charAt(0).toUpperCase() }),
        el("span", {}, el("span", { className: "label", textContent: "Signed in as" }), el("strong", { textContent: name }))),
      out));
    return;
  }

  const username = el("input", { placeholder: "Username", autocomplete: "username", required: true });
  const password = el("input", { type: "password", placeholder: "Password", autocomplete: "current-password", required: true });
  const submit = el("button", { type: "submit", textContent: "Sign in" });
  const error = el("div", { className: "err" });
  const form = el("form", {},
    el("h2", { className: "form-title", textContent: "Sign in" }),
    el("p", { className: "muted", textContent: "Sign in to save shares to your account." }),
    username, password, submit, error);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    submit.disabled = true;
    error.textContent = "";
    let res;
    try {
      res = await chrome.runtime.sendMessage({
        type: "login", username: username.value.trim(), password: password.value,
      });
    } catch (err) {
      res = { ok: false, error: `Extension error: ${err.message}` };
    }
    if (!res) {
      res = { ok: false, error: "No reply from the extension's background. Reload the extension at chrome://extensions, then try again." };
    }
    if (!res.ok) {
      error.textContent = res.error || `Sign-in failed (${res.reason || "unknown"}).`;
      submit.disabled = false;
    }
  });
  accountEl.append(form);
}


function pill(text) {
  return el("span", { className: "pill", textContent: text });
}

function statusLine(c, signedIn) {
  const line = el("div", { className: "status" });
  const who = c.username ? ` (${c.username})` : "";
  switch (c.status) {
    case "submitted":
      line.classList.add("ok");
      line.append(pill(`Saved to your account${who}`));
      break;
    case "already":
      line.classList.add("ok");
      line.append(pill(`Already logged${who}`));
      break;
    case "sending":
      line.classList.add("pending");
      line.append(pill("Sending…"));
      break;
    case "error": {
      line.classList.add("error");
      const retry = el("button", { type: "button", className: "btn-outline", textContent: "Retry" });
      retry.addEventListener("click", () => {
        retry.disabled = true;
        chrome.runtime.sendMessage({ type: "retry", id: c.id });
      });
      line.append(pill(c.error || "Couldn't save."), retry);
      break;
    }
    default:
      line.classList.add("pending");
      line.append(pill(signedIn ? "Waiting to send…" : "Not sent. Sign in to save it."));
  }
  return line;
}

function renderCaptures(captures, signedIn) {
  list.replaceChildren();
  if (!captures.length) {
    list.append(el("div", { className: "empty" },
      el("p", { className: "muted", textContent: "Nothing yet. Click Share in Wordle, Connections or Krillion." })));
    return;
  }
  for (const c of captures) {
    const copy = el("button", { type: "button", className: "btn-outline", textContent: "Copy" });
    copy.addEventListener("click", async () => {
      await navigator.clipboard.writeText(c.text);
      copy.textContent = "Copied";
    });
    const when = new Date(c.capturedAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    const time = el("span", { className: "time", textContent: when });
    if (c.incognito) time.append(el("span", { className: "tag", textContent: "Incognito" }));
    const label = el("span", {},
      el("span", { className: "game" }, c.game, el("span", { className: "puzzle", textContent: `#${c.puzzle}` })),
      time);

    list.append(el("div", { className: "capture" },
      el("div", { className: "meta" }, label, copy),
      el("pre", { textContent: c.text }),
      statusLine(c, signedIn)));
  }
}



let state = { captures: [], session: null };

function render() {
  renderAccount(state.session);
  renderCaptures(state.captures, Boolean(state.session));
}

chrome.storage.local.get(["captures", "session"]).then(({ captures = [], session = null }) => {
  state = { captures, session };
  render();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.captures) state.captures = changes.captures.newValue || [];
  if (changes.session) {
    state.session = changes.session.newValue || null;
    renderAccount(state.session);
  }
  renderCaptures(state.captures, Boolean(state.session));
});

document.getElementById("clear").addEventListener("click", () => chrome.storage.local.remove("captures"));

document.getElementById("open-site").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "open-site" });
});

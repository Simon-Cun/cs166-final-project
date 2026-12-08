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
    accountEl.append(el("div", { className: "row" },
      el("span", {}, "Signed in as ", el("strong", { textContent: session.player.username })),
      out));
    return;
  }

  const username = el("input", { placeholder: "Username", autocomplete: "username", required: true });
  const password = el("input", { type: "password", placeholder: "Password", autocomplete: "current-password", required: true });
  const submit = el("button", { type: "submit", textContent: "Sign in" });
  const error = el("div", { className: "err" });
  const form = el("form", {},
    el("div", { className: "muted", textContent: "Sign in to save shares to your account." }),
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


function statusLine(c, signedIn) {
  const line = el("div", { className: "status" });
  const who = c.username ? ` (${c.username})` : "";
  switch (c.status) {
    case "submitted":
      line.classList.add("ok");
      line.append(`Saved to your account${who}`);
      break;
    case "already":
      line.classList.add("ok");
      line.append(`Already logged${who}`);
      break;
    case "sending":
      line.classList.add("pending");
      line.append("Sending…");
      break;
    case "error": {
      line.classList.add("error");
      const retry = el("button", { type: "button", className: "btn-outline", textContent: "Retry" });
      retry.addEventListener("click", () => {
        retry.disabled = true;
        chrome.runtime.sendMessage({ type: "retry", id: c.id });
      });
      line.append(el("span", { textContent: c.error || "Couldn't save." }), retry);
      break;
    }
    default:
      line.classList.add("pending");
      line.append(signedIn ? "Waiting to send…" : "Not sent. Sign in to save it.");
  }
  return line;
}

function renderCaptures(captures, signedIn) {
  list.replaceChildren();
  if (!captures.length) {
    list.append(el("p", { className: "muted", textContent: "Nothing yet. Click Share in Wordle, Connections or Krillion." }));
    return;
  }
  for (const c of captures) {
    const copy = el("button", { type: "button", className: "btn-outline", textContent: "Copy" });
    copy.addEventListener("click", async () => {
      await navigator.clipboard.writeText(c.text);
      copy.textContent = "Copied";
    });
    const label = el("span", {},
      el("strong", { textContent: `${c.game} #${c.puzzle}` }),
      `${new Date(c.capturedAt).toLocaleString()}${c.incognito ? " · Incognito" : ""}`);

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

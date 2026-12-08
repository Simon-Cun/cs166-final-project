importScripts("config.js");

const MAX_CAPTURES = 100;


const GAMES = [
  {

    name: "Wordle",
    header: /^Wordle ([\d,.]+) ([1-6X])\/6\*?/,
    puzzle: (m) => m[1].replace(/[,.]/g, ""),
  },
  {

    name: "Connections",
    header: /^Connections\s*\n\s*Puzzle #(\d+)/,
    puzzle: (m) => m[1],
  },
  {

    name: "Krillion",
    header: /^Krillion #(\d+)\b/,
    puzzle: (m) => m[1],
  },
];

const ALLOWED_HOSTS = new Set(["www.nytimes.com", "krillion.io"]);

const sending = new Set();


function canSend(c) {
  return c.status === "pending" || c.status === "error" ||
    (c.status === "sending" && !sending.has(c.id));
}

function normalize(text) {
  return text.replace(/\r\n?/g, "\n").replace(/^﻿/, "").trim();
}

function identify(text) {
  for (const game of GAMES) {
    const m = game.header.exec(text);
    if (m) return { game: game.name, puzzle: game.puzzle(m) };
  }
  return null;
}


let queue = Promise.resolve();
function serial(fn) {
  const run = queue.then(fn);
  queue = run.catch(() => {});
  return run;
}

async function getCaptures() {
  const { captures = [] } = await chrome.storage.local.get("captures");
  return captures;
}

async function getSession() {
  const { session = null } = await chrome.storage.local.get("session");
  return session;
}

function updateCapture(id, patch) {
  return serial(async () => {
    const captures = await getCaptures();
    const c = captures.find((x) => x.id === id);
    if (!c) return null;
    Object.assign(c, patch);
    await chrome.storage.local.set({ captures });
    return c;
  });
}

function addCapture(capture) {
  return serial(async () => {
    const captures = await getCaptures();
    const i = captures.findIndex(
      (c) => c.game === capture.game && c.puzzle === capture.puzzle && c.text === capture.text,
    );
    let stored;
    if (i !== -1) {
      [stored] = captures.splice(i, 1);
      stored.capturedAt = capture.capturedAt;
    } else {
      stored = capture;
    }
    captures.unshift(stored);
    await chrome.storage.local.set({ captures: captures.slice(0, MAX_CAPTURES) });
    return { capture: stored, isNew: i === -1 };
  });
}

async function api(path, { method = "GET", token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Token ${token}`;
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {}
  return { status: res.status, data };
}

async function submit(id) {
  if (sending.has(id)) return;
  const session = await getSession();
  if (!session) return;
  const capture = (await getCaptures()).find((c) => c.id === id);
  if (!capture || !canSend(capture)) return;

  sending.add(id);
  try {
    await updateCapture(id, { status: "sending", error: null });
    let res;
    try {
      res = await api("/results/", {
        method: "POST",
        token: session.token,
        body: { game: capture.game, share_text: capture.text },
      });
    } catch {
      await updateCapture(id, { status: "error", error: "Couldn't reach the server." });
      return;
    }

    if (res.status === 201) {
      await updateCapture(id, { status: "submitted", username: session.player.username, error: null });
    } else if (res.status === 409) {
      await updateCapture(id, { status: "already", username: session.player.username, error: null });
    } else if (res.status === 401) {
      // Token no longer valid: sign out and keep the capture for next sign-in.
      await chrome.storage.local.remove("session");
      await updateCapture(id, { status: "pending", error: null });
    } else {
      const msg = (res.data && res.data.error) || `Server error (${res.status}).`;
      await updateCapture(id, { status: "error", error: msg });
    }
  } finally {
    sending.delete(id);
  }
}

async function submitAllSendable() {
  const captures = await getCaptures();
  for (const c of captures.slice().reverse()) {
    if (canSend(c)) await submit(c.id);
  }
}

async function login(username, password) {
  let res;
  try {
    res = await api("/auth/login/", { method: "POST", body: { username, password } });
  } catch {
    return { ok: false, error: "Couldn't reach the server." };
  }
  if (res.status !== 200 || !res.data || !res.data.token) {
    return { ok: false, error: (res.data && res.data.error) || `Sign-in failed (${res.status}).` };
  }
  await chrome.storage.local.set({ session: { token: res.data.token, player: res.data.player } });
  submitAllSendable();
  return { ok: true };
}

async function logout() {
  const session = await getSession();
  await chrome.storage.local.remove("session");
  if (session) {
    api("/auth/logout/", { method: "POST", token: session.token }).catch(() => {});
  }
  return { ok: true };
}

function waitForTabLoad(tabId) {
  return new Promise((resolve) => {
    function listener(id, info) {
      if (id === tabId && info.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function openSite() {
  const session = await getSession();
  const tab = await chrome.tabs.create({ url: `${WEB_URL}/` });
  if (!session || tab.id === undefined) return { ok: true, signedIn: false };

  await waitForTabLoad(tab.id);
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: "MAIN",
      args: [{ token: session.token, player: session.player }],
      func: (s) => {
        localStorage.setItem("session", JSON.stringify(s));
        window.dispatchEvent(new Event("session-change"));
      },
    });
    return { ok: true, signedIn: true };
  } catch (err) {
    console.error("Couldn't sign the website in:", err);
    return { ok: true, signedIn: false };
  }
}

async function handleShare(msg, sender) {
  let host = "";
  try {
    host = new URL(sender.url || msg.url).hostname;
  } catch {}
  if (!ALLOWED_HOSTS.has(host)) return { ok: false, reason: "host" };

  const text = normalize(msg.text);
  const id = identify(text);
  if (!id) return { ok: false, reason: "not-a-share" };

  const { capture, isNew } = await addCapture({
    id: crypto.randomUUID(),
    ...id,
    text,
    via: msg.kind,
    host,
    incognito: Boolean(sender.tab && sender.tab.incognito),
    capturedAt: new Date().toISOString(),
    status: "pending",
    error: null,
  });

  if (isNew && sender.tab && sender.tab.id !== undefined) {
    chrome.action.setBadgeText({ tabId: sender.tab.id, text: "✓" }).catch(() => {});
    chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: "#ff8466" }).catch(() => {});
    chrome.action.setBadgeTextColor({ tabId: sender.tab.id, color: "#1a0905" }).catch(() => {});
  }
  submit(capture.id);
  return { ok: true, game: id.game, new: isNew };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || sender.id !== chrome.runtime.id) return;

  let work;
  if (msg.type === "share-text" && typeof msg.text === "string") {
    work = handleShare(msg, sender);
  } else if (sender.tab) {
    return;
  } else if (msg.type === "login") {
    work = login(String(msg.username || ""), String(msg.password || ""));
  } else if (msg.type === "logout") {
    work = logout();
  } else if (msg.type === "open-site") {
    work = openSite();
  } else if (msg.type === "retry") {
    work = submit(String(msg.id)).then(() => ({ ok: true }));
  } else {
    return;
  }

  work.then(sendResponse, (err) => {
    console.error(err);
    sendResponse({ ok: false, reason: "internal", error: `Internal error: ${err && err.message}` });
  });
  return true;
});

chrome.runtime.onInstalled.addListener(() => {
  serial(async () => {
    const captures = await getCaptures();
    let changed = false;
    for (const c of captures) {
      if (!c.id) { c.id = crypto.randomUUID(); changed = true; }
      if (!c.status) { c.status = "pending"; c.error = null; changed = true; }
    }
    if (changed) await chrome.storage.local.set({ captures });
  }).then(submitAllSendable);
});

chrome.runtime.onStartup.addListener(submitAllSendable);

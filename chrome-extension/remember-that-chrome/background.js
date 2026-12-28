// Save to Remember That: background.
// Saves go straight into Remember That in this browser: the extension runs the app's own
// save function (rtExtSave) inside a Remember That tab. If none is open, it opens one quietly
// in the background and closes it again a few seconds later. Nothing goes to any other server.

const DEFAULT_APP = "https://sv2-rememberthat.chels-c.workers.dev/";

async function appUrl() {
  try {
    const { app } = await chrome.storage.sync.get("app");
    if (app && /^https:\/\/[a-z0-9-]+\.chels-c\.workers\.dev\/?$/i.test(app)) return app.replace(/\/?$/, "/");
  } catch (e) {}
  return DEFAULT_APP;
}

// ---- finding or opening the Remember That tab ----
let madeTab = null, closeTimer = null;
function waitLoaded(id) {
  return new Promise((ok, no) => {
    const done = () => { chrome.tabs.onUpdated.removeListener(f); clearTimeout(tm); ok(); };
    const f = (tid, info) => { if (tid === id && info.status === "complete") done(); };
    chrome.tabs.onUpdated.addListener(f);
    const tm = setTimeout(() => { chrome.tabs.onUpdated.removeListener(f); no(new Error("Remember That didn't open")); }, 20000);
    chrome.tabs.get(id).then(t => { if (t.status === "complete") done(); }).catch(() => {});
  });
}
async function appTab() {
  const A = await appUrl();
  const tabs = await chrome.tabs.query({ url: A + "*" });
  const open = tabs.find(t => t.id !== madeTab) || tabs[0];
  if (open) {
    if (open.id === madeTab) clearTimeout(closeTimer);
    if (open.status !== "complete") await waitLoaded(open.id);
    return open.id;
  }
  const t = await chrome.tabs.create({ url: A, active: false, pinned: false });
  madeTab = t.id;
  await waitLoaded(t.id);
  return t.id;
}
function closeMadeTabSoon() {
  if (madeTab === null) return;
  clearTimeout(closeTimer);
  const id = madeTab;
  closeTimer = setTimeout(() => { chrome.tabs.remove(id).catch(() => {}); if (madeTab === id) madeTab = null; }, 8000);
}
chrome.tabs.onRemoved.addListener(id => { if (id === madeTab) madeTab = null; });

// Runs inside the Remember That tab, in the page itself.
function runInApp(p) {
  return new Promise(ok => {
    let n = 0;
    const go = () => {
      if (typeof window.rtExtSave === "function") ok(window.rtExtSave(p));
      else if (++n > 60) ok({ status: "old" });
      else setTimeout(go, 100);
    };
    go();
  });
}
async function callApp(payload) {
  const id = await appTab();
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: id }, world: "MAIN", args: [payload], func: runInApp });
    return (r && r.result) || { status: "error" };
  } finally {
    closeMadeTabSoon();
  }
}

// ---- pictures: Instagram and Facebook picture links expire, so keep a small copy ----
const PIC_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(cdninstagram\.com|fbcdn\.net)\//i;
async function keepPicture(url) {
  if (!url || !PIC_HOSTS.test(url)) return url || null;
  try {
    const res = await fetch(url, { credentials: "omit" });
    if (!res.ok) return null;
    const bmp = await createImageBitmap(await res.blob());
    const k = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await c.convertToBlob({ type: "image/jpeg", quality: 0.72 });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return "data:image/jpeg;base64," + btoa(bin);
  } catch (e) {
    return null;
  }
}

// ---- reading the page you're on (runs in that page) ----
function grabPage(extra) {
  const m = n => { const e = document.querySelector(`meta[property="${n}"],meta[name="${n}"]`); return e ? (e.content || "") : ""; };
  const clean = t => (t || "").replace(/\s+/g, " ").trim();
  const host = location.hostname;
  const social = /(^|\.)(instagram|facebook)\.com$/.test(host);
  let caption = "";
  if (social) {
    const h = document.querySelector('article h1,[role=dialog] h1,main h1,[data-ad-preview="message"],[data-ad-comet-preview="message"]');
    caption = clean(h && (h.innerText||h.textContent));
    if (!caption) {
      for (const v of [m("og:title"), m("og:description")]) {
        const q = clean(v).match(/[“"](.+)[”"]\s*\.?\s*$/s) || clean(v).match(/:\s*[“"](.+)[”"]/s);
        if (q && q[1].trim()) { caption = q[1].trim(); break; }
      }
    }
  }
  let img = m("og:image") || m("twitter:image");
  if (social) {
    let best = null, area = 0;
    document.querySelectorAll("article img,[role=dialog] img,main img").forEach(im => {
      const r = im.getBoundingClientRect(), a = r.width * r.height;
      if (im.complete && im.naturalWidth > 200 && r.width > 150 && a > area) { best = im; area = a; }
    });
    const vid = document.querySelector("article video[poster],main video[poster]");
    img = (best && (best.currentSrc || best.src)) || (vid && vid.poster) || img;
  }
  let link = location.href.split("#")[0];
  if (extra && extra.linkUrl) link = extra.linkUrl;
  const sel = clean(String(getSelection ? getSelection() : "")).slice(0, 500);
  return {
    link,
    title: extra && extra.linkUrl ? "" : clean(m("og:title") || document.title).slice(0, 120),
    caption: extra && extra.linkUrl ? "" : caption.slice(0, 2200),
    desc: clean(m("og:description") || m("description")).slice(0, 400),
    by: social ? "" : clean(m("og:site_name")).slice(0, 60),
    note: sel,
    img: extra && extra.srcUrl ? extra.srcUrl : img || null
  };
}

async function saveFromTab(tab, extra) {
  if (!tab || !/^https?:/.test(tab.url || "")) return { status: "cant" };
  const A = await appUrl();
  if ((tab.url || "").startsWith(A)) return { status: "self" };
  let d;
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: grabPage, args: [extra || null] });
    d = r && r.result;
  } catch (e) {
    d = { link: (extra && extra.linkUrl) || tab.url, title: tab.title || "" };
  }
  if (!d || !d.link) return { status: "cant" };
  d.img = await keepPicture(d.img);
  return saveData(d);
}
async function saveData(d) {
  if (d.img && !/^data:image\//.test(d.img)) d.img = await keepPicture(d.img);
  try { return await callApp(Object.assign({ action: "save" }, d)); }
  catch (e) { return { status: "error", msg: String(e && e.message || e) }; }
}

// ---- right-click menu ----
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "rt-page", title: "Save this page to Remember That", contexts: ["page", "video", "image", "selection"] });
    chrome.contextMenus.create({ id: "rt-link", title: "Save this link to Remember That", contexts: ["link"] });
  });
});
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const extra = {};
  if (info.menuItemId === "rt-link" && info.linkUrl) extra.linkUrl = info.linkUrl;
  if (info.mediaType === "image" && info.srcUrl) extra.srcUrl = info.srcUrl;
  const res = await saveFromTab(tab, extra);
  showToast(tab, res);
});

// a small message on the page after a right-click save
function toastInPage(r) {
  const old = document.getElementById("rt-ext-toast"); if (old) old.remove();
  const t = document.createElement("div");
  t.id = "rt-ext-toast";
  t.setAttribute("role", "status");
  t.style.cssText = "position:fixed;z-index:2147483647;left:50%;bottom:28px;transform:translateX(-50%);background:#fff;color:#2a1820;border:1px solid #f1dde6;border-left:6px solid #C42D66;padding:12px 18px;font:600 15px/1.35 system-ui,-apple-system,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.18);max-width:min(440px,90vw)";
  t.textContent = r.text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3600);
}
function resultText(res) {
  if (!res) return "Couldn't save that. Try again.";
  if (res.status === "saved") return res.maybe ? `Saved to ${res.catName}. It looks like "${res.maybe.title}", saved before.` : `Saved to ${res.catName}`;
  if (res.status === "dupe") return `Already saved in ${res.catName}`;
  if (res.status === "self") return "This is Remember That itself";
  if (res.status === "cant") return "This page can't be saved";
  if (res.status === "old") return "Remember That needs a refresh. Open it once, then try again.";
  return "Couldn't save that. Try again.";
}
function showToast(tab, res) {
  if (!tab || !/^https?:/.test(tab.url || "")) return;
  chrome.scripting.executeScript({ target: { tabId: tab.id }, func: toastInPage, args: [{ text: resultText(res) }] }).catch(() => {});
}

// ---- messages from the popup and the Save buttons on Instagram and Facebook ----
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    if (msg.type === "saveTab") return saveFromTab(await chrome.tabs.get(msg.tabId));
    if (msg.type === "savePost") return saveData(msg.d);
    if (msg.type === "act") return callApp(msg.p);
    if (msg.type === "openApp") {
      const A = await appUrl();
      const tabs = await chrome.tabs.query({ url: A + "*" });
      const t = tabs.find(x => x.id !== madeTab);
      if (t) { await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); }
      else await chrome.tabs.create({ url: A });
      return { status: "ok" };
    }
    return { status: "error" };
  })().then(reply, e => reply({ status: "error", msg: String(e && e.message || e) }));
  return true;
});

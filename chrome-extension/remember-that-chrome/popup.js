// Save to Remember That: the toolbar button. Opening it saves the page straight away.
const m = document.getElementById("m");
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const send = msg => chrome.runtime.sendMessage(msg);
// the categories people use most, shown first; the rest follow
const FIRST = ["recipes", "restaurants", "cafes", "places", "shopping", "home", "events", "shows", "gifts", "ideas"];
let cur = null;

function catsOf(r) {
  const all = r.cats || [];
  const top = FIRST.map(id => all.find(c => c.id === id)).filter(Boolean);
  const rest = all.filter(c => !FIRST.includes(c.id));
  return [...top, ...rest];
}
function draw(r) {
  if (!r || ["error", "bad", "gone"].includes(r.status)) return note("Couldn't save that", "Check you're online, then try again.");
  if (r.status === "cant") return note("This page can't be saved", "Try it on a web page, or on a post in Instagram or Facebook.");
  if (r.status === "self") return note("This is Remember That itself", "Open a page or a post you want to keep, then click the button.");
  if (r.status === "old") return note("Remember That needs a refresh", "Open Remember That once, then try again.");
  if (r.status === "binned") return note("Moved to the Bin", "It stays there for 30 days if you change your mind.");
  cur = r;
  const dupe = r.status === "dupe";
  const when = r.created ? new Date(r.created).toLocaleDateString("en-AU", { day: "numeric", month: "short" }) : "";
  m.innerHTML = `
  <div class="it">${r.img ? `<img src="${esc(r.img)}" alt="" referrerpolicy="no-referrer">` : `<span class="ph"></span>`}
   <div><b>${esc(r.title)}</b><span class="pill${dupe ? " dupe" : ""}">${dupe ? `Already saved in ${esc(r.catName)}${when ? ` · ${esc(when)}` : ""}` : `Saved to ${esc(r.catName)}`}</span></div></div>
  ${r.maybe ? `<div class="warn"><p>This looks like <b>${esc(r.maybe.title)}</b>, saved before in ${esc(r.maybe.catName)}.</p>
    <div class="row" style="margin:0"><button data-a="keep">Keep both</button><button data-a="bin">Bin this one</button></div></div>` : ""}
  <div class="lab">${dupe ? "Move it to" : "Not right? Move it to"}</div>
  <div class="chips">${catsOf(r).map(c => `<button data-cat="${esc(c.id)}" class="${r.cat === c.id ? "on" : ""}">${esc(c.name)}</button>`).join("")}
   <button data-cat="" class="${!r.cat ? "on" : ""}">Inbox</button></div>
  <div class="row"><button class="pri" data-a="open">Open Remember That</button>${dupe || r.maybe ? "" : `<button data-a="bin">Undo</button>`}</div>`;
}
function note(h, p) {
  m.innerHTML = `<div class="msg"><b>${esc(h)}</b>${esc(p)}</div><div class="row"><button class="pri" data-a="open">Open Remember That</button></div>`;
}

document.addEventListener("click", async e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.cat !== undefined && cur) {
    b.disabled = true;
    const r = await send({ type: "act", p: { action: "move", id: cur.id, cat: b.dataset.cat } });
    if (r && r.status === "moved") { r.status = cur.status === "dupe" ? "dupe" : "saved"; r.maybe = cur.maybe; draw(r); } else draw(r);
    return;
  }
  const a = b.dataset.a;
  if (a === "open") { await send({ type: "openApp" }); window.close(); }
  if (a === "bin" && cur) draw(await send({ type: "act", p: { action: "bin", id: cur.id } }));
  if (a === "keep" && cur) { const r = await send({ type: "act", p: { action: "keep", id: cur.id, other: cur.maybe && cur.maybe.id } }); if (r) { r.status = "saved"; delete r.maybe; } draw(r); }
});

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return draw({ status: "cant" });
  draw(await send({ type: "saveTab", tabId: tab.id }));
})();

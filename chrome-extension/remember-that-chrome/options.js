const DEF = "https://sv2-rememberthat.chels-c.workers.dev/";
const LIVE = /^https:\/\/[a-z0-9-]+\.chels-c\.workers\.dev\/?$/i;
const f = document.getElementById("app"), said = document.getElementById("said");
chrome.storage.sync.get("app").then(({ app }) => { f.value = app || DEF; });
document.getElementById("save").onclick = async () => {
  const v = f.value.trim();
  if (!LIVE.test(v)) { said.textContent = "That doesn't look like a Remember That address."; return; }
  await chrome.storage.sync.set({ app: v.replace(/\/?$/, "/") });
  said.textContent = "Saved.";
};
document.getElementById("reset").onclick = async () => {
  await chrome.storage.sync.remove("app"); f.value = DEF; said.textContent = "Back to the preview address.";
};

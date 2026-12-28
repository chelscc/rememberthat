// Save to Remember That: a small Save button on Instagram and Facebook posts and reels.
// It shows when you point at a post. Clicking it saves that post (link, caption, who posted
// it and a picture), not the whole page.
(() => {
  if (window.__rtSocial) return;
  window.__rtSocial = true;
  const IG = /(^|\.)instagram\.com$/.test(location.hostname);
  const clean = t => (t || "").replace(/\s+/g, " ").trim();
  const abs = h => { try { return new URL(h, location.href).href.split("#")[0]; } catch (e) { return ""; } };

  const POST_IG = /\/(p|reel|reels|tv)\/[\w-]+/;
  const POST_FB = /\/(posts|videos|reel|watch|permalink|photo|story\.php|share\/[prv])|story_fbid|fbid=|\/groups\/[^/]+\/(posts|permalink)\//;

  function postsIn(root) {
    if (IG) return [...root.querySelectorAll("article")].filter(a => a.querySelector("img,video"));
    return [...root.querySelectorAll('div[role="article"]')].filter(a => !a.parentElement || !a.parentElement.closest('div[role="article"]'))
      .filter(a => a.querySelector("img,video") && a.getBoundingClientRect().width > 300);
  }
  function linkOf(post) {
    const re = IG ? POST_IG : POST_FB;
    const a = [...post.querySelectorAll("a[href]")].map(x => x.getAttribute("href")).find(h => re.test(h || ""));
    if (a) return abs(a);
    if (re.test(location.pathname + location.search)) return location.href.split("#")[0];
    return "";
  }
  function captionOf(post) {
    if (IG) {
      const h = post.querySelector("h1");
      if (h) return clean((h.innerText||h.textContent));
      const spans = [...post.querySelectorAll("span[dir=auto],div[dir=auto]")].map(s => clean((s.innerText||s.textContent))).filter(t => t.length > 25);
      return spans.sort((a, b) => b.length - a.length)[0] || "";
    }
    const m = post.querySelector('[data-ad-preview="message"],[data-ad-comet-preview="message"]');
    if (m) return clean((m.innerText||m.textContent));
    const d = [...post.querySelectorAll("div[dir=auto]")].map(s => clean((s.innerText||s.textContent))).filter(t => t.length > 25);
    return d.sort((a, b) => b.length - a.length)[0] || "";
  }
  function byOf(post) {
    if (IG) {
      const a = [...post.querySelectorAll("header a[href]")].map(x => x.getAttribute("href")).find(h => /^\/[\w.]+\/?$/.test(h || ""));
      return a ? "@" + a.replace(/\//g, "") : "";
    }
    const h = post.querySelector("h2,h3,h4,strong");
    return clean(h && (h.innerText||h.textContent)).slice(0, 60);
  }
  function pictureOf(post) {
    let best = null, area = 0;
    post.querySelectorAll("img").forEach(im => {
      const r = im.getBoundingClientRect(), a = r.width * r.height;
      if (im.naturalWidth > 200 && r.width > 150 && a > area) { best = im; area = a; }
    });
    const v = post.querySelector("video[poster]");
    return (best && (best.currentSrc || best.src)) || (v && v.poster) || null;
  }

  function toast(text) {
    const old = document.getElementById("rt-ext-toast"); if (old) old.remove();
    const t = document.createElement("div");
    t.id = "rt-ext-toast"; t.setAttribute("role", "status"); t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3600);
  }

  function addButton(post) {
    if (post.querySelector(":scope > .rt-ext-save")) return;
    if (getComputedStyle(post).position === "static") post.style.position = "relative";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "rt-ext-save";
    b.title = "Save to Remember That";
    b.setAttribute("aria-label", "Save to Remember That");
    b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" fill="currentColor"/></svg><span>Save</span>';
    b.addEventListener("click", async e => {
      e.preventDefault(); e.stopPropagation();
      const link = linkOf(post);
      if (!link) { toast("Open the post first, then save it"); return; }
      b.disabled = true; b.querySelector("span").textContent = "Saving…";
      let res;
      try {
        res = await chrome.runtime.sendMessage({ type: "savePost", d: { link, caption: captionOf(post).slice(0, 2200), by: byOf(post), img: pictureOf(post) } });
      } catch (x) { res = null; }
      b.disabled = false;
      const ok = res && (res.status === "saved" || res.status === "dupe");
      b.querySelector("span").textContent = ok ? (res.status === "dupe" ? "Saved before" : "Saved") : "Save";
      b.classList.toggle("done", !!ok);
      toast(!res ? "Couldn't save that. Try again."
        : res.status === "saved" ? (res.maybe ? `Saved to ${res.catName}. It looks like "${res.maybe.title}", saved before. Click the Remember That button to keep both or bin one.` : `Saved to ${res.catName}`)
        : res.status === "dupe" ? `Already saved in ${res.catName}`
        : res.status === "old" ? "Remember That needs a refresh. Open it once, then try again."
        : "Couldn't save that. Try again.");
    }, true);
    post.appendChild(b);
  }

  let queued = false;
  const scan = () => { queued = false; postsIn(document).forEach(addButton); };
  new MutationObserver(() => { if (!queued) { queued = true; setTimeout(scan, 400); } })
    .observe(document.documentElement, { childList: true, subtree: true });
  scan();
})();

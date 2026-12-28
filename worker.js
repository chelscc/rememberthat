// Remember That: serves the app's files, plus one small helper.
// GET /api/meta?url=https://... reads that page's title, site name and photo,
// so a pasted link saves as "Dental Boutique Chatswood" instead of a long web address.
// Free on the Cloudflare Workers plan. Nothing is stored about the person.

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=86400" },
  });

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", middot: "·", copy: "©", reg: "®", trade: "™" };
function decode(t) {
  // Some sites encode twice (&amp;amp;), so decode until nothing changes
  for (let i = 0; i < 3; i++) {
    const n = t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, k) => {
      if (k[0] === "#") { const c = k[1].toLowerCase() === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; }
      return ENT[k.toLowerCase()] ?? m;
    });
    if (n === t) break;
    t = n;
  }
  return t;
}

function tidyTitle(t, site) {
  if (!t) return "";
  t = decode(t).replace(/\s+/g, " ").trim();
  const parts = t.split(/\s+[|–—·•]\s+|\s+-\s+/);
  if (parts.length > 1 && parts[0].length >= 4) t = parts[0];
  if (site && t.toLowerCase() === site.toLowerCase() && parts[1]) t = parts.slice(0, 2).join(" ");
  if (site && /^(home|home page|homepage|welcome|index)$/i.test(t)) t = site;
  return t.slice(0, 120);
}

async function readMeta(target) {
  const meta = { title: "", ogTitle: "", site: "", image: "", type: "", icon: "", touch: "" };
  const res = await fetch(target, {
    redirect: "follow",
    headers: { "user-agent": "Mozilla/5.0 (compatible; RememberThatBot/1.0)", accept: "text/html" },
    cf: { cacheTtl: 86400, cacheEverything: true },
    signal: AbortSignal.timeout(6000),
  });
  const type = res.headers.get("content-type") || "";
  if (!res.ok || !type.includes("text/html")) return null;
  let inTitle = false;
  await new HTMLRewriter()
    .on("title", {
      element(e) { inTitle = true; e.onEndTag(() => { inTitle = false; }); },
      text(t) { if (inTitle && meta.title.length < 300) meta.title += t.text; },
    })
    .on("meta", {
      element(e) {
        const k = (e.getAttribute("property") || e.getAttribute("name") || "").toLowerCase();
        const v = e.getAttribute("content") || "";
        if (k === "og:title" && !meta.ogTitle) meta.ogTitle = v;
        else if (k === "og:site_name" && !meta.site) meta.site = v;
        else if (k === "og:type" && !meta.type) meta.type = v;
        else if ((k === "og:image" || k === "og:image:secure_url" || k === "twitter:image") && !meta.image) meta.image = v;
      },
    })
    .on("link", {
      element(e) {
        const rel = (e.getAttribute("rel") || "").toLowerCase(), href = e.getAttribute("href") || "";
        if (!href) return;
        if (rel.includes("apple-touch-icon") && !meta.touch) meta.touch = href;
        else if (/(^|\s)icon(\s|$)/.test(rel) && !meta.icon) meta.icon = href;
      },
    })
    .transform(res)
    .text();
  const abs = v => { try { if (!v) return ""; const u = new URL(decode(v), res.url); return u.protocol === "https:" ? u.toString() : ""; } catch (_) { return ""; } };
  const site = decode(meta.site).replace(/\s+/g, " ").trim().slice(0, 60);
  return { title: tidyTitle(meta.ogTitle || meta.title, site), site, image: abs(meta.image), icon: abs(meta.touch || meta.icon), type: meta.type.toLowerCase().slice(0, 20) };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/meta") {
      if (request.method !== "GET") return json({ error: "GET only" }, 405);
      let target;
      try { target = new URL(url.searchParams.get("url") || ""); } catch (_) { return json({ error: "bad url" }, 400); }
      if (!/^https?:$/.test(target.protocol) || target.hostname === url.hostname) return json({ error: "bad url" }, 400);
      try {
        const m = await readMeta(target.toString());
        return m ? json(m) : json({ error: "no page" }, 404);
      } catch (_) {
        return json({ error: "could not read" }, 502);
      }
    }
    return env.ASSETS.fetch(request);
  },
};

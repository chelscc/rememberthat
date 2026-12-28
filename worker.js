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
  const meta = { title: "", ogTitle: "", site: "", image: "", type: "", icon: "", touch: "", alt: "", imgs: [], ld: "", bm: {} };
  let inLd = false;
  const res = await fetch(target, {
    redirect: "follow",
    headers: { "user-agent": "Mozilla/5.0 (compatible; RememberThatBot/1.0)", accept: "text/html" },
    cf: { cacheTtl: 86400, cacheEverything: true },
    signal: AbortSignal.timeout(6000),
  });
  const type = res.headers.get("content-type") || "";
  if ([401, 403, 429, 451].includes(res.status)) return { blocked: true };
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
        else if (/^(business:contact_data|place:location|og):(street_address|locality|region|postal_code|phone_number|latitude|longitude)$/.test(k)) meta.bm[k.split(":").pop()] = v;
        else if (["og:image", "og:image:url", "og:image:secure_url"].includes(k) && !meta.image) meta.image = v;
        else if (["twitter:image", "twitter:image:src"].includes(k) && !meta.alt) meta.alt = v;
        else if ((e.getAttribute("itemprop") || "").toLowerCase() === "image" && !meta.alt) meta.alt = v;
      },
    })
    .on("link", {
      element(e) {
        const rel = (e.getAttribute("rel") || "").toLowerCase(), href = e.getAttribute("href") || "";
        if (!href) return;
        if (rel === "image_src" && !meta.alt) meta.alt = href;
        else if (rel.includes("apple-touch-icon") && !meta.touch) meta.touch = href;
        else if (/(^|\s)icon(\s|$)/.test(rel) && !meta.icon) meta.icon = href;
      },
    })
    .on('script[type="application/ld+json"]', {
      element(e) { inLd = true; e.onEndTag(() => { inLd = false; }); },
      text(t) { if (inLd && meta.ld.length < 60000) meta.ld += t.text; },
    })
    .on("img", {
      element(e) {
        if (meta.imgs.length >= 30) return;
        const set = e.getAttribute("srcset") || e.getAttribute("data-srcset") || "";
        let src = e.getAttribute("data-src") || e.getAttribute("data-lazy-src") || e.getAttribute("src") || "";
        if (set) { const big = set.split(",").map(x => x.trim().split(/\s+/)).sort((a, b) => (parseInt(b[1]) || 0) - (parseInt(a[1]) || 0))[0]; if (big && big[0]) src = big[0]; }
        const w = parseInt(e.getAttribute("width") || "0", 10), h = parseInt(e.getAttribute("height") || "0", 10);
        const hint = (src + " " + (e.getAttribute("class") || "") + " " + (e.getAttribute("alt") || "") + " " + (e.getAttribute("id") || "")).toLowerCase();
        if (!src || /^data:/.test(src) || /\.svg(\?|$)/.test(src) || /logo|icon|sprite|pixel|spacer|avatar|gravatar|badge|emoji|flag|arrow|loader|placeholder|blank|1x1|tracking/.test(hint)) return;
        if ((w && w < 200) || (h && h < 120)) return;
        meta.imgs.push(src);
      },
    })
    .transform(res)
    .text();
  const abs = v => { try { if (!v) return ""; const u = new URL(decode(v), res.url); return u.protocol === "https:" ? u.toString() : ""; } catch (_) { return ""; } };
  let ldImg = "", ldPlace = null;
  const isPlace = o => { const t = [].concat(o["@type"] || []).join(" "); return /LocalBusiness|Organization|Place|Restaurant|Store|Dentist|Physician|Medical|Clinic|Cafe|Bar|Hotel|Gym|Salon|Spa|Shop|Bakery|Food|Health|Beauty|Lodging|Attraction|Venue|Park|Museum/i.test(t); };
  try {
    const findPlace = o => { if (!o || ldPlace) return; if (Array.isArray(o)) return o.forEach(findPlace); if (typeof o !== "object") return;
      if (isPlace(o) && o.address) { ldPlace = o; return; } if (o["@graph"]) findPlace(o["@graph"]); };
    meta.ld.split(/<\/script>/i).forEach(chunk => { try { findPlace(JSON.parse(chunk)); } catch (_) {} });
  } catch (_) {}
  try {
    const find = o => { if (!o || ldImg) return; if (Array.isArray(o)) return o.forEach(find); if (typeof o !== "object") return;
      const im = o.image || o.photo || o.primaryImageOfPage; if (im) { const v = typeof im === "string" ? im : Array.isArray(im) ? (typeof im[0] === "string" ? im[0] : im[0] && (im[0].url || im[0].contentUrl)) : (im.url || im.contentUrl); if (v) { ldImg = v; return; } }
      if (o["@graph"]) find(o["@graph"]); };
    meta.ld.split(/<\/script>/i).forEach(chunk => { try { find(JSON.parse(chunk)); } catch (_) {} });
  } catch (_) {}
  // Every usable photo on the page, best first, for the photo picker
  const seen = new Set(), images = [];
  for (const v of [meta.image, meta.alt, ldImg, ...meta.imgs].map(abs)) {
    if (!v) continue;
    const key = v.replace(/[?#].*$/, "").replace(/-\d{2,4}x\d{2,4}(?=\.\w+$)/, "");
    const sized = /-\d{2,4}x\d{2,4}\.\w+$/.test(v.replace(/[?#].*$/, ""));
    if (seen.has(key)) { const at = images.findIndex(x => x.k === key); if (at >= 0 && images[at].sized && !sized) images[at] = { k: key, v, sized }; continue; }
    seen.add(key); images.push({ k: key, v, sized });
    if (images.length >= 12) break;
  }
  const list = images.map(x => x.v), photo = list[0] || "";
  // Where it is: schema.org address first, then business meta tags
  const clean = v => decode(String(v || "")).replace(/\s+/g, " ").trim();
  let place = "", phone = "", hours = "";
  if (ldPlace) {
    const a = [].concat(ldPlace.address)[0] || {};
    place = typeof a === "string" ? clean(a) : [a.streetAddress, [a.addressLocality, a.addressRegion, a.postalCode].map(clean).filter(Boolean).join(" ")].map(clean).filter(Boolean).join(", ");
    phone = clean([].concat(ldPlace.telephone || [])[0]);
    const oh = ldPlace.openingHours || ldPlace.openingHoursSpecification;
    if (typeof oh === "string") hours = clean(oh);
    else if (Array.isArray(oh) && typeof oh[0] === "string") hours = clean(oh.join(", "));
  }
  if (!place && meta.bm.street_address) place = [meta.bm.street_address, [meta.bm.locality, meta.bm.region, meta.bm.postal_code].map(clean).filter(Boolean).join(" ")].map(clean).filter(Boolean).join(", ");
  if (!phone && meta.bm.phone_number) phone = clean(meta.bm.phone_number);
  const site = decode(meta.site).replace(/\s+/g, " ").trim().slice(0, 60);
  return { title: tidyTitle(meta.ogTitle || meta.title, site), site, image: photo, images: list, place: place.slice(0, 140), phone: phone.slice(0, 40), hours: hours.slice(0, 200), icon: abs(meta.touch || meta.icon), type: meta.type.toLowerCase().slice(0, 20) };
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
        if (m && m.blocked) return json({ error: "blocked" }, 404);
        return m ? json(m) : json({ error: "no page" }, 404);
      } catch (_) {
        return json({ error: "could not read" }, 502);
      }
    }
    return env.ASSETS.fetch(request);
  },
};

/* ---------- Save from Instagram and Facebook (Share to Remember That) ----------
   Free: no AI, no paid service. Sorting is done by simple word rules on this device.
   Ways in:
   1. ?save=<link>&cap=&ogt=&ogd=   from the Mac bookmark button (same format as v1)
   2. ?url=&text=&title=            from the Android / Chrome share menu (manifest share_target)
   3. Share inbox (Supabase)        from the iPhone Shortcut: the Shortcut adds a link with a
                                    write-only code, the app collects it with its private key.
   4. Import file                   Meta "Download your information" (JSON or ZIP, Instagram or Facebook)
*/
"use strict";
const RTS={
 url:"https://mbnvcpaenngygqsszewp.supabase.co",
 key:"sb_publishable_gauxWjkPx41W-zT3rsE4gA_3WPz9MxD",   // public key, safe in the app
 ver:1
};
I.laptop='<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>';
I.android='<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>';

/* ---- 1. Sorting rules ----
   Each rule: category id, words (1 point), strong words and hashtags (2 points).
   A save is filed straight into a category when it scores 2+ and clearly beats the next one.
   Anything unsure goes to the Inbox, where the usual Sort it picks still help. */
const RT_RULES=[
 ["recipes",
  /\b(recipes?|ingredients?|tbsp|tsp|tablespoons?|teaspoons?|bake[ds]?|baking|oven|air ?fryer|slow cooker|thermomix|marinade|meal ?prep|dinner ideas?|lunchbox|you(?:'ll)? need:|serves \d|cook(?:ing|ed)? (?:for|until)|stir|simmer|preheat)\b/,
  /#(recipes?|easyrecipes?|mealprep|dinnerideas|healthyrecipes|airfryer\w*|baking|homecooking|whatsfordinner|cookingathome|foodrecipes|thermomix)\b/],
 ["restaurants",
  /\b(restaurant|bistro|eatery|degustation|ramen|sushi|dumplings?|izakaya|yum cha|trattoria|pizzeria|steakhouse|wine bar|rooftop bar|cocktail bar|book a table|bookings?|reservations?|menu|chef'?s table|happy hour|bottomless|banquet|dinner at|lunch at|where to eat|best (?:pizza|burgers?|tacos|pasta|ramen|dumplings) in)\b/,
  /#(\w*eats|\w*foodie|\w*restaurants?|\w*dining|sydneyfood\w*|melbournefood\w*|brisbanefood\w*|perthfood\w*|adelaidefood\w*|goldcoastfood\w*|wheretoeat\w*)\b/],
 ["cafes",
  /\b(caf[eé]s?|coffee|brunch|latte|flat white|matcha|chai|espresso|bakery|patisserie|pastr(?:y|ies)|croissants?|smashed avo|breakfast spot)\b/,
  /#(\w*cafes?|\w*coffee|\w*brunch|\w*bakery|flatwhite)\b/],
 ["places",
  /\b(beach(?:es)?|hike|hiking|bush ?walk|coastal walk|lookout|waterfall|national park|island|road ?trip|day ?trip|weekend away|itinerary|things to do|hidden gem|travel guide|camping|glamping|holiday|getaway|airbnb|hotel|resort|staycation|swimming hole|rock pool|picnic spot)\b/,
  /#(travel\w*|wanderlust|roadtrip|\w*travel|\w*hiddengems?|visit\w+|seeaustralia|exploreaustralia|\w*beaches|hiking|\w*getaway|holiday\w*|staycation)\b/],
 ["events",
  /\b(festival|markets?|night market|concert|gig|tickets?|exhibition|pop[- ]up|workshop|on now|this weekend|save the date|launch party|live music|comedy show|fireworks|parade)\b/,
  /#(\w*festival|\w*markets?|\w*events?|whatson\w*|livemusic)\b/],
 ["shopping",
  /\b(shop now|on sale|sale|discount|% off|promo code|use code|link in bio|haul|outfit|ootd|dress(?:es)?|shoes|sneakers|handbag|jewellery|jewelry|skin ?care|serum|sunscreen|spf|moisturi[sz]er|makeup|lipstick|foundation|fragrance|perfume|kmart find|target find|aldi find|afterpay|restock|new arrivals?)\b/,
  /#(\w*fashion\w*|ootd|\w*style\b|\w*beauty\w*|\w*skincare\w*|\w*makeup\w*|\w*haul|kmartfinds?|aldifinds?|targetfinds?|sale|shopsmall\w*)\b/],
 ["products",
  /\b(gadget|tech|unboxing|product review|must[- ]haves?|amazon finds?|appliance|vacuum|headphones|kitchen gadget|game changer|worth the hype)\b/,
  /#(\w*gadgets?|amazonfinds?|techreview\w*|\w*musthaves?)\b/],
 ["home",
  /\b(decor|d[eé]cor|interiors?|interior design|renovation|reno|diy|garden(?:ing)?|house ?plants?|indoor plants?|home styling|cleaning (?:hack|tip)s?|organi[sz]ation|bedroom|bathroom|laundry|living room|paint colou?r|ikea hack|kmart hack|bunnings|shelving|feature wall|backyard|patio|cosy corner)\b/,
  /#(\w*decor\w*|\w*interiors?\w*|\w*renovation\w*|\w*reno\b|\w*homestyling|\w*diy\w*|\w*garden\w*|plantsofinstagram|cleaningtok|cleaninghacks?|\w*organi[sz]ation|ikeahack\w*|kmarthack\w*|homeinspo|houseinspo)\b/],
 ["shows",
  /\b(netflix|stan|binge|disney\+|prime video|hbo|apple tv|tv series|series|season \d|episode|movie|film|trailer|documentary|watch ?list|must watch|now streaming)\b/,
  /#(netflix\w*|\w*series|\w*movies?|\w*films?|bingewatch\w*|whattowatch)\b/],
 ["books",
  /\b(books|novels?|reading list|tbr|memoir|author|paperback|audiobook|book club|bookshop|bookstore|this book|new book|good book|must read)\b/,
  /#(booktok|bookstagram|\w*books?|\w*reads|tbr|bookclub|readinglist)\b/],
 ["gifts",
  /\b(gift ideas?|gifts? for|present for|stocking stuffers?|secret santa|christmas gifts?|birthday gifts?|for her|for him|for mum|for dad)\b/,
  /#(\w*gifts?|giftideas?|\w*giftguide|secretsanta)\b/],
 ["ideas",
  /\b(business|side hustle|small business|startup|entrepreneur|marketing|productivity|money tips?|budget(?:ing)?|invest(?:ing)?|superannuation|finance tips?|career|app idea|life hack|journal(?:ing)? prompts?)\b/,
  /#(\w*business\w*|sidehustle\w*|\w*entrepreneur\w*|\w*marketing\w*|\w*productivity|moneytips?|financetips?|personalfinance|\w*investing)\b/]
];
/* Category ids used above that this copy of the app doesn't have are skipped. */
function rtScore(text){
 const t=" "+String(text||"").toLowerCase().replace(/[’']/g,"'")+" ";
 const have=new Set(CATS.map(c=>c.id));const sc={};
 RT_RULES.forEach(([id,words,strong])=>{if(!have.has(id))return;let n=0;
  const w=t.match(new RegExp(words.source,"g"));if(w)n+=Math.min(3,w.length);
  const s=t.match(new RegExp(strong.source,"g"));if(s)n+=2*Math.min(3,s.length);
  if(n)sc[id]=n});
 /* the name of a category she made herself counts as a strong word */
 const own=new Set(((typeof S!=="undefined"&&S&&S.cats)||[]).map(c=>c&&c.id));
 CATS.forEach(c=>{if(!own.has(c.id))return;const nm=String(c.name||"").toLowerCase().replace(/&/g,"and").trim();if(nm.length<3)return;
  const re=new RegExp("(^|[^a-z])#?"+nm.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/\s+/g,"\\s*(?:and|&)?\\s*")+"($|[^a-z])");
  if(re.test(t.replace(/&/g,"and")))sc[c.id]=(sc[c.id]||0)+2});
 return sc}
function rtSort(text){const sc=rtScore(text),r=Object.entries(sc).sort((a,b)=>b[1]-a[1]);
 if(!r.length)return {cat:null,best:null,score:0};
 const [b,n]=r[0],second=r[1]?r[1][1]:0;
 return {cat:(n>=2&&n>second)||(n===1&&r.length===1)?b:null,best:b,score:n}}
/* better Inbox suggestions everywhere: try the rules first, then the app's old guess */
const rtOldGuess=guess;
guess=function(i){try{const r=rtSort([i.title,i.notes,i.link,i.post&&i.post.by,i.post&&i.post.caption,(i.coll||[]).join(" ")].join(" "));if(r.best)return r.best}catch(e){}return rtOldGuess(i)};

/* category picked in the iPhone Shortcut: accepts an id or a name ("Recipes", "Shows & Movies") */
function rtCatFrom(v){v=String(v||"").trim().toLowerCase();if(!v||/^(not sure|inbox|skip|none|just save)/.test(v))return null;
 const c=CATS.find(c=>c.id===v||String(c.name).toLowerCase()===v||String(c.name).toLowerCase().replace(/&/g,"and")===v.replace(/&/g,"and"));
 return c?c.id:null}

/* ---- 2. Turning a shared link into a save ---- */
function rtClean(u){u=String(u||"").trim();const m=u.match(/https?:\/\/[^\s<>"']+/i);if(m)u=m[0];
 if(!/^https?:\/\//i.test(u))return "";
 try{const x=new URL(u);
  ["igsh","igshid","utm_source","utm_medium","utm_campaign","utm_content","fbclid","mibextid","rdid","s","ref","__cft__[0]","__tn__"].forEach(k=>x.searchParams.delete(k));
  x.hash="";let out=x.href.replace(/\?$/,"");return out}catch(e){return ""}}
function rtKind(link){const l=link.toLowerCase();
 if(/instagram\.com/.test(l))return {so:"Instagram",kind:/\/(reels?|tv)\//.test(l)?"video":"photo",word:/\/(reels?|tv)\//.test(l)?"reel":"post"};
 if(/facebook\.com|fb\.watch|fb\.me/.test(l))return {so:"Facebook",kind:/\/(videos?|watch|reel)\b|fb\.watch/.test(l)?"video":"photo",word:/\/(videos?|watch|reel)\b|fb\.watch/.test(l)?"video":"post"};
 return null}
function rtByFromLink(link){try{const x=new URL(link),p=x.pathname.split("/").filter(Boolean);
 if(/instagram\.com/.test(x.host)&&p[0]&&!/^(p|reel|reels|tv|stories|explore)$/.test(p[0]))return "@"+p[0];
 if(/facebook\.com/.test(x.host)&&p[0]&&!/^(share|watch|groups|reel|photo|photo\.php|permalink\.php|story\.php|events|marketplace|profile\.php)$/.test(p[0]))return p[0].replace(/[._-]+/g," ");
 if(/facebook\.com/.test(x.host)&&p[0]==="groups"&&p[1]&&!/^\d+$/.test(p[1]))return p[1].replace(/[._-]+/g," ")}catch(e){}return ""}
function rtTitle(cap,k,by,fallback){cap=String(cap||"").replace(/#\w+/g,"").replace(/\s+/g," ").trim();
 if(cap){let t=cap.split(/(?<=[.!?])\s|\s[-–|•]\s/)[0].trim();if(t.length>70)t=t.slice(0,67).replace(/\s+\S*$/,"")+"…";if(t.length>=4)return t}
 if(fallback)return String(fallback).slice(0,80);
 return k?`${k.so} ${k.word}${by?" from "+by:""}`:"Saved link"}
const rtBare=l=>String(l||"").replace(/^(https?:\/\/)?(www\.|m\.)?/i,"").replace(/\/$/,"").toLowerCase();
function rtFind(link){const bare=rtBare(link);return S.items.find(i=>!i.deleted&&i.link&&rtBare(i.link)===bare)}
/* d: {link, caption, title, note, cat, img, by, when, coll} -> returns {item, isNew} */
function rtAdd(d,opts){opts=opts||{};const link=rtClean(d.link);if(!link)return null;
 const old=rtFind(link);
 if(old){let ch=false;if(d.img&&!old.img){old.img=d.img;ch=true}
  if(d.caption&&old.post&&!old.post.caption){old.post.caption=d.caption;ch=true}
  if(d.coll&&!(old.coll||[]).includes(d.coll)){old.coll=[...(old.coll||[]),d.coll];ch=true}
  return {item:old,isNew:false,changed:ch}}
 const k=rtKind(link),by=d.by||rtByFromLink(link),cap=String(d.caption||"").trim().slice(0,2200);
 const picked=rtCatFrom(d.cat);
 const tag=v=>v?"#"+String(v).replace(/^@/,"").replace(/\s+/g,"").toLowerCase():"";
 const r=rtSort([cap,d.title,d.desc,d.note,by,tag(by),d.coll,tag(d.coll),link.replace(/https?:\/\/[^/]+/,"").replace(/[\/_-]+/g," ")].join(" "));
 const cat=picked||r.cat||null;
 const it={id:"sh"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),
  title:rtTitle(cap,k,by,d.title),cat,sub:"",notes:String(d.note||"").slice(0,500),place:"",
  link:link.replace(/^https?:\/\//i,""),img:d.img||null,f:{},done:false,rating:0,deleted:null,
  created:d.when||Date.now(),coll:d.coll?[d.coll]:[],from:opts.from||"share",
  post:k||cap?{by:by||(k?k.so:""),kind:k?k.kind:"photo",caption:cap}:undefined};
 if(!it.post)delete it.post;
 if(d.coll){S.colls=S.colls||[];if(!S.colls.includes(d.coll))S.colls.push(d.coll)}
 S.items.unshift(it);return {item:it,isNew:true}}
function rtSavedMsg(it){const c=it.cat?catById(it.cat):null;return c?`Saved to ${c.name}`:"Saved to your Inbox"}

/* ---- 3. Reading what arrived in the address (bookmark button, Android share) ---- */
let rtCoverFor=null;
function rtFromAddress(){let p;try{p=new URLSearchParams(location.search)}catch(e){return}
 const raw=p.get("save")||p.get("url")||((p.get("text")||"").match(/https?:\/\/\S+/)||[])[0]||((p.get("title")||"").match(/https?:\/\/\S+/)||[])[0];
 if(!raw)return;
 const capOf=()=>{const clean=t=>(t||"").replace(/\s+/g," ").trim();let c=clean(p.get("cap"));if(c)return c;
  for(const k of ["ogt","ogd"]){const v=clean(p.get(k));if(!v)continue;const m=v.match(/[“"](.+)[”"]\s*\.?\s*$/s)||v.match(/:\s*[“"](.+)[”"]/s);if(m&&m[1].trim())return m[1].trim()}
  const d=clean(p.get("ogd"));if(d&&!/^\d[\d,.kKmM]*\s+(likes?|comments?|followers)/i.test(d))return d;
  const tx=clean((p.get("text")||"").replace(/https?:\/\/\S+/g,""));return tx};
 const res=rtAdd({link:raw,caption:capOf(),title:p.get("save")?"":(p.get("title")||"").replace(/https?:\/\/\S+/g,"").trim(),note:p.get("note")||"",cat:p.get("cat")},{from:p.get("save")?"bookmark":"share"});
 try{history.replaceState(null,"",location.pathname+location.hash)}catch(e){}
 if(!res){toast("That isn't a link I can save");return}
 rtCoverFor=res.item.id;save();render();
 toast(res.isNew?rtSavedMsg(res.item):"You've already saved this one",res.isNew?()=>{rtUndo([res.item.id])}:undefined)}
function rtUndo(ids){S.items=S.items.filter(i=>!ids.includes(i.id));save();render()}
/* the Mac bookmark sends a small picture of the post a moment later */
window.addEventListener("message",e=>{const d=e.data;if(!d||d.rt!=="cover"||typeof d.img!=="string")return;
 if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d.img)||d.img.length>1500000)return;
 const it=rtCoverFor&&S.items.find(i=>i.id===rtCoverFor);if(!it||it.img)return;
 const want=rtClean(d.link).replace(/^https?:\/\//i,"");if(want&&rtBare(want)!==rtBare(it.link))return;
 it.img=d.img;save();render();try{e.source&&e.source.postMessage("rt-ack","*")}catch(x){}});

/* ---- 4. iPhone: the share inbox ----
   The app keeps a private key (never leaves this device except to collect links).
   The Shortcut gets a separate save code that can only ADD a link, never read. */
const RTK="rt-share-key";
function rtKey(make){let k=null;try{k=localStorage.getItem(RTK)}catch(e){}
 if(!k&&make){const a=new Uint8Array(32);crypto.getRandomValues(a);k="rk_"+[...a].map(b=>b.toString(16).padStart(2,"0")).join("");try{localStorage.setItem(RTK,k)}catch(e){}}
 return k}
async function rtRpc(fn,body){const r=await fetch(`${RTS.url}/rest/v1/rpc/${fn}`,{method:"POST",headers:{apikey:RTS.key,"Content-Type":"application/json"},body:JSON.stringify(body)});
 const t=await r.text();let j=null;try{j=JSON.parse(t)}catch(e){}
 if(!r.ok)throw Object.assign(new Error((j&&j.message)||("HTTP "+r.status)),{status:r.status,code:j&&j.code});return j}
let rtCode=null,rtState="idle",rtBusy=false;   // rtState: idle | ok | off (inbox not set up yet) | err
async function rtOpen(){const k=rtKey(true);try{rtCode=await rtRpc("share_open",{p_key:k});rtState="ok"}catch(e){rtState=e.status===404||e.code==="PGRST202"?"off":"err"}return rtCode}
async function rtPull(){if(rtBusy||!rtKey(false))return;rtBusy=true;try{
  const rows=await rtRpc("share_take",{p_key:rtKey(false)});rtState="ok";if(!Array.isArray(rows)||!rows.length)return;
  const added=[];rows.forEach(r=>{const res=rtAdd({link:r.url,note:r.note,cat:r.cat,caption:r.caption,when:Date.parse(r.created_at)||Date.now()},{from:"iphone"});if(res&&res.isNew)added.push(res.item)});
  if(!added.length)return;save();render();
  if(added.length===1)toast(rtSavedMsg(added[0])+" from your iPhone",()=>rtUndo([added[0].id]));
  else{const n=added.filter(i=>i.cat).length;toast(`${added.length} saves from your iPhone: ${n} sorted, ${added.length-n} in your Inbox`)}
 }catch(e){if(e.status===404||e.code==="PGRST202")rtState="off"}finally{rtBusy=false}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)rtPull()});

/* ---- 5. Importing old saves from Meta's "Download your information" ---- */
function rtWalk(j){const out=[];let coll=null;
 const isPost=u=>/^https?:\/\/(www\.|m\.)?(instagram\.com|facebook\.com|fb\.watch)\//i.test(u)&&!/\/(accounts|settings|help|policies|privacy)\b/i.test(u);
 const tsOf=o=>{if(!o||typeof o!=="object")return 0;for(const k of ["timestamp","creation_timestamp","added_time","saved_on"]){const v=o[k];if(typeof v==="number")return v<1e12?v*1000:v}return 0};
 const walk=(o,ctx)=>{if(!o||typeof o!=="object")return;
  if(Array.isArray(o)){o.forEach(x=>walk(x,ctx));return}
  /* Instagram saved_collections: a "Collection" row names the collection for the rows after it */
  const sm=o.string_map_data||o.label_values;
  if(o.title==="Collection"&&sm&&sm.Name&&sm.Name.value){coll=String(sm.Name.value).slice(0,40);return}
  let link=null,by=null,when=tsOf(o)||ctx.when||0,text=null;
  if(sm&&typeof sm==="object"&&!Array.isArray(sm)){for(const v of Object.values(sm)){if(v&&v.href&&isPost(v.href))link=v.href;if(v&&typeof v.timestamp==="number"&&v.timestamp)when=v.timestamp*1000}
   if(o.title&&typeof o.title==="string"&&o.title!=="Collection")by=o.title}
  for(const k of ["href","url","uri"]){if(!link&&typeof o[k]==="string"&&isPost(o[k]))link=o[k]}
  if(!link&&o.external_context&&typeof o.external_context.url==="string"&&/^https?:\/\//.test(o.external_context.url)){link=o.external_context.url;text=o.external_context.name||null;by=o.external_context.source||null}
  if(o.name&&typeof o.name==="string"&&!text)text=o.name;
  if(link){out.push({link,by:by&&!/saved|^\s*$/i.test(by)?(/instagram/i.test(link)&&!/\s/.test(by)?"@"+by.replace(/^@/,""):by):"",title:text&&text!==by?text:"",when,coll:ctx.coll||coll});return}
  const next={when:when||ctx.when,coll:ctx.coll};
  for(const v of Object.values(o))walk(v,next)};
 walk(j,{when:0,coll:null});return out}
function rtFromHtml(h){const out=[],seen=new Set();const re=/href="(https?:\/\/(?:www\.)?(?:instagram\.com|facebook\.com)\/[^"]+)"/gi;let m;
 while((m=re.exec(h))){const u=m[1].replace(/&amp;/g,"&");if(seen.has(u)||/\/(accounts|settings|help|policies|privacy)\b/i.test(u))continue;seen.add(u);out.push({link:u})}return out}
/* small ZIP reader: only reads the few saved-items files, however big the download is */
async function rtZip(file){const len=file.size,tail=await file.slice(Math.max(0,len-66000),len).arrayBuffer(),dv=new DataView(tail);
 let e=-1;for(let i=tail.byteLength-22;i>=0;i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break}}
 if(e<0)throw new Error("not a zip");
 let n=dv.getUint16(e+10,true),cdSize=dv.getUint32(e+12,true),cdOff=dv.getUint32(e+16,true);
 if(cdOff===0xffffffff||n===0xffff){/* zip64 */const l=e-20;if(l>=0&&dv.getUint32(l,true)===0x07064b50){const z=Number(dv.getBigUint64(l+8,true));const zb=new DataView(await file.slice(z,z+56).arrayBuffer());n=Number(zb.getBigUint64(32,true));cdSize=Number(zb.getBigUint64(40,true));cdOff=Number(zb.getBigUint64(48,true))}}
 const cd=new DataView(await file.slice(cdOff,cdOff+cdSize).arrayBuffer()),dec=new TextDecoder();const want=[];
 for(let p=0,k=0;k<n&&p<cd.byteLength;k++){if(cd.getUint32(p,true)!==0x02014b50)break;
  const meth=cd.getUint16(p+10,true);let csz=cd.getUint32(p+20,true);const fl=cd.getUint16(p+28,true),xl=cd.getUint16(p+30,true),cl=cd.getUint16(p+32,true);let off=cd.getUint32(p+42,true);
  const name=dec.decode(new Uint8Array(cd.buffer,cd.byteOffset+p+46,fl));
  if(csz===0xffffffff||off===0xffffffff){let q=p+46+fl;const end=q+xl;while(q+4<=end){const id=cd.getUint16(q,true),sz=cd.getUint16(q+2,true);if(id===1){let r=q+4;if(cd.getUint32(p+24,true)===0xffffffff)r+=8;if(csz===0xffffffff){csz=Number(cd.getBigUint64(r,true));r+=8}if(off===0xffffffff)off=Number(cd.getBigUint64(r,true))}q+=4+sz}}
  if(/(^|\/)(saved_posts|saved_collections|your_saved_items|saved_items(_and_collections)?|saved_items_and_collections)[^/]*\.(json|html)$/i.test(name)||/(^|\/)saved(_items(_and_collections)?)?\/[^/]+\.(json|html)$/i.test(name))want.push({name,meth,csz,off});
  p+=46+fl+xl+cl}
 const files=[];
 for(const w of want){const lh=new DataView(await file.slice(w.off,w.off+30).arrayBuffer());if(lh.getUint32(0,true)!==0x04034b50)continue;
  const start=w.off+30+lh.getUint16(26,true)+lh.getUint16(28,true);const blob=file.slice(start,start+w.csz);let text;
  if(w.meth===0)text=await blob.text();
  else if(w.meth===8){if(typeof DecompressionStream!=="function")throw new Error("old browser");text=await new Response(blob.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text()}
  else continue;
  files.push({name:w.name,text})}
 return files}
let rtImpMsg="";
async function rtImport(file){const say=(m)=>{rtImpMsg=m;const st=$("rtimp");if(st){st.textContent=m;st.classList.add("on")}};
 try{say("Reading your file…");let files=[];
  if(/\.zip$/i.test(file.name)||file.type==="application/zip")files=await rtZip(file);
  else files=[{name:file.name,text:await file.text()}];
  let found=[];
  files.forEach(f=>{if(/\.html?$/i.test(f.name)||/^\s*</.test(f.text))found=found.concat(rtFromHtml(f.text));
   else{try{found=found.concat(rtWalk(JSON.parse(f.text)))}catch(e){}}});
  if(!found.length){say("I couldn't find any saved posts in that file. Pick the zip from Meta, or the saved_posts or your_saved_items file inside it.");return}
  /* a post saved into a collection is listed twice: keep the copy with the collection */
  const by=new Map();found.forEach(x=>{const k=rtClean(x.link);if(!k)return;const o=by.get(k);if(!o||(!o.coll&&x.coll))by.set(k,{...x,link:k})});
  const before=S.items.length;let added=[],again=0;
  [...by.values()].sort((a,b)=>(a.when||0)-(b.when||0)).forEach(x=>{const r=rtAdd({link:x.link,by:x.by,title:x.title,when:x.when||Date.now(),coll:x.coll,caption:""},{from:"import"});if(!r)return;if(r.isNew)added.push(r.item);else again++});
  if(!added.length){say(`All ${again} of these are already in Remember That.`);return}
  save();render();
  const sorted=added.filter(i=>i.cat).length;
  const msg=`Added ${added.length} save${added.length===1?"":"s"}: ${sorted} sorted, ${added.length-sorted} in your Inbox.${again?` ${again} were already here.`:""}`;
  rtLastImport=added.map(i=>i.id);say(msg);toast(msg,()=>{rtUndo(rtLastImport);rtLastImport=null})
 }catch(e){say(e&&e.message==="old browser"?"This browser can't open zip files. Open the zip first, then pick the saved_posts file inside it.":"I couldn't read that file. Pick the zip from Meta, or the saved_posts or your_saved_items file inside it.")}}
let rtLastImport=null;

/* ---- 6. The Mac bookmark button (same as v1, points at wherever this app lives) ---- */
function rtBm(A){var u=location.href,q="save="+encodeURIComponent(u),pic=null;
 try{if(/(^|\.)(instagram|facebook)\.com$/.test(location.hostname)){
  var m=function(n){var e=document.querySelector('meta[property="'+n+'"]')||document.querySelector('meta[name="'+n+'"]');return e?(e.content||""):""};
  var h=document.querySelector('article h1,[data-ad-preview="message"],[data-ad-comet-preview="message"]');
  var add=function(k,v){if(v)q+="&"+k+"="+encodeURIComponent(String(v).slice(0,2200))};
  add("cap",h?h.innerText:"");add("ogd",m("og:description"));add("ogt",m("og:title"));
  var best=null,area=0;[].slice.call(document.querySelectorAll("article img, [role=dialog] img, img")).forEach(function(im){var r=im.getBoundingClientRect(),a=r.width*r.height;if(im.complete&&im.naturalWidth>200&&a>area&&r.width>150){best=im;area=a}});
  var vid=document.querySelector("article video[poster], video[poster]");
  var draw=function(src){return new Promise(function(ok,no){var im=new Image();im.crossOrigin="anonymous";im.onload=function(){try{var k=Math.min(1,900/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);ok(c.toDataURL("image/jpeg",.72))}catch(e){no(e)}};im.onerror=no;im.src=src})};
  var srcs=[best&&(best.currentSrc||best.src),vid&&vid.poster,m("og:image")].filter(Boolean);
  pic=srcs.reduce(function(p,s){return p.catch(function(){return draw(s)})},Promise.reject())}}catch(e){}
 var w=window.open(A+"?"+q,"_blank");
 if(pic&&w)pic.then(function(d){var n=0,t=setInterval(function(){try{w.postMessage({rt:"cover",link:u,img:d},new URL(A).origin)}catch(e){}if(++n>40)clearInterval(t)},500);window.addEventListener("message",function(e){if(e.data==="rt-ack")clearInterval(t)})}).catch(function(){})}
function rtAppUrl(){return /^https?:$/.test(location.protocol)?location.origin+location.pathname:""}
function rtBookmarklet(){const a=rtAppUrl();return a?"javascript:("+rtBm.toString().replace(/\s*\n\s*/g," ")+")('"+a+"')":"#"}

/* ---- 7. Screens ---- */
function rtMeRows(){const n=S.items.filter(i=>!i.deleted&&/^(share|bookmark|iphone|import)$/.test(i.from||"")).length;
 return `<div class="lab">Save from other apps</div>
 <div class="card set">
  <button class="li" data-go="share">${tile({c:"#C42D66",icon:"share"})}<span class="rt"><b>Instagram and Facebook</b><small>Share a post and it's sorted for you${n?` · ${n} saved so far`:""}</small></span>${ic("right")}</button>
  <button class="li" data-go="share" data-rts-jump="rtsImp">${tile({c:"#2E9C6E",icon:"upload"})}<span class="rt"><b>Import old saves</b><small>From Meta's data download</small></span>${ic("right")}</button>
 </div>`}
function rtMasked(c){return c?c.slice(0,7)+"••••"+c.slice(-4):""}
function vShare(){
 const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
 const app=rtAppUrl(),preview=!app||/claude|usercontent|artifact/i.test(location.host);
 const code=rtCode;
 const ipBody=rtState==="off"?`<p class="note rts-warn">${ic("lock",15,2)}The iPhone inbox isn't switched on yet. It needs one setup step on your database first.</p>`
  :preview?`<p class="note">You'll get your save code here once Remember That is online.</p>`
  :`<div class="rts-code"><code>${code?esc(rtMasked(code)):rtState==="err"?"Couldn't get your code. Check your connection.":"Getting your code…"}</code><button class="btn sec" data-rts="copy"${code?"":" disabled"}>${ic("clipboard",17,2)}Copy</button></div>`;
 return `<div class="rise rts">
 <div class="bk"><button class="backp" data-act="back">${ic("left",18,2)}Back</button></div>
 <h1 class="ptitle">Instagram and Facebook</h1>
 <p class="psub">Share a post to Remember That and it lands in the right category, with a link back to the post. Anything I'm not sure about waits in your Inbox.</p>

 <div class="lab">${ic("phone",15,2)} iPhone</div>
 <div class="card rts-card${ios?" here":""}">
  <ol class="rts-steps">
   <li>Add the Remember That shortcut. You do this once.</li>
   <li>In Instagram or Facebook, tap <b>Share</b>, then <b>Remember That</b>.</li>
   <li>Pick a category, or tap <b>Not sure</b> to send it to your Inbox.</li>
  </ol>
  ${ipBody}
  <p class="note rts-small">Your save code can only add links. It can't read anything back.</p>
 </div>

 <div class="lab">${ic("laptop",15,2)} Mac</div>
 <div class="card rts-card${!ios?" here":""}">
  <ol class="rts-steps">
   <li>Show your bookmarks bar. In Safari: View, then Show Favourites Bar. In Chrome: View, then Always Show Bookmarks Bar.</li>
   <li>Drag this button onto the bar.</li>
  </ol>
  <a class="btn sec rts-bm" id="rtsBm" href="${esc(rtBookmarklet())}" draggable="true">${ic("share",17,2)}Save to Remember That</a>
  <p class="note rts-small">${preview?"The button works once Remember That is online.":"On an Instagram or Facebook post, click it. It saves the caption and a picture too."}</p>
 </div>

 <div class="lab">${ic("android",15,2)} Android</div>
 <div class="card rts-card">
  <p class="note" style="margin:0">Add Remember That to your home screen. Then tap <b>Share</b> on any post and pick <b>Remember That</b>.</p>
 </div>

 <div class="lab" id="rtsImp">${ic("upload",15,2)} Your old saves</div>
 <div class="card rts-card">
  <ol class="rts-steps">
   <li>In Instagram or Facebook, open <b>Accounts Centre</b>, then <b>Your information and permissions</b>, then <b>Download your information</b>.</li>
   <li>Pick <b>Some of your information</b>, then <b>Saved items</b>. Choose <b>JSON</b> as the format.</li>
   <li>When Meta emails you, download the zip and pick it here.</li>
  </ol>
  <label class="btn pri rts-pick">${ic("upload",17,2)}Choose the file<input type="file" id="rtsFile" accept=".zip,.json,.html,application/zip,application/json,text/html" hidden></label>
  <p class="note rts-status${rtImpMsg?" on":""}" id="rtimp" role="status" aria-live="polite">${esc(rtImpMsg)}</p>
  <p class="note rts-small">Instagram's file has the link and who posted it, but not the caption. Posts in your Instagram collections keep their collection here too.</p>
 </div>
 </div>`}

document.addEventListener("click",e=>{const t=e.target;if(!t.closest)return;
 const j=t.closest("[data-rts-jump]");if(j){const id=j.dataset.rtsJump;setTimeout(()=>{const el=document.getElementById(id);el&&el.scrollIntoView({behavior:"smooth",block:"start"})},380)}
 if(t.closest("#rtsBm")){e.preventDefault();toast(rtAppUrl()&&!/claude|usercontent|artifact/i.test(location.host)?"Drag this button to your bookmarks bar":"In the real app, drag this to your bookmarks bar");return}
 const b=t.closest("[data-rts]");if(!b)return;
 if(b.dataset.rts==="copy"&&rtCode){(navigator.clipboard?navigator.clipboard.writeText(rtCode):Promise.reject()).then(()=>toast("Save code copied"),()=>toast("Couldn't copy. Press and hold the code instead."))}
},true);
document.addEventListener("change",e=>{if(e.target&&e.target.id==="rtsFile"&&e.target.files&&e.target.files[0]){rtImport(e.target.files[0]);e.target.value=""}});

/* open the inbox when the Share screen is shown */
const rtRender=render;
render=function(k){rtRender(k);if(route.v==="share"&&!rtCode&&rtState!=="off"&&rtAppUrl()&&!/claude|usercontent|artifact/i.test(location.host)&&!rtShareOpening){rtShareOpening=true;rtOpen().then(()=>{rtShareOpening=false;if(route.v==="share")rtRender(k)})}};
let rtShareOpening=false;

/* ---- 8. Chrome extension ----
   The extension runs rtExtSave() inside a Remember That tab, so saves go straight into this app.
   Actions: save (default), check, move, bin, keep (keep both after a possible duplicate). */
function rtExtCats(){return CATS.map(c=>({id:c.id,name:c.name,c:c.c}))}
function rtExtInfo(it,status,extra){const c=it.cat?catById(it.cat):null;
 return Object.assign({status,id:it.id,title:it.title,cat:it.cat||null,catName:c?c.name:"Inbox",created:it.created,
  img:typeof it.img==="string"&&it.img.length<400000?it.img:null,cats:rtExtCats()},extra||{})}
function rtExtSave(d){try{d=d||{};
 if(d.action==="check"){const it=rtFind(d.link||"");return it?rtExtInfo(it,"dupe"):{status:"new",cats:rtExtCats()}}
 const it0=d.id?S.items.find(i=>i.id===d.id):null;
 if(d.action==="move"){if(!it0)return {status:"gone"};it0.cat=rtCatFrom(d.cat);save();render();return rtExtInfo(it0,"moved")}
 if(d.action==="bin"){if(!it0)return {status:"gone"};it0.deleted=Date.now();save();render();return {status:"binned"}}
 if(d.action==="keep"){if(!it0)return {status:"gone"};const o=d.other&&S.items.find(i=>i.id===d.other);
  if(o&&typeof dupPair==="function"){S.dupOk=[...(S.dupOk||[]),dupPair(it0,o)];save()}return rtExtInfo(it0,"saved")}
 const res=rtAdd({link:d.link,caption:d.caption,title:d.title,desc:d.desc,note:d.note,img:d.img,by:d.by},{from:"extension"});
 if(!res)return {status:"bad"};
 if(!res.isNew){if(res.changed){save();render()}return rtExtInfo(res.item,"dupe")}
 save();render();
 /* same name saved before under another link: ask, like the app's "Is this already saved?" pop-up */
 const o=typeof dupOf==="function"?dupOf(res.item):null;
 return rtExtInfo(res.item,"saved",o?{maybe:{id:o.id,title:o.title,catName:o.cat?catById(o.cat).name:"Inbox"}}:{})
}catch(e){return {status:"error",msg:String(e&&e.message||e)}}}

/* start */
rtFromAddress();
if(rtKey(false))rtPull();

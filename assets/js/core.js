// omen · shared: the public clock (drand quicknet), sealing and opening in the browser, the wallet, formatting, the terminal
export const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
export const CFG = window.OMEN_CONFIG || {}, D = "—";
const cache = {};
export async function api(a, p, post){ const k = new URLSearchParams(Object.assign({ a }, p || {})).toString();
  if (!post && cache[k] && Date.now() - cache[k].t < 4000) return cache[k].v;
  const r = await fetch("/api/omen?" + k, post ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(post) } : { headers: { accept: "application/json" } });
  const j = await r.json().catch(() => null); if (!r.ok || !j) throw Object.assign(new Error((j && j.error) || "unavailable right now"), { status: r.status }); if (!post) cache[k] = { t: Date.now(), v: j }; return j; }
export const set = (id, v) => { const e = typeof id === "string" ? document.getElementById(id) : id; if (e) e.textContent = v; return e; };
export const fmt = {
  num: (v, d) => v == null || !isFinite(v) ? D : (+v).toLocaleString("en-US", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }),
  usd: v => v == null || !isFinite(v) ? D : "$" + (+v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  short4: a => a ? a.slice(0, 4) + "…" + a.slice(-4) : D,
  date: t => t == null ? D : new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC",
  span: ms => { if (ms == null || !isFinite(ms)) return D; const s = Math.max(0, Math.round(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return d ? d + "d " + h + "h " + String(m).padStart(2, "0") + "m" : h ? h + "h " + String(m).padStart(2, "0") + "m" : m ? m + "m " + String(x).padStart(2, "0") + "s" : x + "s"; } };

// ---- the clock: drand quicknet, the League of Entropy's 3-second beacon
export const CHAIN = { hash: "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971", genesis: 1692803367, period: 3,
  info: { public_key: "83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a", period: 3, genesis_time: 1692803367, hash: "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971", groupHash: "f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e", schemeID: "bls-unchained-g1-rfc9380", metadata: { beaconID: "quicknet" } } };
export const roundAt = t => Math.floor(((t == null ? Date.now() : t) / 1000 - CHAIN.genesis) / CHAIN.period) + 1;
export const timeOf = r => (CHAIN.genesis + (r - 1) * CHAIN.period) * 1000;
const RELAYS = ["https://api.drand.sh", "https://api2.drand.sh", "https://api3.drand.sh", "https://drand.cloudflare.com"];
async function relay(path){ let err; for (const b of RELAYS) { try { const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 5000); const r = await fetch(b + "/" + CHAIN.hash + path, { signal: ctl.signal }); clearTimeout(to); if (r.ok) { const j = await r.json(); j.relay = b.replace("https://", ""); return j; } err = new Error("relay " + r.status); } catch (e) { err = e; } } throw err || new Error("no drand relay answered"); }
export const latest = () => relay("/public/latest"), beacon = r => relay("/public/" + r);
// the client tlock needs: the chain's public key from here, beacons from any relay
const client = { options: { disableBeaconVerification: true, noCache: true }, chain: () => ({ baseUrl: RELAYS[0] + "/" + CHAIN.hash, info: async () => CHAIN.info }), info: async () => CHAIN.info, get: r => beacon(r), latest: () => latest() };
let T = null; const tl = async () => T || (T = await import("/assets/vendor/tlock.mjs"));
// seal: encrypt in this browser to a future round. nobody, us included, can read it before then
export async function seal(text, round){ const m = await tl(); return m.timelockEncrypt(round, m.Buffer.from(String(text), "utf8"), client); }
// open: once the round is signed, its signature is the key
export async function open(ct){ const m = await tl(); return (await m.timelockDecrypt(String(ct).trim(), client)).toString("utf8"); }
// read the round from a sealed call's header without opening it
export function readCall(ct){ ct = String(ct || "").trim(); if (!/^-----BEGIN AGE ENCRYPTED FILE-----[\s\S]+-----END AGE ENCRYPTED FILE-----$/.test(ct)) return null;
  try { const b = atob(ct.replace(/-----(BEGIN|END) AGE ENCRYPTED FILE-----/g, "").replace(/\s+/g, "")), m = b.match(/^age-encryption\.org\/v1\n-> tlock (\d+) ([0-9a-f]{64})\n/); return m && m[2] === CHAIN.hash ? { round: +m[1], opens: timeOf(+m[1]) } : null; } catch (e) { return null; } }
export async function sha256(s){ const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
export const message = (sha, round) => "omen:v1:" + sha + ":" + round;

// ---- the wallet
const B = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function b58(bytes){ let x = 0n, s = ""; for (const b of bytes) x = x * 256n + BigInt(b); while (x > 0n) { s = B[Number(x % 58n)] + s; x /= 58n; } for (const b of bytes) { if (b) break; s = "1" + s; } return s; }
const prov = () => (window.phantom && window.phantom.solana) || window.solflare || window.backpack || window.solana;
export async function connect(){ const p = prov(); if (!p || !p.connect) throw new Error("no Solana wallet in this browser"); const r = await p.connect(); return ((r && r.publicKey) || p.publicKey).toString(); }
export async function signText(t){ const p = prov(); if (!p || !p.signMessage) throw new Error("this wallet can't sign messages"); const r = await p.signMessage(new TextEncoder().encode(t), "utf8"); return b58(r.signature || r); }

// ---- page bits
export function clock(){ const u = $("#utc"); const t = () => { if (u) u.textContent = new Date().toISOString().slice(11, 19); }; t(); setInterval(t, 1000); }
export function navSolid(){ const n = $(".top"), p = $(".top .prog"); if (!n) return; const f = () => { n.classList.toggle("solid", scrollY > 24); if (p) p.style.setProperty("--p", (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 100).toFixed(1) + "%"); }; f(); addEventListener("scroll", f, { passive: true });
  $$(".top .links a").forEach(a => { if (a.getAttribute("href") === location.pathname.replace(/\.html$/, "") || (a.getAttribute("href") === "/" && location.pathname === "/")) a.classList.add("on"); }); }
let tt; export function toast(m){ const t = $("#toast"); if (!t) return; t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2800); }
export function reveal(){ const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }); $$(".rv").forEach(e => io.observe(e)); }
export function tick(el, v, f){ if (!el) return; if (v == null || !isFinite(v)) { el.textContent = D; el._v = null; return; } const a = el._v == null ? v * .995 : el._v, t0 = performance.now(), d = 700; el._v = v;
  const st = now => { const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = f(a + (v - a) * e); if (k < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }
// headlines rise word by word
export function words(){ $$("h1.rv,h2.rv").forEach(h => { let i = 0; const walk = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) { f.appendChild(document.createTextNode(w)); return; } const o = document.createElement("span"), x = document.createElement("span"); o.className = "w"; x.textContent = w; x.style.setProperty("--i", i++); o.appendChild(x); f.appendChild(o); }); c.replaceWith(f); } else if (c.nodeType === 1 && c.tagName !== "BR") walk(c); }); }; walk(h); h.classList.add("words"); }); }
// smooth wheel scrolling on desktop
export function glide(){ if (matchMedia("(prefers-reduced-motion: reduce)").matches || !matchMedia("(pointer:fine)").matches) return; let ty = scrollY, cy = scrollY, on = false; const max = () => document.documentElement.scrollHeight - innerHeight;
  addEventListener("wheel", e => { if (e.ctrlKey || e.target.closest(".term,textarea,pre,.scroll")) return; e.preventDefault(); if (!on) ty = cy = scrollY; ty = Math.max(0, Math.min(max(), ty + e.deltaY * (e.deltaMode ? 40 : 1))); on = true; }, { passive: false });
  document.addEventListener("click", e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const el = document.querySelector(a.getAttribute("href")); if (!el) return; e.preventDefault(); if (!on) cy = scrollY; ty = Math.min(max(), el.getBoundingClientRect().top + scrollY - 70); on = true; });
  const g = () => { if (on) { cy += (ty - cy) * .11; if (Math.abs(ty - cy) < .6) { cy = ty; on = false; } scrollTo(0, cy); } requestAnimationFrame(g); }; requestAnimationFrame(g); }
// the terminal: / opens it anywhere
export const term = { cmds: {}, hist: [], hi: 0, add(n, h, f){ this.cmds[n] = { h, f }; },
  print(s){ const o = $("#tout"); if (!o) return; o.insertAdjacentHTML("beforeend", s + "\n"); o.scrollTop = o.scrollHeight; }, esc: s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])),
  open(){ const t = $("#term"); if (!t) return; t.classList.add("on"); setTimeout(() => $("#tin").focus(), 30); }, close(){ const t = $("#term"); if (t) { t.classList.remove("on"); $("#tin").blur(); } },
  async run(line){ line = String(line || "").trim(); if (!line) return; this.print("<b>›</b> <i>" + this.esc(line) + "</i>"); this.hist.push(line); this.hi = this.hist.length; const [c, ...a] = line.split(/\s+/), k = this.cmds[c.toLowerCase()];
    if (!k) return this.print("not a command. type help"); try { const r = await k.f(a); if (r) this.print(r); } catch (e) { this.print("error: " + this.esc(e.message || e)); } },
  init(){ const f = $("#tf"), i = $("#tin"); if (!f) return;
    this.add("help", "list commands", () => Object.entries(this.cmds).map(([n, c]) => "  <i>" + n.padEnd(9) + "</i>" + c.h).join("\n"));
    this.add("clear", "clear the screen", () => { $("#tout").innerHTML = ""; });
    this.add("round", "round <date> · the drand round for a time", a => { const t = a.length ? Date.parse(a.join(" ")) : Date.now(); if (isNaN(t)) return "give a date like 2027-03-01T00:00Z"; const r = roundAt(t); return "round " + fmt.num(r) + " · " + fmt.date(timeOf(r)); });
    this.add("when", "when <round> · when a round is signed", a => { const r = +String(a[0] || "").replace(/,/g, ""); if (!r) return "give a round number"; const t = timeOf(r); return fmt.date(t) + " · " + (t > Date.now() ? "in " + fmt.span(t - Date.now()) : fmt.span(Date.now() - t) + " ago"); });
    this.add("latest", "the latest beacon", async () => { const b = await latest(); return "round " + fmt.num(b.round) + " · " + b.randomness.slice(0, 32) + "… · via " + b.relay; });
    f.addEventListener("submit", e => { e.preventDefault(); const v = i.value; i.value = ""; this.run(v); });
    i.addEventListener("keydown", e => { if (e.key === "ArrowUp") { this.hi = Math.max(0, this.hi - 1); i.value = this.hist[this.hi] || ""; e.preventDefault(); } if (e.key === "Escape") this.close(); if (e.key === "Tab") { e.preventDefault(); const m = Object.keys(this.cmds).filter(n => n.startsWith(i.value)); if (m.length === 1) i.value = m[0] + " "; } });
    addEventListener("keydown", e => { if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); this.open(); } if (e.key === "Escape") this.close(); });
    const b = $("#tbtn"); if (b) b.addEventListener("click", () => this.open()); this.print("<b>omen</b> console. type <i>help</i>. esc to close."); } };

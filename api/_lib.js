// omen · the server. SOL and $OMEN from Jupiter, the slot from Solana, the board from Upstash. Nothing here is filled in by hand.
const crypto = require("crypto");
const JUP = "https://lite-api.jup.ag", SOL = "So11111111111111111111111111111111111111112";
const RPC = () => process.env.SOLANA_RPC || "https://api.mainnet-beta.solana.com";
async function http(url, o, ms){ const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms || 9000);
  try { const r = await fetch(url, Object.assign({ signal: ctl.signal, headers: { accept: "application/json", "content-type": "application/json" } }, o || {}));
    const j = await r.json().catch(() => null); if (!r.ok) { const e = new Error((j && (j.reason || j.error || j.message)) || "http " + r.status); e.status = r.status; throw e; } return j; } finally { clearTimeout(to); } }
const memo = new Map();
async function cached(k, ms, fn){ const m = memo.get(k); if (m && Date.now() - m.t < ms) return m.v; if (m && m.p) return m.p; const p = fn(); memo.set(k, Object.assign(m || {}, { p }));
  try { const v = await p; memo.set(k, { t: Date.now(), v }); return v; } catch (e) { if (m && m.v !== undefined) { memo.set(k, m); delete m.p; return m.v; } memo.delete(k); throw e; } }
const n = v => v == null || v === "" || isNaN(+v) ? null : +v;

// drand quicknet: the public clock every call is sealed to
const CHAIN = { hash: "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971", genesis: 1692803367, period: 3 };
const roundAt = t => Math.floor((t / 1000 - CHAIN.genesis) / CHAIN.period) + 1, timeOf = r => (CHAIN.genesis + (r - 1) * CHAIN.period) * 1000;

async function sol(){ return cached("sol", 3e4, async () => { const l = await http(JUP + "/tokens/v2/search?query=" + SOL); const t = Array.isArray(l) ? l.find(x => x && x.id === SOL) : null;
  if (!t) throw new Error("can't read SOL right now"); return { price: n(t.usdPrice), ch24h: t.stats24h ? n(t.stats24h.priceChange) : null }; }); }
async function slot(){ return cached("slot", 4e3, async () => { const j = await http(RPC(), { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSlot", params: [{ commitment: "confirmed" }] }) });
  if (!j || j.result == null) throw new Error("can't read the slot right now"); return { slot: j.result, at: Date.now() }; }); }
async function coin(){ const m = process.env.OMEN_MINT; if (!m) return { live: false };
  return cached("coin", 2e4, async () => { const l = await http(JUP + "/tokens/v2/search?query=" + m); const t = Array.isArray(l) ? l.find(x => x && x.id === m) : null;
    return { live: true, mint: m, price: t ? n(t.usdPrice) : null, mcap: t ? n(t.mcap) : null, holders: t ? n(t.holderCount) : null }; }); }

// base58 and ed25519, no dependencies
const A = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function b58d(str){ let x = 0n; for (const c of String(str)) { const i = A.indexOf(c); if (i < 0) throw new Error("bad base58"); x = x * 58n + BigInt(i); } const out = []; while (x > 0n) { out.unshift(Number(x % 256n)); x /= 256n; } for (const c of String(str)) { if (c !== "1") break; out.unshift(0); } return Buffer.from(out); }
function verify(msg, sigB58, walletB58){ try { const pub = b58d(walletB58), sig = b58d(sigB58); if (pub.length !== 32 || sig.length !== 64) return false;
  const key = crypto.createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), pub]), format: "der", type: "spki" }); return crypto.verify(null, Buffer.from(msg, "utf8"), key, sig); } catch (e) { return false; } }

// a sealed call: an age file with one tlock stanza for quicknet. read the round from the header without opening it
function readCall(ct){ ct = String(ct || "").trim(); if (ct.length > 4000 || !/^-----BEGIN AGE ENCRYPTED FILE-----[\s\S]+-----END AGE ENCRYPTED FILE-----$/.test(ct)) return null;
  const body = Buffer.from(ct.replace(/-----(BEGIN|END) AGE ENCRYPTED FILE-----/g, "").replace(/\s+/g, ""), "base64").toString("latin1"), m = body.match(/^age-encryption\.org\/v1\n-> tlock (\d+) ([0-9a-f]{64})\n/);
  if (!m || m[2] !== CHAIN.hash) return null; return { round: +m[1], sha: crypto.createHash("sha256").update(ct).digest("hex") }; }
const message = (sha, round) => "omen:v1:" + sha + ":" + round;

// the board: written to Upstash; empty until it's set
const UP = () => process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN;
async function up(cmd){ const r = await http(process.env.UPSTASH_REDIS_REST_URL, { method: "POST", headers: { authorization: "Bearer " + process.env.UPSTASH_REDIS_REST_TOKEN, "content-type": "application/json" }, body: JSON.stringify(cmd) }); return r && r.result; }
async function calls(){ if (!UP()) return { live: false, calls: [] };
  return cached("calls", 5e3, async () => { const rows = await up(["LRANGE", "omen:calls", 0, 99]); return { live: true, calls: (rows || []).map(r => { try { return JSON.parse(r); } catch (e) { return null; } }).filter(Boolean) }; }); }
async function post(b){ if (!UP()) throw Object.assign(new Error("the board opens at launch"), { status: 503 });
  const c = readCall(b && b.ct); if (!c) throw Object.assign(new Error("that isn't a sealed call for drand quicknet"), { status: 400 });
  const now = roundAt(Date.now()); if (c.round < now + 1200) throw Object.assign(new Error("seal it at least an hour ahead"), { status: 400 }); if (c.round > now + 21038400) throw Object.assign(new Error("two years ahead at most"), { status: 400 });
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(b.wallet || "") || !verify(message(c.sha, c.round), b.sig, b.wallet)) throw Object.assign(new Error("the wallet signature doesn't match"), { status: 400 });
  const dup = await up(["SADD", "omen:shas", c.sha]); if (!dup) throw Object.assign(new Error("that call is already on the board"), { status: 409 });
  const row = { sha: c.sha, round: c.round, opens: timeOf(c.round), wallet: b.wallet, sig: b.sig, ct: String(b.ct).trim(), at: Date.now(), sealedRound: now };
  await up(["LPUSH", "omen:calls", JSON.stringify(row)]); await up(["LTRIM", "omen:calls", 0, 999]); memo.delete("calls"); return { ok: true, sha: c.sha, round: c.round }; }
module.exports = { sol, slot, coin, calls, post, readCall, verify, message, roundAt, timeOf, CHAIN, memo };

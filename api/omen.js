// one endpoint: /api/omen?a=sol | slot | coin | calls | config, and POST ?a=post
const L = require("./_lib");
function send(res, code, body, age){ res.statusCode = code; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("access-control-allow-origin", "*");
  res.setHeader("cache-control", age ? "public, max-age=0, must-revalidate" : "no-store"); if (age) res.setHeader("vercel-cdn-cache-control", "max-age=" + age + ", stale-while-revalidate=" + age * 2); res.end(JSON.stringify(body)); }
const q = (req, k) => (new URL(req.url, "http://x").searchParams.get(k) || "").trim();
const body = req => new Promise(r => { if (req.body) return r(typeof req.body === "string" ? JSON.parse(req.body) : req.body); let s = ""; req.on("data", c => { s += c; if (s.length > 2e4) req.destroy(); }); req.on("end", () => { try { r(JSON.parse(s || "{}")); } catch (e) { r({}); } }); });
const A = {
  async sol(){ return [200, await L.sol(), 30]; },
  async slot(){ return [200, await L.slot(), 2]; },
  async coin(){ return [200, await L.coin(), 15]; },
  async calls(){ return [200, await L.calls(), 5]; },
  async post(req){ if (req.method !== "POST") throw Object.assign(new Error("POST a sealed call"), { status: 405 }); return [200, await L.post(await body(req)), 0]; },
  async config(){ return [200, { launch: !!process.env.OMEN_MINT, mint: process.env.OMEN_MINT || null, board: !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN), chain: L.CHAIN.hash }, 60]; },
};
module.exports = async (req, res) => { const a = A[q(req, "a")]; if (!a) return send(res, 400, { error: "unknown action" });
  try { const [code, b, age] = await a(req); send(res, code, b, code === 200 ? age : 0); } catch (e) { send(res, [400, 404, 405, 409, 503].includes(e.status) ? e.status : 502, { error: (e && e.message) || "unavailable right now" }); } };

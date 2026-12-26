// node test/site.js · the API (seal, sign, post, dedup, limits), every page, the seal flow, the board, mobile
globalThis.window = globalThis; const { chromium } = require("playwright"); const { srv, M, L } = require("./server"); const crypto = require("crypto"), fs = require("fs");
let ok = 0, bad = 0; const t = (c, n) => { c ? ok++ : (bad++, console.log("FAIL", n)); }; const U = "http://localhost:4511", OUT = process.env.SHOTS || "/tmp/omen-shots"; fs.mkdirSync(OUT, { recursive: true });
const core = fs.readFileSync(__dirname + "/../assets/js/core.js", "utf8"), INFO = Function("return " + core.match(/info: (\{[^\n]*?\} \})/)[1])();
const roundAt = t => Math.floor((t / 1000 - 1692803367) / 3) + 1;
const A = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz", b58 = b => { let x = 0n, s = ""; for (const c of b) x = x * 256n + BigInt(c); while (x > 0n) { s = A[Number(x % 58n)] + s; x /= 58n; } for (const c of b) { if (c) break; s = "1" + s; } return s; };
const kp = () => { const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519"); const raw = publicKey.export({ format: "der", type: "spki" }).slice(-32); return { w: b58(raw), sign: m => b58(crypto.sign(null, Buffer.from(m), privateKey)) }; };
srv.listen(4511, async () => {
  const tl = await import("../assets/vendor/tlock.mjs"); const client = { options: { disableBeaconVerification: true, noCache: true }, chain: () => ({ baseUrl: "x", info: async () => INFO }), info: async () => INFO, get: async () => { throw new Error("offline"); }, latest: async () => { throw new Error("offline"); } };
  const seal = async (s, r) => (await tl.timelockEncrypt(r, tl.Buffer.from(s), client)).trim();
  const call = async q => { const req = { url: "/api/omen?" + q.split("|")[0], method: q.includes("|") ? "POST" : "GET", body: q.includes("|") ? q.split("|").slice(1).join("|") : undefined }, res = { h: {}, setHeader(k, v){ this.h[k] = v; }, end(b){ this.b = b; } }; await require("../api/omen")(req, res); return { s: res.statusCode, j: JSON.parse(res.b), h: res.h }; };
  // ---- API before launch
  let r = await call("a=calls"); t(r.s === 200 && r.j.live === false && r.j.calls.length === 0, "calls: honest empty before the board exists");
  r = await call("a=config"); t(r.j.board === false && r.j.launch === false && r.j.chain === INFO.hash, "config: says what isn't set up");
  r = await call("a=post|{}"); t(r.s === 503, "post: 503 before the board exists");
  r = await call("a=sol"); t(r.s === 200 && r.j.price === 123.45, "sol: from Jupiter");
  r = await call("a=slot"); t(r.s === 200 && r.j.slot === 391234567, "slot: from RPC");
  r = await call("a=nope"); t(r.s === 400, "unknown action: 400");
  // ---- API with the board
  process.env.UPSTASH_REDIS_REST_URL = "https://fake.upstash.io"; process.env.UPSTASH_REDIS_REST_TOKEN = "x";
  const now = roundAt(Date.now()), R = now + 1200 * 24, ct = await seal("$XYZ 10x by march", R), sha = crypto.createHash("sha256").update(ct).digest("hex"), K = kp();
  const c = L.readCall(ct); t(c && c.round === R && c.sha === sha, "readCall: the round and sha from the header");
  t(L.verify(L.message(sha, R), K.sign(L.message(sha, R)), K.w) && !L.verify(L.message(sha, R + 1), K.sign(L.message(sha, R)), K.w), "verify: right message passes, wrong round fails");
  r = await call("a=post|" + JSON.stringify({ ct, wallet: K.w, sig: K.sign("omen:v1:" + sha + ":" + (R + 1)) })); t(r.s === 400 && /signature/.test(r.j.error), "post: refuses a signature over another round");
  r = await call("a=post|" + JSON.stringify({ ct, wallet: K.w, sig: K.sign(L.message(sha, R)) })); t(r.s === 200 && r.j.round === R, "post: accepts a signed call");
  r = await call("a=post|" + JSON.stringify({ ct, wallet: K.w, sig: K.sign(L.message(sha, R)) })); t(r.s === 409, "post: same call twice is 409");
  const soon = await seal("too soon", now + 100), ss = crypto.createHash("sha256").update(soon).digest("hex"); r = await call("a=post|" + JSON.stringify({ ct: soon, wallet: K.w, sig: K.sign(L.message(ss, now + 100)) })); t(r.s === 400 && /hour/.test(r.j.error), "post: refuses less than an hour ahead");
  const far = await seal("too far", now + 22e6), fs2 = crypto.createHash("sha256").update(far).digest("hex"); r = await call("a=post|" + JSON.stringify({ ct: far, wallet: K.w, sig: K.sign(L.message(fs2, now + 22e6)) })); t(r.s === 400 && /two years/.test(r.j.error), "post: refuses more than two years ahead");
  r = await call("a=post|" + JSON.stringify({ ct: "hello", wallet: K.w, sig: "x" })); t(r.s === 400, "post: refuses junk");
  r = await call("a=calls"); t(r.j.live === true && r.j.calls.length === 1 && r.j.calls[0].sha === sha && r.j.calls[0].wallet === K.w, "calls: the posted call is on the board");
  t(!JSON.stringify(r.j).includes("10x"), "calls: the plain text is nowhere on the server");
  // a call whose round has passed, for the board view
  const old = await seal("opened one", now - 50), os = crypto.createHash("sha256").update(old).digest("hex"); M.db.lists["omen:calls"].push(JSON.stringify({ sha: os, round: now - 50, opens: 0, wallet: kp().w, sig: "x", ct: old, at: Date.now() - 9e6 })); L.memo.delete("calls"); 
  // ---- browser
  const B = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = async (path, o) => { o = o || {}; const ctx = await B.newContext({ viewport: o.vp || { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: !!o.mobile });
    await ctx.route(/drand\.(sh|cloudflare\.com)/, rt => { const m = rt.request().url().match(/public\/(\d+)$/), r = m ? +m[1] : roundAt(Date.now()); rt.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ round: r, randomness: crypto.createHash("sha256").update("r" + r).digest("hex"), signature: "00" }) }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(U + path, { waitUntil: "load" }); await p.waitForTimeout(o.wait || 2500); return p; };
  let p = await page("/?nointro"); 
  t(p.errs.length === 0, "home: no errors " + p.errs.join(" | ")); await p.waitForTimeout(1200); await p.screenshot({ path: OUT + "/home.png" });
  t(/round [\d,]+ · signed/.test(await p.textContent("#hlive")), "home: live pill reads drand");
  t(/^[\d,]+$/.test(await p.textContent("#c1")) && /s$/.test(await p.textContent("#c2")), "home: round and next-round cells");
  await p.waitForTimeout(1500); t((await p.textContent("#c3")).replace(/,/g, "") === "391234567" && (await p.textContent("#c4")) === "$123.45", "home: slot and SOL from the API");
  t((await p.$$eval("main section", s => s.map(x => x.id))).join() === "top,why,live,how,clock,board,rules,faq,end", "home: every section in order");
  t(/round [\d,]+/.test(await p.textContent("#co")), "home: date → round converter");
  await p.fill("#cr", "37018612"); t(/2027-03-01 00:00 UTC/.test(await p.textContent("#cro")), "home: round 37,018,612 is 2027-03-01 00:00 UTC");
  for (const id of ["why", "live", "how", "clock", "board", "rules", "end"]) { await p.evaluate(i => { document.getElementById(i).scrollIntoView(); window.scrollBy(0, -40); }, id); await p.waitForTimeout(1600); await p.screenshot({ path: OUT + "/home-" + id + ".png" }); }
  const bt = await p.textContent("#calls"); t((await p.$$(".call")).length === 2 && /couldn't open|opening/.test(bt), "home: board lists calls; a past one tries to open " + bt.slice(0, 300));
  t(await p.evaluate(() => document.body.dataset.s) === "close", "home: world follows the sections");
  t(await p.$eval("#lit", e => e.classList.contains("ed")), "why: the posted call gets edited");
  t((await p.$$("#bs div")).length === 6 && /^[\d,]+/.test(await p.textContent("#bs div b")), "clock: strip of the last six rounds");
  await p.evaluate(() => document.getElementById("live").scrollIntoView()); await p.waitForTimeout(800); await p.click("#dgo"); await p.waitForFunction(() => /BEGIN AGE/.test(document.querySelector("#dc").textContent), null, { timeout: 15000 });
  const dct = await p.textContent("#dc"), dr = L.readCall(dct), lr = +(await p.textContent("#c1")).replace(/,/g, ""); t(dr && dr.round >= lr + 9 && dr.round <= lr + 11, "live: sealed ten rounds ahead to the real round");
  t(+(await p.textContent("#dn")) >= 8, "live: counts rounds down"); await p.waitForTimeout(1200); await p.screenshot({ path: OUT + "/home-live2.png" });
  await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press("/"); await p.waitForTimeout(300); await p.keyboard.type("when 37018612"); await p.keyboard.press("Enter"); await p.waitForTimeout(200); t(/2027-03-01 00:00 UTC/.test(await p.textContent("#tout")), "terminal: when <round>");
  await p.close();
  // intro
  p = await page("/", { wait: 900 }); t(await p.evaluate(() => document.documentElement.classList.contains("i")), "intro: plays on first visit"); await p.screenshot({ path: OUT + "/intro.png" }); await p.waitForTimeout(3800);
  t(!(await p.evaluate(() => document.documentElement.classList.contains("i"))) && p.errs.length === 0, "intro: ends by itself"); await p.close();
  // seal
  p = await page("/seal"); t(p.errs.length === 0, "seal: no errors " + p.errs.join(" | "));
  t(await p.$eval("#go", b => b.disabled), "seal: disabled until there's a call");
  await p.fill("#txt", "$XYZ 10x by march"); await p.click("#chips .chip[data-h='24']"); const want = roundAt(Date.now() + 864e5 + 3e5);
  t(await p.$eval("#go", b => !b.disabled), "seal: enabled with text and a time"); await p.click("#go"); await p.waitForFunction(() => /BEGIN AGE/.test(document.querySelector("#ct").textContent), null, { timeout: 15000 });
  const sct = await p.textContent("#ct"), sr = L.readCall(sct); t(sr && Math.abs(sr.round - want) <= 2, "seal: sealed to the round a day ahead");
  t(sr && (await p.textContent("#r3")) === sr.sha, "seal: the page's sha-256 matches the server's");
  t(!(await p.$eval("#post", b => b.disabled)), "seal: post enabled when the board is live");
  const dlp = p.waitForEvent("download"); await p.click("#rc"); const dlf = await dlp; await dlf.saveAs(OUT + "/receipt.png"); const rb = fs.readFileSync(OUT + "/receipt.png"); t(rb.length > 50000 && rb.readUInt32BE(16) === 1200, "seal: receipt image 1200 wide");
  await p.fill("#oin", sct); await p.waitForTimeout(200); t(/opens .* in /.test(await p.textContent("#on")) && await p.$eval("#ogo", b => b.disabled), "open: a sealed call shows its countdown");
  await p.fill("#oin", "nope"); await p.waitForTimeout(100); t(/isn't a sealed call/.test(await p.textContent("#on")), "open: refuses junk");
  await p.evaluate(() => scrollTo(0, 0)); await p.fill("#oin", ""); await p.screenshot({ path: OUT + "/seal.png", fullPage: true }); await p.close();
  // board, docs, 404
  p = await page("/board"); t(p.errs.length === 0 && (await p.textContent("#s1")) === "2" && (await p.textContent("#s2")) === "1", "board: counts"); await p.screenshot({ path: OUT + "/board.png" }); await p.close();
  p = await page("/docs"); t(p.errs.length === 0 && /OMEN\(7\)/.test(await p.textContent("main")), "docs: renders"); await p.screenshot({ path: OUT + "/docs.png" }); await p.close();
  p = await page("/nowhere"); t(p.errs.length === 0 && /Nothing sealed/.test(await p.textContent("main")), "404: renders"); await p.close();
  // before launch
  delete process.env.UPSTASH_REDIS_REST_URL; p = await page("/?nointro"); t(/opens at launch/.test(await p.textContent("#calls")), "board: honest empty state before launch"); await p.close();
  p = await page("/seal"); await p.waitForTimeout(500); t(/opens at launch/.test(await p.textContent("#pn")), "seal: says the board opens at launch"); await p.close();
  // mobile
  p = await page("/?nointro", { vp: { width: 390, height: 844 }, mobile: true }); t(p.errs.length === 0 && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "mobile: no sideways scroll"); await p.screenshot({ path: OUT + "/mobile.png" }); await p.close();
  // no demo words, no made-up numbers
  for (const f of ["index", "seal", "board", "docs"]) { const h = fs.readFileSync(__dirname + "/../" + f + ".html", "utf8").replace(/<script[\s\S]*?<\/script>|placeholder="[^"]*"/g, ""); t(!/\b(demo|preview|lorem|sample)\b/i.test(h), f + ": no demo words"); }
  await B.close(); srv.close(); console.log(ok + "/" + (ok + bad) + " pass"); process.exit(bad ? 1 : 0); });

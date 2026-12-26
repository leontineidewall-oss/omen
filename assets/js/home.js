// omen · home: the intro, the live clock, the converter, the board
import { $, set, fmt, api, roundAt, timeOf, CHAIN, term, tick, toast, seal as sealIt, open as openIt, beacon as beaconAt } from "./core.js?v=2";
import { shell } from "./shell.js?v=2";
import { board, countdowns } from "./calls.js?v=2";
const intro = document.documentElement.classList.contains("i");
const { W, live, onRound } = shell({ intro });
W.setBand("OMEN · SEALED · ROUND " + roundAt() + " · ");
// intro: the hourglass draws itself in light, two lines, then the page
if (intro) { const I = $("#intro"); I.hidden = false; W.go("close"); W.st = Object.assign({}, W.states.close); const lines = [...I.querySelectorAll(".ln")], bk = I.querySelector(".bk"); let done = false;
  const end = () => { if (done) return; done = true; W.draw = 1; try { sessionStorage.setItem("omen:intro", "1"); } catch (e) {} bk.style.opacity = 0; lines.forEach(l => l.classList.remove("on")); document.documentElement.classList.remove("i"); W.go(document.body.dataset.s || "hero"); setTimeout(() => I.remove(), 1400); };
  setTimeout(() => bk.style.opacity = 0, 80);
  lines.forEach(l => setTimeout(() => l.classList.add("on"), 600 + +l.dataset.at * 4000));
  setTimeout(end, 3900); $("#skip").addEventListener("click", end); addEventListener("keydown", e => { if (e.key === "Escape" || e.key === "Enter") end(); }); }
// live: drand round, next round, randomness, relay
const bar = $("#b2"); let lastR = null;
onRound((b, fresh) => { if (!b) { set("hlive", "drand can't be reached from here right now"); set("c1", fmt.num(roundAt()) ); set("b5", "unreachable"); return; }
  lastR = b.round; set("c1", fmt.num(b.round)); set("b1", fmt.num(b.round)); set("b6", fmt.num(b.round));
  if (fresh) { $("#b3").innerHTML = "randomness · <b>" + b.randomness.slice(0, 16) + "</b>" + b.randomness.slice(16); set("b5", b.relay); const d = $("#hd"); d.classList.remove("p"); void d.offsetWidth; d.classList.add("p"); W.setBand("OMEN · SEALED · ROUND " + b.round + " · "); } });
const t = () => { const now = Date.now(), r = live.b ? live.b.round : null; if (r) { const next = timeOf(r + 1), left = Math.max(0, next - now), ago = Math.max(0, now - timeOf(r));
    set("c2", (left / 1000).toFixed(1) + "s"); bar.style.setProperty("--w", (100 - left / (CHAIN.period * 10)).toFixed(1) + "%"); set("hlive", "drand round " + fmt.num(r) + " · signed " + (ago / 1000).toFixed(0) + "s ago"); set("b4", (ago / 1000).toFixed(1) + "s ago"); } requestAnimationFrame(t); }; t();
// chain: slot and SOL
const slot = async () => { try { const j = await api("slot"); tick($("#c3"), j.slot, v => fmt.num(v)); } catch (e) { set("c3", "—"); } };
const sol = async () => { try { const j = await api("sol"); tick($("#c4"), j.price, v => fmt.usd(v)); } catch (e) { set("c4", "—"); } };
slot(); sol(); setInterval(slot, 4000); setInterval(sol, 30000);
// converter
const cd = $("#cd"), cr = $("#cr"); const pad = n => String(n).padStart(2, "0");
const local = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
cd.value = local(new Date(Date.now() + 7 * 864e5)); cd.min = local(new Date());
const conv = () => { const tt = Date.parse(cd.value); if (isNaN(tt)) return set("co", "—"); const r = roundAt(tt); $("#co").innerHTML = "round <b>" + fmt.num(r) + "</b> · " + fmt.date(timeOf(r)) + (tt > Date.now() ? " · in " + fmt.span(tt - Date.now()) : " · already signed"); };
const conv2 = () => { const r = +cr.value.replace(/[, ]/g, ""); if (!r || r < 1) return set("cro", "—"); const tt = timeOf(r); $("#cro").innerHTML = "<b>" + fmt.date(tt) + "</b> · " + (tt > Date.now() ? "in " + fmt.span(tt - Date.now()) : fmt.span(Date.now() - tt) + " ago"); };
cd.addEventListener("input", conv); cr.addEventListener("input", conv2); conv(); conv2();
// board
const B = $("#calls"); const rb = () => board(B, { max: 6 }); rb(); setInterval(rb, 20000); countdowns(B);
term.add("goto", "goto why|live|how|clock|board|rules|faq", a => { const e = document.getElementById(a[0] || ""); if (!e) return "sections: why live how clock board rules faq"; e.scrollIntoView({ behavior: "smooth" }); term.close(); });
term.add("seal", "open the sealing page", () => { location.href = "/seal"; });
// 01: the posted call gets edited when it comes into view
{ const L = $("#lit"); const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { setTimeout(() => L.classList.add("ed"), 700); io.disconnect(); } }), { threshold: .6 }); io.observe(L); }
// 02: seal one for 30 seconds to a real round, then open it with that round's real signature
{ const go = $("#dgo"), dt = $("#dt"), ar = $("#dar"), C = 326.7; let busy = false;
  go.addEventListener("click", async () => { if (busy) return; const txt = dt.value.trim(); if (!txt) return; busy = true; go.disabled = true; $("#do").hidden = true;
    try { const now = live.b ? live.b.round : roundAt(), R = now + 10, ct = (await sealIt(txt, R)).trim(); W.flip(); term.print("<b>sealed</b> " + term.esc(txt) + " → round " + fmt.num(R));
      $("#dl").hidden = false; set("dr", fmt.num(R)); $("#dc").textContent = ct; go.textContent = "sealed";
      await new Promise(res => { const f = () => { const r = live.b ? live.b.round : roundAt(), left = Math.max(0, R - r); set("dn", left); set("dk", left === 1 ? "round to go" : "rounds to go"); set("dla", fmt.num(r)); ar.style.strokeDashoffset = (C * left / 10).toFixed(1); if (left <= 0) return res(); setTimeout(f, 250); }; f(); });
      set("dk", "opening"); let t = null, tries = 0; while (t == null && tries++ < 8) { try { t = await openIt(ct); } catch (e) { await new Promise(r => setTimeout(r, 1500)); } }
      if (t == null) throw new Error("drand can't be reached from here right now");
      const b = await beaconAt(R); $("#do").hidden = false; set("dor", fmt.num(R)); set("dot", "“" + t + "”"); $("#dos").innerHTML = "signature · <b>" + b.signature.slice(0, 24) + "</b>" + b.signature.slice(24, 96) + "…"; set("dn", "✓"); set("dk", "opened"); W.tick(); }
    catch (e) { toast(e.message || "couldn't seal"); }
    busy = false; go.disabled = false; go.textContent = "Seal another"; }); }
// 04: the last six rounds, as drand signs them
{ const S = $("#bs"), seen = new Map(); const draw = () => { S.innerHTML = [...seen.values()].sort((a, b) => b.round - a.round).slice(0, 6).map(b => "<div><b>" + fmt.num(b.round) + "</b>" + b.randomness.slice(0, 10) + "</div>").join(""); };
  onRound((b, fresh) => { if (!b) return; if (!seen.size) Promise.all([1, 2, 3, 4, 5].map(i => beaconAt(b.round - i).catch(() => null))).then(l => { l.forEach(x => x && seen.set(x.round, x)); draw(); }); if (fresh) { seen.set(b.round, b); draw(); } }); }

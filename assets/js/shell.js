// omen · every page: the world behind it, the live round in the nav, the wallet, the terminal, smooth scroll
import { World } from "./world.js?v=2";
import { $, $$, set, fmt, clock, navSolid, reveal, words, glide, term, toast, latest, roundAt, timeOf, connect } from "./core.js?v=2";
export const low = new URLSearchParams(location.search).has("lowfx") || (navigator.hardwareConcurrency || 8) < 4 || innerWidth <= 700;
export function shell(o){ o = o || {};
  const W = new World($("#world"), { low, keep: true, state: o.state || document.body.dataset.s || "hero", intro: o.intro }); window.__omen = W; let mx = 0, my = 0;
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  let raf = 0; const loop = now => { W.frame(now, mx, my); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(loop); });
  const C = window.OMEN_CONFIG || {}, ft = $(".foot .sp"); if (ft) { if (C.x) ft.insertAdjacentHTML("afterbegin", '<a href="' + C.x + '" target="_blank" rel="noopener">x</a>'); if (C.ca) ft.insertAdjacentHTML("afterbegin", '<a href="#" data-ca>ca ' + C.ca.slice(0, 4) + "…" + C.ca.slice(-4) + "</a>"); const a = $("[data-ca]"); if (a) a.addEventListener("click", e => { e.preventDefault(); navigator.clipboard.writeText(C.ca).then(() => toast("CA copied")); }); }
  clock(); navSolid(); words(); reveal(); glide(); term.init();
  // sections drive the world
  const secs = $$("main [data-s]"); let cur = "";
  const onScroll = () => { const mid = innerHeight * .5; let s = secs[0]; for (const e of secs) { const r = e.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { s = e; break; } } if (s && s.dataset.s !== cur) { cur = s.dataset.s; document.body.dataset.s = cur; W.go(cur); } };
  if (secs.length) { addEventListener("scroll", onScroll, { passive: true }); onScroll(); }
  // the live round: read from drand, then counted locally between reads
  const live = { b: null, at: 0 }; const subs = [];
  const read = async () => { try { const b = await latest(); const fresh = !live.b || b.round !== live.b.round; live.b = b; live.at = Date.now(); if (fresh) { W.tick(); const d = $("#nd"); if (d) { d.classList.remove("p"); void d.offsetWidth; d.classList.add("p"); } } set("nr", fmt.num(b.round)); subs.forEach(f => f(b, fresh)); }
    catch (e) { set("nr", fmt.num(roundAt()) + "*"); subs.forEach(f => f(null)); } };
  read(); setInterval(read, 3000);
  const cb = $("#conn"); if (cb) cb.addEventListener("click", async () => { try { const a = await connect(); window.__wallet = a; cb.textContent = fmt.short4(a); toast("connected " + fmt.short4(a)); dispatchEvent(new CustomEvent("omen:wallet", { detail: a })); } catch (e) { toast(e.message); } });
  return { W, live, onRound: f => subs.push(f) }; }

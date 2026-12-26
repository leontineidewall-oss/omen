// omen · seal: everything here runs in this browser. the plain text is never sent anywhere
import { $, $$, set, fmt, api, roundAt, timeOf, seal, open, readCall, sha256, message, connect, signText, toast, latest, term } from "./core.js?v=1";
import { shell } from "./shell.js?v=1";
const { W } = shell(); W.setBand("SEAL · ROUND " + roundAt() + " · ");
const txt = $("#txt"), go = $("#go"), when = $("#when"); let hours = 168, sealed = null, board = null;
const pad = n => String(n).padStart(2, "0"), local = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
// a 5 minute margin, so a call sealed for "1 hour" still clears the board's one-hour minimum when it's posted
const target = () => hours ? Date.now() + hours * 36e5 + 3e5 : Date.parse(when.value);
const show = () => { const t = target(), ok = !isNaN(t) && t >= Date.now() + 36e5 && t <= Date.now() + 730 * 864e5; set("n", txt.value.length);
  $("#at").innerHTML = isNaN(t) ? "—" : ok ? "opens at round <b>" + fmt.num(roundAt(t)) + "</b> · " + fmt.date(timeOf(roundAt(t))) : "pick a time between one hour and two years from now";
  go.disabled = !txt.value.trim() || !ok; };
$$("#chips .chip").forEach(c => c.addEventListener("click", () => { $$("#chips .chip").forEach(x => x.classList.toggle("on", x === c)); hours = +c.dataset.h; when.hidden = !!hours; if (!hours && !when.value) when.value = local(new Date(Date.now() + 864e5)); show(); }));
when.min = local(new Date(Date.now() + 36e5)); when.addEventListener("input", show); txt.addEventListener("input", show); setInterval(show, 15000); show();
go.addEventListener("click", async () => { go.disabled = true; go.textContent = "sealing…"; try { const r = roundAt(target()), ct = (await seal(txt.value.trim(), r)).trim(), sha = await sha256(ct);
    sealed = { ct, sha, round: r }; $("#ct").textContent = ct; set("r1", fmt.num(r)); set("r2", fmt.date(timeOf(r))); set("r3", sha); ["cp", "dl"].forEach(i => $("#" + i).disabled = false); $("#post").disabled = !board; W.tick(); toast("sealed to round " + fmt.num(r));
    term.print("<b>sealed</b> round " + fmt.num(r) + " · sha " + sha.slice(0, 16) + "…"); } catch (e) { toast("couldn't seal: " + (e.message || e)); } go.textContent = "Seal it"; show(); });
$("#cp").addEventListener("click", async () => { try { await navigator.clipboard.writeText(sealed.ct); toast("copied"); } catch (e) { toast("copy didn't work. select the text instead"); } });
$("#dl").addEventListener("click", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([sealed.ct + "\n"], { type: "text/plain" })); a.download = "omen-" + sealed.round + ".age"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
// the board is open only once its store is set up
api("config").then(c => { board = !!c.board; if (!board) set("pn", "the board opens at launch. keep the sealed text: it opens on its round all the same."); if (sealed) $("#post").disabled = !board; }).catch(() => set("pn", "the board can't be reached right now. keep the sealed text."));
$("#post").addEventListener("click", async () => { const b = $("#post"); b.disabled = true; try { const w = window.__wallet || await connect(); const sig = await signText(message(sealed.sha, sealed.round));
    const r = await api("post", {}, { ct: sealed.ct, wallet: w, sig }); toast("posted. it opens at round " + fmt.num(r.round)); set("pn", "on the board, signed by " + fmt.short4(w) + "."); } catch (e) { toast(e.message || "couldn't post"); b.disabled = false; } });
// open any sealed call
const oin = $("#oin"), ogo = $("#ogo"); let cd = null;
const check = () => { clearInterval(cd); const c = readCall(oin.value); $("#oout").hidden = true; if (!oin.value.trim()) { set("on", "—"); ogo.disabled = true; return; }
  if (!c) { set("on", "that isn't a sealed call for drand quicknet"); ogo.disabled = true; return; }
  const f = () => { const l = c.opens - Date.now(); if (l > 0) { set("on", "round " + fmt.num(c.round) + " · opens " + fmt.date(c.opens) + " · in " + fmt.span(l)); ogo.disabled = true; } else { set("on", "round " + fmt.num(c.round) + " was signed " + fmt.date(c.opens) + ". it can be opened."); ogo.disabled = false; } }; f(); cd = setInterval(f, 1000); };
oin.addEventListener("input", check);
ogo.addEventListener("click", async () => { ogo.disabled = true; set("on", "fetching the round's signature…"); try { const t = await open(oin.value); const o = $("#oout"); o.hidden = false; o.textContent = "“" + t + "”"; set("on", "opened with round " + fmt.num(readCall(oin.value).round) + "'s signature"); } catch (e) { set("on", "couldn't open it: " + (e.message || e)); } ogo.disabled = false; });
term.add("seal", "seal <hours> <text> · seal from here", async a => { const h = +a[0], s = a.slice(1).join(" "); if (!(h >= 1) || !s) return "seal 24 your call"; const r = roundAt(Date.now() + h * 36e5 + 3e5); const ct = await seal(s, r); return "sealed to round " + fmt.num(r) + "\n" + term.esc(ct); });

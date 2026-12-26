// omen · seal: everything here runs in this browser. the plain text is never sent anywhere
import { $, $$, set, fmt, api, roundAt, timeOf, seal, open, readCall, sha256, message, connect, signText, toast, latest, term } from "./core.js?v=2";
import { shell } from "./shell.js?v=2";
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
    sealed = { ct, sha, round: r }; $("#ct").textContent = ct; set("r1", fmt.num(r)); set("r2", fmt.date(timeOf(r))); set("r3", sha); ["cp", "dl", "rc", "sx"].forEach(i => $("#" + i).disabled = false); $("#post").disabled = !board; W.flip(); toast("sealed to round " + fmt.num(r));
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
// a receipt to share: the world behind it, the round, the date, the hash. never the text
function receipt(){ const c = document.createElement("canvas"); c.width = 1200; c.height = 675; const x = c.getContext("2d"), img = new Image();
  return new Promise(res => { img.onload = async () => { try { await Promise.all(["86px IS", "86px ISI", "500 24px JB", "30px IS"].map(f => document.fonts.load(f))); } catch (e) {} x.fillStyle = "#060307"; x.fillRect(0, 0, 1200, 675); const s = 675 / img.height * 1.12, w = img.width * s, h = img.height * s; x.drawImage(img, 880 - w * .76, (675 - h) / 2 + 6, w, h);
    const g = x.createLinearGradient(0, 0, 1200, 0); g.addColorStop(0, "rgba(6,3,7,.96)"); g.addColorStop(.5, "rgba(6,3,7,.75)"); g.addColorStop(.75, "rgba(6,3,7,0)"); x.fillStyle = g; x.fillRect(0, 0, 1200, 675);
    x.strokeStyle = "rgba(233,207,164,.35)"; x.lineWidth = 1.5; x.strokeRect(28, 28, 1144, 619);
    x.fillStyle = "#ff2e5b"; x.font = "600 18px JB, monospace"; x.fillText("● SEALED CALL", 72, 106);
    x.fillStyle = "#f6eee8"; x.font = "400 86px IS, Georgia, serif"; x.fillText("Called it.", 72, 210); x.fillStyle = "#ff8aa6"; x.font = "400 86px ISI, Georgia, serif"; x.fillText("Opens later.", 72, 300);
    const row = (k, v, y) => { x.fillStyle = "#8f7a80"; x.font = "500 16px JB, monospace"; x.fillText(k, 72, y); x.fillStyle = "#f6eee8"; x.font = "500 24px JB, monospace"; x.fillText(v, 72, y + 32); };
    row("OPENS AT DRAND ROUND", fmt.num(sealed.round), 380); row("OPENS", fmt.date(timeOf(sealed.round)), 462); row("SHA-256", sealed.sha.slice(0, 32) + "…", 532);
    x.fillStyle = "#e9cfa4"; x.font = "400 30px IS, Georgia, serif"; x.fillText("omen", 72, 622); x.fillStyle = "#8f7a80"; x.font = "500 14px JB, monospace"; x.fillText("sealed calls on Solana · " + location.host, 152, 619);
    c.toBlob(res, "image/png"); }; img.src = W.snapshot(); }); }
$("#rc").addEventListener("click", async () => { await new Promise(r => setTimeout(r, Math.max(0, 1700 - (performance.now() - (W.flipT || -9e9))))); const b = await receipt(), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "omen-sealed-" + sealed.round + ".png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); });
$("#sx").addEventListener("click", () => { const t = "I sealed a call on $OMEN.\nNobody can read it until drand round " + fmt.num(sealed.round) + " (" + fmt.date(timeOf(sealed.round)) + ").\nsha " + sealed.sha.slice(0, 16) + "…\n" + location.origin; open_("https://x.com/intent/post?text=" + encodeURIComponent(t)); });
function open_(u){ window.open(u, "_blank", "noopener"); }

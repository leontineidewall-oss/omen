// omen · the board: rows from the server, opened ones decrypted here with the round's public signature
import { $, api, fmt, open, roundAt, timeOf, sha256 } from "./core.js?v=2";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const opened = new Map();
async function read(c){ if (opened.has(c.sha)) return opened.get(c.sha); const p = open(c.ct).then(async t => (await sha256(c.ct)) === c.sha ? t : null).catch(() => null); opened.set(c.sha, p); return p; }
export async function board(el, o){ o = o || {}; let j;
  try { j = await api("calls"); } catch (e) { el.innerHTML = '<div class="empty">The board can\'t be read right now. It tries again in a few seconds.</div>'; return { n: null }; }
  const list = (j.calls || []).slice(0, o.max || 100);
  if (!j.live) { el.innerHTML = '<div class="empty"><b>The board opens at launch.</b> Until then you can seal a call and keep it yourself. It opens on its round all the same.</div>'; return { n: 0, live: false }; }
  if (!list.length) { el.innerHTML = '<div class="empty"><b>No sealed calls yet.</b> The first one sealed here shows up the moment it\'s signed.</div>'; return { n: 0, live: true }; }
  const now = roundAt();
  el.innerHTML = list.map(c => { const done = c.round <= now - 1; return `<div class="call" data-sha="${esc(c.sha)}"><span class="w">${esc(fmt.short4(c.wallet))}</span><span class="txt ${done ? "" : "sealed"}">${done ? "opening…" : "▮▮▮▮▮▮▮▮▮▮ sealed"}</span><span class="when">${done ? "opened " + fmt.date(timeOf(c.round)) : "opens " + fmt.date(timeOf(c.round))}<br><span class="dim">round ${fmt.num(c.round)}</span></span><span class="st"><span class="tag ${done ? "ok" : "bad"}" data-left="${timeOf(c.round)}">${done ? "open" : fmt.span(timeOf(c.round) - Date.now())}</span></span></div>`; }).join("");
  list.filter(c => c.round <= now - 1).forEach(async c => { const t = await read(c), row = el.querySelector(`[data-sha="${c.sha}"] .txt`); if (row) { row.classList.remove("sealed"); row.textContent = t == null ? "couldn't open it here yet" : "“" + t + "”"; } });
  return { n: list.length, live: true }; }
export function countdowns(el){ setInterval(() => el.querySelectorAll("[data-left]").forEach(t => { const l = +t.dataset.left - Date.now(); if (l > 0) t.textContent = fmt.span(l); else if (t.textContent !== "open") t.textContent = "opening"; }), 1000); }

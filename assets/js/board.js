// omen · the board page
import { $, set, fmt, api, roundAt, timeOf } from "./core.js?v=1";
import { shell } from "./shell.js?v=1";
import { board, countdowns } from "./calls.js?v=1";
const { W } = shell(); W.setBand("BOARD · ROUND " + roundAt() + " · ");
const B = $("#calls"); let next = null;
const run = async () => { await board(B, { max: 100 }); try { const j = await api("calls"); if (!j.live) { ["s1", "s2", "s3"].forEach(i => set(i, "—")); return; } const now = roundAt(), c = j.calls || [], s = c.filter(x => x.round > now - 1);
  set("s1", fmt.num(c.length)); set("s2", fmt.num(s.length)); set("s3", fmt.num(c.length - s.length)); next = s.length ? Math.min(...s.map(x => timeOf(x.round))) : null; set("s4s", next ? fmt.date(next) : "nothing sealed"); } catch (e) {} };
run(); setInterval(run, 15000); countdowns(B); setInterval(() => set("s4", next ? fmt.span(next - Date.now()) : "—"), 1000);

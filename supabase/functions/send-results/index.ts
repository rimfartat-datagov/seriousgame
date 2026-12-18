// Sends a player their Data office results by email (Resend), and records the opt-in.
// Secrets: RESEND_API_KEY, FROM_EMAIL (e.g. "Data office <results@yourdomain.com>"), optional ALLOWED_ORIGIN.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,253}\.[^\s@]{2,}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const { email, scoreId, decisions } = await req.json();
    if (typeof email !== "string" || email.length > 254 || !EMAIL.test(email)) return json({ error: "invalid email" }, 400);
    if (typeof scoreId !== "string") return json({ error: "missing score" }, 400);

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: row, error } = await db.from("scores").select("*").eq("id", scoreId).single();
    if (error || !row) return json({ error: "score not found" }, 404);
    // Only fresh scores, and only one email per score, so the endpoint can't be used to spam.
    if (Date.now() - new Date(row.created_at).getTime() > 15 * 60 * 1000) return json({ error: "expired" }, 400);
    const ins = await db.from("subscribers").insert({ email: email.toLowerCase(), nickname: row.nickname, score_id: row.id });
    if (ins.error) return json({ error: "already sent" }, 409);

    const list = (Array.isArray(decisions) ? decisions : []).slice(0, 12)
      .map((d: any) => `<li style="margin:0 0 10px"><span style="color:#6b6fa8;font-size:12px">${esc(String(d?.a ?? "").slice(0, 40))}</span><br><b>${esc(String(d?.c ?? "").slice(0, 120))}</b><br><span style="color:#4a4f8c">${esc(String(d?.w ?? "").slice(0, 160))}</span></li>`)
      .join("");
    const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;color:#1b1f5c">
      <h1 style="font-size:26px;margin:0 0 4px">You reached ${esc(row.stage)}</h1>
      <p style="margin:0 0 16px;color:#4a4f8c">${esc(row.nickname)} · ${esc(row.persona)}, ${esc(row.role)}</p>
      <p style="font-size:18px;margin:0 0 16px">Data-driven index <b>${esc(Number(row.score).toFixed(1))}</b> · rank ${esc(row.rank ?? "–")} of 5 · ${esc(row.incidents ?? 0)} incidents from shortcuts</p>
      <h2 style="font-size:18px">Your decisions and the lesson</h2><ol style="padding-left:18px">${list}</ol>
      <p style="color:#6b6fa8;font-size:12px">You received this because you asked for your Data office results. We don't send anything else.</p></div>`;

    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: Deno.env.get("FROM_EMAIL"), to: [email], subject: `Your Data office result: ${row.stage} (${Number(row.score).toFixed(1)})`, html }),
    });
    if (!r.ok) return json({ error: "email failed" }, 502);
    return json({ ok: true });
  } catch {
    return json({ error: "bad request" }, 400);
  }
});

// GET /api/release?date=&time=&id=&sig=
// Link included in the office email. Frees a booked slot (e.g. client cancelled).
import { readMonth, writeMonth, sign, safeEqual } from "../_shared.js";

function page(title, msg, status = 200) {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><link rel="stylesheet" href="/assets/css/release.css"></head><body><main><h1>${esc(title)}</h1><p>${esc(msg)}</p><a href="/">Back to the website</a></main></body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}

export async function onRequestGet({ request, env }) {
  if (!env.BOOKINGS || !env.RELEASE_SECRET) return page("Not available", "Booking storage is not configured.", 503);
  const q = new URL(request.url).searchParams;
  const date = q.get("date") || "", time = q.get("time") || "", id = q.get("id") || "", sig = q.get("sig") || "";
  const expected = await sign(env.RELEASE_SECRET, `${date}|${time}|${id}`);
  if (!safeEqual(sig, expected)) return page("Invalid link", "This link is not valid.", 403);
  const ym = date.slice(0, 7);
  const data = await readMonth(env.BOOKINGS, ym);
  if (data[date] && data[date][time] === id) {
    delete data[date][time];
    if (!Object.keys(data[date]).length) delete data[date];
    await writeMonth(env.BOOKINGS, ym, data);
    return page("Time slot released", `${date} at ${time} is available again on the website (booking ${id}).`);
  }
  return page("Already available", "This time slot was already free.");
}

// POST /api/book  { date, time, service, booking_id, website }
// Reserves a time slot so nobody else can book it. The email itself is sent by EmailJS.
import { RULES, slots, json, todayLocal, addDays, isValidDate, weekday, readMonth, writeMonth, sign } from "../_shared.js";

export async function onRequestPost({ request, env }) {
  if (!env.BOOKINGS) return json({ error: "storage not configured" }, 503);

  // Same-origin only
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "forbidden" }, 403);
  if (!(request.headers.get("content-type") || "").includes("application/json")) return json({ error: "bad request" }, 400);
  if (Number(request.headers.get("content-length") || 0) > 2000) return json({ error: "too large" }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  const { date, time, service, booking_id, website } = body || {};
  if (website) return json({ ok: true }); // honeypot: pretend success

  if (!isValidDate(date) || !slots().includes(time)) return json({ error: "invalid slot" }, 400);
  if (typeof booking_id !== "string" || !/^BME-[A-Z0-9-]{4,20}$/.test(booking_id)) return json({ error: "invalid id" }, 400);
  if (typeof service !== "string" || service.length > 80) return json({ error: "invalid service" }, 400);
  const today = todayLocal();
  if (date < addDays(today, RULES.minDaysAhead) || date > addDays(today, RULES.maxDaysAhead) || !RULES.openDays.includes(weekday(date))) {
    return json({ error: "date not available" }, 400);
  }

  // Simple rate limit per IP (per hour)
  const ip = request.headers.get("cf-connecting-ip") || "0";
  const rlKey = "rl:" + ip + ":" + new Date().toISOString().slice(0, 13);
  const count = Number(await env.BOOKINGS.get(rlKey) || 0);
  if (count >= RULES.maxBookingsPerIpPerHour) return json({ error: "too many requests" }, 429);

  const ym = date.slice(0, 7);
  const data = await readMonth(env.BOOKINGS, ym);
  data[date] = data[date] || {};
  if (data[date][time]) return json({ error: "taken" }, 409);
  data[date][time] = booking_id;
  await writeMonth(env.BOOKINGS, ym, data);
  await env.BOOKINGS.put(rlKey, String(count + 1), { expirationTtl: 3600 });

  // Signed link that lets the office free the slot (cancellations)
  let release_url = "";
  if (env.RELEASE_SECRET) {
    const sig = await sign(env.RELEASE_SECRET, `${date}|${time}|${booking_id}`);
    const u = new URL("/api/release", request.url);
    u.search = new URLSearchParams({ date, time, id: booking_id, sig }).toString();
    release_url = u.toString();
  }
  return json({ ok: true, release_url });
}

export function onRequest() { return json({ error: "method not allowed" }, 405); }

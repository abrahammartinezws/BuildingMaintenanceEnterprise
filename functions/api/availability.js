// GET /api/availability?months=2026-12,2027-01
// Returns the time slots that are already taken, so the calendar can hide them.
import { RULES, slots, json, readMonth } from "../_shared.js";

export async function onRequestGet({ request, env }) {
  if (!env.BOOKINGS) return json({ error: "storage not configured" }, 503);
  const url = new URL(request.url);
  const months = (url.searchParams.get("months") || "").split(",").filter(m => /^\d{4}-\d{2}$/.test(m)).slice(0, 4);
  const taken = {};
  for (const ym of months) {
    const data = await readMonth(env.BOOKINGS, ym);
    for (const [day, times] of Object.entries(data)) taken[day] = Object.keys(times);
  }
  return json({ taken, slots: slots(), openDays: RULES.openDays }, 200, { "cache-control": "no-store" });
}

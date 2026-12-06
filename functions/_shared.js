// Shared booking rules for the Cloudflare Pages Functions.
// Keep these in sync with assets/js/config.js -> booking.
export const RULES = {
  timezone: "America/Chicago",
  openDays: [1, 2, 3, 4, 5],          // Mon-Fri
  start: "08:00", end: "16:00", step: 30,
  minDaysAhead: 1, maxDaysAhead: 90,
  maxBookingsPerIpPerHour: 5
};

export function slots() {
  const out = [];
  const [sh, sm] = RULES.start.split(":").map(Number);
  const [eh, em] = RULES.end.split(":").map(Number);
  for (let m = sh * 60 + sm; m <= eh * 60 + em; m += RULES.step) {
    out.push(String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"));
  }
  return out;
}

// Today's date in Dallas as YYYY-MM-DD
export function todayLocal() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: RULES.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
export function addDays(ymd, n) {
  const d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function isValidDate(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const d = new Date(ymd + "T12:00:00Z");
  return !isNaN(d) && d.toISOString().slice(0, 10) === ymd;
}
export function weekday(ymd) { return new Date(ymd + "T12:00:00Z").getUTCDay(); }

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra }
  });
}

// HMAC-SHA256 hex signature (used for the "free this time slot" link)
export async function sign(secret, text) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// One KV key per month: "month:YYYY-MM" -> { "YYYY-MM-DD": { "09:30": "BME-ID", ... } }
export async function readMonth(kv, ym) {
  return (await kv.get("month:" + ym, "json")) || {};
}
export async function writeMonth(kv, ym, data) {
  await kv.put("month:" + ym, JSON.stringify(data));
}

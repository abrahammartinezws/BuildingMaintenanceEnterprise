/* Building Maintenance Enterprise — booking calendar (no login required)
   The request is emailed to the office (EmailJS "office" template) with a
   one-click "Add to Outlook calendar" link, and the client can download an
   .ics file for their own calendar. */
(function () {
  "use strict";
  var form = document.getElementById("bookingForm");
  if (!form || !window.BMEForms) return;
  var F = window.BMEForms;
  var CFG = window.BME_CONFIG || {};
  var B = CFG.booking || {};
  var CO = CFG.company || {};
  var TZ = CO.timezone || "America/Chicago";

  var grid = document.getElementById("calGrid");
  var title = document.getElementById("calTitle");
  var prev = document.getElementById("calPrev");
  var next = document.getElementById("calNext");
  var slotsBox = document.getElementById("slots");
  var slotsHint = document.getElementById("slotsHint");
  var dateInput = form.elements.date;
  var timeInput = form.elements.time;
  var serviceSel = form.elements.service;
  var sum = {
    service: document.getElementById("sumService"),
    date: document.getElementById("sumDate"),
    time: document.getElementById("sumTime")
  };
  var steps = document.querySelectorAll(".steps .step");

  var today = new Date(); today.setHours(0, 0, 0, 0);
  var minDate = addDays(today, B.minDaysAhead == null ? 1 : B.minDaysAhead);
  var maxDate = addDays(today, B.maxDaysAhead || 90);
  var view = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  var selected = null;
  // Build the list of time slots from config (e.g. 08:00 -> 16:00 every 30 min)
  var SLOTS = (function () {
    if (!B.firstSlot) return B.slots || [];
    var f = B.firstSlot.split(":"), l = B.lastSlot.split(":"), out = [];
    for (var m = +f[0] * 60 + +f[1]; m <= +l[0] * 60 + +l[1]; m += (B.stepMinutes || 30)) out.push(pad(Math.floor(m / 60)) + ":" + pad(m % 60));
    return out;
  })();
  var taken = {};          // { "YYYY-MM-DD": ["09:00", ...] } from the API
  var apiOK = false;
  var API = B.api || "/api";
  function freeSlots(dstr) { var t = taken[dstr] || []; return SLOTS.filter(function (x) { return t.indexOf(x) === -1; }); }
  function monthsInRange() {
    var out = [], d = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    while (d <= maxDate && out.length < 4) { out.push(d.getFullYear() + "-" + pad(d.getMonth() + 1)); d.setMonth(d.getMonth() + 1); }
    return out;
  }
  function loadAvailability() {
    if (!window.fetch) return Promise.resolve();
    return fetch(API + "/availability?months=" + monthsInRange().join(","), { headers: { "Accept": "application/json" }, cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { taken = j.taken || {}; apiOK = true; })
      .catch(function () { apiOK = false; /* static preview: all slots shown */ })
      .then(function () {
        if (selected && !freeSlots(ymd(selected)).length) { selected = null; dateInput.value = ""; }
        if (timeInput.value && selected && (taken[ymd(selected)] || []).indexOf(timeInput.value) !== -1) timeInput.value = "";
        renderCal(); renderSlots(); updateSummary();
      });
  }
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function sameDay(a, b) { return a && b && a.getTime() === b.getTime(); }
  function openDay(d) { return (B.openDays || [0,1,2,3,4,5,6]).indexOf(d.getDay()) !== -1; }
  function label12(t) { var p = t.split(":"); var h = +p[0]; var ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return h + ":" + p[1] + " " + ap; }
  function longDate(d) { return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }); }

  // UTC offset of the business time zone on a given date, e.g. "-06:00"
  function tzOffset(dateStr) {
    try {
      var d = new Date(dateStr + "T12:00:00Z");
      var part = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" })
        .formatToParts(d).filter(function (p) { return p.type === "timeZoneName"; })[0].value; // "GMT-06:00"
      var m = part.match(/GMT([+-]\d{2}):?(\d{2})?/);
      return m ? m[1] + ":" + (m[2] || "00") : "-06:00";
    } catch (e) { return "-06:00"; }
  }

  function renderCal() {
    title.textContent = MONTHS[view.getMonth()] + " " + view.getFullYear();
    grid.querySelectorAll(".cal-day").forEach(function (n) { n.remove(); });
    var first = new Date(view.getFullYear(), view.getMonth(), 1);
    var days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    for (var i = 0; i < first.getDay(); i++) {
      var b = document.createElement("span"); b.className = "cal-day blank"; b.setAttribute("aria-hidden", "true"); grid.appendChild(b);
    }
    for (var day = 1; day <= days; day++) {
      var d = new Date(view.getFullYear(), view.getMonth(), day);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day";
      btn.textContent = day;
      btn.setAttribute("aria-label", longDate(d));
      if (sameDay(d, today)) btn.classList.add("today");
      if (d < minDate || d > maxDate || !openDay(d) || !freeSlots(ymd(d)).length) btn.disabled = true;
      if (sameDay(d, selected)) { btn.classList.add("sel"); btn.setAttribute("aria-pressed", "true"); }
      btn.dataset.date = ymd(d);
      grid.appendChild(btn);
    }
    prev.disabled = view <= new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    next.disabled = view >= new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);
  }

  function renderSlots() {
    slotsBox.innerHTML = "";
    if (!selected) { slotsHint.hidden = false; return; }
    slotsHint.hidden = true;
    var free = freeSlots(ymd(selected));
    if (!free.length) { slotsHint.hidden = false; slotsHint.textContent = "No times left on this day. Please choose another date."; return; }
    slotsHint.textContent = "Select a date to see available times.";
    free.forEach(function (t) {
      var s = document.createElement("button");
      s.type = "button"; s.className = "slot"; s.textContent = label12(t); s.dataset.time = t;
      if (timeInput.value === t) s.classList.add("sel");
      slotsBox.appendChild(s);
    });
  }

  function updateSummary() {
    sum.service.textContent = serviceSel.value || "—";
    sum.date.textContent = selected ? longDate(selected) : "—";
    sum.time.textContent = timeInput.value ? label12(timeInput.value) + " (Central Time)" : "—";
    var stage = !serviceSel.value ? 0 : !selected ? 1 : !timeInput.value ? 2 : 3;
    steps.forEach(function (s, i) { s.classList.toggle("on", i <= stage); });
  }

  grid.addEventListener("click", function (e) {
    var b = e.target.closest(".cal-day");
    if (!b || b.disabled || !b.dataset.date) return;
    var p = b.dataset.date.split("-");
    selected = new Date(+p[0], +p[1] - 1, +p[2]);
    dateInput.value = b.dataset.date;
    timeInput.value = "";
    document.getElementById("dateError").hidden = true;
    renderCal(); renderSlots(); updateSummary();
  });
  slotsBox.addEventListener("click", function (e) {
    var s = e.target.closest(".slot");
    if (!s) return;
    timeInput.value = s.dataset.time;
    document.getElementById("timeError").hidden = true;
    renderSlots(); updateSummary();
  });
  prev.addEventListener("click", function () { view.setMonth(view.getMonth() - 1); renderCal(); });
  next.addEventListener("click", function () { view.setMonth(view.getMonth() + 1); renderCal(); });
  serviceSel.addEventListener("change", updateSummary);

  // Pre-select service from ?service=
  try {
    var q = new URLSearchParams(location.search).get("service");
    if (q) {
      Array.prototype.forEach.call(serviceSel.options, function (o) { if (o.dataset.slug === q) serviceSel.value = o.value; });
    }
  } catch (e) { /* old browser */ }

  F.prepare(form);
  renderCal(); renderSlots(); updateSummary();
  loadAvailability();
  // Refresh availability when the visitor comes back to the tab
  document.addEventListener("visibilitychange", function () { if (!document.hidden) loadAvailability(); });

  // ---------- Calendar links ----------
  function buildEvent(p) {
    var off = tzOffset(p.date);
    var start = p.date + "T" + p.time + ":00";
    var mins = Number(B.defaultDuration || 60);
    var s = new Date(start + off);
    var e = new Date(s.getTime() + mins * 60000);
    var endLocal = e.toLocaleString("sv-SE", { timeZone: TZ }).replace(" ", "T"); // yyyy-mm-ddThh:mm:ss
    return {
      startISO: start + off, endISO: endLocal + off, startUTC: s, endUTC: e,
      subject: "BME Booking: " + p.service + " — " + (p.company || p.name),
      location: p.address,
      body: "Booking ID: " + p.booking_id + "\nService: " + p.service +
            "\nClient: " + p.name + (p.company ? " (" + p.company + ")" : "") +
            "\nPhone: " + p.phone + "\nEmail: " + p.email +
            "\nProperty address: " + p.address +
            (p.property_type ? "\nProperty type: " + p.property_type : "") +
            (p.notes ? "\nNotes: " + p.notes : "")
    };
  }
  function outlookLink(ev, host) {
    var qs = "subject=" + encodeURIComponent(ev.subject) +
      "&startdt=" + encodeURIComponent(ev.startISO) +
      "&enddt=" + encodeURIComponent(ev.endISO) +
      "&location=" + encodeURIComponent(ev.location) +
      "&body=" + encodeURIComponent(ev.body);
    return "https://" + host + "/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent&" + qs;
  }
  function icsStamp(d) { return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
  function icsEsc(s) { return String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1"); }
  function buildICS(ev, id, forClient) {
    var summary = forClient ? "Building Maintenance Enterprise — " + ev.subject.replace(/^BME Booking: /, "") : ev.subject;
    return [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Building Maintenance Enterprise//Booking//EN", "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:" + id + "@buildingmaintenanceenterprise.com",
      "DTSTAMP:" + icsStamp(new Date()),
      "DTSTART:" + icsStamp(ev.startUTC),
      "DTEND:" + icsStamp(ev.endUTC),
      "SUMMARY:" + icsEsc(summary),
      "LOCATION:" + icsEsc(ev.location),
      "DESCRIPTION:" + icsEsc(ev.body + (forClient ? "\n\nQuestions? Call " + (CO.phone || "") : "")),
      "STATUS:TENTATIVE",
      "END:VEVENT", "END:VCALENDAR"
    ].join("\r\n");
  }
  function bookingId() {
    var a = new Uint32Array(1);
    (window.crypto || window.msCrypto).getRandomValues(a);
    var d = new Date();
    return "BME-" + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + a[0].toString(36).toUpperCase().slice(0, 5);
  }

  // ---------- Submit ----------
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var bad = F.validate(form);
    var dateErr = document.getElementById("dateError");
    var timeErr = document.getElementById("timeError");
    dateErr.hidden = !!dateInput.value;
    timeErr.hidden = !!timeInput.value || !dateInput.value;
    if (!dateInput.value || !timeInput.value) {
      F.status(form, "err", "Please choose a date and time for your service.");
      document.getElementById("calendarCard").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (bad) { bad.focus(); F.status(form, "err", "Please complete the highlighted fields."); return; }
    // Re-check the date is still inside the allowed window
    var p0 = dateInput.value.split("-"); var chosen = new Date(+p0[0], +p0[1] - 1, +p0[2]);
    if (chosen < minDate || chosen > maxDate || SLOTS.indexOf(timeInput.value) === -1 || (taken[dateInput.value] || []).indexOf(timeInput.value) !== -1) {
      F.status(form, "err", "That date or time is no longer available. Please choose another."); return;
    }
    var g = F.guard(form);
    if (g === "bot") { showSuccess(null, null); return; }
    if (g) { F.status(form, "err", g); return; }

    var p = F.collect(form);
    p.booking_id = bookingId();
    var ev = buildEvent(p);
    p.form_type = "Service booking";
    p.subject = "New booking " + p.booking_id + ": " + p.service + " — " + longDate(chosen) + " " + label12(p.time);
    p.date_label = longDate(chosen);
    p.time_label = label12(p.time) + " (Central Time)";
    p.message = p.notes || "";
    p.outlook_link = outlookLink(ev, "outlook.live.com");
    p.outlook_office_link = outlookLink(ev, "outlook.office.com");

    var btn = form.querySelector('[type="submit"]');
    F.setBusy(btn, true);
    reserve(p).then(function (res) {
      if (res === "taken") {
        F.status(form, "err", "Sorry, that time was just booked by someone else. Please choose another time.");
        timeInput.value = "";
        return loadAvailability();
      }
      p.release_url = (res && res.release_url) || "";
      p.slot_reserved = res && res.ok ? "Yes — this time is now blocked on the website" : "Not reserved (availability service offline)";
      return F.send("office", p).then(function (r) {
        F.recordSubmit();
        showSuccess(p, ev, r && r.demo);
      });
    }).catch(function () {
      F.status(form, "err", "We couldn't send your booking right now. Please call us at " + (CO.phone || "") + ".");
    }).finally(function () { F.setBusy(btn, false); });
  });

  // Block the slot on the server so it disappears for everyone else
  function reserve(p) {
    if (!window.fetch) return Promise.resolve(null);
    return fetch(API + "/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: p.date, time: p.time, service: p.service, booking_id: p.booking_id, website: (form.querySelector(".hp-input") || {}).value || "" })
    }).then(function (r) {
      if (r.status === 409) return "taken";
      if (r.status === 429) throw new Error("rate");
      if (!r.ok) return null;          // API not deployed (preview) -> still email the office
      return r.json();
    }).catch(function (e) { if (e && e.message === "rate") throw e; return null; });
  }

  function showSuccess(p, ev, demo) {
    var panel = document.getElementById("bookingSuccess");
    var wrap = document.getElementById("bookingWrap");
    if (p && ev) {
      document.getElementById("okId").textContent = p.booking_id;
      document.getElementById("okWhen").textContent = p.date_label + " at " + p.time_label;
      document.getElementById("okService").textContent = p.service;
      var blob = new Blob([buildICS(ev, p.booking_id, true)], { type: "text/calendar;charset=utf-8" });
      var a = document.getElementById("okIcs");
      a.href = URL.createObjectURL(blob);
      a.download = p.booking_id + ".ics";
      document.getElementById("okDemo").hidden = !demo;
    }
    wrap.hidden = true;
    panel.hidden = false;
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }
})();

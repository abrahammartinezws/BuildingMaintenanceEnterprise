/* Building Maintenance Enterprise — secure form handling with EmailJS
   - Required-field + format validation (client side)
   - Honeypot field + minimum fill time (anti-bot)
   - Per-browser cooldown and hourly limit (anti-spam)
   - Input normalization and length limits
   - Recipient address lives in the EmailJS dashboard, never in this code
*/
(function () {
  "use strict";
  var CFG = window.BME_CONFIG || {};
  var EJ = CFG.emailjs || {};
  var SEC = CFG.security || { minSecondsToSubmit: 4, cooldownSeconds: 60, maxPerHour: 5 };
  var LS_KEY = "bme_submits";

  var PATTERNS = {
    email: /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/,
    name: /^[A-Za-zÀ-ÖØ-öø-ÿ' .\-]{2,60}$/,
    phoneDigits: /^1?\d{10}$/
  };

  function isConfigured() {
    return EJ.publicKey && EJ.publicKey.indexOf("YOUR_") !== 0 &&
           EJ.serviceId && EJ.serviceId.indexOf("YOUR_") !== 0;
  }

  // Remove control chars, collapse whitespace, trim, cap length
  function clean(value, max, multiline) {
    var v = String(value == null ? "" : value);
    v = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
    v = multiline ? v.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n") : v.replace(/\s+/g, " ");
    v = v.trim();
    return v.slice(0, max || 500);
  }

  function formatPhone(v) {
    var d = String(v).replace(/\D/g, "");
    if (d.length === 11 && d[0] === "1") d = d.slice(1);
    if (d.length !== 10) return v;
    return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
  }

  function fieldError(el, msg) {
    var group = el.closest(".choice-group");
    var target = group || el;
    target.classList.add("is-invalid");
    el.setAttribute("aria-invalid", "true");
    var fb = (group || el).parentElement.querySelector(".invalid-feedback");
    if (fb && msg) fb.textContent = msg;
    if (group && fb) fb.style.display = "block";
  }
  function clearError(el) {
    var group = el.closest(".choice-group");
    (group || el).classList.remove("is-invalid");
    el.removeAttribute("aria-invalid");
    if (group) {
      var fb = group.parentElement.querySelector(".invalid-feedback");
      if (fb) fb.style.display = "";
    }
  }

  // Validate every [required] field + typed fields. Returns first invalid element or null.
  function validate(form) {
    var firstBad = null;
    var seenRadio = {};
    form.querySelectorAll("input, select, textarea").forEach(function (el) {
      if (el.classList.contains("hp-input") || el.type === "hidden") return;
      if (el.type === "radio" && seenRadio[el.name]) return;
      clearError(el);
      var v = (el.value || "").trim();
      var msg = "";
      if (el.type === "radio") {
        seenRadio[el.name] = true;
        if (el.required && !form.querySelector('input[name="' + el.name + '"]:checked')) msg = "Please choose an option.";
      } else if (el.required && !v) {
        msg = "This field is required.";
      } else if (v) {
        var kind = el.getAttribute("data-validate");
        if (el.type === "email" && !PATTERNS.email.test(v)) msg = "Please enter a valid email address.";
        else if (kind === "phone" && !PATTERNS.phoneDigits.test(v.replace(/\D/g, ""))) msg = "Please enter a valid 10-digit phone number.";
        else if (kind === "name" && !PATTERNS.name.test(v)) msg = "Please use letters only.";
        else if (el.minLength > 0 && v.length < el.minLength) msg = "Please enter at least " + el.minLength + " characters.";
        else if (el.maxLength > 0 && v.length > el.maxLength) msg = "Too long.";
      }
      if (msg) { fieldError(el, msg); if (!firstBad) firstBad = el; }
    });
    return firstBad;
  }

  // Anti-bot / anti-spam guard. Returns an error message or "".
  function guard(form) {
    var hp = form.querySelector(".hp-input");
    if (hp && hp.value) return "bot";
    var started = Number(form.getAttribute("data-started") || 0);
    if (started && (Date.now() - started) / 1000 < SEC.minSecondsToSubmit) return "Please take a moment to review your information and try again.";
    var list = [];
    try { list = JSON.parse(localStorage.getItem(LS_KEY) || "[]"); } catch (e) { list = []; }
    var now = Date.now();
    list = list.filter(function (t) { return now - t < 3600000; });
    if (list.length && now - list[list.length - 1] < SEC.cooldownSeconds * 1000) {
      var wait = Math.ceil((SEC.cooldownSeconds * 1000 - (now - list[list.length - 1])) / 1000);
      return "Please wait " + wait + " seconds before sending again.";
    }
    if (list.length >= SEC.maxPerHour) return "Too many submissions from this device. Please call us at " + (CFG.company ? CFG.company.phone : "") + ".";
    return "";
  }
  function recordSubmit() {
    var list = [];
    try { list = JSON.parse(localStorage.getItem(LS_KEY) || "[]"); } catch (e) { list = []; }
    list.push(Date.now());
    try { localStorage.setItem(LS_KEY, JSON.stringify(list.slice(-10))); } catch (e) { /* private mode */ }
  }

  function status(form, type, msg) {
    var box = form.querySelector(".form-status");
    if (!box) return;
    box.className = "form-status show " + (type === "ok" ? "ok" : "err");
    box.textContent = msg;
    box.setAttribute("role", type === "ok" ? "status" : "alert");
  }

  function send(templateKey, params) {
    var tpl = EJ.templates && EJ.templates[templateKey];
    params.submitted_at = new Date().toLocaleString("en-US", { timeZone: (CFG.company && CFG.company.timezone) || "America/Chicago" });
    params.page_url = location.origin + location.pathname;
    if (!isConfigured() || !tpl || tpl.indexOf("YOUR_") === 0) {
      // Preview / demo mode: nothing is sent until config.js is completed.
      console.info("[BME demo] EmailJS not configured. Would send:", templateKey, params);
      return new Promise(function (res) { setTimeout(function () { res({ demo: true }); }, 700); });
    }
    if (!window.emailjs) return Promise.reject(new Error("Email service unavailable"));
    return window.emailjs.send(EJ.serviceId, tpl, params, { publicKey: EJ.publicKey });
  }

  function setBusy(btn, busy) {
    if (!btn) return;
    if (busy) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Sending…'; }
    else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
  }

  // Collect named fields into a clean params object
  function collect(form) {
    var out = {};
    new FormData(form).forEach(function (val, key) {
      if (key === "website") return; // honeypot
      var el = form.elements[key];
      var multi = el && el.tagName === "TEXTAREA";
      var max = (el && el.maxLength > 0) ? el.maxLength : (multi ? 3000 : 200);
      out[key] = clean(val, max, multi);
    });
    if (out.phone) out.phone = formatPhone(out.phone);
    if (out.email) out.reply_to = out.email;
    return out;
  }

  function prepare(form) {
    form.setAttribute("data-started", String(Date.now()));
    form.setAttribute("novalidate", "novalidate");
    form.addEventListener("input", function (e) { if (e.target.matches("input,select,textarea")) clearError(e.target); });
    form.addEventListener("change", function (e) { if (e.target.matches("input,select,textarea")) clearError(e.target); });
    // live character counters
    form.querySelectorAll("textarea[maxlength]").forEach(function (ta) {
      var c = ta.parentElement.querySelector(".char-count");
      if (!c) return;
      var upd = function () { c.textContent = ta.value.length + " / " + ta.maxLength; };
      ta.addEventListener("input", upd); upd();
    });
  }

  // Auto-bind simple forms (contact, apply)
  function bind(form) {
    prepare(form);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = validate(form);
      if (bad) { bad.focus(); status(form, "err", "Please complete the highlighted fields."); return; }
      var g = guard(form);
      if (g === "bot") { form.reset(); status(form, "ok", "Thank you! Your message has been sent."); return; }
      if (g) { status(form, "err", g); return; }

      var params = collect(form);
      var kind = form.getAttribute("data-form");
      if (kind === "apply") {
        params.subject = "New job application: " + params.role + " — " + params.first_name + " " + params.last_name;
        params.full_name = params.first_name + " " + params.last_name;
      } else {
        params.form_type = "Contact / Quote request";
        params.subject = "New message from the website — " + params.name;
      }
      var btn = form.querySelector('[type="submit"]');
      setBusy(btn, true);
      send(form.getAttribute("data-template"), params).then(function (r) {
        recordSubmit();
        form.reset();
        form.setAttribute("data-started", String(Date.now()));
        status(form, "ok", r && r.demo
          ? "Preview mode: the form works, but emails will be delivered once EmailJS is connected."
          : (kind === "apply" ? "Thank you! Your application was received. Our HR team will contact you soon." : "Thank you! We received your message and will get back to you shortly."));
      }).catch(function () {
        status(form, "err", "We couldn't send your message right now. Please call us at " + (CFG.company ? CFG.company.phone : "") + ".");
      }).finally(function () { setBusy(btn, false); });
    });
  }

  if (window.emailjs && isConfigured()) {
    try { window.emailjs.init({ publicKey: EJ.publicKey, limitRate: { id: "bme", throttle: 10000 } }); } catch (e) { /* noop */ }
  }
  document.querySelectorAll("form[data-autobind]").forEach(bind);

  window.BMEForms = { validate: validate, guard: guard, send: send, status: status, collect: collect,
                      prepare: prepare, recordSubmit: recordSubmit, setBusy: setBusy, clean: clean, formatPhone: formatPhone };
})();

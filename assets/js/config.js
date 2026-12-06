/* =====================================================================
   BUILDING MAINTENANCE ENTERPRISE — CENTRAL CONFIGURATION
   ---------------------------------------------------------------------
   This is the ONLY file you need to edit to connect the website.

   IMPORTANT ABOUT EMAIL ADDRESSES (recipient):
   For security, the address that RECEIVES each form is configured
   inside the EmailJS dashboard (Email Templates > "To Email"), never
   here. That way nobody can abuse the site to send emails to other
   people. To change Yaneth's or HR's email in the future:
     EmailJS > Email Templates > open the template > "To Email" > Save.
   No code change or redeploy is needed.

   Everything below is PUBLIC by design (EmailJS public keys are meant
   to be in the browser). Never put passwords or private keys here.
   ===================================================================== */
window.BME_CONFIG = Object.freeze({
  emailjs: {
    publicKey: "YOUR_EMAILJS_PUBLIC_KEY",      // Account > General > Public Key
    serviceId: "YOUR_EMAILJS_SERVICE_ID",      // Email Services > (Outlook) > Service ID
    templates: {
      office: "YOUR_TEMPLATE_ID_OFFICE",       // Contact + Booking -> Yaneth
      hr: "YOUR_TEMPLATE_ID_HR"                // Job applications -> HR
    }
  },

  company: {
    name: "Building Maintenance Enterprise, Inc.",
    phone: "972-925-0398",
    phoneHref: "+19729250398",
    fax: "972-925-0111",
    address: "321 W Mockingbird Lane, Dallas, Texas 75247",
    timezone: "America/Chicago",
    facebook: "https://www.facebook.com/BMSJanitorial1"
  },

  booking: {
    // Days that can be booked (0 = Sunday ... 6 = Saturday). Mon-Fri only.
    openDays: [1, 2, 3, 4, 5],
    // Minimum notice in days (1 = earliest is tomorrow)
    minDaysAhead: 1,
    // How far ahead clients can book (days)
    maxDaysAhead: 90,
    // Time slots, Central Time (Dallas): first, last and step in minutes
    firstSlot: "08:00",
    lastSlot: "16:00",
    stepMinutes: 30,
    // Visit length used for the calendar event (minutes)
    defaultDuration: 120,
    // Availability API (Cloudflare Pages Functions + KV). Leave as is.
    api: "/api"
  },

  // Basic anti-spam (client side). EmailJS also has its own limits.
  security: {
    minSecondsToSubmit: 4,      // bots submit instantly
    cooldownSeconds: 60,        // wait between submissions
    maxPerHour: 5               // per browser
  }
});

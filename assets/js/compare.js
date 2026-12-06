/* Before / after comparison slider (dirty -> clean). Mouse, touch and keyboard. */
(function () {
  "use strict";
  document.querySelectorAll(".compare").forEach(function (box) {
    var range = box.querySelector(".cmp-range");
    function set(v) {
      v = Math.max(0, Math.min(100, Number(v)));
      box.style.setProperty("--pos", v + "%");
      range.value = v;
      range.setAttribute("aria-valuetext", Math.round(v) + "% before");
    }
    function fromEvent(ev) {
      var r = box.getBoundingClientRect();
      return ((ev.clientX - r.left) / r.width) * 100;
    }
    var dragging = false;
    box.addEventListener("pointerdown", function (ev) {
      dragging = true; box.classList.add("dragging");
      if (box.setPointerCapture) box.setPointerCapture(ev.pointerId);
      set(fromEvent(ev));
    });
    box.addEventListener("pointermove", function (ev) { if (dragging) set(fromEvent(ev)); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (t) {
      box.addEventListener(t, function () { dragging = false; box.classList.remove("dragging"); });
    });
    range.addEventListener("input", function () { set(range.value); });
    set(range.value);

    // Gentle hint animation the first time it scrolls into view
    if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      var io = new IntersectionObserver(function (e) {
        if (!e[0].isIntersecting) return;
        io.disconnect();
        var t0 = null;
        function step(ts) {
          if (dragging) return;
          if (!t0) t0 = ts;
          var p = (ts - t0) / 1600;
          if (p >= 1) { set(50); return; }
          set(50 + Math.sin(p * Math.PI * 2) * 22);
          requestAnimationFrame(step);
        }
        setTimeout(function () { requestAnimationFrame(step); }, 400);
      }, { threshold: 0.5 });
      io.observe(box);
    }
  });
})();

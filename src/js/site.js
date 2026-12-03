// The site's only behaviour: the phone menu, the "open now" line (once the shop has given its hours) and the
// menu page's group links. No network request, no storage, no tracker.
(function () {
  'use strict';
  var OQM = window.OQM;

  var DAY_NAMES = {
    vi: ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  };

  /**
   * Open or closed at `date` (shop time) for rows [{ days: [0..6], open: "HH:MM", close: "HH:MM" }].
   * A row whose close is not after its open runs past midnight into the next day.
   * Returns { open: true, until } or { open: false, at, day } (day: null when it opens later today), or null with no hours.
   */
  function openState(rows, date) {
    if (!rows || !rows.length) return null;
    var now = OQM.vnClock(date);
    var D = now.day;
    var M = now.min;
    var i;
    var r;
    var o;
    var c;
    var yesterday = (D + 6) % 7;
    for (i = 0; i < rows.length; i++) {
      r = rows[i];
      o = OQM.toMin(r.open);
      c = OQM.toMin(r.close);
      if (c <= o && r.days.indexOf(yesterday) !== -1 && M < c) return { open: true, until: r.close };
    }
    for (i = 0; i < rows.length; i++) {
      r = rows[i];
      if (r.days.indexOf(D) === -1) continue;
      o = OQM.toMin(r.open);
      c = OQM.toMin(r.close);
      if (c > o ? M >= o && M < c : M >= o) return { open: true, until: r.close };
    }
    for (var k = 0; k < 8; k++) {
      var day = (D + k) % 7;
      var best = null;
      for (i = 0; i < rows.length; i++) {
        r = rows[i];
        o = OQM.toMin(r.open);
        if (r.days.indexOf(day) === -1 || (k === 0 && o <= M)) continue;
        if (best === null || o < OQM.toMin(best)) best = r.open;
      }
      if (best !== null) return { open: false, at: best, day: k === 0 ? null : day };
    }
    return null;
  }
  OQM.openState = openState;

  function showStatus() {
    var el = document.querySelector('[data-hours-status]');
    var src = document.getElementById('hours-data');
    if (!el || !src) return;
    var rows;
    try {
      rows = JSON.parse(src.textContent);
    } catch (e) {
      return;
    }
    var s = openState(rows, new Date());
    if (!s) return;
    var lang = document.documentElement.lang === 'en' ? 'en' : 'vi';
    var text = s.open ? el.getAttribute('data-open-until') + ' ' + s.until : el.getAttribute('data-closed-opens') + ' ' + s.at + (s.day === null ? '' : ', ' + DAY_NAMES[lang][s.day]);
    el.querySelector('[data-text]').textContent = text;
    el.classList.toggle('is-closed', !s.open);
    el.hidden = false;
  }

  function menuButton() {
    var btn = document.querySelector('.menu-btn');
    var panel = document.getElementById('site-nav');
    if (!btn || !panel) return;
    var label = btn.querySelector('.sr-only');
    function set(open) {
      btn.setAttribute('aria-expanded', String(open));
      panel.classList.toggle('open', open);
      label.textContent = btn.getAttribute(open ? 'data-close' : 'data-open');
    }
    btn.addEventListener('click', function () {
      set(btn.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
        set(false);
        btn.focus();
      }
    });
  }

  /** The menu page: the group link of the group being read is marked. */
  function groupLinks() {
    var links = document.querySelectorAll('.side a');
    if (!links.length || !('IntersectionObserver' in window)) return;
    function mark(id) {
      for (var i = 0; i < links.length; i++) links[i].classList.toggle('on', links[i].getAttribute('href') === '#' + id);
    }
    mark(links[0].getAttribute('href').slice(1));
    var io = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) if (entries[i].isIntersecting) mark(entries[i].target.id);
      },
      { rootMargin: '-20% 0px -70% 0px' },
    );
    var cats = document.querySelectorAll('.cat');
    for (var j = 0; j < cats.length; j++) io.observe(cats[j]);
  }

  function start() {
    menuButton();
    showStatus();
    groupLinks();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

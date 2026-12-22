// The site's only behaviour: the phone menu, the dish search (in the page, nothing is sent), the "open now" line (once the shop has given its hours) and the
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


  /** Lower case, no accents, đ as d: "Ốc hương" and "oc huong" fold to the same text. */
  function fold(s) {
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
  }
  OQM.fold = fold;

  /** Dishes whose name holds every word of the query; names that start with the query come first. */
  function findDishes(list, q) {
    var words = fold(q).split(' ').filter(Boolean);
    if (!words.length) return [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var name = fold(list[i].vi) + ' | ' + fold(list[i].en);
      var ok = true;
      for (var w = 0; w < words.length; w++) if (name.indexOf(words[w]) === -1) ok = false;
      if (ok) out.push({ d: list[i], s: fold(list[i].vi).indexOf(words.join(' ')) === 0 || fold(list[i].en).indexOf(words.join(' ')) === 0 ? 0 : 1, i: i });
    }
    out.sort(function (a, b) {
      return a.s - b.s || a.i - b.i;
    });
    return out.map(function (x) {
      return x.d;
    });
  }
  OQM.findDishes = findDishes;

  /** The dish search in the header: results are built with createElement and textContent only. */
  function dishSearch() {
    var btn = document.querySelector('.search-btn');
    var panel = document.getElementById('dish-search');
    var src = document.getElementById('dish-index');
    if (!btn || !panel || !src) return;
    var list;
    try {
      list = JSON.parse(src.textContent);
    } catch (e) {
      return;
    }
    var lang = document.documentElement.lang === 'en' ? 'en' : 'vi';
    var input = panel.querySelector('input');
    var count = panel.querySelector('.count');
    var hits = panel.querySelector('.hits');
    var label = btn.querySelector('.sr-only');
    function set(open) {
      btn.setAttribute('aria-expanded', String(open));
      panel.hidden = !open;
      document.documentElement.classList.toggle('searching', open);
      label.textContent = btn.getAttribute(open ? 'data-close' : 'data-open');
      if (open) input.focus();
    }
    function show() {
      while (hits.firstChild) hits.removeChild(hits.firstChild);
      var q = input.value;
      if (!fold(q)) {
        count.textContent = '';
        return;
      }
      var found = findDishes(list, q);
      count.textContent = found.length ? found.length + ' ' + count.getAttribute('data-unit') : count.getAttribute('data-none');
      for (var i = 0; i < found.length && i < 12; i++) {
        var d = found[i];
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = d.h;
        var img = document.createElement('img');
        img.src = d.a;
        img.alt = '';
        img.width = 48;
        img.height = 48;
        var name = document.createElement('span');
        name.className = 'n';
        name.textContent = lang === 'en' ? d.en : d.vi;
        a.appendChild(img);
        a.appendChild(name);
        if (lang === 'en') {
          var sub = document.createElement('span');
          sub.className = 'vn';
          sub.lang = 'vi';
          sub.textContent = d.vi;
          name.appendChild(sub);
        }
        if (d.p) {
          var p = document.createElement('span');
          p.className = 'price';
          p.textContent = d.p + (d.u ? ' ' + d.u : '');
          a.appendChild(p);
        }
        a.addEventListener('click', function () {
          set(false);
        });
        li.appendChild(a);
        hits.appendChild(li);
      }
    }
    btn.addEventListener('click', function () {
      set(btn.getAttribute('aria-expanded') !== 'true');
    });
    input.addEventListener('input', show);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
        set(false);
        btn.focus();
      }
    });
  }

  /**
   * The menu page: the link of the group being read is marked. That is the last group whose heading has passed the
   * reading line (three tenths down the window), whichever way the reader scrolls. At the end of the page the last
   * groups are too short to reach that line: there the group the reader just jumped to is marked while its heading is
   * on screen, else the last group. On a phone the marked link is brought into view inside its strip.
   */
  function groupLinks() {
    var side = document.querySelector('.side');
    var links = document.querySelectorAll('.side a');
    var cats = document.querySelectorAll('.cat');
    if (!side || !links.length || !cats.length) return;
    var marked = null;
    var waiting = false;
    /** Moves the strip of links sideways (never the page) until the link is whole inside it. */
    function reveal(link) {
      if (side.scrollWidth <= side.clientWidth) return;
      var room = side.getBoundingClientRect();
      var box = link.getBoundingClientRect();
      if (box.left < room.left + 16) side.scrollLeft -= room.left + 16 - box.left;
      else if (box.right > room.right - 16) side.scrollLeft += box.right - (room.right - 16);
    }
    function mark(id) {
      if (id === marked) return;
      marked = id;
      for (var i = 0; i < links.length; i++) {
        var on = links[i].getAttribute('href') === '#' + id;
        links[i].classList.toggle('on', on);
        if (on) reveal(links[i]);
      }
    }
    function reading() {
      // a group that was jumped to stands its scroll margin below the top: the line never lies above that
      var line = Math.max(window.innerHeight * 0.3, (parseFloat(getComputedStyle(cats[0]).scrollMarginTop) || 0) + 8);
      var id = cats[0].id;
      var asked = null;
      for (var j = 0; j < cats.length; j++) {
        if (cats[j].getBoundingClientRect().top <= line) id = cats[j].id;
        // group ids are plain slugs: the address is only compared, never used to look anything up
        if ('#' + cats[j].id === window.location.hash) asked = cats[j];
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        var top = asked ? asked.getBoundingClientRect().top : -1;
        if (asked && top >= -1 && top < window.innerHeight) id = asked.id;
        else if (window.scrollY > 0) id = cats[cats.length - 1].id;
      }
      return id;
    }
    function update() {
      waiting = false;
      mark(reading());
    }
    function later() {
      if (waiting) return;
      waiting = true;
      window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    window.addEventListener('hashchange', later);
  }

  function start() {
    menuButton();
    showStatus();
    groupLinks();
    dishSearch();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

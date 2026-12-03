// Runs in <head> before the page is drawn: marks that scripts run, and switches to the dark theme in the evening
// (site.darkFrom to site.darkTo, shop time Asia/Ho_Chi_Minh, whatever the visitor's own time zone).
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');

  var DAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  /** The shop's clock: { day: 0 (Sunday) to 6, min: minutes since midnight } at `date`. */
  function vnClock(date) {
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
    var p = {};
    for (var i = 0; i < parts.length; i++) p[parts[i].type] = parts[i].value;
    return { day: DAYS[p.weekday], min: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  }
  /** "17:30" -> 1050; anything else -> NaN. */
  function toMin(s) {
    var m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(s));
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  }
  /** True from `from` (included) to `to` (excluded); the window may cross midnight. Bad times: never dark. */
  function isDark(date, from, to) {
    var f = toMin(from);
    var t = toMin(to);
    if (isNaN(f) || isNaN(t) || f === t) return false;
    var m = vnClock(date).min;
    return f < t ? m >= f && m < t : m >= f || m < t;
  }
  window.OQM = { vnClock: vnClock, toMin: toMin, isDark: isDark };
  if (isDark(new Date(), root.getAttribute('data-dark-from'), root.getAttribute('data-dark-to'))) root.setAttribute('data-theme', 'dark');
})();

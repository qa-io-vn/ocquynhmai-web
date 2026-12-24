// The seven lamps of the last seven evenings before the shop opens. Used by the page (site.js) and by the build.
// Shop time is Asia/Ho_Chi_Minh, which is UTC+7 all year; the visitor's own time zone does not matter.

const DAY = 86_400_000;
/** A lamp comes on at 18:00, so on its evening it burns for the six hours before midnight. */
const EVENING = 6 * 3_600_000;

/**
 * Where the countdown stands. date: "YYYY-MM-DD" or null while nobody knows it; now: milliseconds since 1970.
 * Returns { open, lit }: lit = how many of the seven lamps burn; open = the opening day has begun.
 */
export function countdown(date, now) {
  const start = date ? Date.parse(`${date}T00:00:00+07:00`) : NaN;
  if (Number.isNaN(start)) return { open: false, lit: 0 };
  if (now >= start) return { open: true, lit: 7 };
  const eveningsLeft = Math.max(0, Math.ceil((start - EVENING - now) / DAY));
  return { open: false, lit: Math.max(0, 7 - eveningsLeft) };
}

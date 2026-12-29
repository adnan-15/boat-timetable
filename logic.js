// Plain functions with no screen code, so they can be tested with any time.
const IST = 19800000; // +05:30 in milliseconds
const DAY = 86400000;

// A Date whose getUTC* values show Indian time.
const inIndia = (date) => new Date(date.getTime() + IST);
const dayKey = (date) => inIndia(date).toISOString().slice(0, 10);
const clock = (date) => inIndia(date).toISOString().slice(11, 16);

function runsOn(runs, weekday) {
  if (runs === 'sun') return weekday === 0;
  if (runs === 'mon-sat') return weekday !== 0;
  return runs === 'daily';
}

// The next boats that leave a jetty at or after "now".
function nextBoats(timetable, jetty, now, count = 3) {
  const found = [];
  for (let offset = 0; offset < 8 && found.length < count; offset++) {
    const date = new Date(now.getTime() + offset * DAY);
    const key = dayKey(date);
    if (key < timetable.valid_from || key > timetable.valid_to) continue;
    const weekday = inIndia(date).getUTCDay();
    const today = [];
    for (const route of timetable.routes) {
      const i = route.stops.indexOf(jetty);
      if (i < 0 || i === route.stops.length - 1) continue; // no boat leaves from here
      for (const trip of route.trips) {
        const time = trip.times[i];
        if (!runsOn(trip.runs, weekday) || (offset === 0 && time < clock(now))) continue;
        today.push({ time, offset, date: key, route: route.code, to: route.stops.at(-1) });
      }
    }
    today.sort((a, b) => a.time.localeCompare(b.time));
    found.push(...today);
  }
  return found.slice(0, count);
}

// A download is saved only when it passes these checks.
function validTimetable(t) {
  const date = /^\d{4}-\d\d-\d\d$/;
  return Boolean(t && date.test(t.valid_from) && date.test(t.valid_to) &&
    Array.isArray(t.routes) && t.routes.length &&
    t.routes.every((r) => r && Array.isArray(r.stops) && Array.isArray(r.trips) && r.trips.length &&
      r.trips.every((x) => x && Array.isArray(x.times) && x.times.length === r.stops.length &&
        x.times.every((v) => /^\d\d:\d\d$/.test(v)))));
}

const validNotices = (list) => Array.isArray(list) &&
  list.every((n) => n && typeof n.text === 'string' && typeof n.ends === 'string');

const activeNotices = (list, now) => list.filter((n) => n.ends >= dayKey(now));

if (typeof module !== 'undefined') {
  module.exports = { nextBoats, validTimetable, validNotices, activeNotices, dayKey, clock };
}

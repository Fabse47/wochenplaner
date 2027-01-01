// Google-Kalender aus der iCal-Adresse: Adresse prüfen, Serien auflösen, große Kalender schnell lesen
import assert from 'node:assert/strict';
import { feedUrl, feedName, feedEvents } from '../supabase/functions/google/feed.js';
const ok = 'https://calendar.google.com/calendar/ical/mia%40gmail.com/private-0123456789abcdef0123456789abcdef/basic.ics';
assert.equal(feedUrl(` ${ok}\n`), ok); assert.equal(feedUrl(ok.replace('https', 'webcal')), ok);
for (const x of ['', 'quatsch', 'http://calendar.google.com/calendar/ical/a/private-1/basic.ics', 'https://evil.example/calendar/ical/a/private-1/basic.ics', 'https://calendar.google.com@evil.example/calendar/ical/a/private-1/basic.ics', 'https://calendar.google.com/calendar/embed?src=mia', 'https://calendar.google.com:8443/calendar/ical/a/private-1/basic.ics']) assert.equal(feedUrl(x), null, x);
const TZ = 'BEGIN:VTIMEZONE\r\nTZID:Europe/Berlin\r\nBEGIN:DAYLIGHT\r\nTZOFFSETFROM:+0100\r\nTZOFFSETTO:+0200\r\nTZNAME:CEST\r\nDTSTART:19700329T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU\r\nEND:DAYLIGHT\r\nBEGIN:STANDARD\r\nTZOFFSETFROM:+0200\r\nTZOFFSETTO:+0100\r\nTZNAME:CET\r\nDTSTART:19701025T030000\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU\r\nEND:STANDARD\r\nEND:VTIMEZONE';
const ev = (uid, l) => ['BEGIN:VEVENT', `UID:${uid}`, ...l, 'END:VEVENT'].join('\r\n'), B = ';TZID=Europe/Berlin:';
const cal = (...e) => ['BEGIN:VCALENDAR', 'PRODID:-//Google Inc//Google Calendar 70.9054//EN', 'VERSION:2.0', 'X-WR-CALNAME:Mia\\, privat', TZ, ...e, 'END:VCALENDAR', ''].join('\r\n');
const from = new Date('2027-01-01T00:00:00Z'), to = new Date('2027-05-01T00:00:00Z');
const serie = [ev('s', [`DTSTART${B}20200106T180000`, `DTEND${B}20200106T193000`, 'RRULE:FREQ=WEEKLY;BYDAY=MO', `EXDATE${B}20270111T180000`, 'SUMMARY:Training']), ev('s', [`RECURRENCE-ID${B}20270118T180000`, `DTSTART${B}20270119T200000`, `DTEND${B}20270119T213000`, 'SUMMARY:Training verschoben'])];
const l = feedEvents(cal(ev('a', ['DTSTART:20270105T170000Z', 'DTEND:20270105T180000Z', 'SUMMARY:Zahnarzt\\, Ulm', 'DESCRIPTION:Karte\\nmitnehmen']), ev('b', ['DTSTART;VALUE=DATE:20270212', 'DTEND;VALUE=DATE:20270215', 'SUMMARY:Skifahren']), ev('alt', ['DTSTART:20190105T170000Z', 'DTEND:20190105T180000Z', 'SUMMARY:Alt']), ev('vorbei', ['DTSTART:20190105T170000Z', 'DTEND:20190105T180000Z', 'RRULE:FREQ=DAILY;UNTIL=20200101T000000Z', 'SUMMARY:Vorbei']), ev('lang', ['DTSTART;VALUE=DATE:20261001', 'DTEND;VALUE=DATE:20270301', 'SUMMARY:Semester']), ev('fremd', [`RECURRENCE-ID${B}20270201T100000`, `DTSTART${B}20270201T110000`, `DTEND${B}20270201T120000`, 'SUMMARY:Einladung']), ev('x', ['DTSTART:20270106T170000Z', 'DTEND:20270106T180000Z', 'STATUS:CANCELLED', 'SUMMARY:Abgesagt']), ...serie), from, to);
const t = (n) => l.filter((e) => e.title === n).map((e) => e.start);
assert.deepEqual([t('Zahnarzt, Ulm'), t('Skifahren'), t('Alt'), t('Vorbei'), t('Semester'), t('Einladung'), t('Abgesagt')], [['2027-01-05T17:00:00.000Z'], ['2027-02-12'], [], [], ['2026-10-01'], ['2027-02-01T10:00:00.000Z'], []]);
assert.deepEqual(t('Training').slice(0, 2), ['2027-01-04T17:00:00.000Z', '2027-01-25T17:00:00.000Z']); assert.deepEqual(t('Training verschoben'), ['2027-01-19T19:00:00.000Z']);
assert.ok(t('Training').includes('2027-04-05T16:00:00.000Z'), 'Sommerzeit');
assert.equal(feedName(cal()), 'Mia, privat'); assert.equal(l.find((e) => e.uid === 'a').note, 'Karte\nmitnehmen');
// Ein kaputter Termin hält den Rest nicht auf
assert.deepEqual(feedEvents(cal(ev('k', ['DTSTART:20270105T170000Z', 'RRULE:FREQ=QUATSCH', 'SUMMARY:Kaputt']), ev('a', ['DTSTART:20270105T170000Z', 'DTEND:20270105T180000Z', 'SUMMARY:Heil'])), from, to).filter((e) => e.title === 'Heil').length, 1);
// 15.000 alte Termine und 40 tägliche Serien seit 2012
const big = cal(...Array.from({ length: 15000 }, (_, i) => ev(`o${i}`, [`DTSTART:20${String(10 + i % 16)}0${1 + i % 9}10T170000Z`, 'DTEND:20100110T180000Z', 'SUMMARY:x', `DESCRIPTION:${'y'.repeat(200)}`])), ...Array.from({ length: 40 }, (_, i) => ev(`d${i}`, [`DTSTART${B}20120106T180000`, `DTEND${B}20120106T193000`, 'RRULE:FREQ=DAILY', 'SUMMARY:täglich'])));
const t0 = performance.now(), n = feedEvents(big, from, to).length, ms = performance.now() - t0;
assert.equal(n, 40 * 120); assert.ok(ms < 4000, `${ms} ms`);
console.log(`Google ok (${(big.length / 1e6).toFixed(1)} MB in ${Math.round(ms)} ms)`);

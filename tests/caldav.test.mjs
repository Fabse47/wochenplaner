// Prüft die CalDAV-Brücke gegen einen lokalen Testserver (Radicale auf Port 5232, Nutzer mia/geheim).
import assert from 'node:assert/strict';
import { calClient, expand, buildIcs } from '../supabase/functions/apple-calendar/caldav.js';
const base = 'http://localhost:5232/';
const auth = 'Basic ' + btoa('mia:geheim');
const mk = (p, name, comp) => fetch(base + 'mia/' + p + '/', { method: 'MKCALENDAR', headers: { Authorization: auth }, body: `<C:mkcalendar xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav"><D:set><D:prop><D:displayname>${name}</D:displayname><C:supported-calendar-component-set><C:comp name="${comp}"/></C:supported-calendar-component-set></D:prop></D:set></C:mkcalendar>` });
for (const p of ['privat', 'wir', 'todo']) await fetch(base + 'mia/' + p + '/', { method: 'DELETE', headers: { Authorization: auth } });
await mk('privat', 'Privat', 'VEVENT'); await mk('wir', 'Wir Ü &amp; Co', 'VEVENT'); await mk('todo', 'Erinnerungen', 'VTODO');
const c = calClient({ email: 'mia', password: 'geheim', base, allowHost: (h) => h === 'localhost' });

const cals = await c.calendars();
assert.deepEqual(cals.map((x) => x.name).sort(), ['Privat', 'Wir Ü & Co']);
const wir = cals.find((x) => x.name.startsWith('Wir')).url;
await assert.rejects(calClient({ email: 'mia', password: 'falsch', base, allowHost: () => true }).calendars(), { code: 'apple_login' });
await assert.rejects(calClient({ email: 'a', password: 'b', base: 'https://evil.example/' }).calendars(), { code: 'host_blocked' });

const f = { title: 'Zahnarzt; Dr. Größe, 2. OG', start: '2027-01-05T18:00', end: '2027-01-05T19:00', tz: 'Europe/Berlin', loc: 'Ulm', note: 'Karte\nmitnehmen' };
const { href } = await c.put(wir, { uid: 'evt-1', fields: f });
let ev = await c.events(wir, '2027-01-01T00:00:00Z', '2027-02-01T00:00:00Z');
assert.equal(ev.length, 1); assert.equal(ev[0].title, f.title); assert.equal(ev[0].note, f.note);
assert.equal(ev[0].start, '2027-01-05T17:00:00.000Z'); assert.equal(ev[0].href, href);
// Fremde Felder (Erinnerung) überleben eine Änderung
const got = await c.get(wir, { uid: 'evt-1' });
await fetch(got.href, { method: 'PUT', headers: { Authorization: auth, 'Content-Type': 'text/calendar' }, body: got.ics.replace('END:VEVENT', 'BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:x\r\nTRIGGER:-PT30M\r\nEND:VALARM\r\nEND:VEVENT') });
await c.put(wir, { uid: 'evt-1', href, fields: { ...f, title: 'Neu', start: '2027-07-05T18:00', end: '2027-07-05T19:00' } });
ev = await c.events(wir, '2027-07-01T00:00:00Z', '2027-08-01T00:00:00Z');
assert.equal(ev[0].start, '2027-07-05T16:00:00.000Z', 'Sommerzeit');
assert.match((await c.get(wir, { uid: 'evt-1' })).ics, /VALARM/);
// Ganztägig, Serie über die Zeitumstellung
await c.put(wir, { uid: 'evt-2', fields: { title: 'Urlaub', allDay: true, start: '2027-03-01', end: '2027-03-04', tz: 'Europe/Berlin' } });
await c.put(wir, { uid: 'evt-3', fields: { title: 'Vorlesung', start: '2027-03-23T10:00', end: '2027-03-23T11:30', tz: 'Europe/Berlin', repeat: 'weekly', until: '2027-04-06', untilUtc: '2027-04-06T21:59:59Z' } });
ev = await c.events(wir, '2027-03-01T00:00:00Z', '2027-05-01T00:00:00Z');
assert.deepEqual(ev.filter((e) => e.uid === 'evt-3').map((e) => e.start), ['2027-03-23T09:00:00.000Z', '2027-03-30T08:00:00.000Z', '2027-04-06T08:00:00.000Z']);
const u = ev.find((e) => e.uid === 'evt-2'); assert.equal(u.allDay, true); assert.equal(u.start, '2027-03-01'); assert.equal(u.end, '2027-03-04');
// Fremde Serie mit Ausnahme und Ausfall; ist vor Änderungen geschützt
const serie = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:x\r\nBEGIN:VEVENT\r\nUID:s\r\nDTSTART;TZID=Europe/Berlin:20270104T080000\r\nDTEND;TZID=Europe/Berlin:20270104T090000\r\nRRULE:FREQ=WEEKLY\r\nEXDATE;TZID=Europe/Berlin:20270111T080000\r\nSUMMARY:Sport\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:s\r\nRECURRENCE-ID;TZID=Europe/Berlin:20270118T080000\r\nDTSTART;TZID=Europe/Berlin:20270119T100000\r\nDTEND;TZID=Europe/Berlin:20270119T110000\r\nSUMMARY:Sport verschoben\r\nEND:VEVENT\r\nEND:VCALENDAR`;
const ex = expand(serie, new Date('2027-01-01'), new Date('2027-01-31'));
assert.deepEqual(ex.map((e) => [e.title, e.start]), [['Sport', '2027-01-04T08:00'], ['Sport verschoben', '2027-01-19T10:00'], ['Sport', '2027-01-25T08:00']]);
assert.throws(() => buildIcs('s', f, serie), { code: 'series' });
await assert.rejects(c.put(wir, { uid: 'z', href: cals.find((x) => x.name === 'Privat').url + 'x.ics', fields: f }), { code: 'bad_href' });
await c.del(wir, { uid: 'evt-1' }); await c.del(wir, { uid: 'evt-1' });
assert.equal(await c.get(wir, { uid: 'evt-1' }), null);
console.log('CalDAV: alles in Ordnung');

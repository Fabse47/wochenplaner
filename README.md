# Wochenplaner

Eine PWA für zwei: Startseite mit Kacheln, Kalender mit Wochenplanung nach Energie, Vision 2027, Uni mit Noten, Routinen, gemeinsamer Finanzplaner, Health mit Gym-Tracker, Tagebuch mit Fotos und eigene Ordner.
Die App selbst liegt auf GitHub Pages. Geteilte Daten und die Brücken zu Apple-Kalender, Google-Kalender und Garmin laufen über ein eigenes, kostenloses Supabase-Projekt.

## Wie der Abgleich funktioniert

Jede Person hat ein eigenes Konto und nutzt die App auf den eigenen Geräten. Jedes Gerät speichert alles auch lokal, deshalb geht die App ohne Netz. Sobald Netz da ist, gleicht sie sich über eure Datenbank bei Supabase ab, offene Apps sofort. Ändert ihr beide denselben Eintrag, bevor abgeglichen wurde, führt die App das Feld für Feld zusammen. Nur wenn ihr genau dasselbe Feld ändert, gilt die spätere Übertragung.

Ohne Supabase läuft die App auch, dann aber nur auf einem Gerät und ohne Teilen, Apple, Google und Garmin.

## Einrichten

Das macht **eine** Person einmal am Rechner, danach braucht ihr nur noch die Handys.

Vorher: [Node.js](https://nodejs.org) ab Version 20, [Git](https://git-scm.com), die [GitHub CLI](https://cli.github.com) und je ein kostenloses Konto bei [GitHub](https://github.com) und [Supabase](https://supabase.com).

1. Auf [supabase.com/dashboard](https://supabase.com/dashboard) ein neues, leeres Projekt anlegen, Region Frankfurt.
2. Im entpackten Ordner starten:

   ```bash
   node einrichten.mjs
   ```

   Das Skript fragt nach der Projekt-Kennung und erledigt den Rest: Tabellen, Zugriffsregeln, Funktionen, Schlüssel, GitHub-Repo und GitHub Pages. Es zeigt vorher, was passiert, und kann beliebig oft laufen, auch später für Updates.
3. Die angezeigte Adresse öffnen und **gleich das erste Konto anlegen**. Danach kann sich niemand mehr selbst registrieren.

Im GitHub-Repo liegt nur der Code. Eure Einträge stehen nie auf GitHub.

## Personen anlegen

1. *Einstellungen > Personen > Person anlegen*: Name und E-Mail eingeben. Die App zeigt ein Startpasswort und einen fertigen Text zum Weiterschicken.
2. Die andere Person öffnet den Link auf ihrem Handy, legt die App auf den Home-Bildschirm (iPhone: Safari, *Teilen > Zum Home-Bildschirm*, Android: Chrome, *App installieren*) und meldet sich an.
3. Sie wählt ein eigenes Passwort. Ab dann kommt niemand sonst mehr in ihr Konto, auch nicht die Person, die es angelegt hat.

Solange das Startpasswort noch nicht ersetzt ist, kannst du ein neues erzeugen oder das Konto wieder löschen. Weitere eigene Geräte: einfach dort mit derselben E-Mail anmelden.

## Apple, Google und Garmin

- **Apple:** In der Apple-Kalender-App einen Kalender „Wir“ anlegen und teilen. Dann in der App *Einstellungen > Apple-Kalender verbinden* mit einem [app-spezifischen Passwort](https://account.apple.com) und festlegen, welcher Kalender privat und welcher gemeinsam ist. Verbindet nur eine Person den gemeinsamen Kalender, sieht und bearbeitet die andere ihn trotzdem mit.
- **Google:** *Einstellungen > Google-Kalender verbinden* mit der „Privatadresse im iCal-Format“. Die gibt es am Rechner in den [Einstellungen von Google Kalender](https://calendar.google.com/calendar/r/settings) beim jeweiligen Kalender unter „Kalender integrieren“. Die Termine erscheinen unter „Privat“, nur lesend und nur für die eigene Person. Die Adresse ist geheim und gehört nur in dieses Feld.
- **Garmin:** *Einstellungen > Garmin-Schlüssel eintragen*. Den Schlüssel gibt es am Rechner in Garmin Connect unter [Personal API Key](https://connect.garmin.com/app/settings/personalApiToken). Er gehört nur in dieses Feld, nie ins Repo.

## So verhält sich die Energie-Planung

| Energie | Kraftpunkte am Tag |
| --- | --- |
| Leer | 1 |
| Müde | 3 |
| Okay | 5 |
| Gut | 8 |
| Voll da | 12 |

Aufgaben kosten 1 (leicht), 2 (mittel) oder 3 (anstrengend). Mehr Energie holt offene Aufgaben in den Tag, ab „Gut“ auch von späteren Tagen. Weniger Energie schiebt weg, was am längsten Zeit hat. Verschoben werden nur eigene Aufgaben: private und gemeinsame, bei denen du als zuständig eingetragen bist. Festgehaltene und fällige bleiben stehen. Die Werte stehen in `docs/js/planner.js`.

## Gut zu wissen

- **Wer sieht was:** Privates sieht nur, wer es angelegt hat. Das setzt die Datenbank durch, nicht nur die Oberfläche. Wer das Supabase-Projekt verwaltet, kann im Dashboard aber technisch alles lesen.
- **Apple-Passwort:** Ein app-spezifisches Passwort gilt nicht nur für den Kalender. Es lässt sich bei Apple jederzeit einzeln widerrufen.
- **Garmin:** Die App nutzt die offizielle Personal API, sie kann nur lesen. Beim ersten Mal kommen drei Monate, dann nach und nach ein ganzes Jahr. Danach holt die App beim Öffnen neue Werte, höchstens alle 30 Minuten. Der Schlüssel läuft je nach Auswahl nach 30 Tagen bis einem Jahr ab. Garmin erlaubt nur private, nicht kommerzielle Nutzung.
- **Fitness:** Garmins „Training Readiness“ gibt es nicht über die Schnittstelle. Die App bewertet deshalb Schlaf, Herzfrequenzvariabilität, Ruhepuls und Body Battery der letzten sieben Tage, zum Teil im Vergleich mit den vier Wochen davor. Die Regel steht in `docs/js/form.js`. Das ist eine Orientierung, keine medizinische Aussage.
- **Trends:** Die App lädt nach und nach ein Jahr Garmin-Werte. Ein Trend wird nur genannt, wenn er sich klar vom normalen Auf und Ab abhebt (`docs/js/trends.js`).
- **Finanzplaner:** Ein gemeinsamer Topf. Die monatliche Rate zählt am Zahltag von selbst dazu, eine geänderte Rate gilt ab dem nächsten Tag. Die App rechnet nur mit, sie bewegt kein Geld (`docs/js/pot.js`).
- **Workouts:** Was Garmin aufzeichnet (Gym, Fahrrad, Laufen, Fußball und mehr), zählt von selbst als Check-in, ab 10 Minuten und ohne Spaziergänge. Ein Krafttraining der Uhr und ein Training in der App am selben Tag gelten als eins. Die Regeln stehen in `docs/js/acts.js`. Ein laufendes Training wird ständig gespeichert und lässt sich nach einem Neustart oder auf einem anderen Gerät fortsetzen. Gewichte sind mit dem letzten Training vorbelegt, außer du änderst danach das Gewicht im Plan.
- **Fotos:** Jedes Foto wird verkleinert und einzeln gespeichert, mit höchstens 350 kB. Im kostenlosen Supabase-Tarif ist Platz für 500 MB.
- **Privat:** Health, Workouts, Energie, Tagebuch und die Anordnung der Kacheln sind immer privat.
- **Landschaft:** Sie wechselt am 1. März, Juni, September und Dezember. Sonne und Mond folgen dem Sonnenstand in Mitteleuropa, ohne Standortabfrage. Im Winter wird es etwas früher hell als draußen.
- **Pause:** Supabase pausiert kostenlose Projekte nach sieben Tagen mit wenig Aktivität. Im Dashboard mit *Resume project* wieder starten, die Daten bleiben.
- **Passwort vergessen:** Der eingebaute Mailversand von Supabase erreicht nur Mitglieder eurer Supabase-Organisation. Für alle anderen im Dashboard unter *Authentication > SMTP* einen eigenen Mailversand eintragen, oder dort unter *Users* das Passwort neu setzen.
- **Serientermine aus Apple** werden angezeigt, aber nur in Apple geändert.
- **Browser:** Safari ab iOS 16.4, aktuelles Chrome oder Firefox.

## Entwickeln

Kein Build-Schritt, reines JavaScript in `docs/`.

```bash
npm start    # lokal ansehen
npm test     # Planung, Datumserkennung, Garmin, Google, Fitness, Trends, Topf, Zusammenführen
```

`tests/caldav.test.mjs` prüft die Kalender-Brücke gegen einen lokalen [Radicale](https://radicale.org)-Server (Port 5232, Nutzer `mia`, Passwort `geheim`), vorher `npm install`.

Schriften: Young Serif und Figtree (SIL OFL 1.1). Icons: Lucide (ISC). Supabase-Client: MIT.

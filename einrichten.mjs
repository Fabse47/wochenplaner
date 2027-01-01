#!/usr/bin/env node
// Richtet Server und Webseite in einem Rutsch ein: node einrichten.mjs
// Kann beliebig oft laufen. Schon Erledigtes wird erkannt und übersprungen.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const win = process.platform === 'win32';
const run = (cmd, args, show) => { const r = spawnSync(cmd, args, { encoding: 'utf8', shell: win, stdio: show ? 'inherit' : ['ignore', 'pipe', 'pipe'] }); return { ok: r.status === 0, out: `${r.stdout ?? ''}`, err: `${r.stderr ?? ''}${r.error ?? ''}` }; };
const sup = (args, show) => run('npx', ['--yes', 'supabase@3', ...args], show);
const stop = (m, r) => { console.error(`\n✗ ${m}${r ? `\n${(r.err || r.out).trim().split('\n').slice(-6).join('\n')}` : ''}\n`); process.exit(1); };
const ok = (m) => console.log(`✓ ${m}`);
const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q, d) => (await rl.question(`${q}${d ? ` [${d}]` : ''}: `)).trim() || d || '';

console.log('\nWochenplaner einrichten\n');
if (!run('git', ['--version']).ok) stop('Git fehlt: https://git-scm.com');
if (!run('gh', ['--version']).ok) stop('Die GitHub CLI fehlt: https://cli.github.com');
if (!run('gh', ['auth', 'status']).ok) { console.log('Bitte bei GitHub anmelden:'); if (!run('gh', ['auth', 'login', '--web', '--git-protocol', 'https'], true).ok) stop('GitHub-Anmeldung abgebrochen.'); }
const login = run('gh', ['api', 'user', '--jq', '.login']).out.trim();
if (!/^[\w-]+$/.test(login)) stop('GitHub-Name nicht gefunden.');
if (!sup(['projects', 'list']).ok) { console.log('Bitte bei Supabase anmelden:'); if (!sup(['login'], true).ok) stop('Supabase-Anmeldung abgebrochen.'); }
ok(`Angemeldet bei GitHub (${login}) und Supabase`);

const old = existsSync('docs/config.js') ? readFileSync('docs/config.js', 'utf8').match(/https:\/\/([a-z]{20})\.supabase\.co/)?.[1] : '';
if (!old) console.log('\nLege auf https://supabase.com/dashboard ein neues, leeres Projekt an (Region Frankfurt).\nDie Kennung sind die 20 Buchstaben in der Adresse: supabase.com/dashboard/project/KENNUNG\n');
const ref = (await ask('Projekt-Kennung', old)).toLowerCase();
if (!/^[a-z]{20}$/.test(ref)) stop('Die Kennung besteht aus 20 Kleinbuchstaben.');
const repo = await ask('Name des GitHub-Repos', 'wochenplaner');
if (!/^[\w.-]+$/.test(repo)) stop('Dieser Repo-Name geht nicht.');
const site = `https://${login.toLowerCase()}.github.io/${repo}/`, remote = `--remote=${ref}`;
console.log(`\nDas passiert jetzt:\n  Supabase-Projekt ${ref}: Tabellen, Funktionen und Anmelde-Einstellungen einspielen\n  GitHub: öffentliches Repo ${login}/${repo} mit dem Code (ohne eure Daten)\n  Adresse der App: ${site}\n`);
if (!/^j/i.test(await ask('Los? (j/n)', 'j'))) stop('Abgebrochen, nichts geändert.');
rl.close();

// 1. Server
let r = sup(['db', 'push', remote, '--yes']); if (!r.ok) stop('Tabellen konnten nicht angelegt werden.', r); ok('Tabellen und Zugriffsregeln');
let conf = readFileSync('supabase/config.toml', 'utf8').replace(/^site_url = .*$/m, `site_url = "${site}"`).replace(/^additional_redirect_urls = .*$/m, `additional_redirect_urls = ["${site}**"]`);
writeFileSync('supabase/config.toml', conf);
r = sup(['config', 'push', remote, '--yes']); if (!r.ok) stop('Anmelde-Einstellungen konnten nicht gesetzt werden.', r); ok('Anmeldung: nur Konten, die ihr selbst anlegt');
r = sup(['secrets', 'list', remote]); if (!r.ok) stop('Geheimnisse konnten nicht gelesen werden.', r);
if (!/CALENDAR_KEY/.test(r.out)) { r = sup(['secrets', 'set', `CALENDAR_KEY=${randomBytes(32).toString('hex')}`, remote, '--yes']); if (!r.ok) stop('Schlüssel konnte nicht gesetzt werden.', r); }
ok('Schlüssel zum Verschlüsseln von Apple- und Garmin-Zugang');
r = sup(['functions', 'deploy', '--use-api', remote, '--yes']); if (!r.ok) stop('Funktionen konnten nicht hochgeladen werden.', r); ok('Funktionen: Personen, Apple-Kalender, Google-Kalender, Garmin');
r = sup(['projects', 'api-keys', remote, '-o', 'json']); const pub = r.out.match(/sb_publishable_[\w-]+/)?.[0];
if (!pub) stop('Kein publishable key gefunden. Bitte im Dashboard unter Project Settings > API Keys anlegen und noch einmal starten.', r.ok ? null : r);
writeFileSync('docs/config.js', `// Öffentliche Zugangsdaten, erzeugt von einrichten.mjs. Die Zugriffsregeln in der Datenbank schützen eure Einträge.\nwindow.WP_CONFIG = {\n  supabaseUrl: 'https://${ref}.supabase.co',\n  supabaseKey: '${pub}',\n};\n`); ok('App mit dem Server verbunden');

// 2. Webseite
if (!existsSync('.git')) { r = run('git', ['init', '-b', 'main']); if (!r.ok) stop('Git konnte nicht starten.', r); }
run('git', ['add', '-A']);
if (!run('git', ['diff', '--cached', '--quiet']).ok) { r = run('git', ['commit', '-m', 'Wochenplaner']); if (!r.ok) stop('Git-Commit ging nicht.', r); }
if (run('gh', ['repo', 'view', `${login}/${repo}`]).ok) {
  if (!run('git', ['remote', 'get-url', 'origin']).ok) stop(`Das Repo ${login}/${repo} gibt es schon, gehört aber nicht zu diesem Ordner. Bitte einen anderen Namen wählen.`);
  r = run('git', ['push', '-u', 'origin', 'HEAD:main']);
} else r = run('gh', ['repo', 'create', repo, '--public', '--source', '.', '--push']);
if (!r.ok) stop('Hochladen zu GitHub ging nicht.', r); ok('Code auf GitHub');
if (!run('gh', ['api', `repos/${login}/${repo}/pages`]).ok) { r = run('gh', ['api', '-X', 'POST', `repos/${login}/${repo}/pages`, '-f', 'source[branch]=main', '-f', 'source[path]=/docs']); if (!r.ok) stop('GitHub Pages ging nicht an. Bitte im Repo unter Settings > Pages: Branch main, Ordner /docs.', r); }
ok('GitHub Pages an');
console.log(`\nFertig. In ein bis zwei Minuten läuft die App hier:\n\n  ${site}\n\nLeg dort sofort dein Konto an, es ist das erste. Die zweite Person legst du dann in den Einstellungen an.\n`);

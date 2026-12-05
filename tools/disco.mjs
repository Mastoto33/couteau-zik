// Discographies des groupes du catalogue pour COUTEAU ZIK.
// Lancé par .github/workflows/disco.yml (serveurs GitHub) : lit la liste des groupes dans index.html,
// interroge MusicBrainz (albums studio, avec l'identifiant qui sert aux pochettes) et écrit disco.json.
// Incrémental : un groupe trouvé est revérifié tous les 30 jours, un groupe introuvable tous les 14 jours.
// MusicBrainz demande au plus 1 requête par seconde et un user-agent identifiable.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const DAY = 864e5, NOW = Date.now();
const LIMIT = +(process.env.DISCO_LIMIT || 1000);
const FORCE = process.env.DISCO_FORCE === '1';
const BUDGET = +(process.env.DISCO_MINUTES || 45) * 60e3;            // on s'arrête à temps pour que le job publie ce qui est fait
const UA = 'CouteauZik/1.0 (https://mastoto33.github.io/couteau-zik/)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const akey = s => String(s || '').trim().toLowerCase();
const RG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Pays du catalogue (français) → codes ISO de MusicBrainz, pour départager les homonymes
const ISO = { 'états-unis': 'US', 'royaume-uni': 'GB', 'angleterre': 'GB', 'écosse': 'GB', 'pays de galles': 'GB', 'irlande du nord': 'GB', 'france': 'FR', 'suède': 'SE', 'canada': 'CA', 'allemagne': 'DE', 'australie': 'AU', 'norvège': 'NO', 'finlande': 'FI', 'japon': 'JP', 'jamaïque': 'JM', 'pologne': 'PL', 'pays-bas': 'NL', 'irlande': 'IE', 'corée du sud': 'KR', 'brésil': 'BR', 'belgique': 'BE', 'ukraine': 'UA', 'suisse': 'CH', 'porto rico': 'PR', 'nigeria': 'NG', 'italie': 'IT', 'islande': 'IS', 'espagne': 'ES', 'danemark': 'DK', 'cuba': 'CU', 'autriche': 'AT', 'portugal': 'PT', 'mexique': 'MX', 'argentine': 'AR', 'grèce': 'GR', 'russie': 'RU', 'nouvelle-zélande': 'NZ', 'afrique du sud': 'ZA', 'israël': 'IL', 'inde': 'IN', 'chine': 'CN' };

// ---------- liste des groupes ----------
const html = readFileSync('index.html', 'utf8');
const bands = new Map();
const raw = html.match(/var CATRAW=`([\s\S]*?)`/);
if (raw) raw[1].split('\n').forEach(l => {
  const f = l.split('|'), k = akey(f[0]);
  if (k && !bands.has(k)) bands.set(k, { name: f[0].trim(), country: ISO[akey(f[2])] || '', since: +(f[3] || 0) || 0 });
});
console.log('Groupes du catalogue :', bands.size);

// ---------- cache existant ----------
const out = existsSync('disco.json') ? JSON.parse(readFileSync('disco.json', 'utf8')) : { a: {} };
out.a = out.a || {};
for (const k of Object.keys(out.a)) if (!bands.has(k)) delete out.a[k];

let last = 0;
async function mb(path, tries = 3) {
  for (let i = 0; i < tries; i++) {
    const wait = 1100 - (Date.now() - last); if (wait > 0) await sleep(wait);
    last = Date.now();
    try {
      const r = await fetch('https://musicbrainz.org/ws/2/' + path + (path.includes('?') ? '&' : '?') + 'fmt=json', { headers: { 'user-agent': UA, accept: 'application/json' } });
      if (r.status === 503 || r.status === 429) { await sleep(5000); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { if (i === tries - 1) return null; await sleep(3000); }
  }
  return null;
}

async function findArtist(b) {
  const j = await mb('artist/?limit=10&query=' + encodeURIComponent('artist:"' + b.name + '"'));
  const L = (j && j.artists || []).filter(x => norm(x.name) === norm(b.name) || (x.aliases || []).some(a => norm(a.name) === norm(b.name)));
  if (!L.length) return null;
  const score = x => {
    const y = +String(x['life-span'] && x['life-span'].begin || '').slice(0, 4) || 0;
    return (x.score || 0) / 100
      + (b.since && y ? (Math.abs(y - b.since) <= 1 ? 6 : Math.abs(y - b.since) <= 3 ? 2 : -3) : 0)
      + (b.country && x.country ? (x.country === b.country ? 4 : -2) : 0)
      + (norm(x.name) === norm(b.name) ? 1 : 0);
  };
  const best = L.sort((x, y) => score(y) - score(x))[0];
  return score(best) >= 0.9 ? best : null;
}

async function albums(id) {
  const rows = [];
  for (let off = 0; off < 300; off += 100) {
    const j = await mb(`release-group?artist=${id}&type=album|ep&limit=100&offset=${off}`);
    const L = j && j['release-groups'] || [];
    rows.push(...L);
    if (L.length < 100) break;
  }
  const ok = r => r['first-release-date'] && RG.test(r.id) && !(r['secondary-types'] || []).length;
  let A = rows.filter(r => ok(r) && r['primary-type'] === 'Album');
  if (!A.length) A = rows.filter(r => ok(r) && r['primary-type'] === 'EP'); // jeunes groupes : les EP faute d'albums
  const seen = new Set();
  return A.sort((x, y) => x['first-release-date'].localeCompare(y['first-release-date']))
    .filter(r => { const t = norm(r.title) + String(r['first-release-date']).slice(0, 4); if (seen.has(t)) return false; seen.add(t); return true; })
    .slice(0, 30)
    .map(r => [String(r['first-release-date']).slice(0, 4), String(r.title).slice(0, 120), r.id]);
}

// ---------- boucle ----------
let done = 0, found = 0;
for (const [k, b] of bands) {
  const c = out.a[k];
  if (!FORCE && c && NOW - (c.ts || 0) < (c.d && c.d.length ? 30 : 14) * DAY) continue;
  if (done >= LIMIT || Date.now() - NOW > BUDGET) { console.log('Temps écoulé : la suite au prochain passage'); break; }
  done++;
  const e = { ts: NOW };
  const ar = await findArtist(b);
  if (ar) {
    const d = await albums(ar.id);
    e.id = ar.id;
    if (d.length) { e.d = d; found++; }
  }
  // on garde l'ancienne discographie si MusicBrainz n'a pas répondu cette fois
  if (!e.d && c && c.d) { e.d = c.d; e.id = c.id; }
  out.a[k] = e;
  if (done % 25 === 0) { console.log(`${done} interrogés…`); writeFileSync('disco.json', JSON.stringify(out)); }
}
if (done) out.v = NOW;
writeFileSync('disco.json', JSON.stringify(out));
const all = Object.values(out.a);
console.log(`Interrogés : ${done} · trouvés ce passage : ${found}`);
console.log(`Total : ${all.length} groupes · avec discographie : ${all.filter(x => x.d && x.d.length).length}`);

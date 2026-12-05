// Collecte des logos et photos de groupes pour COUTEAU ZIK.
// Lancé par .github/workflows/media.yml (serveurs GitHub) : lit la liste des groupes dans index.html,
// interroge TheAudioDB (logos, photos, fanart) et Deezer (photo), puis écrit media.json.
// Incrémental : un groupe déjà trouvé est revérifié tous les 60 jours, un groupe introuvable tous les 14 jours.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const DAY = 864e5, NOW = Date.now();
const LIMIT = +(process.env.MEDIA_LIMIT || 1000);          // nombre max de groupes interrogés par passage
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const akey = s => String(s || '').trim().toLowerCase();
const HEAVY = /metal|core|punk|rock|grind|doom|sludge|djent|thrash|hardcore|nwobhm|stoner|post-|grunge|emo|screamo|industriel|härte/i;

// ---------- liste des groupes ----------
const html = readFileSync('index.html', 'utf8');
const bands = new Map();
const add = (name, genres = '') => { const k = akey(name); if (k && !bands.has(k)) bands.set(k, { name: name.trim(), heavy: HEAVY.test(genres) }); };
const raw = html.match(/var CATRAW=`([\s\S]*?)`/);
if (raw) raw[1].split('\n').forEach(l => { const f = l.split('|'); add(f[0], f[1] || ''); });
const grab = re => { const m = html.match(re); try { return m ? JSON.parse(m[1]) : []; } catch { return []; } };
grab(/const SCENES=(\[[\s\S]*?\]);\n/).forEach(s => (s.b || []).forEach(b => add(b, 'metal')));
grab(/const FEAT=(\[[\s\S]*?\]);\n/).forEach(f => add(f.n, f.g + ' metal'));
console.log('Groupes dans le site :', bands.size);

// ---------- cache existant ----------
const out = existsSync('media.json') ? JSON.parse(readFileSync('media.json', 'utf8')) : { a: {} };
out.a = out.a || {};
for (const k of Object.keys(out.a)) if (!bands.has(k)) delete out.a[k];

async function getJSON(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'CouteauZik/1.0 (https://mastoto33.github.io/couteau-zik/)' } });
      if (r.status === 429) { await sleep(15000); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { if (i === tries - 1) return null; await sleep(3000); }
  }
  return null;
}

// ---------- TheAudioDB (clé gratuite 123, 30 requêtes/minute) ----------
const ADB_OK = u => typeof u === 'string' && /^https:\/\/(www|r2)\.theaudiodb\.com\/[\w\/.\-]+$/.test(u) ? u : '';
async function audiodb(b) {
  const j = await getJSON('https://www.theaudiodb.com/api/v1/json/123/search.php?s=' + encodeURIComponent(b.name));
  await sleep(2200);
  const L = (j && j.artists || []).filter(x => norm(x.strArtist) === norm(b.name));
  if (!L.length) return null;
  const score = x => (ADB_OK(x.strArtistLogo) ? 2 : 0) + (ADB_OK(x.strArtistThumb) ? 1 : 0)
    + (b.heavy && HEAVY.test((x.strGenre || '') + ' ' + (x.strStyle || '')) ? 4 : 0)
    - (b.heavy && (x.strGenre || x.strStyle) && !HEAVY.test((x.strGenre || '') + ' ' + (x.strStyle || '')) ? 6 : 0);
  const h = L.sort((x, y) => score(y) - score(x))[0];
  if (score(h) < 0) return null;
  return { l: ADB_OK(h.strArtistLogo), t: ADB_OK(h.strArtistThumb), f: ADB_OK(h.strArtistFanart) };
}

// ---------- Deezer (photo 250 px), avec contrôle du genre pour éviter les homonymes ----------
const DZ_OK = u => typeof u === 'string' && /^https:\/\/[\w.-]*dzcdn\.net\/images\/artist\/[0-9a-f]{20,}\/[\w.\-]+$/.test(u) ? u : '';
const DZ_HEAVY = new Set([152, 464, 85]); // Rock, Metal, Alternative
async function deezer(b) {
  const j = await getJSON('https://api.deezer.com/search/artist?limit=10&q=' + encodeURIComponent('artist:"' + b.name + '"'));
  await sleep(250);
  const L = (j && j.data || []).filter(x => norm(x.name) === norm(b.name) && DZ_OK(x.picture_medium)).sort((x, y) => (y.nb_fan || 0) - (x.nb_fan || 0));
  for (const c of L.slice(0, 3)) {
    if (b.heavy) {
      const top = await getJSON(`https://api.deezer.com/artist/${c.id}/top?limit=3`); await sleep(250);
      const albums = [...new Set((top && top.data || []).map(t => t.album && t.album.id).filter(Boolean))].slice(0, 2);
      let ok = false;
      for (const id of albums) {
        const al = await getJSON('https://api.deezer.com/album/' + id); await sleep(250);
        const g = [al && al.genre_id].concat((al && al.genres && al.genres.data || []).map(x => x.id));
        if (g.some(x => DZ_HEAVY.has(x))) { ok = true; break; }
      }
      if (!ok) continue;
    }
    return { d: c.picture_medium, z: c.id };
  }
  return null;
}

// ---------- boucle ----------
let done = 0, found = 0;
for (const [k, b] of bands) {
  const c = out.a[k];
  const has = c && (c.l || c.t || c.d);
  if (c && NOW - (c.ts || 0) < (has ? 60 : 14) * DAY) continue;
  if (done >= LIMIT) break;
  done++;
  const A = await audiodb(b), Z = await deezer(b);
  const e = { ts: NOW };
  if (A) { if (A.l) e.l = A.l; if (A.t) e.t = A.t; if (A.f) e.f = A.f; }
  if (Z) { e.d = Z.d; e.z = Z.z; }
  if (e.l || e.t || e.d) found++;
  out.a[k] = e;
  if (done % 25 === 0) { console.log(`${done} interrogés…`); writeFileSync('media.json', JSON.stringify(out)); }
}
if (done) out.v = NOW;
writeFileSync('media.json', JSON.stringify(out));
const all = Object.values(out.a);
console.log(`Interrogés : ${done} · trouvés ce passage : ${found}`);
console.log(`Total : ${all.length} groupes · logos ${all.filter(x => x.l).length} · photos ${all.filter(x => x.t || x.d).length}`);

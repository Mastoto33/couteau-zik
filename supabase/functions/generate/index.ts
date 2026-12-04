// COUTEAU ZIK — fonction serveur « generate »
// Génère une fiche artiste ou album avec Claude, la met en cache dans le catalogue partagé,
// et applique un quota quotidien par utilisateur. La clé API Anthropic reste côté serveur.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MODEL = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";
const DAILY = Number(Deno.env.get("DAILY_LIMIT") ?? "30");
const GENRES = `Baroque, Classique, Romantique, Musique de film, Minimalisme, Musique de jeux vidéo, Flamenco, Musique celtique, Son cubain, Samba, Bossa nova, Salsa, Afrobeat, Blues, Jazz, Delta blues, Gospel, Swing, Bebop, Chicago blues, Cool jazz, Jazz modal, Free jazz, Jazz fusion, Rhythm and blues, Soul, Funk, Disco, R&B contemporain, Neo soul, Hip-hop, Gangsta rap, Boom bap, Rap français, G-funk, Trap, Drill, Cloud rap, Ska, Rocksteady, Reggae, Dub, Dancehall, Reggaeton, Musique électronique, Ambient, House, Techno, Acid house, Trance, Jungle, Trip-hop, Gabber, Drum and bass, French touch, Dubstep, Synthwave, EDM, Pop, Variété française, Pop rock, Synthpop, Dance-pop, Indie pop, K-pop, Folk, Country, Chanson française, Bluegrass, Folk rock, Outlaw country, Americana, Rock'n'roll, Rockabilly, Surf rock, Beat, Garage rock, Blues rock, Rock psychédélique, Hard rock, Krautrock, Rock progressif, Southern rock, Glam rock, Rock alternatif, Indie rock, Grunge, Shoegaze, Stoner rock, Math rock, Post-rock, Britpop, Post-grunge, Punk rock, Pop-punk, Post-punk, New wave, Hardcore punk, Post-hardcore, Emo, Ska punk, Crossover thrash, Screamo, Heavy metal, NWOBHM, Doom metal, Black metal, Glam metal, Speed metal, Thrash metal, Metal néoclassique, Death metal, Power metal, Metal progressif, Grindcore, Sludge metal, Metalcore, Groove metal, Folk metal, Gothic metal, Mélodeath, Nu metal, Metal symphonique, Post-metal, Mathcore, Metalcore mélodique, Deathcore, Djent, Musique industrielle, Rock gothique, EBM, Darkwave, Metal industriel, Neue Deutsche Härte`;
const GEAR = `Guitare, Basse, Ampli, Pédale / effet, Multi-effet / modélisation, Micros guitare, Batterie, Cymbales, Micro chant, Clavier / synthé, Cordes & accessoires, Logiciel / plug-in, Autre`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function artistPrompt(name: string, facts: unknown): string {
  const f = facts ? ` Données déjà trouvées (MusicBrainz / Wikipédia), à respecter : ${JSON.stringify(facts).slice(0, 1500)}` : "";
  return `Tu es un encyclopédiste musical rigoureux. Donne des informations sur l'artiste ou le groupe « ${name} ».${f}
Réponds UNIQUEMENT avec un objet JSON valide, en français, de cette forme exacte :
{"trouve":true,"pays":"","formation":"","genres":[""],"membres":"","presentation":"3 à 4 phrases","albums":[{"annee":"2006","titre":""}],"accordages":[{"nom":"Drop C","notes":"C G C F A D","usage":"période ou albums concernés"}],"tonalites":["Do mineur"],"son":"2 à 3 phrases sur le son, le matériel et les techniques de jeu","statut":"actif ou séparé","label":"","themes":"thèmes des paroles","matos":[{"type":"Guitare","marque":"","modele":"","musicien":""}],"fiabilite":"haute"}
Pour "genres", choisis en priorité parmi cette liste : ${GENRES}. Pour "matos" (10 éléments maximum), ne cite que du matériel réellement documenté (modèles signature, matériel vu en concert ou en interview) ; "type" parmi : ${GEAR}. Pour les groupes de metal, appuie-toi sur ce que recensent Encyclopaedia Metallum (Metal Archives) et le webzine Metalorgie. Règles : albums studio uniquement, 15 maximum, du plus ancien au plus récent. Accordages : ceux réellement utilisés par les guitaristes du groupe, notes en notation anglaise de la corde la plus grave à la plus aiguë. Tonalités : les plus fréquentes dans leurs morceaux connus, en notation française. "fiabilite" vaut "haute", "moyenne" ou "faible". Si tu n'es pas sûr d'une information, laisse le champ vide plutôt que d'inventer. Si tu ne connais pas cet artiste, réponds {"trouve":false}.`;
}

function albumPrompt(name: string, album: string, year: string, tracks: string[]): string {
  const t = tracks.length ? ` Liste des titres déjà connue : ${tracks.join(" / ").slice(0, 1200)}.` : "";
  return `Tu es un journaliste musical rigoureux. Album « ${album} »${year ? ` (${year})` : ""} de « ${name} ».${t}
Réponds UNIQUEMENT avec un objet JSON valide, en français : {"trouve":true,"presentation":"4 à 6 phrases : contexte de sortie, son et production, accordage utilisé si connu, accueil, morceaux phares à apprendre à la guitare","titres":["titre 1","titre 2"],"fiabilite":"haute|moyenne|faible"}
Ne donne jamais de paroles. Si tu n'es pas sûr d'une info, ne l'invente pas. Si tu ne connais pas cet album, réponds {"trouve":false}.`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: "Connecte-toi pour générer des fiches." }, 401);

    const body = await req.json().catch(() => ({}));
    const type = String(body.type ?? "");
    const name = String(body.name ?? "").trim().slice(0, 120);
    if (!name || !["artist", "album"].includes(type)) return json({ error: "Requête invalide." }, 400);
    const album = String(body.album ?? "").trim().slice(0, 160);
    if (type === "album" && !album) return json({ error: "Album manquant." }, 400);

    const table = type === "artist" ? "catalog_artists" : "catalog_albums";
    const key = type === "artist" ? name.toLowerCase() : `${name.toLowerCase()}::${album.toLowerCase()}`;

    // 1. Déjà généré pour quelqu'un ? On renvoie le cache, sans coût.
    const { data: cached } = await admin.from(table).select("data").eq("key", key).maybeSingle();
    if (cached?.data?.claude) return json({ result: cached.data.claude, cached: true });

    // 2. Quota quotidien par utilisateur
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await admin.from("gen_log").select("id", { count: "exact", head: true })
      .eq("user_id", user.id).gte("created_at", since);
    if ((count ?? 0) >= DAILY) return json({ error: `Limite de ${DAILY} générations par jour atteinte. Réessaie demain.` }, 429);

    // 3. Appel à Claude
    const tracks = Array.isArray(body.tracks) ? body.tracks.map((x: unknown) => String(x)).slice(0, 40) : [];
    const prompt = type === "artist" ? artistPrompt(name, body.facts ?? null) : albumPrompt(name, album, String(body.year ?? ""), tracks);
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: MODEL, max_tokens: 2500, messages: [{ role: "user", content: prompt }] }),
    });
    if (!r.ok) { console.error(await r.text()); return json({ error: "Le service de génération ne répond pas. Réessaie plus tard." }, 502); }
    const out = await r.json();
    const text = (out.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return json({ error: "Réponse illisible, réessaie." }, 502);
    let result: Record<string, unknown>;
    try { result = JSON.parse(m[0]); } catch { return json({ error: "Réponse illisible, réessaie." }, 502); }

    await admin.from("gen_log").insert({ user_id: user.id, kind: type, target: type === "artist" ? name : `${name} — ${album}` });

    // 4. Mise en cache pour tout le monde
    if (result.trouve !== false) {
      const row = type === "artist"
        ? { key, name, data: { claude: result, model: MODEL, generated_at: new Date().toISOString() }, updated_at: new Date().toISOString() }
        : { key, artist: name, title: album, data: { claude: result, model: MODEL, generated_at: new Date().toISOString() }, updated_at: new Date().toISOString() };
      await admin.from(table).upsert(row);
    }
    return json({ result });
  } catch (e) {
    console.error(e);
    return json({ error: "Erreur serveur." }, 500);
  }
});

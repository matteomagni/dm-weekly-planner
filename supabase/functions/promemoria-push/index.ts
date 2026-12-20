// Notifiche push per verifiche e interrogazioni.
// GET            → restituisce la chiave pubblica VAPID (la genera al primo avvio e la salva in push_config).
// POST prova     → header x-planner-key: manda una notifica di prova ai telefoni iscritti con quel codice.
// POST cron      → header x-cron-secret: chiamata ogni ora da pg_cron; alle 15 (ora di Roma) avvisa per le
//                  verifiche dei prossimi 3 giorni (tra 3 giorni, tra 2 giorni, domani), alle 7 per quelle di oggi.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const ORA_POMERIGGIO = 15, ORA_MATTINA = 7, GIORNI_PRIMA = [1, 2, 3];
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-planner-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function cfg(k: string) {
  const { data } = await db.from("push_config").select("v").eq("k", k).maybeSingle();
  return data?.v as string | undefined;
}
async function vapid() {
  let pub = await cfg("vapid_public"), priv = await cfg("vapid_private");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await db.from("push_config").upsert([{ k: "vapid_public", v: k.publicKey }, { k: "vapid_private", v: k.privateKey }], { onConflict: "k", ignoreDuplicates: true });
    pub = await cfg("vapid_public"); priv = await cfg("vapid_private");
  }
  webpush.setVapidDetails("https://matteomagni.github.io/dm-weekly-planner/", pub!, priv!);
  return pub!;
}

// data e ora correnti in Italia
function roma(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return { giorno: `${p.year}-${p.month}-${p.day}`, ora: +p.hour };
}
const piuGiorni = (s: string, n: number) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const quando = (n: number) => (n === 0 ? "Oggi" : n === 1 ? "Domani" : `Tra ${n} giorni`);

type Sub = { endpoint: string; token: string; sub: webpush.PushSubscription };
async function invia(s: Sub, msg: Record<string, string>) {
  try {
    await webpush.sendNotification(s.sub, JSON.stringify(msg), { TTL: 6 * 3600 });
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await db.from("planner_push").delete().eq("endpoint", s.endpoint);
    console.error("invio fallito", code, (e as Error).message);
    return false;
  }
}

function messaggi(data: any, giorno: string, quando: string) {
  const tipo = (t: string) => (t === "interr" ? "Interrogazione" : "Verifica");
  return (data?.exam || []).filter((e: any) => e.date === giorno).map((e: any) => {
    const v = (data.ev || []).find((x: any) => x.id === e.ev);
    const extra = [e.note, e.p ? `${e.p} pag.` : "", e.e ? `${e.e} es.` : ""].filter(Boolean).join(" · ");
    return {
      title: `${quando}: ${tipo(e.t)} di ${v?.n || "?"}`,
      body: [v ? `Alle ${v.s}` : "", extra].filter(Boolean).join(" — ") || "In bocca al lupo!",
      tag: `${e.id}-${quando}`,
    };
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    const publicKey = await vapid();
    if (req.method === "GET") return json({ publicKey });
    const body = await req.json().catch(() => ({}));

    if (body.azione === "prova") {
      const token = req.headers.get("x-planner-key") || "";
      if (token.length < 32) return json({ errore: "codice mancante" }, 401);
      const { data: subs } = await db.from("planner_push").select("*").eq("token", token);
      let ok = 0;
      for (const s of subs || []) if (await invia(s, { title: "Notifiche attive ✅", body: "Ti avviserò alle 15, tre, due e un giorno prima di ogni verifica, e alle 7 del giorno stesso.", tag: "prova" })) ok++;
      return json({ inviate: ok, iscritti: subs?.length || 0 });
    }

    if (body.azione === "cron") {
      const segreto = await cfg("cron_secret");
      if (!segreto || req.headers.get("x-cron-secret") !== segreto) return json({ errore: "non autorizzato" }, 401);
      const r = roma();
      const turno = body.forza || (r.ora === ORA_POMERIGGIO ? "pomeriggio" : r.ora === ORA_MATTINA ? "mattina" : "");
      if (!turno) return json({ niente: true, ora: r.ora });
      const anticipi = turno === "pomeriggio" ? GIORNI_PRIMA : [0];
      const { data: subs } = await db.from("planner_push").select("*");
      const tokens = [...new Set((subs || []).map((s: Sub) => s.token))];
      let ok = 0, tot = 0;
      for (const t of tokens) {
        const { data: st } = await db.from("planner_state").select("data").eq("id", t).maybeSingle();
        const msgs = anticipi.flatMap((n) => messaggi(st?.data, piuGiorni(r.giorno, n), quando(n)));
        for (const s of (subs || []).filter((x: Sub) => x.token === t))
          for (const m of msgs) { tot++; if (await invia(s, m)) ok++; }
      }
      return json({ turno, giorno: r.giorno, inviate: ok, tentate: tot });
    }
    return json({ errore: "azione sconosciuta" }, 400);
  } catch (e) {
    console.error(e);
    return json({ errore: (e as Error).message }, 500);
  }
});

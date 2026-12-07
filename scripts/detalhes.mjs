// Lê banheiros, suítes e itens (sacada, elevador, piscina...) dos anúncios do QuintoAndar e da Loft,
// pelos dados que a própria página do anúncio traz (#__NEXT_DATA__). Não inventa nada: o que a página
// não informa fica null.
// Uso: node scripts/detalhes.mjs tmp/atual.json [so-faltando] > tmp/detalhes.json
//   so-faltando: só os anúncios que ainda não têm banheiros preenchido.
// Saída: {"atualizacoes": [{"id", "banheiros", "suites", "extras"}]}, pronta para db.mjs aplicar.
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

// Nome que aparece na página -> códigos de cada site
export const EXTRAS = {
  "Sacada": { qa: ["VARANDA", "VARANDA_GOURMET", "SACADA"], loft: ["BALCONY", "GOURMET_BALCONY"] },
  "Elevador": { qa: ["ELEVADOR"], loft: ["ELEVATOR"] },
  "Piscina": { qa: ["PISCINA"], loft: ["POOL"] },
  "Churrasqueira": { qa: ["CHURRASQUEIRA"], loft: ["BARBECUE", "BARBECUE_GRILL"] },
  "Academia": { qa: ["ACADEMIA"], loft: ["GYM", "FITNESS"] },
  "Salão de festas": { qa: ["SALAO_DE_FESTAS"], loft: ["PARTY_ROOM"] },
  "Playground": { qa: ["PLAYGROUND"], loft: ["PLAYGROUND"] },
  "Portaria 24h": { qa: ["PORTARIA_24H", "PORTARIA_24_HORAS"], loft: ["DOORKEEPER_24H"] },
  "Armários planejados": { qa: ["ARMARIOS_NA_COZINHA", "ARMARIOS_EMBUTIDOS_NO_QUARTO"], loft: ["BUILTIN_WARDROBE", "BUILT_IN_WARDROBE", "KITCHEN_CABINETS"] },
  "Ar-condicionado": { qa: ["AR_CONDICIONADO"], loft: ["AIR_CONDITIONING"] }
};
const n = v => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));

export function lerQuintoAndar(nd) {
  const h = nd?.props?.pageProps?.initialState?.house?.houseInfo;
  if (!h) return null;
  const sim = new Set([...(h.amenities || []), ...(h.installations || []), ...(h.condominium?.features?.installations || [])]
    .filter(a => a && a.value === "SIM").map(a => a.key));
  return { banheiros: n(h.bathrooms), suites: n(h.suites), extras: Object.keys(EXTRAS).filter(k => EXTRAS[k].qa.some(c => sim.has(c))), quartos: n(h.bedrooms) };
}

export function lerLoft(nd) {
  const s = JSON.stringify(nd);
  const achar = re => { const m = s.match(re); return m ? m[1] : null; };
  const banheiros = n(achar(/"restrooms":"?(\d+)"?/));
  if (banheiros === null && !/"bedrooms":/.test(s)) return null;
  const listas = new Set();
  for (const campo of ["condominiumLeisure", "condominiumInfrastructure", "unitFeatures"]) {
    const m = s.match(new RegExp(`"${campo}":\\[([^\\]]*)\\]`));
    if (m) for (const c of m[1].match(/"([A-Z0-9_]+)"/g) || []) listas.add(c.replace(/"/g, ""));
  }
  if (/"unitHasBalcony":"Sim"/.test(s)) listas.add("BALCONY");
  if (/"towerHasElevator":true/.test(s)) listas.add("ELEVATOR");
  if (/"condominiumDoorkeeperAvailability":"(FULL_TIME|24_HOURS|TWENTY_FOUR_HOURS)"/.test(s)) listas.add("DOORKEEPER_24H");
  return { banheiros, suites: n(achar(/"suits":"?(\d+)"?/)), extras: Object.keys(EXTRAS).filter(k => EXTRAS[k].loft.some(c => listas.has(c))), quartos: n(achar(/"bedrooms":"?(\d+)"?/)) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { imoveis } = JSON.parse(await readFile(process.argv[2] || "tmp/atual.json", "utf8"));
  const soFaltando = process.argv[3] === "so-faltando";
  const alvo = imoveis.filter(it => !it.removido && /^(QuintoAndar|Loft)$/.test(it.fonte) && (!soFaltando || it.banheiros == null));
  const browser = await chromium.launch();
  const page = await browser.newPage({ locale: "pt-BR" });
  const out = [];
  for (const it of alvo) {
    try {
      await page.goto(it.link, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(1500);
      const txt = await page.evaluate(() => document.querySelector("#__NEXT_DATA__")?.textContent || "");
      const nd = txt ? JSON.parse(txt) : null;
      const d = it.fonte === "Loft" ? lerLoft(nd) : lerQuintoAndar(nd);
      if (d && d.banheiros !== null) out.push({ id: it.id, banheiros: d.banheiros, suites: d.suites, extras: d.extras });
      else console.error("sem dados:", it.id);
    } catch (e) { console.error("erro:", it.id, e.message.slice(0, 80)); }
    await page.waitForTimeout(2000 + Math.random() * 2000); // ritmo de pessoa
  }
  await browser.close();
  console.log(JSON.stringify({ atualizacoes: out }, null, 2));
}

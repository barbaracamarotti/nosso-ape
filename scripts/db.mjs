// Ponte entre o Claude Code e o Supabase.
// Uso:
//   node scripts/db.mjs listar                       -> imprime anúncios e estações em JSON
//   node scripts/db.mjs aplicar tmp/resultado.json   -> grava conferências, remoções reportadas e anúncios novos
//   node scripts/db.mjs importar dados-iniciais.json -> carga inicial (só insere o que não existe)
// Precisa das variáveis SUPABASE_URL e SUPABASE_SERVICE_KEY (a secret key, sb_secret_...).
// Regras garantidas aqui: nunca apaga anúncio; nunca mexe em status, notas e checklist;
// não mexe na localização quando dist_fonte é "manual"; só tira da lista (campo removido)
// anúncio que elas reportaram pela página (campo reportado).
import { readFile } from "node:fs/promises";

const URL_BASE = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_KEY || "";
if (!URL_BASE || !KEY) {
  console.error("Faltam SUPABASE_URL e/ou SUPABASE_SERVICE_KEY nas variáveis de ambiente.");
  process.exit(1);
}
// Chaves novas (sb_...) não são JWT: vão só no cabeçalho apikey.
const H = KEY.startsWith("sb_")
  ? { apikey: KEY, "Content-Type": "application/json" }
  : { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };

// Se o SQL de supabase/atualizacao-banheiros.sql ainda não foi rodado, grava sem esses campos.
const CAMPOS_EXTRAS = ["banheiros","suites","extras"];
let semExtras = false;
const tiraExtras = body => {
  const tira = o => Object.fromEntries(Object.entries(o).filter(([k]) => !CAMPOS_EXTRAS.includes(k)));
  const d = JSON.parse(body); return JSON.stringify(Array.isArray(d) ? d.map(tira) : tira(d));
};

async function rest(path, opts = {}) {
  if (semExtras && opts.body) opts = { ...opts, body: tiraExtras(opts.body) };
  try { return await rest0(path, opts); }
  catch (e) {
    if (!semExtras && opts.body && /PGRST204|column/i.test(e.message) && CAMPOS_EXTRAS.some(k => e.message.includes(k))) {
      semExtras = true;
      console.error("Aviso: faltam as colunas banheiros/suites/extras no Supabase (rode supabase/atualizacao-banheiros.sql). Gravando sem elas.");
      return rest(path, opts);
    }
    throw e;
  }
}

async function rest0(path, opts = {}) {
  const r = await fetch(`${URL_BASE}/rest/v1/${path}`, { ...opts, headers: { ...H, ...(opts.headers || {}) } });
  const txt = await r.text();
  if (!r.ok) throw new Error(`${opts.method || "GET"} ${path} -> ${r.status} ${txt}`);
  return txt ? JSON.parse(txt) : null;
}

const CAMPOS_NOVO = ["id","link","fonte","bairro","endereco","preco","m2","quartos","banheiros","suites","extras","vagas","cond","iptu","estacao","distancia_m","dist_fonte","contato","encontrado","conferido","obs"];
const CAMPOS_CONFERENCIA = ["conferido","fora_do_ar","preco","cond","iptu","obs","contato","banheiros","suites","extras"];
const CAMPOS_LOCAL = ["endereco","estacao","distancia_m","dist_fonte"];
const pega = (o, ks) => Object.fromEntries(ks.filter(k => k in o).map(k => [k, o[k]]));

async function listar() {
  const imoveis = await rest("imoveis?select=*&order=encontrado.desc");
  const cfg = await rest("config?id=eq.geral&select=estacoes");
  console.log(JSON.stringify({ estacoes: cfg[0]?.estacoes || [], imoveis }, null, 2));
}

async function inserir(lista) {
  const ok = lista.filter(n => n && typeof n.id === "string" && /^https:\/\//.test(n.link || ""))
    .map(n => ({ ...pega(n, CAMPOS_NOVO), status: "novo" }));
  if (!ok.length) return 0;
  const r = await rest("imoveis?on_conflict=id", {
    method: "POST", body: JSON.stringify(ok),
    headers: { Prefer: "resolution=ignore-duplicates,return=representation" }
  });
  return r ? r.length : 0;
}

async function aplicar(arquivo) {
  const res = JSON.parse(await readFile(arquivo, "utf8"));
  const atuais = Object.fromEntries((await rest("imoveis?select=id,dist_fonte,reportado,removido")).map(x => [x.id, x]));
  let conf = 0;
  for (const a of res.atualizacoes || []) {
    const cur = atuais[a.id];
    if (!cur) continue;
    const dados = pega(a, CAMPOS_CONFERENCIA);
    if (cur.dist_fonte !== "manual") Object.assign(dados, pega(a, CAMPOS_LOCAL));
    if (!Object.keys(dados).length) continue;
    await rest(`imoveis?id=eq.${encodeURIComponent(a.id)}`, { method: "PATCH", body: JSON.stringify(dados) });
    conf++;
  }
  let rem = 0;
  for (const r of res.remocoes || []) {
    const cur = atuais[r.id];
    if (!cur || !cur.reportado || cur.removido) continue; // só sai da lista o que elas reportaram
    const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    await rest(`imoveis?id=eq.${encodeURIComponent(r.id)}`, { method: "PATCH",
      body: JSON.stringify({ removido: hoje, motivo_remocao: String(r.motivo_remocao || "Reportado por vocês.") }) });
    rem++;
  }
  const novos = await inserir(res.novos || []);
  console.log(`Atualizados: ${conf}. Removidos da lista (reportados): ${rem}. Novos inseridos: ${novos}.`);
}

const [cmd, arq] = process.argv.slice(2);
try {
  if (cmd === "listar") await listar();
  else if (cmd === "aplicar" && arq) await aplicar(arq);
  else if (cmd === "importar" && arq) console.log(`Inseridos: ${await inserir(JSON.parse(await readFile(arq, "utf8")))}`);
  else console.log("Uso: node scripts/db.mjs listar | aplicar <arquivo> | importar <arquivo>");
} catch (e) { console.error(e.message); process.exit(1); }

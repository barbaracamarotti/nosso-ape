// Conferência por print (opcional). Abre cada link num navegador, tira um print
// da primeira tela e procura sinais de "fora do ar". Os prints vão para tmp/prints
// e devem ser apagados depois que o Claude ler os casos duvidosos.
// Uso: node scripts/conferir.mjs tmp/atual.json > tmp/conferencia.json
// Precisa: npm install && npx playwright install chromium
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const SINAIS_FORA = [
  "anúncio indisponível", "anuncio indisponivel", "não está mais disponível", "nao esta mais disponivel",
  "imóvel vendido", "imovel vendido", "anúncio removido", "anuncio removido", "anúncio expirado",
  "este imóvel não está disponível", "página não encontrada", "pagina nao encontrada", "não encontramos",
  "imóvel desativado", "imóvel indisponível"
];
const SINAIS_BLOQUEIO = ["captcha", "verify you are human", "access denied", "acesso negado", "cloudflare", "are you a robot"];

const { imoveis } = JSON.parse(await readFile(process.argv[2] || "tmp/atual.json", "utf8"));
await mkdir("tmp/prints", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: "pt-BR" });
const out = [];

for (const it of imoveis) {
  if (["descartado", "indisponivel"].includes(it.status) || it.removido) continue;
  const r = { id: it.id, link: it.link, resultado: "sem_acesso", print: `tmp/prints/${it.id}.png`, motivo: "" };
  try {
    const resp = await page.goto(it.link, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: r.print });
    const txt = (await page.innerText("body").catch(() => "")).toLowerCase();
    const st = resp ? resp.status() : 0;
    // O QuintoAndar responde 404 mesmo com o anúncio no ar: preço visível vale mais que o status.
    const mostraPreco = /r\$\s?\d/.test(txt);
    if (SINAIS_FORA.some(s => txt.includes(s)) || ((st === 404 || st === 410) && !mostraPreco)) { r.resultado = "fora_do_ar"; r.motivo = `status ${st}`; }
    else if (st === 403 || st === 429 || SINAIS_BLOQUEIO.some(s => txt.includes(s))) { r.resultado = "sem_acesso"; r.motivo = `bloqueio, status ${st}`; }
    else if (mostraPreco) { r.resultado = "no_ar"; r.motivo = st === 200 ? "mostra preço" : `mostra preço (status ${st})`; }
    else { r.resultado = "duvida"; r.motivo = `status ${st}, sem preço visível`; }
    if (page.url() !== it.link && !page.url().includes(it.id.split("-").pop())) { r.resultado = "duvida"; r.motivo += "; redirecionou para " + page.url(); }
  } catch (e) { r.motivo = e.message.slice(0, 120); }
  out.push(r);
  await page.waitForTimeout(2500 + Math.random() * 2500); // ritmo de pessoa
}
await browser.close();
console.log(JSON.stringify(out, null, 2));

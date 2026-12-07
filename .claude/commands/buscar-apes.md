---
description: Confere os anúncios da página e busca apartamentos novos
---

Faça a busca semanal de apartamentos descrita no CLAUDE.md. Escreva tudo em português do Brasil e sem travessões. <hoje> é a data de hoje no fuso America/Sao_Paulo, formato AAAA-MM-DD.

## 0. Preparar o ambiente (nuvem do Claude Code, ambiente "nosso-ape")
A secret key do Supabase não fica em variável: o proxy da nuvem coloca a chave no cabeçalho `apikey` sozinho. Antes de qualquer comando `node scripts/...`, rode:
`export SUPABASE_URL=${SUPABASE_URL:-https://nqfvlhjhjvmudcytjxbm.supabase.co} SUPABASE_SERVICE_KEY=${SUPABASE_SERVICE_KEY:-sb_secret_proxy-injected} NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1`
(sem `NODE_USE_ENV_PROXY=1` o fetch do Node não passa pelo proxy e dá "fetch failed").
Playwright: o Chromium já vem instalado na nuvem. Instale só o pacote na mesma versão do navegador, sem baixar navegador: `npm install --no-save --no-audit --no-fund playwright@$(node -p 'require("playwright/package.json").version')`. Não rode `npx playwright install`.

## 1. Ler o que já existe
Rode `mkdir -p tmp && node scripts/db.mjs listar > tmp/atual.json` e leia o arquivo. O campo `estacoes` diz perto de quais estações buscar.

## 2. Conferir os anúncios que já estão na página
Ignore os com status "descartado" ou "indisponivel" e os que têm `removido` preenchido. Os que têm `reportado` preenchido vão para a etapa 2b, não para esta.

Se o Playwright estiver instalado (`npx playwright --version` funciona), rode `node scripts/conferir.mjs tmp/atual.json > tmp/conferencia.json`. Para cada resultado "duvida", abra o print em `tmp/prints/<id>.png` com a ferramenta Read e decida se está no ar. No fim desta etapa, apague os prints: `rm -rf tmp/prints`.

Sem Playwright, abra cada link com WebFetch. Se o portal bloquear, busque na web pelo código do anúncio.

Classifique cada anúncio:
- No ar: `{"id": ..., "conferido": "<hoje>", "fora_do_ar": false}`. Se o preço mudou, inclua `preco` e uma `obs` dizendo "Preço mudou de X para Y em <hoje>."
- Fora do ar (removido, vendido, 404, redireciona para busca): `{"id": ..., "fora_do_ar": true, "obs": "<obs atual> Parece fora do ar em <hoje>."}`
- Sem acesso: não inclua nada. (o `conferido` fica como estava, e a página mostra a etiqueta "Não verificado").

Nunca apague anúncio e nunca mude status, notas, checklist ou favoritos. Quem decide são elas.

## 2b. Tirar da lista os que elas reportaram
Para cada anúncio com `reportado` preenchido e `removido` vazio: abra o link (Playwright ou WebFetch) e veja se ainda está no ar. Ele sai da lista em qualquer caso, porque a decisão é delas. Inclua em `remocoes`:
`{"id": ..., "motivo_remocao": "Reportado por vocês em <data do reporte>. Na conferência de <hoje>: <fora do ar | ainda estava no ar | sem acesso ao site>."}`
O script grava `removido` com a data de hoje. O anúncio não é apagado: some da página e fica guardado no Supabase, e as próximas buscas não o trazem de volta. No resumo, liste os removidos e diga quais ainda estavam no ar.

## 3. Buscar anúncios novos
Critérios no CLAUDE.md. Faça buscas separadas por estação ou grupo de estações vizinhas, com o nome da estação na busca. Prefira QuintoAndar e Loft. Não repita anúncio que já existe, incluindo os removidos (compare link e código).

Quartos: 2 ou 3 (ou mais), desde que caiba no preço. No QuintoAndar o endereço com `2-quartos` traz só os de exatamente 2 quartos, então faça as duas buscas. O que funcionou (dezembro de 2026): abrir com Playwright `https://www.quintoandar.com.br/comprar/imovel/<bairro>-sao-paulo-sp-brasil/apartamento/2-quartos/de-150000-a-380000-venda` e também a mesma com `3-quartos` no lugar de `2-quartos`, para cada bairro perto das estações (vila-prudente, parque-sao-lucas, vila-alpina, vila-ema, sapopemba, fazenda-da-juta, sao-mateus, jardim-colonial, vila-industrial, jardim-independencia, mooca, belem, tatuape, vila-carrao, penha-de-franca, vila-matilde, vila-guilhermina, vila-esperanca, cidade-patriarca, artur-alvim, vila-re, itaquera, vila-santa-clara, vila-zelina), rolar a página e pegar os links `/imovel/<código>/comprar/...`. Na página de cada anúncio, o `#__NEXT_DATA__` traz `salePrice`, `condoPrice`, `iptu`, `area`, `bedrooms`, `bathrooms`, `suites`, `parkingSpaces`, rua, número do condomínio e `lat`/`lng`. O QuintoAndar responde 404 mesmo com anúncio no ar: vale o que a página mostra.
Distância: use as coordenadas de `scripts/estacoes-coord.json`. Linha reta até a estação mais próxima x 1,4, arredondada para cima de 100 em 100 m, com `dist_fonte: "estimada"`. Acima de 1.500 m, fica de fora. Anúncio que diz "nunca habitado" ou "recém-inaugurado" não é usado: fica de fora.
spimovel, vivareal, zapimoveis e imovelweb respondem 403 para o navegador da nuvem: trate como sem acesso, sem tentar contornar.

Abra cada candidato. Se abriu e está no ar, `conferido: "<hoje>"`. Se o portal bloqueou, `conferido: null` e na obs "Não deu para abrir o anúncio; confirmar se segue no ar."

Localização: distância citada no anúncio vira `dist_fonte: "anuncio"`. Só com rua ou condomínio, estime a pé de forma conservadora (arredonde para cima de 100 em 100 m) com `dist_fonte: "estimada"`. Sem endereço, deixe `endereco`, `estacao` vazios, `distancia_m: null` e preencha `contato` com imobiliária, telefone e código. Nunca invente número, rua ou estação. `estacao` tem que ser escrita igual à lista de estações.

Na Loft, busque a partir de 2 quartos (não só exatamente 2).

Banheiros, suítes e itens (sacada, elevador, piscina...): depois de juntar os novos do QuintoAndar e da Loft, use as funções `lerQuintoAndar` e `lerLoft` de `scripts/detalhes.mjs` no `#__NEXT_DATA__` de cada anúncio (ou rode `node scripts/detalhes.mjs tmp/atual.json so-faltando > tmp/detalhes.json` depois de gravar e aplique o arquivo com `db.mjs aplicar`). Só vale o que a página informa: sem dado, null.

Campos de cada novo: id (`<fonte>-<código>`, ex. `quintoandar-895622910`), link, fonte, bairro, endereco, preco, m2, quartos, banheiros, suites, extras (lista com nomes de `EXTRAS` em `scripts/detalhes.mjs`), vagas, cond, iptu, estacao, distancia_m, dist_fonte, contato, encontrado ("<hoje>"), conferido, obs (uma frase curta).

## 4. Gravar
Escreva `tmp/resultado.json` no formato `{"atualizacoes": [...], "remocoes": [...], "novos": [...]}` e rode `node scripts/db.mjs aplicar tmp/resultado.json`. Depois rode `node scripts/db.mjs listar > tmp/atual.json && node scripts/detalhes.mjs tmp/atual.json so-faltando > tmp/detalhes.json && node scripts/db.mjs aplicar tmp/detalhes.json` para preencher banheiros e itens dos que ainda não têm.

## 5. Resumo
Responda curto: quantos reportados saíram da lista (e quais ainda estavam no ar), quantos anúncios seguem no ar, quais parecem fora do ar (para elas decidirem), quantos novos entraram, quantos ficaram sem endereço (com o contato) e os 3 melhores da semana (preço, m², estação, distância e por quê).

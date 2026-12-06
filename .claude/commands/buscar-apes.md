---
description: Confere os anúncios da página e busca apartamentos novos
---

Faça a busca semanal de apartamentos descrita no CLAUDE.md. Escreva tudo em português do Brasil e sem travessões. <hoje> é a data de hoje no fuso America/Sao_Paulo, formato AAAA-MM-DD.

## 1. Ler o que já existe
Rode `mkdir -p tmp && node scripts/db.mjs listar > tmp/atual.json` e leia o arquivo. O campo `estacoes` diz perto de quais estações buscar.

## 2. Conferir os anúncios que já estão na página
Ignore os com status "descartado" ou "indisponivel".

Se o Playwright estiver instalado (`npx playwright --version` funciona), rode `node scripts/conferir.mjs tmp/atual.json > tmp/conferencia.json`. Para cada resultado "duvida", abra o print em `tmp/prints/<id>.png` com a ferramenta Read e decida se está no ar. No fim desta etapa, apague os prints: `rm -rf tmp/prints`.

Sem Playwright, abra cada link com WebFetch. Se o portal bloquear, busque na web pelo código do anúncio.

Classifique cada anúncio:
- No ar: `{"id": ..., "conferido": "<hoje>", "fora_do_ar": false}`. Se o preço mudou, inclua `preco` e uma `obs` dizendo "Preço mudou de X para Y em <hoje>."
- Fora do ar (removido, vendido, 404, redireciona para busca): `{"id": ..., "fora_do_ar": true, "obs": "<obs atual> Parece fora do ar em <hoje>."}`
- Sem acesso: não inclua nada.

Nunca apague anúncio e nunca mude status, notas ou checklist. Quem decide são elas.

## 3. Buscar anúncios novos
Critérios no CLAUDE.md. Faça buscas separadas por estação ou grupo de estações vizinhas, com o nome da estação na busca. Prefira QuintoAndar e Loft. Não repita anúncio que já existe (compare link e código).

Abra cada candidato. Se abriu e está no ar, `conferido: "<hoje>"`. Se o portal bloqueou, `conferido: null` e na obs "Não deu para abrir o anúncio; confirmar se segue no ar."

Localização: distância citada no anúncio vira `dist_fonte: "anuncio"`. Só com rua ou condomínio, estime a pé de forma conservadora (arredonde para cima de 100 em 100 m) com `dist_fonte: "estimada"`. Sem endereço, deixe `endereco`, `estacao` vazios, `distancia_m: null` e preencha `contato` com imobiliária, telefone e código. Nunca invente número, rua ou estação. `estacao` tem que ser escrita igual à lista de estações.

Campos de cada novo: id (`<fonte>-<código>`, ex. `quintoandar-895622910`), link, fonte, bairro, endereco, preco, m2, quartos, vagas, cond, iptu, estacao, distancia_m, dist_fonte, contato, encontrado ("<hoje>"), conferido, obs (uma frase curta).

## 4. Gravar
Escreva `tmp/resultado.json` no formato `{"atualizacoes": [...], "novos": [...]}` e rode `node scripts/db.mjs aplicar tmp/resultado.json`.

## 5. Resumo
Responda curto: quantos anúncios seguem no ar, quais parecem fora do ar (para elas decidirem), quantos novos entraram, quantos ficaram sem endereço (com o contato) e os 3 melhores da semana (preço, m², estação, distância e por quê).

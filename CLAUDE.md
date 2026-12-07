# Nosso apê

Busca de apartamento da Bárbara e da namorada, Giovana, para comprar em março de 2027. Escreva sempre em português do Brasil e sem travessões. A Bárbara gosta de entender o que muda: explique os passos quando ela pedir ajuda para alterar algo.

## O que é este projeto
- `index.html`: página pública (GitHub Pages) que lista os anúncios (menos os removidos). Na primeira visita pergunta quem está usando (Bárbara ou Giovana, guardado no aparelho). Cada uma marca favoritos (campo `favoritos`), e a aba Favoritos mostra os favoritos de cada uma, incluindo os que ficaram indisponíveis ou saíram da lista. O filtro de estações é por seleção (várias estações de várias linhas), guardado no aparelho. Lê e grava no Supabase com a chave anon de `config.js`. Mostra preço, R$/m², condomínio, estação, distância, rota a pé no Google Maps, status, anotações e checklist de visita. Filtros por status, linha, estação, bairro, quartos (2 ou 3+), banheiros (2+) e itens obrigatórios (sacada, suíte, elevador, piscina etc., campos `banheiros`, `suites` e `extras`). Anúncio que a busca não conseguiu abrir (campo `conferido` vazio ou com mais de 9 dias) ganha a etiqueta "Não verificado" e aparece no filtro "Não verificados", para elas conferirem à mão.
- `supabase/schema.sql`: tabelas `imoveis` e `config`. A chave anon só pode mudar status, notas, checklist e localização; criar anúncio fica com a chave de serviço.
- `scripts/db.mjs`: ponte com o Supabase (listar, aplicar resultado, importar). Usa `SUPABASE_URL` e `SUPABASE_SERVICE_KEY`.
- `scripts/planilha.py`: gera a planilha em `planilhas/` (aba por anúncio e resumos por estação e bairro, com fórmulas).
- `scripts/detalhes.mjs`: lê banheiros, suítes e itens dos anúncios do QuintoAndar e da Loft.
- `scripts/conferir.mjs`: conferência opcional por print com Playwright. Os prints são temporários e apagados depois da leitura.
- `.claude/commands/buscar-apes.md`: o comando `/buscar-apes`, que confere os anúncios e busca novos.

## Critérios da busca
- São Paulo capital, zona leste, até 1,5 km a pé de uma estação marcada em `config.estacoes` (linhas 2-Verde, 15-Prata e 3-Vermelha em operação).
- Apartamento usado, 2 ou 3 quartos (ou mais, se couber no preço), qualquer número de banheiros, pelo menos 1 vaga, a partir de 45 m².
- Preço até R$ 380.000. Condomínio até R$ 700.
- A extensão da Linha 2 até a Penha só deve abrir no fim de 2028 ou início de 2029; não conte as estações dela.

## Regras que não mudam
- Nunca apagar anúncio. Quem decide o que sai são elas, pelo status "descartado" ou "indisponivel", ou pelo botão "Reportar: imóvel indisponível" da página (campo `reportado`).
- Anúncio reportado por elas sai da lista na busca seguinte, mesmo se ainda estiver no ar: a busca confere, preenche `removido` e `motivo_remocao`, e nunca apaga a linha. Anúncio removido não aparece na página e não volta em buscas novas. Só anúncio reportado pode ser removido.
- Nunca mudar status, notas, checklist ou favoritos.
- Não mexer na localização de anúncio com `dist_fonte = "manual"` (foi conferida por elas).
- Nunca inventar rua, distância, estação, preço ou metragem. Sem dado, use null.
- Não contornar bloqueio de site (proxy, captcha, disfarce de robô). Bloqueado vira "sem acesso".

## Trajetos que importam
Bárbara trabalha no Paraíso (Linha 2 direto de Vila Prudente e Tamanduateí). Giovana trabalha no Shopping Aricanduva.

# Nosso apê

Página de busca de apartamentos da Bárbara e da Giovana. A página fica no GitHub Pages, os dados ficam no Supabase e a busca roda pelo Claude Code com o comando `/buscar-apes`.

## Como as peças se encaixam

| Peça | O que faz |
| --- | --- |
| `index.html` + `config.js` | A página. Lê os anúncios do Supabase e salva status, anotações, checklist e localização. |
| `supabase/schema.sql` | Cria as tabelas e as regras de quem pode mudar o quê. |
| `scripts/db.mjs` | Ponte entre o Claude Code e o Supabase: lista, grava a busca e faz a carga inicial. |
| `scripts/conferir.mjs` | Conferência por print (opcional), com Playwright. Os prints são apagados depois. |
| `.claude/commands/buscar-apes.md` | O comando `/buscar-apes`. |
| `CLAUDE.md` | O contexto do projeto, que o Claude Code lê sozinho. |
| `dados-iniciais.json` | Os 26 anúncios encontrados em 05/12/2026. |

## Passo a passo

### 1. Supabase
1. Crie um projeto em supabase.com (o plano grátis basta).
2. Abra **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e clique em **Run**.
3. Em **Project Settings > API**, anote três coisas: a **Project URL**, a chave **anon public** e a chave **service_role**.
   - A anon vai na página e pode ficar pública: o schema só deixa ela mudar status, notas, checklist e localização.
   - A service_role é secreta. Ela só vai nas variáveis do Claude Code, nunca no repositório.

### 2. GitHub
1. Crie um repositório público chamado `nosso-ape` (o GitHub Pages grátis precisa de repositório público).
2. Suba estes arquivos. No iPad, o jeito mais fácil é pedir para o Claude enviar direto para o repositório. Também dá para descompactar o zip no app Arquivos e usar **Add file > Upload files** no github.com; nesse caso confira se a pasta `.claude` subiu junto.
3. Edite `config.js` no próprio github.com (ícone de lápis) e cole a Project URL e a chave anon.
4. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`. Em um ou dois minutos a página fica em `https://SEU-USUARIO.github.io/nosso-ape/`.

### 3. Claude Code
1. Abra o Claude Code com o repositório `nosso-ape`.
2. Nas configurações do ambiente, adicione as variáveis:
   - `SUPABASE_URL` = a Project URL
   - `SUPABASE_SERVICE_KEY` = a chave service_role
3. Ainda no ambiente, libere o acesso de rede ao domínio do seu projeto (`SEU-PROJETO.supabase.co`). Sem isso, os scripts não conseguem falar com o Supabase.
4. Faça a carga inicial pedindo ao Claude Code: `rode node scripts/db.mjs importar dados-iniciais.json`.
5. Rode `/buscar-apes` sempre que quiser uma busca nova.

### 4. Busca automática toda semana
Peça ao Claude Code para agendar `/buscar-apes` toda semana (por exemplo, domingo à noite). Cada execução confere os anúncios antigos, busca novos e grava no Supabase. A página das duas atualiza na hora.

## Regras da busca
- Nunca apaga anúncio e nunca muda status, notas ou checklist. Quando um anúncio parece fora do ar, a página mostra um aviso e vocês decidem.
- Localização que vocês salvaram na página (aparece como "conferida por vocês") não é sobrescrita.
- Sem dado no anúncio, o campo fica vazio. Nada é inventado.
- Site que bloqueia leitura fica como "sem acesso". A busca não tenta contornar bloqueio.

## Sobre o link aberto
Qualquer pessoa com o link vê os anúncios e consegue mudar status e anotações. Compartilhem só entre vocês. Se um dia quiserem login, dá para ativar o Auth do Supabase e trocar `anon` por `authenticated` nas regras do schema.

## Para entender e mexer
- Mudar critérios (preço, metragem, condomínio): `CLAUDE.md`, seção "Critérios da busca".
- Mudar estações: pela própria página, em "Estações da busca".
- Mudar o visual: `index.html`. O CSS fica no `<style>` do topo e os cards são montados na função `card()`.
- Itens do checklist de visita: constante `CK` no `index.html`.

-- Nosso apê: tabelas do Supabase
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez.

create table if not exists public.imoveis (
  id          text primary key,              -- ex.: quintoandar-895622910
  link        text not null,
  fonte       text,
  bairro      text,
  endereco    text default '',
  preco       numeric,
  m2          numeric,
  quartos     int,
  banheiros   int,
  suites      int,
  extras      text[] default '{}',          -- Sacada, Elevador, Piscina... (o que o anúncio informa)
  vagas       int,
  cond        numeric,
  iptu        numeric,
  estacao     text default '',
  distancia_m int,
  dist_fonte  text,                          -- anuncio | estimada | manual
  contato     text default '',
  encontrado  date default current_date,
  conferido   date,                          -- última vez que a busca viu o anúncio no ar
  fora_do_ar  boolean default false,         -- a busca só avisa; quem decide são vocês
  status      text default 'novo',
  notas       text default '',
  checklist   jsonb default '{}'::jsonb,
  obs         text default '',
  reportado   date,                          -- vocês reportaram como indisponível pela página
  removido    date,                          -- a busca tirou da lista depois do reporte (não apaga)
  motivo_remocao text,
  favoritos   text[] default '{}',           -- quem favoritou: Bárbara, Giovana
  atualizado  timestamptz default now()
);

-- Para quem já tinha criado a tabela antes desses campos existirem
alter table public.imoveis add column if not exists reportado date;
alter table public.imoveis add column if not exists removido date;
alter table public.imoveis add column if not exists motivo_remocao text;
alter table public.imoveis add column if not exists favoritos text[] default '{}';

create table if not exists public.config (
  id       text primary key,
  estacoes text[] not null
);

alter table public.imoveis enable row level security;
alter table public.config  enable row level security;

-- Quem tem o link da página (chave anon) pode ler tudo...
drop policy if exists "ler imoveis" on public.imoveis;
create policy "ler imoveis" on public.imoveis for select to anon, authenticated using (true);
drop policy if exists "ler config" on public.config;
create policy "ler config" on public.config for select to anon, authenticated using (true);

-- ...e mudar só os campos de vocês. Criar e apagar anúncio fica só com a chave de serviço (a busca).
drop policy if exists "editar imoveis" on public.imoveis;
create policy "editar imoveis" on public.imoveis for update to anon, authenticated using (true) with check (true);
drop policy if exists "editar config" on public.config;
create policy "editar config" on public.config for update to anon, authenticated using (true) with check (true);

revoke insert, update, delete on public.imoveis from anon, authenticated;
grant select on public.imoveis to anon, authenticated;
grant update (status, notas, checklist, endereco, estacao, distancia_m, dist_fonte, reportado, favoritos) on public.imoveis to anon, authenticated;

revoke insert, update, delete on public.config from anon, authenticated;
grant select on public.config to anon, authenticated;
grant update (estacoes) on public.config to anon, authenticated;

-- Atualiza a data de mudança sozinho
create or replace function public.tocar_atualizado() returns trigger language plpgsql as $$
begin new.atualizado = now(); return new; end $$;
drop trigger if exists imoveis_atualizado on public.imoveis;
create trigger imoveis_atualizado before update on public.imoveis
  for each row execute function public.tocar_atualizado();

-- Mudanças aparecem na hora na página das duas
do $$ begin
  alter publication supabase_realtime add table public.imoveis;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.config;
exception when duplicate_object then null; end $$;

insert into public.config (id, estacoes) values ('geral', array[
  'Tamanduateí','Vila Prudente',
  'Oratório','São Lucas','Camilo Haddad','Vila Tolstói','Vila União','Jardim Planalto','Sapopemba','Fazenda da Juta','São Mateus','Jardim Colonial',
  'Bresser-Mooca','Belém','Tatuapé','Carrão','Penha','Vila Matilde','Guilhermina-Esperança','Patriarca','Artur Alvim','Corinthians-Itaquera'
]) on conflict (id) do nothing;

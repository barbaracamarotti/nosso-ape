-- Atualização: banheiros, suítes e itens do imóvel (sacada, elevador, piscina...), para os filtros da página.
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez.
alter table public.imoveis add column if not exists banheiros int;
alter table public.imoveis add column if not exists suites int;
alter table public.imoveis add column if not exists extras text[] default '{}';

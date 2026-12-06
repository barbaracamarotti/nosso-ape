-- Atualização de dezembro de 2026: botão "Reportar: imóvel indisponível" e favoritos da Bárbara e da Giovana.
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez.
alter table public.imoveis add column if not exists reportado date;
alter table public.imoveis add column if not exists removido date;
alter table public.imoveis add column if not exists motivo_remocao text;
alter table public.imoveis add column if not exists favoritos text[] default '{}';
grant update (status, notas, checklist, endereco, estacao, distancia_m, dist_fonte, reportado, favoritos) on public.imoveis to anon, authenticated;

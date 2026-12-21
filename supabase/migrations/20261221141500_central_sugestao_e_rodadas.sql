-- Campos de sugestão de ação e rascunho de resposta, e log de rodadas de leitura.
alter table central.demandas
  add column sugestao_acao text,
  add column rascunho_resposta text;

create table central.rodadas (
  id bigint generated always as identity primary key,
  inicio timestamptz not null default now(),
  fim timestamptz,
  janela_de timestamptz,
  janela_ate timestamptz,
  tipo text not null default 'manual' check (tipo in ('manual','agendada','historico')),
  msgs_whatsapp integer,
  conversas_whatsapp integer,
  emails integer,
  cartoes_criados integer,
  cartoes_atualizados integer,
  observacoes text
);
alter table central.rodadas enable row level security;
create policy murilo_tudo on central.rodadas for all to authenticated using (central.eh_murilo()) with check (central.eh_murilo());
grant select, insert, update, delete on central.rodadas to authenticated, service_role;
notify pgrst, 'reload schema';

-- Schema da Central do Síndico: tabelas, histórico automático e regras de acesso.
create schema if not exists central;

-- Só o e-mail do Murilo passa pelas regras de acesso.
create or replace function central.eh_murilo() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'email') = 'murilo@sindicompany.com.br', false)
$$;

create table central.condominios (
  id text primary key,
  nome text not null,
  apelido text not null unique,
  cor text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table central.demandas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descricao text,
  condominio_id text references central.condominios(id),
  solicitante text,
  solicitante_tipo text check (solicitante_tipo in ('morador','conselho','administradora','fornecedor','equipe','sindicompany','outro')),
  categoria text check (categoria in ('seguranca','legal','financeiro','manutencao','convivencia','fornecedor','assembleia','administrativo','outro')),
  status text not null default 'triagem' check (status in ('triagem','a_fazer','em_andamento','aguardando','concluido')),
  prioridade text check (prioridade in ('P1','P2','P3','P4')),
  pontuacao integer,
  justificativa text,
  criada_em timestamptz,
  esperando_desde timestamptz,
  prazo date,
  sla_horas integer,
  proximo_passo text,
  proximo_quando date,
  proximo_como text check (proximo_como in ('whatsapp','ligacao','email','visita','delegar','reuniao','documento','acompanhar','outro')),
  delegado_para text,
  origens jsonb not null default '[]'::jsonb,
  chave_dedup text unique,
  motivo_alteracao text,
  concluida_em timestamptz,
  inserido_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index on central.demandas (status);
create index on central.demandas (condominio_id);

create table central.demanda_eventos (
  id bigint generated always as identity primary key,
  demanda_id uuid not null references central.demandas(id) on delete cascade,
  quando timestamptz not null default now(),
  autor text not null default 'claude' check (autor in ('murilo','claude','sistema')),
  tipo text not null check (tipo in ('criada','mensagem','status','prioridade','prazo','delegado','nota','correcao','origem')),
  de text,
  para text,
  texto text,
  motivo text,
  origem_link text
);
create index on central.demanda_eventos (demanda_id, quando);

create table central.criterios (
  id bigint generated always as identity primary key,
  regra text not null,
  escopo text,
  origem text not null default 'inicial' check (origem in ('inicial','aprendida','manual')),
  status text not null default 'ativo' check (status in ('proposto','ativo','inativo')),
  evento_id bigint references central.demanda_eventos(id) on delete set null,
  criado_em timestamptz not null default now()
);

-- Histórico automático: toda mudança de status, prioridade, prazo ou delegação vira um evento.
-- Quem altera pelo app (logado) aparece como "murilo"; o que eu gravo direto no banco aparece como "claude".
-- O campo motivo_alteracao serve só de "carona" para o porquê da mudança e é limpo depois.
create or replace function central.registrar_alteracoes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_autor text := case when auth.uid() is not null then 'murilo' else 'claude' end;
  v_motivo text := new.motivo_alteracao;
begin
  if tg_op = 'INSERT' then
    insert into central.demanda_eventos (demanda_id, autor, tipo, texto, motivo)
    values (new.id, v_autor, 'criada', new.titulo, v_motivo);
  else
    if new.status is distinct from old.status then
      insert into central.demanda_eventos (demanda_id, autor, tipo, de, para, motivo)
      values (new.id, v_autor, 'status', old.status, new.status, v_motivo);
      if new.status = 'concluido' and new.concluida_em is null then new.concluida_em := now(); end if;
      if new.status <> 'concluido' then new.concluida_em := null; end if;
    end if;
    if new.prioridade is distinct from old.prioridade then
      insert into central.demanda_eventos (demanda_id, autor, tipo, de, para, motivo)
      values (new.id, v_autor, 'prioridade', old.prioridade, new.prioridade, v_motivo);
    end if;
    if new.prazo is distinct from old.prazo then
      insert into central.demanda_eventos (demanda_id, autor, tipo, de, para, motivo)
      values (new.id, v_autor, 'prazo', old.prazo::text, new.prazo::text, v_motivo);
    end if;
    if new.delegado_para is distinct from old.delegado_para then
      insert into central.demanda_eventos (demanda_id, autor, tipo, de, para, motivo)
      values (new.id, v_autor, 'delegado', old.delegado_para, new.delegado_para, v_motivo);
    end if;
    new.atualizado_em := now();
  end if;
  new.motivo_alteracao := null;
  return new;
end $$;

create trigger demandas_registrar_ins after insert on central.demandas
  for each row execute function central.registrar_alteracoes();
create trigger demandas_registrar_upd before update on central.demandas
  for each row execute function central.registrar_alteracoes();

alter table central.condominios enable row level security;
alter table central.demandas enable row level security;
alter table central.demanda_eventos enable row level security;
alter table central.criterios enable row level security;

create policy murilo_tudo on central.condominios for all to authenticated using (central.eh_murilo()) with check (central.eh_murilo());
create policy murilo_tudo on central.demandas for all to authenticated using (central.eh_murilo()) with check (central.eh_murilo());
create policy murilo_tudo on central.demanda_eventos for all to authenticated using (central.eh_murilo()) with check (central.eh_murilo());
create policy murilo_tudo on central.criterios for all to authenticated using (central.eh_murilo()) with check (central.eh_murilo());

grant usage on schema central to authenticated, service_role;
grant select, insert, update, delete on all tables in schema central to authenticated, service_role;
grant usage, select on all sequences in schema central to authenticated, service_role;
grant execute on function central.eh_murilo() to authenticated;
revoke all on schema central from anon;

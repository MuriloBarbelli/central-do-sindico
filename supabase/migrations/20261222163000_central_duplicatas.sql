-- Duplicatas: campos de vínculo, função para juntar cartões e visão compacta das abertas.
alter table central.demandas
  add column duplicado_de uuid references central.demandas(id),
  add column possivel_duplicata_de uuid references central.demandas(id),
  add column unidade text;

create or replace function central.juntar_demandas(principal uuid, duplicada uuid, motivo text default null)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_titulo text;
begin
  if principal = duplicada then raise exception 'Escolha dois cartões diferentes'; end if;
  select titulo into v_titulo from central.demandas where id = duplicada;
  if v_titulo is null then raise exception 'Cartão duplicado não encontrado'; end if;
  update central.demanda_eventos set demanda_id = principal where demanda_id = duplicada;
  update central.demandas p set
    origens = p.origens || d.origens,
    claude_chat_id = coalesce(p.claude_chat_id, d.claude_chat_id),
    possivel_duplicata_de = case when p.possivel_duplicata_de = duplicada then null else p.possivel_duplicata_de end
  from central.demandas d where p.id = principal and d.id = duplicada;
  insert into central.demanda_eventos (demanda_id, autor, tipo, texto, motivo)
  values (principal, case when auth.uid() is not null then 'murilo' else 'claude' end, 'correcao',
          'Juntado com o cartão "' || v_titulo || '" (origens e histórico vieram para cá)', motivo);
  update central.demandas set status = 'concluido', duplicado_de = principal, possivel_duplicata_de = null,
    motivo_alteracao = coalesce(motivo, 'Duplicado: juntado em outro cartão')
  where id = duplicada;
end $$;
grant execute on function central.juntar_demandas(uuid, uuid, text) to authenticated;

create or replace view central.v_abertas_compacta with (security_invoker = true) as
select d.id, d.chave_dedup, d.tipo, d.status, d.prioridade, d.condominio_id, d.unidade, d.titulo, d.solicitante,
  (select array_agg(distinct o->>'conversa') filter (where o->>'conversa' is not null) from jsonb_array_elements(d.origens) o) conversas_whatsapp,
  (select array_agg(distinct o->>'conversation_id') filter (where o->>'conversation_id' is not null) from jsonb_array_elements(d.origens) o) fios_email,
  (select array_agg(distinct o->>'ref') from jsonb_array_elements(d.origens) o) refs,
  d.atualizado_em
from central.demandas d where d.status <> 'concluido';
grant select on central.v_abertas_compacta to authenticated;
notify pgrst, 'reload schema';

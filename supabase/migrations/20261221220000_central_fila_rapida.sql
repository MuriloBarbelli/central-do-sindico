-- Fila rápida: itens de menos de 2 minutos ficam fora do kanban, agrupados por tipo de ação.
alter table central.demandas
  add column tipo text not null default 'demanda' check (tipo in ('demanda','rapida')),
  add column acao_rapida text check (acao_rapida in ('autorizar_pagamento','dar_ciencia','aprovar','arquivar','confirmar','abrir_chamado','responder_curto','outro')),
  add column rascunho_link text;

alter table central.demanda_eventos drop constraint demanda_eventos_tipo_check;
alter table central.demanda_eventos add constraint demanda_eventos_tipo_check
  check (tipo in ('criada','mensagem','status','prioridade','prazo','delegado','nota','correcao','origem','tipo'));

-- Mudança entre demanda e item rápido também entra no histórico.
create or replace function central.registrar_tipo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo is distinct from old.tipo then
    insert into central.demanda_eventos (demanda_id, autor, tipo, de, para)
    values (new.id, case when auth.uid() is not null then 'murilo' else 'claude' end, 'tipo', old.tipo, new.tipo);
  end if;
  return new;
end $$;
create trigger demandas_registrar_tipo after update of tipo on central.demandas
  for each row execute function central.registrar_tipo();
notify pgrst, 'reload schema';

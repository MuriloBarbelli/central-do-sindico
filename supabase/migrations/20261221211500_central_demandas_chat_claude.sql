-- Chat do Claude ligado a cada demanda (o botão passa a continuar a conversa em vez de abrir uma nova).
alter table central.demandas add column claude_chat_id text;
notify pgrst, 'reload schema';

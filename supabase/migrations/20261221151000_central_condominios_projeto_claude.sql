-- Projeto do Claude de cada condomínio, usado pelo botão "Tratar com Claude".
alter table central.condominios add column claude_project_id text;
update central.condominios set claude_project_id = '019d3c2d-bb7b-704a-83b0-492997d65618' where id = 'geral';
notify pgrst, 'reload schema';

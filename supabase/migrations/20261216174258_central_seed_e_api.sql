-- Condomínios iniciais (nomes completos só onde eram conhecidos com certeza).
insert into central.condominios (id, nome, apelido, cor) values
 ('fit','Fit Casa Rio Bonito','Fit','#D85A30'),
 ('club-park','Club Park Butantã','Club Park','#1D9E75'),
 ('near','Near Granja Julieta','Near','#7F77DD'),
 ('nyc','NYC Berrini','NYC','#D4537E'),
 ('upper','Upper Itaim','Upper','#BA7517'),
 ('onze22','Onze22','Onze22','#378ADD'),
 ('grand-space','Grand Space','Grand Space','#639922'),
 ('padre-carvalho','Padre Carvalho','Padre Carvalho','#993C1D'),
 ('gardens','Gardens','Gardens','#0F6E56'),
 ('vibra','Vibra','Vibra','#534AB7'),
 ('next','Next','Next','#993556'),
 ('plano-rb','Plano RB','Plano RB','#185FA5'),
 ('geral','Geral (síndico, PJ, Sindicompany)','Geral','#878787');

-- Critérios de classificação v1.
insert into central.criterios (regra, escopo) values
 ('Gravidade, do maior para o menor peso: risco à vida ou segurança (gás, elevador, incêndio, estrutura, acesso) > risco legal ou multa (AVCB, prazos de convenção, notificações) > dinheiro (pagamentos, inadimplência, orçamentos) > patrimônio > conforto e convivência.','geral'),
 ('Prazo externo: quanto mais perto do vencimento, mais pontos. Prazo vencido vira P1 automaticamente.','geral'),
 ('SLA por categoria (horas até a primeira ação do síndico): segurança 4, legal 24, assembleia 24, financeiro 48, manutenção 48, convivência 48, administrativo 72, fornecedor 72, outro 72. Passou do SLA, soma pontos.','geral'),
 ('Exposição: reclamação repetida, várias pessoas cobrando o mesmo assunto, conselho envolvido ou tema de assembleia somam pontos.','geral'),
 ('Níveis: P1 crítico (resolver hoje), P2 alta (até 48h), P3 normal (nesta semana), P4 baixa (quando der ou só acompanhar).','geral'),
 ('Cobrança de fornecedor sobre pagamento que o Murilo já autorizou não precisa de resposta dele: P4, próximo passo "acompanhar" (quem paga é a administradora).','fornecedor');

-- Expõe o schema "central" na API do Supabase.
alter role authenticator set pgrst.db_schemas = 'public, graphql_public, central';
notify pgrst, 'reload config';
notify pgrst, 'reload schema';

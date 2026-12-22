# Rotina "Atualizar a Central"

Procedimento que a tarefa agendada segue a cada rodada. Também serve para rodadas pedidas no chat.
Responder sempre em português. Nunca inventar dados: o que não estiver nas mensagens ou e-mails fica vazio ou marcado "a confirmar".

## Quando roda

- Disparada pela tarefa "Leitura WhatsApp (4x por dia)" ao fim de cada rodada (com sucesso ou não).
- Reserva às 10h13: se não houve nenhuma rodada da Central nas últimas 4 horas, roda; se houve, encerra sem fazer nada.

## Onde estão as coisas

- Supabase, projeto `memoria-whatsapp` (id `ezkorwclnfpqahhiqybs`).
  - WhatsApp: `public.mensagens` (conversa, remetente, de_mim, enviado_em, coletado_em, texto, tipo) e `public.resolver`.
  - Central: schema `central` (`demandas`, `demanda_eventos`, `criterios`, `rodadas`, `condominios`, visão `v_abertas_compacta`, função `juntar_demandas`).
- Outlook: murilo@sindicompany.com.br (conector Microsoft 365). Caixa de entrada e pasta Enviados.
- Painel: https://murilobarbelli.github.io/central-do-sindico/

## Passo a passo de cada rodada

1. **Ponto de partida.** Ler a última linha de `central.rodadas` (`janela_ate`). A janela desta rodada vai de lá até agora.
   - WhatsApp: usar `coletado_em > janela_ate` (horário da coleta, não do envio). Assim nada se perde se a coleta atrasar.
   - E-mail: recebidos e enviados depois de `janela_ate`.
2. **Ler as regras.** `select * from central.criterios where status = 'ativo'`. Elas valem acima deste documento quando forem mais específicas.
3. **Ler as demandas abertas.** `select * from central.v_abertas_compacta`. É contra essa lista que tudo é comparado.
4. **Andamento (o que o Murilo já fez).** Para cada mensagem dele no WhatsApp (`de_mim = true`) e cada e-mail da pasta Enviados na janela:
   - achar o cartão a que se refere (regras de duplicidade abaixo);
   - registrar uma nota em `demanda_eventos` dizendo o que ele fez, com a fonte;
   - ajustar o status: respondeu e agora depende de outra pessoa → `aguardando`; resolveu → `concluido`; começou a tratar → `em_andamento`. Na dúvida, só a nota, sem mudar o status;
   - ao mudar status, prioridade ou prazo, preencher `motivo_alteracao`.
5. **Entradas novas.** Para cada mensagem de outra pessoa e cada e-mail recebido na janela:
   - e-mail automático sem ação (avisos repetidos, chamados concluídos, confirmação de pagamento já programado, newsletters) → ignorar;
   - pertence a um cartão aberto → nota "mensagem nova" no cartão e atualizar `esperando_desde`;
   - é coisa de menos de 2 minutos → cartão `tipo = 'rapida'` com `acao_rapida`; se couber resposta por e-mail, criar **rascunho** de resposta no Outlook (nunca enviar) e gravar o link em `rascunho_link`;
   - é demanda nova → cartão em `triagem` com: título, condomínio, unidade, solicitante, categoria, prioridade e pontuação pelos critérios, justificativa, `criada_em`, `esperando_desde`, prazo se houver, SLA, próximo passo (quando e como), sugestão de ação, rascunho de resposta quando fizer sentido e origens com os identificadores abaixo.
   - grupos operacionais (portaria, limpeza, ronda): só viram cartão quando relatam problema que precisa do síndico (equipamento parado, falha de segurança, reclamação). Rotina de posto e "ronda sem alteração" não vira nada.
6. **Avisos automáticos de vencimento** (Condomínio AI, Leankeep, EnterCondo): não viram P1 ou P2 sem conferir o documento de origem. Se não der para conferir, o cartão diz isso e fica no máximo P3.
7. **Registrar a rodada** em `central.rodadas` (inicio, fim, janela_de, janela_ate, tipo 'agendada', contagens, observações) e mandar notificação curta: cartões novos, atualizados, concluídos e P1 abertos. Se a coleta do WhatsApp estiver atrasada (última `coletado_em` com mais de 6 horas), dizer isso na primeira linha.

## Identificadores nas origens (obrigatório)

Cada item de `origens` leva:
- WhatsApp: `tipo: "whatsapp"`, `conversa` (nome exato da conversa em `public.mensagens`), `ref`, `data`, `resumo`.
- E-mail: `tipo: "email"`, `conversation_id` (identificador do fio no Outlook), `link` (webLink), `ref` (assunto), `data`, `resumo`.
- Manual: `tipo: "manual"`.

## Regras de duplicidade

A regra de ouro: **na dúvida, criar o cartão novo marcado como possível duplicata**. Esconder uma demanda dentro de outra é pior do que ter um cartão a mais para o Murilo juntar.

1. **Mesmo fio de e-mail** (`conversation_id` igual ao de um cartão aberto) → sempre o mesmo cartão.
2. **Mesma conversa de WhatsApp** com cartão aberto:
   - mesmo assunto → mesmo cartão;
   - assunto diferente (a moradora que reclamou do lixo agora fala da piscina) → cartão novo.
3. **Semelhança forte** → mesmo cartão. Conta como semelhança forte, sempre dentro do mesmo condomínio:
   - mesma unidade e mesmo assunto;
   - mesmo fornecedor e mesmo serviço;
   - mesmo equipamento ou local com o mesmo problema (quebra-gelo, portão de serviço, depósito de lixo);
   - várias pessoas reclamando do mesmo fato no mesmo período (ex.: lixo do CPB vindo de 8 números diferentes).
4. **Semelhança fraca ou dúvida** → cartão novo em `triagem` com `possivel_duplicata_de` apontando para o cartão parecido e a justificativa dizendo por quê. O Murilo decide no painel ("É o mesmo: juntar" ou "Não é o mesmo").
5. **Aprender com o Murilo.** Antes de decidir, olhar os eventos de tipo `correcao` recentes (junções e "não é o mesmo") e seguir o mesmo padrão. Quando um padrão se repetir, propor uma regra em `central.criterios` com `status = 'proposto'`.
6. Para juntar dois cartões, usar `select central.juntar_demandas(principal, duplicada, motivo)`. Nunca apagar cartões.

## Limites

- Nunca enviar e-mail nem escrever no WhatsApp. Só rascunhos no Outlook.
- Nunca apagar dados. Cartão errado vira `concluido` com nota explicando.
- Dados de moradores ficam no banco e no painel; não copiar para outros lugares.

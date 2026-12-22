import type { Condominio, Demanda } from '../types'
import { CATEGORIA_LABEL, COMO_LABEL, PRIORIDADE_INFO, STATUS_LABEL, formatarData, formatarEspera, horasEsperando } from './regras'

// Projeto "Síndico Profissional": usado quando o condomínio ainda não tem projeto próprio cadastrado.
export const PROJETO_PADRAO = '019d3c2d-bb7b-704a-83b0-492997d65618'

// O link de projeto do Claude termina com o id (UUID). Aceita o link inteiro ou só o id.
export function extrairIdProjeto(texto: string): string | null {
  const m = texto.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
  return m ? m[0].toLowerCase() : null
}

/** Código único que vai no prompt para o Claude achar a conversa pela busca de chats. */
export const codigoCentral = (d: Demanda) => `#CENTRAL-${d.id.slice(0, 8)}`

const corta = (t: string | null | undefined, n: number) => (!t ? '' : t.length > n ? t.slice(0, n) + '…' : t)

/** Monta o prompt que abre a conversa sobre a demanda. */
export function montarPrompt(d: Demanda, c?: Condominio, comoSeguir = ''): string {
  const linhas: string[] = []
  linhas.push('Quero tratar esta demanda da Central do Síndico com você.')
  linhas.push('')
  linhas.push(`DEMANDA: ${d.titulo}`)
  linhas.push(`Condomínio: ${c?.nome ?? 'não identificado'}`)
  linhas.push(
    `Prioridade: ${d.prioridade ?? 'sem'}${d.prioridade ? ` (${PRIORIDADE_INFO[d.prioridade].quando})` : ''} · Status: ${STATUS_LABEL[d.status]}` +
      (d.categoria ? ` · ${CATEGORIA_LABEL[d.categoria] ?? d.categoria}` : ''),
  )
  if (d.solicitante) linhas.push(`Solicitante: ${d.solicitante}`)
  if (d.criada_em) linhas.push(`Criada em: ${formatarData(d.criada_em, true)} · esperando há ${formatarEspera(horasEsperando(d))}`)
  if (d.prazo) linhas.push(`Prazo: ${formatarData(d.prazo)}`)
  if (d.delegado_para) linhas.push(`Delegado para: ${d.delegado_para}`)
  linhas.push('')
  if (d.descricao) linhas.push(`Resumo: ${corta(d.descricao, 900)}`)
  if (d.justificativa) linhas.push(`Por que está na Central: ${d.justificativa}`)
  if (d.sugestao_acao) linhas.push(`Sugestão inicial da Central: ${corta(d.sugestao_acao, 700)}`)
  if (d.origens?.length) {
    linhas.push('')
    linhas.push('Origens:')
    d.origens.slice(0, 6).forEach((o) => {
      const tipo = o.tipo === 'email' ? 'E-mail' : o.tipo === 'whatsapp' ? 'WhatsApp' : o.tipo
      linhas.push(`- ${tipo}${o.ref ? ` · ${o.ref}` : ''}${o.data ? ` · ${formatarData(o.data, true)}` : ''}${o.resumo ? `: "${corta(o.resumo, 200)}"` : ''}`)
    })
  }
  linhas.push('')
  linhas.push(
    `Para começar: ${
      d.proximo_passo
        ? `minha ideia inicial é "${d.proximo_passo}"${d.proximo_como ? ` (${COMO_LABEL[d.proximo_como] ?? d.proximo_como})` : ''}.`
        : 'ainda não tenho um próximo passo definido.'
    } Antes de propor a solução, consulte o histórico do WhatsApp e os e-mails ligados a esta demanda e me diga se falta alguma informação. Depois me ajude a decidir o encaminhamento e a escrever as respostas.`,
  )
  linhas.push('')
  linhas.push(
    `Quando decidirmos algo, atualize o cartão na Central (Supabase, projeto memoria-whatsapp, tabela central.demandas, id ${d.id}) e registre uma nota em central.demanda_eventos. Mudanças de status, prioridade ou prazo: preencha motivo_alteracao.`,
  )
  linhas.push('')
  linhas.push(
    `Código desta demanda: ${codigoCentral(d)}. Vincule esta conversa ao cartão, mas não na primeira resposta (a conversa ainda não aparece na busca de chats). Toda vez que for atualizar o cartão, se central.demandas.claude_chat_id ainda estiver vazio para o id acima, procure nos chats pelo código ${codigoCentral(d)}, confirme que é esta conversa e grave só o id do chat (o código no fim do link claude.ai/chat/...). Se não encontrar, siga normalmente e tente de novo na próxima atualização. Nunca grave um chat de que não tenha certeza.`,
  )
  linhas.push('')
  // Última linha de propósito: o cursor fica aqui para o Murilo escrever como quer seguir.
  linhas.push(`COMO QUERO SEGUIR: ${comoSeguir.trim()}`)
  return linhas.join('\n')
}

/** Abre o projeto no app desktop (documentado). O app não aceita prompt nesse link: ele vai pela área de transferência. */
export function linkProjetoApp(projetoId: string): string {
  return `claude://claude.ai/project/${projetoId}`
}

/** Link para continuar um chat que já existe. */
export function linkChat(chatId: string, app = false): string {
  return app ? `claude://claude.ai/chat/${chatId}` : `https://claude.ai/chat/${chatId}`
}

/**
 * Link que abre um chat novo dentro do projeto do condomínio, com o prompt preenchido.
 * app=true usa claude://, que abre o app desktop do Claude (documentado para "q").
 * app=false usa https://claude.ai, que abre no navegador (ou no app, no celular).
 * "project" abre o chat dentro do projeto: funciona na web, mas não é documentado e pode mudar.
 */
export function linkClaude(prompt: string, projetoId: string, app = false): string {
  const base = app ? 'claude://claude.ai/new' : 'https://claude.ai/new'
  return `${base}?project=${encodeURIComponent(projetoId)}&q=${encodeURIComponent(prompt)}`
}

/** Celular não tem o app desktop, então lá o link do navegador é o certo. */
export const ehCelular = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

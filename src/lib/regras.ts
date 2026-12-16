import type { Demanda, Prioridade, Status } from '../types'

export const COLUNAS: { id: Status; titulo: string; dica: string }[] = [
  { id: 'triagem', titulo: 'Triagem', dica: 'Novas, a confirmar' },
  { id: 'a_fazer', titulo: 'A fazer', dica: 'Confirmadas' },
  { id: 'em_andamento', titulo: 'Em andamento', dica: 'Você está tocando' },
  { id: 'aguardando', titulo: 'Aguardando terceiros', dica: 'Bola com outra pessoa' },
  { id: 'concluido', titulo: 'Concluído', dica: 'Últimos 7 dias' },
]

export const STATUS_LABEL: Record<Status, string> = Object.fromEntries(
  COLUNAS.map((c) => [c.id, c.titulo]),
) as Record<Status, string>

export const PRIORIDADE_INFO: Record<Prioridade, { label: string; quando: string; cls: string; barra: string }> = {
  P1: { label: 'P1', quando: 'Resolver hoje', cls: 'bg-red-100 text-red-800', barra: 'bg-red-500' },
  P2: { label: 'P2', quando: 'Até 48h', cls: 'bg-amber-100 text-amber-800', barra: 'bg-amber-500' },
  P3: { label: 'P3', quando: 'Nesta semana', cls: 'bg-sky-100 text-sky-800', barra: 'bg-sky-500' },
  P4: { label: 'P4', quando: 'Quando der', cls: 'bg-neutral-200 text-neutral-700', barra: 'bg-neutral-400' },
}

export const COMO_LABEL: Record<string, string> = {
  whatsapp: 'Responder no WhatsApp',
  ligacao: 'Ligar',
  email: 'E-mail',
  visita: 'Visita',
  delegar: 'Delegar',
  reuniao: 'Reunião',
  documento: 'Preparar documento',
  acompanhar: 'Só acompanhar',
  outro: 'Outro',
}

export const CATEGORIA_LABEL: Record<string, string> = {
  seguranca: 'Segurança',
  legal: 'Legal',
  financeiro: 'Financeiro',
  manutencao: 'Manutenção',
  convivencia: 'Convivência',
  fornecedor: 'Fornecedor',
  assembleia: 'Assembleia',
  administrativo: 'Administrativo',
  outro: 'Outro',
}

const ORDEM_PRIORIDADE: Record<string, number> = { P1: 0, P2: 1, P3: 2, P4: 3 }

/** Horas desde que a demanda está esperando por você. */
export function horasEsperando(d: Demanda, agora = Date.now()): number | null {
  const base = d.esperando_desde ?? d.criada_em
  if (!base) return null
  return (agora - new Date(base).getTime()) / 36e5
}

/** Quanto do SLA já foi consumido (1 = estourou). */
export function consumoSla(d: Demanda): number | null {
  const h = horasEsperando(d)
  if (h === null || !d.sla_horas) return null
  return h / d.sla_horas
}

/** Dias até o prazo (negativo = vencido). */
export function diasAtePrazo(d: Demanda): number | null {
  if (!d.prazo) return null
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const prazo = new Date(d.prazo + 'T00:00:00')
  return Math.round((prazo.getTime() - hoje.getTime()) / 864e5)
}

export function formatarEspera(h: number | null): string {
  if (h === null) return 'sem data'
  if (h < 1) return 'menos de 1h'
  if (h < 24) return `${Math.floor(h)}h`
  return `${Math.floor(h / 24)}d`
}

export function formatarPrazo(dias: number | null): string | null {
  if (dias === null) return null
  if (dias < 0) return `vencido há ${-dias}d`
  if (dias === 0) return 'vence hoje'
  if (dias === 1) return 'vence amanhã'
  return `prazo em ${dias}d`
}

export function formatarData(iso: string | null, comHora = false): string {
  if (!iso) return ''
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso)
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    ...(comHora ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

/** Ordem dentro da coluna: prioridade, depois pontuação, depois quem espera há mais tempo. */
export function ordenar(a: Demanda, b: Demanda): number {
  const pa = ORDEM_PRIORIDADE[a.prioridade ?? 'P4'] ?? 9
  const pb = ORDEM_PRIORIDADE[b.prioridade ?? 'P4'] ?? 9
  if (pa !== pb) return pa - pb
  const sa = a.pontuacao ?? 0
  const sb = b.pontuacao ?? 0
  if (sa !== sb) return sb - sa
  return (horasEsperando(b) ?? 0) - (horasEsperando(a) ?? 0)
}

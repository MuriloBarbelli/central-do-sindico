export type Status = 'triagem' | 'a_fazer' | 'em_andamento' | 'aguardando' | 'concluido'
export type Prioridade = 'P1' | 'P2' | 'P3' | 'P4'

export interface Condominio {
  id: string
  nome: string
  apelido: string
  cor: string | null
  ativo: boolean
  claude_project_id: string | null
}

export interface Origem {
  tipo: 'email' | 'whatsapp' | 'chat' | 'manual' | string
  ref?: string
  link?: string
  data?: string
  resumo?: string
}

export interface Demanda {
  id: string
  titulo: string
  descricao: string | null
  condominio_id: string | null
  solicitante: string | null
  solicitante_tipo: string | null
  categoria: string | null
  status: Status
  prioridade: Prioridade | null
  pontuacao: number | null
  justificativa: string | null
  criada_em: string | null
  esperando_desde: string | null
  prazo: string | null
  sla_horas: number | null
  proximo_passo: string | null
  proximo_quando: string | null
  proximo_como: string | null
  delegado_para: string | null
  sugestao_acao: string | null
  rascunho_resposta: string | null
  claude_chat_id: string | null
  duplicado_de: string | null
  possivel_duplicata_de: string | null
  unidade: string | null
  tipo: 'demanda' | 'rapida'
  acao_rapida: string | null
  rascunho_link: string | null
  origens: Origem[]
  concluida_em: string | null
  inserido_em: string
  atualizado_em: string
}

export interface Evento {
  id: number
  demanda_id: string
  quando: string
  autor: 'murilo' | 'claude' | 'sistema'
  tipo: string
  de: string | null
  para: string | null
  texto: string | null
  motivo: string | null
  origem_link: string | null
}

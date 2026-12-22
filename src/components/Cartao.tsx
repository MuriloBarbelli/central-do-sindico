import { useDraggable } from '@dnd-kit/core'
import {
  COMO_LABEL,
  PRIORIDADE_INFO,
  consumoSla,
  diasAtePrazo,
  formatarData,
  formatarEspera,
  formatarPrazo,
  horasEsperando,
} from '../lib/regras'
import type { Condominio, Demanda } from '../types'

const ICONE_ORIGEM: Record<string, string> = { whatsapp: 'WhatsApp', email: 'E-mail', chat: 'Chat', manual: 'Manual' }

export default function Cartao({
  demanda: d,
  condominio,
  onAbrir,
}: {
  demanda: Demanda
  condominio?: Condominio
  onAbrir: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: d.id })
  const estilo = transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined

  const p = d.prioridade ? PRIORIDADE_INFO[d.prioridade] : null
  const sla = consumoSla(d)
  const prazo = formatarPrazo(diasAtePrazo(d))
  const origem = d.origens?.[0]?.tipo
  const concluida = d.status === 'concluido'

  return (
    <div
      ref={setNodeRef}
      style={estilo}
      {...listeners}
      {...attributes}
      onClick={onAbrir}
      className={`bg-white border border-neutral-200 rounded-lg p-3 text-sm cursor-pointer hover:border-neutral-400 select-none ${
        isDragging ? 'opacity-70 shadow-lg relative z-10' : ''
      } ${concluida ? 'opacity-60' : ''}`}
    >
      <div className="flex items-center gap-2 text-xs">
        {p && <span className={`px-1.5 py-0.5 rounded font-medium ${p.cls}`}>{p.label}</span>}
        {condominio && (
          <span className="flex items-center gap-1 text-neutral-600">
            <span className="w-2 h-2 rounded-full" style={{ background: condominio.cor ?? '#999' }} />
            {condominio.apelido}
          </span>
        )}
        <span className="ml-auto flex gap-1.5 text-neutral-400">
          {d.claude_chat_id && <span className="text-[#c96442]" title="Tem conversa no Claude">Chat</span>}
          {origem && <span>{ICONE_ORIGEM[origem] ?? origem}</span>}
        </span>
      </div>

      <div className="mt-1.5 leading-snug">{d.titulo}</div>

      <div className="mt-1 text-xs text-neutral-500 flex flex-wrap gap-x-2">
        {!concluida && <span>esperando {formatarEspera(horasEsperando(d))}</span>}
        {d.sla_horas && !concluida && <span>· SLA {d.sla_horas}h</span>}
        {prazo && !concluida && <span className={prazo.startsWith('vencido') ? 'text-red-700' : ''}>· {prazo}</span>}
        {concluida && d.concluida_em && <span>concluída em {formatarData(d.concluida_em)}</span>}
      </div>

      {sla !== null && !concluida && (
        <div className="mt-2 h-1 rounded bg-neutral-100 overflow-hidden">
          <div
            className={`h-full ${sla >= 1 ? 'bg-red-500' : p?.barra ?? 'bg-neutral-400'}`}
            style={{ width: `${Math.min(100, Math.round(sla * 100))}%` }}
          />
        </div>
      )}

      {d.possivel_duplicata_de && (
        <div className="mt-2 text-xs bg-violet-50 text-violet-800 rounded px-2 py-1">Possível duplicata: abra para decidir</div>
      )}

      {d.delegado_para && (
        <div className="mt-2 text-xs bg-violet-50 text-violet-800 rounded px-2 py-1">Delegado para: {d.delegado_para}</div>
      )}

      {(d.proximo_passo || d.proximo_como) && !concluida && (
        <div className="mt-2 text-xs text-neutral-700">
          {d.proximo_quando && <span className="font-medium">{formatarData(d.proximo_quando)} · </span>}
          {d.proximo_passo ?? COMO_LABEL[d.proximo_como ?? ''] ?? ''}
        </div>
      )}
    </div>
  )
}

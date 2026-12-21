import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatarEspera, formatarPrazo, diasAtePrazo, horasEsperando } from '../lib/regras'
import type { Condominio, Demanda } from '../types'

// Itens de menos de 2 minutos: autorizar, dar ciência, aprovar, arquivar...
// Ficam fora do kanban numa lista agrupada por ação, para resolver vários de uma vez.
export const ACOES: { id: string; titulo: string }[] = [
  { id: 'autorizar_pagamento', titulo: 'Autorizar pagamento' },
  { id: 'aprovar', titulo: 'Aprovar' },
  { id: 'dar_ciencia', titulo: 'Dar ciência' },
  { id: 'confirmar', titulo: 'Confirmar recebimento' },
  { id: 'responder_curto', titulo: 'Responder rápido' },
  { id: 'abrir_chamado', titulo: 'Abrir e conferir' },
  { id: 'arquivar', titulo: 'Arquivar' },
  { id: 'outro', titulo: 'Outros' },
]

export default function FilaRapida({
  itens,
  porId,
  onAbrir,
  onMudou,
}: {
  itens: Demanda[]
  porId: Record<string, Condominio>
  onAbrir: (id: string) => void
  onMudou: () => void
}) {
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [erro, setErro] = useState<string | null>(null)
  const pendentes = itens.filter((d) => d.status !== 'concluido')

  const alternar = (id: string) =>
    setSel((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  async function concluir(ids: string[]) {
    if (!ids.length) return
    const { error } = await supabase.from('demandas').update({ status: 'concluido' }).in('id', ids)
    if (error) return setErro(error.message)
    setSel(new Set())
    onMudou()
  }

  async function virarDemanda(id: string) {
    const { error } = await supabase
      .from('demandas')
      .update({ tipo: 'demanda', status: 'triagem', motivo_alteracao: 'Era maior do que parecia: saiu da fila rápida' })
      .eq('id', id)
    if (error) return setErro(error.message)
    onMudou()
  }

  if (!pendentes.length) {
    return (
      <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center">
        <div className="font-medium">Fila rápida zerada</div>
        <p className="text-sm text-neutral-500">Nada de autorizar, dar ciência ou arquivar por aqui.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-sm">
        <span className="text-neutral-500">{pendentes.length} itens rápidos</span>
        <button
          onClick={() => setSel(sel.size === pendentes.length ? new Set() : new Set(pendentes.map((d) => d.id)))}
          className="underline text-neutral-600 hover:text-neutral-900"
        >
          {sel.size === pendentes.length ? 'Desmarcar todos' : 'Selecionar todos'}
        </button>
        {sel.size > 0 && (
          <button onClick={() => concluir([...sel])} className="ml-auto bg-neutral-900 text-white rounded-lg px-3 py-1.5 hover:bg-neutral-700">
            Marcar {sel.size} como feitos
          </button>
        )}
      </div>
      {erro && <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg px-3 py-2">{erro}</div>}

      {ACOES.map((a) => {
        const grupo = pendentes.filter((d) => (d.acao_rapida ?? 'outro') === a.id)
        if (!grupo.length) return null
        return (
          <section key={a.id} className="bg-white border border-neutral-200 rounded-xl">
            <div className="px-4 py-2 border-b border-neutral-100 text-sm font-medium">
              {a.titulo} <span className="text-neutral-400 font-normal">{grupo.length}</span>
            </div>
            <ul>
              {grupo.map((d) => {
                const c = porId[d.condominio_id ?? '']
                const prazo = formatarPrazo(diasAtePrazo(d))
                const email = d.origens?.find((o) => o.link)?.link
                return (
                  <li key={d.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-neutral-100 last:border-0 text-sm">
                    <input type="checkbox" checked={sel.has(d.id)} onChange={() => alternar(d.id)} className="w-4 h-4" />
                    <span className="flex items-center gap-1 text-xs text-neutral-600 w-24 shrink-0">
                      <span className="w-2 h-2 rounded-full" style={{ background: c?.cor ?? '#999' }} />
                      {c?.apelido ?? '—'}
                    </span>
                    <button onClick={() => onAbrir(d.id)} className="text-left flex-1 min-w-0 hover:underline truncate" title={d.titulo}>
                      {d.titulo}
                    </button>
                    <span className="text-xs text-neutral-500 shrink-0 hidden md:inline">
                      {formatarEspera(horasEsperando(d))}
                      {prazo ? ` · ${prazo}` : ''}
                    </span>
                    <span className="flex gap-2 shrink-0 text-xs">
                      {d.rascunho_link && (
                        <a href={d.rascunho_link} target="_blank" rel="noreferrer" className="text-[#c96442] hover:underline">Rascunho</a>
                      )}
                      {email && (
                        <a href={email} target="_blank" rel="noreferrer" className="text-sky-700 hover:underline">E-mail</a>
                      )}
                      <button onClick={() => virarDemanda(d.id)} className="text-neutral-500 hover:text-neutral-900" title="Era maior do que parecia">
                        Virar demanda
                      </button>
                      <button onClick={() => concluir([d.id])} className="text-green-700 hover:underline">Feito</button>
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

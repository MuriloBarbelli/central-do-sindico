import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Condominio, Demanda } from '../types'

// Junta este cartão em outro: origens e histórico vão para o cartão escolhido e este fecha como duplicado.
// Também mostra o aviso de "possível duplicata" que a rotina marca quando fica em dúvida.
export default function Juntar({
  demanda,
  condominios,
  onJuntado,
}: {
  demanda: Demanda
  condominios: Condominio[]
  onJuntado: () => void
}) {
  const [abrir, setAbrir] = useState(false)
  const [opcoes, setOpcoes] = useState<Demanda[]>([])
  const [busca, setBusca] = useState('')
  const [alvo, setAlvo] = useState<string>('')
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [suspeito, setSuspeito] = useState<Demanda | null>(null)

  useEffect(() => {
    if (!demanda.possivel_duplicata_de) return setSuspeito(null)
    supabase
      .from('demandas')
      .select('*')
      .eq('id', demanda.possivel_duplicata_de)
      .single()
      .then(({ data }) => setSuspeito((data as Demanda) ?? null))
  }, [demanda.possivel_duplicata_de])

  useEffect(() => {
    if (!abrir) return
    supabase
      .from('demandas')
      .select('*')
      .neq('status', 'concluido')
      .neq('id', demanda.id)
      .then(({ data }) => setOpcoes((data ?? []) as Demanda[]))
  }, [abrir, demanda.id])

  const nome = (id: string | null) => condominios.find((c) => c.id === id)?.apelido ?? '—'
  // Mesmo condomínio aparece primeiro.
  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase()
    return opcoes
      .filter((o) => !t || o.titulo.toLowerCase().includes(t) || (o.solicitante ?? '').toLowerCase().includes(t))
      .sort((a, b) => Number(b.condominio_id === demanda.condominio_id) - Number(a.condominio_id === demanda.condominio_id))
  }, [opcoes, busca, demanda.condominio_id])

  async function juntar(principal: string) {
    setErro(null)
    const { error } = await supabase.rpc('juntar_demandas', {
      principal,
      duplicada: demanda.id,
      motivo: motivo.trim() || null,
    })
    if (error) return setErro(error.message)
    onJuntado()
  }

  async function naoEDuplicata() {
    const { error } = await supabase.from('demandas').update({ possivel_duplicata_de: null }).eq('id', demanda.id)
    if (error) return setErro(error.message)
    await supabase.from('demanda_eventos').insert({
      demanda_id: demanda.id,
      autor: 'murilo',
      tipo: 'correcao',
      texto: `Não é duplicata de "${suspeito?.titulo ?? ''}"`,
    })
    setSuspeito(null)
  }

  return (
    <div className="space-y-2">
      {suspeito && (
        <div className="bg-violet-50 border border-violet-200 rounded-lg p-3 text-sm">
          <div className="text-xs font-medium text-violet-900 mb-1">Possível duplicata</div>
          <div className="text-violet-950">
            Pode ser o mesmo assunto de: <b className="font-medium">{suspeito.titulo}</b> ({nome(suspeito.condominio_id)})
          </div>
          <div className="flex gap-3 mt-2 text-xs">
            <button onClick={() => juntar(suspeito.id)} className="bg-violet-700 text-white rounded px-2 py-1 hover:bg-violet-800">
              É o mesmo: juntar
            </button>
            <button onClick={naoEDuplicata} className="underline text-violet-900">Não é o mesmo</button>
          </div>
        </div>
      )}

      {demanda.status !== 'concluido' && (
        <button onClick={() => setAbrir(!abrir)} className="text-xs text-neutral-500 underline hover:text-neutral-900">
          Juntar com outro cartão…
        </button>
      )}

      {abrir && (
        <div className="border border-neutral-200 rounded-lg p-3 space-y-2">
          <p className="text-xs text-neutral-500">
            Escolha o cartão principal. As origens e o histórico deste vão para lá, e este fecha como duplicado.
          </p>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar cartão" className="campo" />
          <select value={alvo} onChange={(e) => setAlvo(e.target.value)} className="campo" size={6}>
            {lista.map((o) => (
              <option key={o.id} value={o.id}>
                [{nome(o.condominio_id)}] {o.titulo}
              </option>
            ))}
          </select>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por que é o mesmo assunto? (opcional, ensina a rotina)" className="campo" />
          <button
            onClick={() => alvo && juntar(alvo)}
            className="text-sm bg-neutral-900 text-white rounded-lg px-3 py-1.5 hover:bg-neutral-700"
          >
            Juntar neste cartão
          </button>
        </div>
      )}
      {erro && <p className="text-xs text-red-700">{erro}</p>}
    </div>
  )
}

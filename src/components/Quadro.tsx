import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  DndContext,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { supabase } from '../lib/supabase'
import { COLUNAS, consumoSla, diasAtePrazo, ordenar } from '../lib/regras'
import type { Condominio, Demanda, Status } from '../types'
import Cartao from './Cartao'
import Detalhe from './Detalhe'
import Projetos from './Projetos'
import FilaRapida from './FilaRapida'
import NovaDemanda from './NovaDemanda'
import QuadroCelular from './QuadroCelular'
import { useCelular } from '../lib/useCelular'

export type Modo = 'geral' | 'whatsapp' | 'email'
export const MODOS: { id: Modo; titulo: string }[] = [
  { id: 'geral', titulo: 'Geral' },
  { id: 'whatsapp', titulo: 'WhatsApp' },
  { id: 'email', titulo: 'E-mail' },
]

export type Foco = 'p1' | 'hoje' | 'sla' | 'prazo' | 'aguardando'
const hojeISO = () => new Date().toLocaleDateString('sv-SE') // AAAA-MM-DD no fuso do navegador
const FOCOS: { id: Foco; label: string; destaque?: boolean; teste: (d: Demanda) => boolean }[] = [
  { id: 'p1', label: 'Críticas (P1)', destaque: true, teste: (d) => d.status !== 'concluido' && d.prioridade === 'P1' },
  {
    // Para hoje: P1, prazo vencido ou de hoje, ou próximo passo marcado para hoje ou antes.
    id: 'hoje',
    label: 'Para hoje',
    teste: (d) =>
      d.status !== 'concluido' &&
      (d.prioridade === 'P1' || (d.prazo !== null && d.prazo <= hojeISO()) || (d.proximo_quando !== null && d.proximo_quando <= hojeISO())),
  },
  { id: 'sla', label: 'SLA estourado', teste: (d) => d.status !== 'concluido' && (consumoSla(d) ?? 0) >= 1 },
  {
    id: 'prazo',
    label: 'Prazo em 7 dias',
    teste: (d) => {
      const dias = diasAtePrazo(d)
      return d.status !== 'concluido' && dias !== null && dias <= 7
    },
  },
  { id: 'aguardando', label: 'Aguardando terceiros', teste: (d) => d.status === 'aguardando' },
]

/** A demanda veio (também) por esse canal? Se veio pelos dois, aparece nos dois modos. */
const temOrigem = (d: Demanda, canal: 'whatsapp' | 'email') => (d.origens ?? []).some((o) => o.tipo === canal)

export default function Quadro({ email }: { email: string }) {
  const [demandas, setDemandas] = useState<Demanda[]>([])
  const [condominios, setCondominios] = useState<Condominio[]>([])
  const [filtro, setFiltro] = useState<string>('todos')
  // Modo de trabalho: Geral mostra tudo; WhatsApp e E-mail mostram só demandas com origem naquele canal.
  // Fica salvo no navegador para abrir no mesmo modo da última vez.
  const [modo, setModoEstado] = useState<Modo>(() => {
    try {
      const salvo = localStorage.getItem('central:modo')
      return salvo === 'whatsapp' || salvo === 'email' ? salvo : 'geral'
    } catch {
      return 'geral'
    }
  })
  const setModo = (m: Modo) => {
    setModoEstado(m)
    try {
      localStorage.setItem('central:modo', m)
    } catch {
      /* navegador sem armazenamento: só não lembra o modo */
    }
  }
  const [busca, setBusca] = useState('')
  const [aberta, setAberta] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [verProjetos, setVerProjetos] = useState(false)
  const [verNova, setVerNova] = useState(false)
  const [foco, setFoco] = useState<Foco | null>(null)
  const [vista, setVista] = useState<'quadro' | 'fila'>('quadro')
  const celular = useCelular()

  const carregar = useCallback(async () => {
    setErro(null)
    const seteDias = new Date(Date.now() - 7 * 864e5).toISOString()
    const [c, d] = await Promise.all([
      supabase.from('condominios').select('*').eq('ativo', true).order('apelido'),
      supabase
        .from('demandas')
        .select('*')
        .or(`status.neq.concluido,concluida_em.gte.${seteDias}`),
    ])
    if (c.error || d.error) {
      setErro((c.error ?? d.error)?.message ?? 'Erro ao carregar')
    } else {
      setCondominios(c.data as Condominio[])
      setDemandas(d.data as Demanda[])
    }
    setCarregando(false)
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  const porId = useMemo(() => Object.fromEntries(condominios.map((c) => [c.id, c])), [condominios])

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return demandas.filter((d) => {
      if (filtro !== 'todos' && d.condominio_id !== filtro) return false
      if (modo !== 'geral' && !temOrigem(d, modo)) return false
      if (!termo) return true
      return [d.titulo, d.descricao, d.solicitante, d.delegado_para]
        .filter(Boolean)
        .some((t) => t!.toLowerCase().includes(termo))
    })
  }, [demandas, filtro, busca, modo])

  // Itens rápidos ficam fora do kanban e dos indicadores: vão para a aba Fila rápida.
  const visDemandas = visiveis.filter((d) => d.tipo !== 'rapida')
  const visRapidas = visiveis.filter((d) => d.tipo === 'rapida')
  const rapidasPendentes = visRapidas.filter((d) => d.status !== 'concluido').length
  const abertas = visDemandas.filter((d) => d.status !== 'concluido')
  const indicadores = FOCOS.map((f) => ({ ...f, valor: abertas.filter(f.teste).length }))
  // O foco (clique num indicador) filtra o quadro; o número dos indicadores não muda com ele.
  const focoAtual = FOCOS.find((f) => f.id === foco)
  const noQuadro = focoAtual ? visDemandas.filter(focoAtual.teste) : visDemandas

  const abertasTodas = demandas.filter((d) => d.status !== 'concluido' && d.tipo !== 'rapida')
  const porModo: Record<Modo, number> = {
    geral: abertasTodas.length,
    whatsapp: abertasTodas.filter((d) => temOrigem(d, 'whatsapp')).length,
    email: abertasTodas.filter((d) => temOrigem(d, 'email')).length,
  }

  // Condomínios que têm demanda aparecem primeiro nos filtros.
  const contagem = useMemo(() => {
    const m: Record<string, number> = {}
    demandas.filter((d) => d.status !== 'concluido').forEach((d) => {
      if (d.condominio_id) m[d.condominio_id] = (m[d.condominio_id] ?? 0) + 1
    })
    return m
  }, [demandas])
  const chips = [...condominios].sort((a, b) => (contagem[b.id] ?? 0) - (contagem[a.id] ?? 0))

  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  async function mudarStatus(id: string, destino: Status) {
    const atual = demandas.find((d) => d.id === id)
    if (!atual || atual.status === destino) return
    setDemandas((lista) => lista.map((d) => (d.id === id ? { ...d, status: destino } : d)))
    const { error } = await supabase.from('demandas').update({ status: destino }).eq('id', id)
    if (error) {
      setErro('Não consegui mover o cartão: ' + error.message)
      carregar()
    }
  }

  function mover(e: DragEndEvent) {
    const destino = e.over?.id as Status | undefined
    if (destino) mudarStatus(String(e.active.id), destino)
  }

  const modais = (
    <>
      {verNova && (
        <NovaDemanda
          condominios={condominios}
          onFechar={() => setVerNova(false)}
          onCriada={(id) => {
            setVerNova(false)
            carregar()
            setAberta(id)
          }}
        />
      )}

      {verProjetos && (
        <Projetos
          condominios={condominios}
          onFechar={() => setVerProjetos(false)}
          onSalvo={(c) => setCondominios((lista) => lista.map((x) => (x.id === c.id ? c : x)))}
        />
      )}

      {aberta && (
        <Detalhe
          demandaId={aberta}
          condominios={condominios}
          onFechar={() => setAberta(null)}
          onSalvo={(d) => setDemandas((lista) => lista.map((x) => (x.id === d.id ? d : x)))}
          onMudou={carregar}
        />
      )}
    </>
  )

  // No celular: lista por prioridade ou uma coluna por vez, barra de baixo e filtros num painel.
  if (celular) {
    return (
      <>
        <QuadroCelular
          demandas={noQuadro}
          rapidas={visRapidas}
          rapidasPendentes={rapidasPendentes}
          porId={porId}
          condominios={chips}
          contagem={contagem}
          indicadores={indicadores}
          foco={foco}
          setFoco={setFoco}
          modo={modo}
          setModo={setModo}
          porModo={porModo}
          filtro={filtro}
          setFiltro={setFiltro}
          busca={busca}
          setBusca={setBusca}
          erro={erro}
          carregando={carregando}
          onAbrir={(id) => setAberta(id)}
          onNova={() => setVerNova(true)}
          onMover={mudarStatus}
          onAtualizar={carregar}
          onSair={() => supabase.auth.signOut()}
        />
        {modais}
      </>
    )
  }

  return (
    <div className="min-h-screen">
      <header className="bg-white border-b border-neutral-200 px-4 md:px-6 py-3 flex items-center gap-4">
        <div className="font-medium">
          Central do Síndico <span className="text-neutral-400 font-normal">/ Demandas</span>
        </div>
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por título, pessoa, apto"
          className="ml-auto hidden md:block w-72 border border-neutral-300 rounded-lg px-3 py-1.5 text-sm"
        />
        <button onClick={() => setVerNova(true)} className="text-sm bg-neutral-900 text-white rounded-lg px-3 py-1.5 hover:bg-neutral-700">
          Nova demanda
        </button>
        <button onClick={() => setVerProjetos(true)} className="text-sm border border-neutral-300 rounded-lg px-3 py-1.5 hover:bg-neutral-50">
          Projetos
        </button>
        <button onClick={carregar} className="text-sm border border-neutral-300 rounded-lg px-3 py-1.5 hover:bg-neutral-50">
          Atualizar
        </button>
        <button
          onClick={() => supabase.auth.signOut()}
          title={email}
          className="text-sm text-neutral-500 hover:text-neutral-900"
        >
          Sair
        </button>
      </header>

      <main className="p-4 md:p-6 space-y-4">
        {erro && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg px-3 py-2">{erro}</div>
        )}

        <section className="flex items-center gap-1 bg-white border border-neutral-200 rounded-xl p-1 w-fit">
          {MODOS.map((m) => (
            <button
              key={m.id}
              onClick={() => setModo(m.id)}
              className={`text-sm px-4 py-1.5 rounded-lg ${
                modo === m.id ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {m.titulo} <span className={modo === m.id ? 'opacity-70' : 'text-neutral-400'}>{porModo[m.id]}</span>
            </button>
          ))}
        </section>

        <section className="flex gap-4 border-b border-neutral-200 text-sm">
          {([
            ['quadro', 'Quadro de demandas', abertas.length],
            ['fila', 'Fila rápida', rapidasPendentes],
          ] as const).map(([id, titulo, n]) => (
            <button
              key={id}
              onClick={() => setVista(id)}
              className={`pb-2 -mb-px border-b-2 ${vista === id ? 'border-neutral-900 font-medium' : 'border-transparent text-neutral-500 hover:text-neutral-900'}`}
            >
              {titulo} <span className="text-neutral-400 font-normal">{n}</span>
            </button>
          ))}
        </section>

        {vista === 'fila' ? (
          <FilaRapida itens={visRapidas} porId={porId} onAbrir={(id) => setAberta(id)} onMudou={carregar} />
        ) : (
        <>
        <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {indicadores.map((k) => {
            const ativo = foco === k.id
            return (
              <button
                key={k.id}
                onClick={() => setFoco(ativo ? null : k.id)}
                title={ativo ? 'Clique para mostrar tudo' : `Mostrar só: ${k.label}`}
                className={`text-left rounded-xl px-4 py-3 border transition-colors ${
                  ativo ? 'bg-neutral-900 border-neutral-900 text-white' : 'bg-white border-neutral-200 hover:border-neutral-400'
                }`}
              >
                <div className={`text-xs ${ativo ? 'text-neutral-300' : 'text-neutral-500'}`}>{k.label}</div>
                <div className={`text-2xl font-medium ${!ativo && k.destaque && k.valor > 0 ? 'text-red-700' : ''}`}>{k.valor}</div>
              </button>
            )
          })}
        </section>
        {focoAtual && (
          <div className="text-sm text-neutral-600 -mt-2">
            Mostrando só <b className="font-medium">{focoAtual.label.toLowerCase()}</b>.{' '}
            <button onClick={() => setFoco(null)} className="underline hover:text-neutral-900">Mostrar tudo</button>
          </div>
        )}

        <section className="flex gap-2 flex-wrap">
          <Chip ativo={filtro === 'todos'} onClick={() => setFiltro('todos')}>
            Todos
          </Chip>
          {chips.map((c) => (
            <Chip key={c.id} ativo={filtro === c.id} onClick={() => setFiltro(c.id)} cor={c.cor}>
              {c.apelido}
              {contagem[c.id] ? <span className="ml-1 opacity-60">{contagem[c.id]}</span> : null}
            </Chip>
          ))}
        </section>

        {carregando ? (
          <p className="text-sm text-neutral-500">Carregando demandas…</p>
        ) : (
          <DndContext sensors={sensores} onDragEnd={mover}>
            <section className="grid grid-flow-col auto-cols-[minmax(260px,1fr)] gap-3 overflow-x-auto pb-4">
              {COLUNAS.map((col) => {
                const itens = noQuadro.filter((d) => d.status === col.id).sort(ordenar)
                return (
                  <Coluna key={col.id} id={col.id} titulo={col.titulo} dica={col.dica} total={itens.length}>
                    {itens.map((d) => (
                      <Cartao key={d.id} demanda={d} condominio={porId[d.condominio_id ?? '']} onAbrir={() => setAberta(d.id)} />
                    ))}
                    {itens.length === 0 && <p className="text-xs text-neutral-400 px-1 py-4 text-center">Nada aqui</p>}
                  </Coluna>
                )
              })}
            </section>
          </DndContext>
        )}
        </>
        )}
      </main>

      {modais}
    </div>
  )
}

function Coluna({
  id,
  titulo,
  dica,
  total,
  children,
}: {
  id: string
  titulo: string
  dica: string
  total: number
  children: React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div
      ref={setNodeRef}
      className={`rounded-xl p-2 min-h-[200px] transition-colors ${isOver ? 'bg-sky-100' : 'bg-neutral-200/60'}`}
    >
      <div className="px-1 pb-2">
        <div className="text-sm font-medium whitespace-nowrap">
          {titulo} <span className="text-neutral-400 font-normal">{total}</span>
        </div>
        <div className="text-[11px] text-neutral-500">{dica}</div>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function Chip({
  ativo,
  onClick,
  cor,
  children,
}: {
  ativo: boolean
  onClick: () => void
  cor?: string | null
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`text-xs px-3 py-1 rounded-full border flex items-center gap-1.5 ${
        ativo ? 'bg-neutral-900 text-white border-neutral-900' : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-50'
      }`}
    >
      {cor && <span className="w-2 h-2 rounded-full" style={{ background: cor }} />}
      {children}
    </button>
  )
}

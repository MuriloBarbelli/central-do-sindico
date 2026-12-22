import { useEffect, useRef, useState } from 'react'
import { COLUNAS, PRIORIDADE_INFO, STATUS_LABEL, COMO_LABEL, diasAtePrazo, formatarData, formatarEspera, formatarPrazo, horasEsperando, ordenar } from '../lib/regras'
import type { Condominio, Demanda, Status } from '../types'
import FilaRapida from './FilaRapida'
import { MODOS, type Foco, type Modo } from './Quadro'

type Indicador = { id: Foco; label: string; valor: number }

// Versão para celular da Central. Duas formas de ver as demandas:
// - "Prioridade": lista única agrupada de P1 a P4 (o que fazer agora);
// - "Por status": uma coluna por vez, deslizando para o lado (o kanban em formato de celular).
export default function QuadroCelular(p: {
  demandas: Demanda[]
  rapidas: Demanda[]
  rapidasPendentes: number
  porId: Record<string, Condominio>
  condominios: Condominio[]
  contagem: Record<string, number>
  indicadores: Indicador[]
  foco: Foco | null
  setFoco: (f: Foco | null) => void
  modo: Modo
  setModo: (m: Modo) => void
  porModo: Record<Modo, number>
  filtro: string
  setFiltro: (f: string) => void
  busca: string
  setBusca: (b: string) => void
  erro: string | null
  carregando: boolean
  onAbrir: (id: string) => void
  onNova: () => void
  onMover: (id: string, s: Status) => void
  onAtualizar: () => void
  onSair: () => void
}) {
  const [aba, setAba] = useState<'demandas' | 'rapidas'>('demandas')
  const [forma, setForma] = useState<'prioridade' | 'status'>(() => {
    try {
      return localStorage.getItem('central:celular:forma') === 'status' ? 'status' : 'prioridade'
    } catch {
      return 'prioridade'
    }
  })
  const [verFiltros, setVerFiltros] = useState(false)

  const escolherForma = (f: 'prioridade' | 'status') => {
    setForma(f)
    try {
      localStorage.setItem('central:celular:forma', f)
    } catch {
      /* sem armazenamento: só não lembra */
    }
  }

  const filtrosAtivos = (p.modo !== 'geral' ? 1 : 0) + (p.filtro !== 'todos' ? 1 : 0) + (p.foco ? 1 : 0) + (p.busca.trim() ? 1 : 0)

  return (
    <div className="min-h-screen flex flex-col bg-neutral-100">
      <header className="bg-white border-b border-neutral-200 px-4 pt-3 pb-2 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div className="font-medium">Central do Síndico</div>
          <div className="flex gap-3 text-sm text-neutral-500">
            <button onClick={p.onAtualizar}>Atualizar</button>
            <button onClick={p.onSair}>Sair</button>
          </div>
        </div>
        {aba === 'demandas' && (
          <div className="flex mt-2 bg-neutral-100 rounded-lg p-0.5 text-sm">
            {(['prioridade', 'status'] as const).map((f) => (
              <button
                key={f}
                onClick={() => escolherForma(f)}
                className={`flex-1 py-1.5 rounded-md ${forma === f ? 'bg-white font-medium shadow-sm' : 'text-neutral-500'}`}
              >
                {f === 'prioridade' ? 'Prioridade' : 'Por status'}
              </button>
            ))}
          </div>
        )}
        {filtrosAtivos > 0 && (
          <div className="text-xs text-neutral-500 mt-2 flex flex-wrap gap-x-2">
            {p.modo !== 'geral' && <span>Modo: {MODOS.find((m) => m.id === p.modo)?.titulo}</span>}
            {p.filtro !== 'todos' && <span>· {p.porId[p.filtro]?.apelido}</span>}
            {p.foco && <span>· {p.indicadores.find((i) => i.id === p.foco)?.label}</span>}
            {p.busca.trim() && <span>· "{p.busca.trim()}"</span>}
          </div>
        )}
      </header>

      {p.erro && <div className="m-3 bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg px-3 py-2">{p.erro}</div>}

      <main className="flex-1 pb-20">
        {p.carregando ? (
          <p className="text-sm text-neutral-500 p-4">Carregando demandas…</p>
        ) : aba === 'rapidas' ? (
          <div className="p-3">
            <FilaRapida itens={p.rapidas} porId={p.porId} onAbrir={p.onAbrir} onMudou={p.onAtualizar} />
          </div>
        ) : forma === 'prioridade' ? (
          <ListaPrioridade demandas={p.demandas} porId={p.porId} onAbrir={p.onAbrir} />
        ) : (
          <PorStatus demandas={p.demandas} porId={p.porId} onAbrir={p.onAbrir} onMover={p.onMover} />
        )}
      </main>

      {/* Barra de baixo: onde o polegar alcança */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-neutral-200 grid grid-cols-4 text-xs z-20 pb-[env(safe-area-inset-bottom)]">
        <BotaoBarra ativo={aba === 'demandas'} onClick={() => setAba('demandas')} rotulo="Demandas" icone="☰" />
        <BotaoBarra ativo={aba === 'rapidas'} onClick={() => setAba('rapidas')} rotulo={`Rápidas${p.rapidasPendentes ? ` ${p.rapidasPendentes}` : ''}`} icone="⚡" />
        <BotaoBarra ativo={false} onClick={p.onNova} rotulo="Nova" icone="+" />
        <BotaoBarra ativo={verFiltros} onClick={() => setVerFiltros(true)} rotulo={`Filtros${filtrosAtivos ? ` (${filtrosAtivos})` : ''}`} icone="⚙" />
      </nav>

      {verFiltros && <PainelFiltros {...p} onFechar={() => setVerFiltros(false)} />}
    </div>
  )
}

function BotaoBarra({ ativo, onClick, rotulo, icone }: { ativo: boolean; onClick: () => void; rotulo: string; icone: string }) {
  return (
    <button onClick={onClick} className={`py-2 flex flex-col items-center gap-0.5 ${ativo ? 'text-neutral-900 font-medium' : 'text-neutral-500'}`}>
      <span className="text-lg leading-none" aria-hidden="true">{icone}</span>
      {rotulo}
    </button>
  )
}

/** Cartão enxuto para o celular. */
function CartaoCel({
  d,
  c,
  mostrarStatus,
  onAbrir,
  onMover,
}: {
  d: Demanda
  c?: Condominio
  mostrarStatus?: boolean
  onAbrir: () => void
  onMover?: (s: Status) => void
}) {
  const pr = d.prioridade ? PRIORIDADE_INFO[d.prioridade] : null
  const prazo = formatarPrazo(diasAtePrazo(d))
  const concluida = d.status === 'concluido'
  return (
    <div className={`bg-white border border-neutral-200 rounded-xl px-3 py-2.5 text-sm ${concluida ? 'opacity-60' : ''}`}>
      <div className="flex items-center gap-2 text-xs">
        {pr && <span className={`px-1.5 py-0.5 rounded font-medium ${pr.cls}`}>{pr.label}</span>}
        {c && (
          <span className="flex items-center gap-1 text-neutral-600">
            <span className="w-2 h-2 rounded-full" style={{ background: c.cor ?? '#999' }} />
            {c.apelido}
          </span>
        )}
        {mostrarStatus && <span className="border border-neutral-200 rounded px-1 text-neutral-500">{STATUS_LABEL[d.status]}</span>}
        {d.claude_chat_id && <span className="text-[#c96442]">Chat</span>}
        {onMover && (
          // Mudar de coluna pelo menu nativo: arrastar não funciona bem no celular.
          <select
            value={d.status}
            onChange={(e) => onMover(e.target.value as Status)}
            onClick={(e) => e.stopPropagation()}
            aria-label="Mover para"
            className="ml-auto text-xs border border-neutral-300 rounded px-1 py-0.5 bg-white"
          >
            {COLUNAS.map((col) => (
              <option key={col.id} value={col.id}>{col.id === d.status ? 'Mover…' : col.titulo}</option>
            ))}
          </select>
        )}
      </div>
      <button onClick={onAbrir} className="block text-left w-full mt-1 leading-snug">
        {d.titulo}
      </button>
      <div className="text-xs text-neutral-500 mt-0.5">
        {concluida
          ? `concluída em ${formatarData(d.concluida_em)}`
          : [
              `esperando ${formatarEspera(horasEsperando(d))}`,
              prazo,
              d.delegado_para ? `com ${d.delegado_para}` : null,
              d.proximo_passo ?? (d.proximo_como ? COMO_LABEL[d.proximo_como] : null),
            ]
              .filter(Boolean)
              .join(' · ')}
      </div>
      {d.possivel_duplicata_de && <div className="mt-1 text-xs text-violet-700">Possível duplicata: abra para decidir</div>}
    </div>
  )
}

/** Forma A: lista única agrupada por prioridade (sem as concluídas). */
function ListaPrioridade({ demandas, porId, onAbrir }: { demandas: Demanda[]; porId: Record<string, Condominio>; onAbrir: (id: string) => void }) {
  const abertas = demandas.filter((d) => d.status !== 'concluido').sort(ordenar)
  const grupos: { chave: string; titulo: string; itens: Demanda[] }[] = [
    ...(['P1', 'P2', 'P3', 'P4'] as const).map((pr) => ({
      chave: pr,
      titulo: `${pr} · ${PRIORIDADE_INFO[pr].quando.toLowerCase()}`,
      itens: abertas.filter((d) => d.prioridade === pr),
    })),
    { chave: 'sem', titulo: 'Sem prioridade', itens: abertas.filter((d) => !d.prioridade) },
  ]
  if (!abertas.length) return <p className="text-sm text-neutral-500 p-6 text-center">Nenhuma demanda com esses filtros.</p>
  return (
    <div className="p-3 space-y-4">
      {grupos
        .filter((g) => g.itens.length)
        .map((g) => (
          <section key={g.chave}>
            <div className="text-xs text-neutral-500 px-1 mb-1.5">
              {g.titulo} ({g.itens.length})
            </div>
            <div className="space-y-2">
              {g.itens.map((d) => (
                <CartaoCel key={d.id} d={d} c={porId[d.condominio_id ?? '']} mostrarStatus onAbrir={() => onAbrir(d.id)} />
              ))}
            </div>
          </section>
        ))}
    </div>
  )
}

/** Forma B: uma coluna por vez. Desliza para o lado ou toca na aba de cima. */
function PorStatus({
  demandas,
  porId,
  onAbrir,
  onMover,
}: {
  demandas: Demanda[]
  porId: Record<string, Condominio>
  onAbrir: (id: string) => void
  onMover: (id: string, s: Status) => void
}) {
  const trilho = useRef<HTMLDivElement>(null)
  const abas = useRef<HTMLDivElement>(null)
  const [atual, setAtual] = useState(0)

  // Descobre qual coluna está na tela a partir da rolagem horizontal.
  function aoRolar() {
    const t = trilho.current
    if (!t) return
    const i = Math.round(t.scrollLeft / t.clientWidth)
    if (i !== atual) setAtual(i)
  }

  function irPara(i: number) {
    const t = trilho.current
    if (t) t.scrollTo({ left: i * t.clientWidth, behavior: 'smooth' })
  }

  // Mantém a aba ativa visível na barra de abas.
  useEffect(() => {
    const el = abas.current?.children[atual] as HTMLElement | undefined
    el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [atual])

  return (
    <div>
      <div ref={abas} className="flex gap-2 overflow-x-auto px-3 pt-3 pb-2 no-scrollbar">
        {COLUNAS.map((col, i) => {
          const n = demandas.filter((d) => d.status === col.id).length
          return (
            <button
              key={col.id}
              onClick={() => irPara(i)}
              className={`shrink-0 text-xs px-3 py-1 rounded-full border ${
                i === atual ? 'bg-neutral-900 text-white border-neutral-900' : 'bg-white border-neutral-300 text-neutral-600'
              }`}
            >
              {col.titulo} {n}
            </button>
          )
        })}
      </div>
      <div ref={trilho} onScroll={aoRolar} className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar">
        {COLUNAS.map((col) => {
          const itens = demandas.filter((d) => d.status === col.id).sort(ordenar)
          return (
            <section key={col.id} className="w-full shrink-0 snap-start px-3 pb-3 space-y-2">
              <div className="text-xs text-neutral-500 px-1">{col.dica}</div>
              {itens.map((d) => (
                <CartaoCel key={d.id} d={d} c={porId[d.condominio_id ?? '']} onAbrir={() => onAbrir(d.id)} onMover={(s) => onMover(d.id, s)} />
              ))}
              {!itens.length && <p className="text-sm text-neutral-400 text-center py-8">Nada aqui</p>}
            </section>
          )
        })}
      </div>
      <div className="flex justify-center gap-1.5 pb-2">
        {COLUNAS.map((col, i) => (
          <span key={col.id} className={`w-1.5 h-1.5 rounded-full ${i === atual ? 'bg-neutral-800' : 'bg-neutral-300'}`} />
        ))}
      </div>
    </div>
  )
}

/** Painel de filtros que sobe de baixo. */
function PainelFiltros(p: {
  condominios: Condominio[]
  contagem: Record<string, number>
  indicadores: Indicador[]
  foco: Foco | null
  setFoco: (f: Foco | null) => void
  modo: Modo
  setModo: (m: Modo) => void
  porModo: Record<Modo, number>
  filtro: string
  setFiltro: (f: string) => void
  busca: string
  setBusca: (b: string) => void
  onFechar: () => void
}) {
  const limpar = () => {
    p.setModo('geral')
    p.setFiltro('todos')
    p.setFoco(null)
    p.setBusca('')
  }
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={p.onFechar} />
      <div className="relative bg-white rounded-t-2xl max-h-[85vh] overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-4">
        <div className="flex justify-between items-center">
          <div className="font-medium">Filtros</div>
          <div className="flex gap-4 text-sm">
            <button onClick={limpar} className="text-neutral-500">Limpar</button>
            <button onClick={p.onFechar} className="font-medium">Pronto</button>
          </div>
        </div>

        <input value={p.busca} onChange={(e) => p.setBusca(e.target.value)} placeholder="Buscar por título, pessoa, apto" className="campo" />

        <div>
          <div className="text-xs text-neutral-500 mb-1.5">Modo</div>
          <div className="flex bg-neutral-100 rounded-lg p-0.5 text-sm">
            {MODOS.map((m) => (
              <button key={m.id} onClick={() => p.setModo(m.id)} className={`flex-1 py-1.5 rounded-md ${p.modo === m.id ? 'bg-white font-medium shadow-sm' : 'text-neutral-500'}`}>
                {m.titulo} <span className="text-neutral-400">{p.porModo[m.id]}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-neutral-500 mb-1.5">Foco</div>
          <div className="grid grid-cols-2 gap-2">
            {p.indicadores.map((k) => {
              const ativo = p.foco === k.id
              return (
                <button
                  key={k.id}
                  onClick={() => p.setFoco(ativo ? null : k.id)}
                  className={`text-left rounded-lg border px-3 py-2 ${ativo ? 'bg-neutral-900 text-white border-neutral-900' : 'border-neutral-200'}`}
                >
                  <div className={`text-xs ${ativo ? 'text-neutral-300' : 'text-neutral-500'}`}>{k.label}</div>
                  <div className={`text-lg font-medium ${!ativo && k.id === 'p1' && k.valor > 0 ? 'text-red-700' : ''}`}>{k.valor}</div>
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <div className="text-xs text-neutral-500 mb-1.5">Condomínio</div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => p.setFiltro('todos')} className={`text-xs px-3 py-1.5 rounded-full border ${p.filtro === 'todos' ? 'bg-neutral-900 text-white border-neutral-900' : 'border-neutral-300'}`}>
              Todos
            </button>
            {p.condominios.map((c) => (
              <button
                key={c.id}
                onClick={() => p.setFiltro(c.id)}
                className={`text-xs px-3 py-1.5 rounded-full border flex items-center gap-1.5 ${p.filtro === c.id ? 'bg-neutral-900 text-white border-neutral-900' : 'border-neutral-300'}`}
              >
                <span className="w-2 h-2 rounded-full" style={{ background: c.cor ?? '#999' }} />
                {c.apelido}
                {p.contagem[c.id] ? <span className="opacity-60">{p.contagem[c.id]}</span> : null}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

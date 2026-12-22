import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  CATEGORIA_LABEL,
  COLUNAS,
  COMO_LABEL,
  PRIORIDADE_INFO,
  STATUS_LABEL,
  formatarData,
  formatarEspera,
  horasEsperando,
} from '../lib/regras'
import type { Condominio, Demanda, Evento, Prioridade, Status } from '../types'
import Juntar from './Juntar'
import { PROJETO_PADRAO, ehCelular, extrairIdProjeto, linkChat, linkClaude, linkProjetoApp, montarPrompt } from '../lib/claude'

type Edicao = Pick<Demanda, 'status' | 'prioridade' | 'prazo' | 'delegado_para' | 'proximo_passo' | 'proximo_quando' | 'proximo_como'>

export default function Detalhe({
  demandaId,
  condominios,
  onFechar,
  onSalvo,
  onMudou,
}: {
  demandaId: string
  condominios: Condominio[]
  onFechar: () => void
  onSalvo: (d: Demanda) => void
  onMudou?: () => void
}) {
  const [d, setD] = useState<Demanda | null>(null)
  const [eventos, setEventos] = useState<Evento[]>([])
  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const [motivo, setMotivo] = useState('')
  const [nota, setNota] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function carregar() {
    const [a, b] = await Promise.all([
      supabase.from('demandas').select('*').eq('id', demandaId).single(),
      supabase.from('demanda_eventos').select('*').eq('demanda_id', demandaId).order('quando', { ascending: false }),
    ])
    if (a.error) return setErro(a.error.message)
    const dem = a.data as Demanda
    setD(dem)
    setEventos((b.data ?? []) as Evento[])
    setEdicao({
      status: dem.status,
      prioridade: dem.prioridade,
      prazo: dem.prazo,
      delegado_para: dem.delegado_para,
      proximo_passo: dem.proximo_passo,
      proximo_quando: dem.proximo_quando,
      proximo_como: dem.proximo_como,
    })
  }

  useEffect(() => {
    carregar()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demandaId])

  if (!d || !edicao) {
    return (
      <Painel onFechar={onFechar}>
        <p className="text-sm text-neutral-500">{erro ?? 'Carregando…'}</p>
      </Painel>
    )
  }

  const mudou = (Object.keys(edicao) as (keyof Edicao)[]).some((k) => (edicao[k] ?? null) !== (d[k] ?? null))
  // Mudança de critério (prioridade ou prazo) é o que mais me ensina: aí pedimos o "por quê".
  const mudouCriterio = edicao.prioridade !== d.prioridade || (edicao.prazo ?? null) !== (d.prazo ?? null)
  const condominio = condominios.find((c) => c.id === d.condominio_id)

  async function salvar() {
    if (!edicao) return
    setSalvando(true)
    setErro(null)
    const limpo = Object.fromEntries(Object.entries(edicao).map(([k, v]) => [k, v === '' ? null : v]))
    const { data, error } = await supabase
      .from('demandas')
      .update({ ...limpo, motivo_alteracao: motivo.trim() || null })
      .eq('id', d!.id)
      .select()
      .single()
    setSalvando(false)
    if (error) return setErro(error.message)
    setMotivo('')
    onSalvo(data as Demanda)
    carregar()
  }

  async function mudarTipo(tipo: 'demanda' | 'rapida') {
    const { data, error } = await supabase
      .from('demandas')
      .update(
        tipo === 'rapida'
          ? { tipo, acao_rapida: d!.acao_rapida ?? 'outro', motivo_alteracao: 'Murilo classificou como item rápido' }
          : { tipo, status: 'triagem', motivo_alteracao: 'Murilo classificou como demanda' },
      )
      .eq('id', d!.id)
      .select()
      .single()
    if (error) return setErro(error.message)
    onSalvo(data as Demanda)
    carregar()
  }

  async function adicionarNota() {
    if (!nota.trim()) return
    const { error } = await supabase
      .from('demanda_eventos')
      .insert({ demanda_id: d!.id, autor: 'murilo', tipo: 'nota', texto: nota.trim() })
    if (error) return setErro(error.message)
    setNota('')
    carregar()
  }

  const set = <K extends keyof Edicao>(k: K, v: Edicao[K]) => setEdicao({ ...edicao, [k]: v })

  return (
    <Painel onFechar={onFechar}>
      <div className="space-y-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-neutral-600">
            {d.prioridade && (
              <span className={`px-1.5 py-0.5 rounded font-medium ${PRIORIDADE_INFO[d.prioridade].cls}`}>{d.prioridade}</span>
            )}
            {condominio && <span>{condominio.nome}</span>}
            {d.categoria && <span>· {CATEGORIA_LABEL[d.categoria] ?? d.categoria}</span>}
          </div>
          <h2 className="text-lg font-medium mt-1 leading-snug">{d.titulo}</h2>
          <div className="text-xs text-neutral-500 mt-1 space-x-2">
            {d.solicitante && <span>Solicitante: {d.solicitante}</span>}
            {d.criada_em && <span>· criada em {formatarData(d.criada_em, true)}</span>}
            <span>· esperando {formatarEspera(horasEsperando(d))}</span>
          </div>
        </div>

        <BotaoClaude demanda={d} condominio={condominio} onAtualizado={(dem) => { onSalvo(dem); carregar() }} />

        <Juntar demanda={d} condominios={condominios} onJuntado={() => { carregar(); onMudou?.() }} />

        {d.justificativa && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
            <div className="text-xs font-medium text-amber-900 mb-1">Por que está aqui</div>
            <div className="text-amber-900">{d.justificativa}</div>
          </div>
        )}

        {d.descricao && <p className="text-sm text-neutral-700 whitespace-pre-line">{d.descricao}</p>}

        {d.sugestao_acao && (
          <div className="bg-sky-50 border border-sky-200 rounded-lg p-3 text-sm">
            <div className="text-xs font-medium text-sky-900 mb-1">Sugestão de ação</div>
            <div className="text-sky-950 whitespace-pre-line">{d.sugestao_acao}</div>
          </div>
        )}

        {d.rascunho_resposta && <Rascunho texto={d.rascunho_resposta} />}
        {d.rascunho_link && (
          <a href={d.rascunho_link} target="_blank" rel="noreferrer" className="block text-sm text-[#c96442] hover:underline -mt-3">
            Abrir rascunho pronto no Outlook (confira e envie)
          </a>
        )}

        {d.origens?.length > 0 && (
          <div>
            <div className="text-xs font-medium text-neutral-500 mb-1">Origem</div>
            <ul className="space-y-2 text-sm">
              {d.origens.map((o, i) => (
                <li key={i} className="border-l-2 border-neutral-200 pl-2">
                  <div className="text-xs text-neutral-500">
                    {o.tipo === 'email' ? 'E-mail' : o.tipo === 'whatsapp' ? 'WhatsApp' : o.tipo}
                    {o.ref ? ` · ${o.ref}` : ''}
                    {o.data ? ` · ${formatarData(o.data, true)}` : ''}
                  </div>
                  {o.resumo && <div className="text-neutral-800">“{o.resumo}”</div>}
                  {o.link && (
                    <a href={o.link} target="_blank" rel="noreferrer" className="text-xs text-sky-700 hover:underline">
                      Abrir no Outlook
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 text-sm">
          <Campo label="Status">
            <select value={edicao.status} onChange={(e) => set('status', e.target.value as Status)} className="campo">
              {COLUNAS.map((c) => (
                <option key={c.id} value={c.id}>{c.titulo}</option>
              ))}
            </select>
          </Campo>
          <Campo label="Prioridade">
            <select
              value={edicao.prioridade ?? ''}
              onChange={(e) => set('prioridade', (e.target.value || null) as Prioridade | null)}
              className="campo"
            >
              <option value="">Sem</option>
              {(['P1', 'P2', 'P3', 'P4'] as const).map((p) => (
                <option key={p} value={p}>{p} · {PRIORIDADE_INFO[p].quando}</option>
              ))}
            </select>
          </Campo>
          <Campo label="Prazo">
            <input type="date" value={edicao.prazo ?? ''} onChange={(e) => set('prazo', e.target.value || null)} className="campo" />
          </Campo>
          <Campo label="Delegado para">
            <input value={edicao.delegado_para ?? ''} onChange={(e) => set('delegado_para', e.target.value)} placeholder="Wesley (zelador)" className="campo" />
          </Campo>
          <Campo label="Próximo passo" largo>
            <input value={edicao.proximo_passo ?? ''} onChange={(e) => set('proximo_passo', e.target.value)} placeholder="Ligar para o morador e combinar visita" className="campo" />
          </Campo>
          <Campo label="Quando">
            <input type="date" value={edicao.proximo_quando ?? ''} onChange={(e) => set('proximo_quando', e.target.value || null)} className="campo" />
          </Campo>
          <Campo label="Como">
            <select value={edicao.proximo_como ?? ''} onChange={(e) => set('proximo_como', e.target.value || null)} className="campo">
              <option value="">—</option>
              {Object.entries(COMO_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Campo>
        </div>

        {mudou && (
          <div className="space-y-2">
            {mudouCriterio && (
              <textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                rows={2}
                placeholder="Por quê? (opcional, é assim que a classificação aprende com você)"
                className="campo w-full"
              />
            )}
            <div className="flex gap-2">
              <button onClick={salvar} disabled={salvando} className="bg-neutral-900 text-white rounded-lg px-4 py-1.5 text-sm hover:bg-neutral-700">
                {salvando ? 'Salvando…' : 'Salvar alterações'}
              </button>
              <button onClick={carregar} className="text-sm text-neutral-500 px-2">Descartar</button>
            </div>
          </div>
        )}

        {erro && <p className="text-sm text-red-700">{erro}</p>}

        <div className="text-xs text-neutral-500">
          {d.tipo === 'rapida' ? (
            <button onClick={() => mudarTipo('demanda')} className="underline hover:text-neutral-900">Era maior do que parecia: virar demanda</button>
          ) : (
            <button onClick={() => mudarTipo('rapida')} className="underline hover:text-neutral-900">É coisa rápida: mandar para a fila rápida</button>
          )}
        </div>

        <div>
          <div className="text-xs font-medium text-neutral-500 mb-2">Histórico</div>
          <div className="flex gap-2 mb-3">
            <input
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && adicionarNota()}
              placeholder="Registrar o que foi feito"
              className="campo flex-1"
            />
            <button onClick={adicionarNota} className="text-sm border border-neutral-300 rounded-lg px-3 hover:bg-neutral-50">Anotar</button>
          </div>
          <ol className="space-y-3 border-l border-neutral-200 ml-1">
            {eventos.map((e) => (
              <li key={e.id} className="pl-3 relative text-sm">
                <span className={`absolute -left-[5px] top-1.5 w-2 h-2 rounded-full ${e.autor === 'murilo' ? 'bg-neutral-900' : 'bg-sky-500'}`} />
                <div className="text-xs text-neutral-500">
                  {formatarData(e.quando, true)} · {e.autor === 'murilo' ? 'Você' : e.autor === 'claude' ? 'Claude' : 'Sistema'}
                </div>
                <div>{descreverEvento(e)}</div>
                {e.motivo && <div className="text-xs text-neutral-600 italic">Motivo: {e.motivo}</div>}
                {e.origem_link && (
                  <a href={e.origem_link} target="_blank" rel="noreferrer" className="text-xs text-sky-700 hover:underline">ver origem</a>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Painel>
  )
}

function descreverEvento(e: Evento): string {
  switch (e.tipo) {
    case 'criada':
      return 'Demanda criada'
    case 'status':
      return `Status: ${STATUS_LABEL[e.de as Status] ?? e.de ?? '—'} → ${STATUS_LABEL[e.para as Status] ?? e.para}`
    case 'prioridade':
      return `Prioridade: ${e.de ?? 'sem'} → ${e.para ?? 'sem'}`
    case 'prazo':
      return `Prazo: ${e.de ? formatarData(e.de) : 'sem'} → ${e.para ? formatarData(e.para) : 'sem'}`
    case 'delegado':
      return e.para ? `Delegado para ${e.para}` : `Delegação removida (${e.de})`
    default:
      return e.texto ?? e.tipo
  }
}

function BotaoClaude({
  demanda,
  condominio,
  onAtualizado,
}: {
  demanda: Demanda
  condominio?: Condominio
  onAtualizado: (d: Demanda) => void
}) {
  const [aviso, setAviso] = useState<string | null>(null)
  const [editando, setEditando] = useState(false)
  const [linkColado, setLinkColado] = useState('')
  const [comoSeguir, setComoSeguir] = useState('')
  const projeto = condominio?.claude_project_id ?? null
  const chat = demanda.claude_chat_id
  const celular = ehCelular()

  async function novoChat(noApp: boolean) {
    const prompt = montarPrompt(demanda, condominio, comoSeguir)
    const idProjeto = projeto ?? PROJETO_PADRAO
    // No app: abre o projeto (link documentado) e o prompt vai pela área de transferência.
    // No navegador: abre no projeto já com a mensagem preenchida (parâmetro não documentado).
    const link = noApp ? linkProjetoApp(idProjeto) : linkClaude(prompt, idProjeto)
    // Copia antes de abrir: ao trocar de janela, o navegador pode negar a área de transferência.
    let copiou = false
    try {
      await navigator.clipboard.writeText(prompt)
      copiou = true
    } catch {
      copiou = false
    }
    if (noApp) window.location.href = link
    else window.open(link, '_blank', 'noopener')
    setAviso(
      noApp
        ? copiou
          ? `Abrindo o projeto ${condominio?.apelido ?? 'Síndico Profissional'} no app. Clique na caixa de mensagem e cole com Ctrl+V.`
          : 'Não consegui copiar o prompt. Use "abrir no navegador".'
        : 'Prompt também copiado: se a mensagem vier vazia, cole com Ctrl+V.',
    )
  }

  function continuar(noApp: boolean) {
    if (!chat) return
    const link = linkChat(chat, noApp)
    if (noApp) window.location.href = link
    else window.open(link, '_blank', 'noopener')
  }

  async function salvarChat(valor: string | null) {
    const id = valor ? extrairIdProjeto(valor) : null
    if (valor && !id) {
      setAviso('Link inválido: copie o endereço do chat (claude.ai/chat/...).')
      return
    }
    const { data, error } = await supabase
      .from('demandas')
      .update({ claude_chat_id: id })
      .eq('id', demanda.id)
      .select()
      .single()
    if (error) return setAviso('Erro: ' + error.message)
    await supabase.from('demanda_eventos').insert({
      demanda_id: demanda.id,
      autor: 'murilo',
      tipo: 'nota',
      texto: id ? 'Chat do Claude vinculado ao cartão' : 'Chat do Claude desvinculado do cartão',
    })
    setEditando(false)
    setLinkColado('')
    setAviso(null)
    onAtualizado(data as Demanda)
  }

  return (
    <div>
      {chat ? (
        <>
          <button onClick={() => continuar(!celular)} className="w-full bg-[#c96442] text-white rounded-lg py-2 text-sm hover:opacity-90">
            Continuar conversa no Claude
          </button>
          <div className="flex flex-wrap gap-x-3 mt-1 text-xs text-neutral-500">
            {!celular && (
              <button onClick={() => continuar(false)} className="underline hover:text-neutral-900">abrir no navegador</button>
            )}
            <button onClick={() => novoChat(!celular)} className="underline hover:text-neutral-900">começar novo chat</button>
            <button onClick={() => setEditando(!editando)} className="underline hover:text-neutral-900">trocar chat vinculado</button>
          </div>
        </>
      ) : (
        <>
          <textarea
            value={comoSeguir}
            onChange={(e) => setComoSeguir(e.target.value)}
            rows={2}
            placeholder="Como quer seguir? (opcional: vai no fim do prompt, ou escreva depois no Claude)"
            className="campo w-full mb-2"
          />
          <button onClick={() => novoChat(!celular)} className="w-full bg-[#c96442] text-white rounded-lg py-2 text-sm hover:opacity-90">
            Tratar com Claude{condominio ? ` no projeto ${condominio.apelido}` : ''}
          </button>
          <div className="flex flex-wrap gap-x-3 mt-1 text-xs text-neutral-500">
            {!celular && (
              <button onClick={() => novoChat(false)} className="underline hover:text-neutral-900">abrir no navegador</button>
            )}
            <button onClick={() => setEditando(!editando)} className="underline hover:text-neutral-900">já tenho um chat sobre isso</button>
          </div>
          {!projeto && (
            <p className="text-xs text-amber-700 mt-1">
              {condominio?.apelido ?? 'Este cartão'} ainda não tem projeto do Claude cadastrado: vai abrir no projeto Síndico Profissional. Cadastre em "Projetos".
            </p>
          )}
        </>
      )}
      {editando && (
        <div className="flex gap-2 mt-2">
          <input
            value={linkColado}
            onChange={(e) => setLinkColado(e.target.value)}
            placeholder="Cole o link do chat: https://claude.ai/chat/..."
            className="campo flex-1"
          />
          <button onClick={() => salvarChat(linkColado.trim())} className="text-sm border border-neutral-300 rounded-lg px-3 hover:bg-neutral-50">
            Vincular
          </button>
          {chat && (
            <button onClick={() => salvarChat(null)} className="text-sm text-neutral-500 px-2 hover:text-red-700">
              Remover
            </button>
          )}
        </div>
      )}
      {aviso && <p className="text-xs text-neutral-500 mt-1">{aviso}</p>}
    </div>
  )
}

function Rascunho({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false)
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setCopiado(false)
    }
  }
  return (
    <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-3 text-sm">
      <div className="flex items-center justify-between mb-1">
        <div className="text-xs font-medium text-neutral-600">Rascunho de resposta</div>
        <button onClick={copiar} className="text-xs border border-neutral-300 rounded px-2 py-0.5 bg-white hover:bg-neutral-100">
          {copiado ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <div className="whitespace-pre-line text-neutral-800">{texto}</div>
    </div>
  )
}

function Campo({ label, largo, children }: { label: string; largo?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block ${largo ? 'col-span-2' : ''}`}>
      <span className="text-xs text-neutral-500">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  )
}

function Painel({ onFechar, children }: { onFechar: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-20 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onFechar} />
      <aside className="relative w-full max-w-xl h-full bg-white overflow-y-auto p-6">
        <button onClick={onFechar} className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-900 text-sm">
          Fechar
        </button>
        {children}
      </aside>
    </div>
  )
}

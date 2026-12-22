import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { PRIORIDADE_INFO, CATEGORIA_LABEL } from '../lib/regras'
import type { Condominio } from '../types'

// Demanda criada à mão: assuntos que chegaram por telefone, conversa presencial ou que você lembrou.
export default function NovaDemanda({
  condominios,
  onFechar,
  onCriada,
}: {
  condominios: Condominio[]
  onFechar: () => void
  onCriada: (id: string) => void
}) {
  const [f, setF] = useState({ titulo: '', condominio_id: '', descricao: '', prioridade: 'P3', categoria: '', prazo: '', solicitante: '', unidade: '' })
  const [erro, setErro] = useState<string | null>(null)
  const set = (k: keyof typeof f, v: string) => setF({ ...f, [k]: v })

  async function criar(e: FormEvent) {
    e.preventDefault()
    if (!f.titulo.trim()) return setErro('Dê um título para a demanda.')
    if (!f.condominio_id) return setErro('Escolha o condomínio.')
    const agora = new Date().toISOString()
    const { data, error } = await supabase
      .from('demandas')
      .insert({
        titulo: f.titulo.trim(),
        condominio_id: f.condominio_id,
        descricao: f.descricao.trim() || null,
        prioridade: f.prioridade,
        categoria: f.categoria || null,
        prazo: f.prazo || null,
        solicitante: f.solicitante.trim() || null,
        unidade: f.unidade.trim() || null,
        status: 'a_fazer',
        criada_em: agora,
        origens: [{ tipo: 'manual', ref: 'Criada no painel', data: agora }],
      })
      .select('id')
      .single()
    if (error) return setErro(error.message)
    onCriada((data as { id: string }).id)
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onFechar} />
      <form onSubmit={criar} className="relative bg-white rounded-2xl w-full max-w-lg p-6 space-y-3">
        <div className="flex justify-between">
          <h2 className="text-lg font-medium">Nova demanda</h2>
          <button type="button" onClick={onFechar} className="text-sm text-neutral-400 hover:text-neutral-900">Fechar</button>
        </div>
        <input value={f.titulo} onChange={(e) => set('titulo', e.target.value)} placeholder="O que precisa ser feito" className="campo" autoFocus />
        <div className="grid grid-cols-2 gap-2">
          <select value={f.condominio_id} onChange={(e) => set('condominio_id', e.target.value)} className="campo">
            <option value="">Condomínio</option>
            {condominios.map((c) => (
              <option key={c.id} value={c.id}>{c.apelido}</option>
            ))}
          </select>
          <select value={f.prioridade} onChange={(e) => set('prioridade', e.target.value)} className="campo">
            {(['P1', 'P2', 'P3', 'P4'] as const).map((p) => (
              <option key={p} value={p}>{p} · {PRIORIDADE_INFO[p].quando}</option>
            ))}
          </select>
          <input value={f.solicitante} onChange={(e) => set('solicitante', e.target.value)} placeholder="Quem pediu (opcional)" className="campo" />
          <input value={f.unidade} onChange={(e) => set('unidade', e.target.value)} placeholder="Unidade (ex.: 73 B2)" className="campo" />
          <select value={f.categoria} onChange={(e) => set('categoria', e.target.value)} className="campo">
            <option value="">Categoria</option>
            {Object.entries(CATEGORIA_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <input type="date" value={f.prazo} onChange={(e) => set('prazo', e.target.value)} className="campo" title="Prazo (opcional)" />
        </div>
        <textarea value={f.descricao} onChange={(e) => set('descricao', e.target.value)} rows={3} placeholder="Detalhes (opcional)" className="campo" />
        {erro && <p className="text-sm text-red-700">{erro}</p>}
        <button type="submit" className="w-full bg-neutral-900 text-white rounded-lg py-2 text-sm hover:bg-neutral-700">Criar demanda</button>
      </form>
    </div>
  )
}

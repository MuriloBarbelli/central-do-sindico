import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { extrairIdProjeto } from '../lib/claude'
import type { Condominio } from '../types'

// Tela para cadastrar o projeto do Claude de cada condomínio (usado pelo botão "Tratar com Claude").
export default function Projetos({
  condominios,
  onFechar,
  onSalvo,
}: {
  condominios: Condominio[]
  onFechar: () => void
  onSalvo: (c: Condominio) => void
}) {
  const [valores, setValores] = useState<Record<string, string>>(
    Object.fromEntries(condominios.map((c) => [c.id, c.claude_project_id ? `https://claude.ai/project/${c.claude_project_id}` : ''])),
  )
  const [status, setStatus] = useState<Record<string, string>>({})

  async function salvar(c: Condominio) {
    const texto = (valores[c.id] ?? '').trim()
    const id = texto ? extrairIdProjeto(texto) : null
    if (texto && !id) {
      setStatus((s) => ({ ...s, [c.id]: 'Link inválido: copie o endereço da página do projeto no Claude.' }))
      return
    }
    const { data, error } = await supabase.from('condominios').update({ claude_project_id: id }).eq('id', c.id).select().single()
    if (error) return setStatus((s) => ({ ...s, [c.id]: 'Erro: ' + error.message }))
    setStatus((s) => ({ ...s, [c.id]: 'Salvo' }))
    onSalvo(data as Condominio)
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onFechar} />
      <div className="relative bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h2 className="text-lg font-medium">Projetos do Claude por condomínio</h2>
            <p className="text-sm text-neutral-500">
              Abra o projeto do condomínio no Claude, copie o endereço da página (claude.ai/project/...) e cole aqui.
            </p>
          </div>
          <button onClick={onFechar} className="text-sm text-neutral-400 hover:text-neutral-900">Fechar</button>
        </div>
        <div className="space-y-3">
          {condominios.map((c) => (
            <div key={c.id} className="grid grid-cols-[120px_1fr_auto] gap-2 items-center">
              <div className="text-sm flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ background: c.cor ?? '#999' }} />
                {c.apelido}
              </div>
              <input
                value={valores[c.id] ?? ''}
                onChange={(e) => setValores({ ...valores, [c.id]: e.target.value })}
                placeholder="https://claude.ai/project/..."
                className="campo"
              />
              <button onClick={() => salvar(c)} className="text-sm border border-neutral-300 rounded-lg px-3 py-1.5 hover:bg-neutral-50">
                Salvar
              </button>
              {status[c.id] && <div className="col-start-2 col-span-2 text-xs text-neutral-500 -mt-1">{status[c.id]}</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

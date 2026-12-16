import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('murilo@sindicompany.com.br')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    if (!email || !senha) {
      setErro('Preencha e-mail e senha.')
      return
    }
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    setEnviando(false)
    if (error) setErro('Não deu certo. Confira e-mail e senha.')
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={entrar} className="w-full max-w-sm bg-white border border-neutral-200 rounded-2xl p-6 space-y-4">
        <div>
          <h1 className="text-lg font-medium">Central do Síndico</h1>
          <p className="text-sm text-neutral-500">Entre para ver suas demandas.</p>
        </div>
        <label className="block text-sm">
          <span className="text-neutral-600">E-mail</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full border border-neutral-300 rounded-lg px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-neutral-600">Senha</span>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            className="mt-1 w-full border border-neutral-300 rounded-lg px-3 py-2"
          />
        </label>
        {erro && <p className="text-sm text-red-700">{erro}</p>}
        <button
          type="submit"
          disabled={enviando}
          className="w-full bg-neutral-900 text-white rounded-lg py-2 text-sm hover:bg-neutral-700"
        >
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}

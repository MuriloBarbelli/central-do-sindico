import { useEffect, useState } from 'react'

/** true quando a tela é estreita (celular). Atualiza se a janela mudar de tamanho ou o celular girar. */
export function useCelular(limite = 768): boolean {
  const consulta = `(max-width: ${limite - 1}px)`
  const [celular, setCelular] = useState(() => window.matchMedia(consulta).matches)
  useEffect(() => {
    const mq = window.matchMedia(consulta)
    const ouvir = () => setCelular(mq.matches)
    mq.addEventListener('change', ouvir)
    return () => mq.removeEventListener('change', ouvir)
  }, [consulta])
  return celular
}

import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

// Todas as tabelas da Central ficam no schema "central", separado da memória do WhatsApp (public).
export const supabase = createClient(url, key, {
  db: { schema: 'central' },
})

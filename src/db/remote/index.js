import { createSupabaseRemote } from './supabaseRemote.js'
export { RemoteError } from './errors.js'

let instance
export async function getRemote() {
  if (!instance) {
    if (import.meta.env.DEV && import.meta.env.VITE_DEV_REMOTE_URL) {
      const { createDevRemote } = await import('./devRemote.js')
      instance = createDevRemote(import.meta.env.VITE_DEV_REMOTE_URL)
    } else if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
      instance = createSupabaseRemote(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
    } else instance = { configured: false }
  }
  return instance
}

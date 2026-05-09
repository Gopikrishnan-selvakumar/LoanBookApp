import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { supabase, supabaseReady } from './supabaseClient'
import Auth from './Auth'
import App from './App'

function Root() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!supabaseReady) { setLoading(false); return }

    supabase.auth.getSession()
      .then(({ data }) => { setSession(data.session); setLoading(false) })
      .catch(() => setLoading(false))

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F5F3FF', fontFamily: "'Nunito',sans-serif" }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>💰</div>
        <div style={{ color: '#636E72', fontSize: 15, fontWeight: 600 }}>Loading...</div>
      </div>
    </div>
  )

  return session ? <App session={session} /> : <Auth />
}

createRoot(document.getElementById('root')).render(<Root />)

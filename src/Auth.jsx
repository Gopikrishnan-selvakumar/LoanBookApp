import { useState } from 'react'
import { supabase, supabaseReady } from './supabaseClient'

export default function Auth() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [msg, setMsg] = useState(null)

  if (!supabaseReady) return (
    <div style={wrap}>
      <div style={card}>
        <div style={{ fontSize: 48, marginBottom: 16, textAlign: 'center' }}>⚠️</div>
        <h2 style={{ textAlign: 'center', marginBottom: 8 }}>Setup Required</h2>
        <p style={{ color: '#636E72', fontSize: 14, lineHeight: 1.7, textAlign: 'center' }}>
          Add <b>VITE_SUPABASE_URL</b> and <b>VITE_SUPABASE_ANON_KEY</b> to your
          Vercel Environment Variables, then redeploy.
        </p>
      </div>
    </div>
  )

  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr(null); setMsg(null)
    try {
      const r = mode === 'login'
        ? await supabase.auth.signInWithPassword({ email, password: pw })
        : await supabase.auth.signUp({ email, password: pw })
      if (r.error) setErr(r.error.message)
      else if (mode === 'signup') setMsg('Account created! You can now log in.')
    } catch { setErr('Connection failed.') }
    setBusy(false)
  }

  return (
    <div style={wrap}>
      <div style={card}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: 48, marginBottom: 6 }}>💰</div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 900, background: 'linear-gradient(135deg,#6C5CE7,#FD79A8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>LoanBook Pro</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#636E72' }}>Professional loan management</p>
        </div>
        <div style={{ display: 'flex', gap: 3, background: '#F0EDFF', borderRadius: 12, padding: 3, marginBottom: 22 }}>
          {['login', 'signup'].map(m => (
            <button key={m} onClick={() => { setMode(m); setErr(null); setMsg(null) }}
              style={{ flex: 1, padding: '10px', borderRadius: 9, border: 'none', background: mode === m ? '#6C5CE7' : 'transparent', color: mode === m ? '#fff' : '#636E72', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>
              {m === 'login' ? 'Log In' : 'Sign Up'}
            </button>
          ))}
        </div>
        <form onSubmit={submit}>
          <label style={lbl}>EMAIL</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" required style={inp} />
          <label style={{ ...lbl, marginTop: 14 }}>PASSWORD</label>
          <input type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="Min 6 characters" required minLength={6} style={inp} />
          {err && <div style={{ background: '#FFF0F0', border: '1px solid #FFCCCC', borderRadius: 10, padding: '10px 14px', margin: '14px 0', fontSize: 13, color: '#CC3333', fontWeight: 600 }}>{err}</div>}
          {msg && <div style={{ background: '#E6F9F3', border: '1px solid #A8E6CF', borderRadius: 10, padding: '10px 14px', margin: '14px 0', fontSize: 13, color: '#00856B', fontWeight: 600 }}>{msg}</div>}
          <button type="submit" disabled={busy} style={{ ...btn, marginTop: 18, width: '100%', opacity: busy ? 0.6 : 1 }}>
            {busy ? 'Please wait...' : mode === 'login' ? 'Log In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  )
}

const wrap = { minHeight: '100vh', background: '#F5F3FF', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, fontFamily: "'Nunito','Segoe UI',sans-serif" }
const card = { background: '#fff', borderRadius: 22, padding: '36px 32px', maxWidth: 400, width: '100%', boxShadow: '0 16px 50px rgba(108,92,231,0.1)', border: '1px solid #E8E5F5' }
const lbl = { display: 'block', fontSize: 11, fontWeight: 700, color: '#636E72', marginBottom: 5, letterSpacing: 0.5 }
const inp = { width: '100%', padding: '12px 14px', borderRadius: 10, fontSize: 14, border: '1.5px solid #E8E5F5', outline: 'none', fontFamily: 'inherit', background: '#FAFAFF', boxSizing: 'border-box' }
const btn = { padding: '13px 24px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#6C5CE7,#4834D4)', color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }

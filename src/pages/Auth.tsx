import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function Auth() {
  const [mode, setMode] = useState<'sign_in' | 'sign_up'>('sign_in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setMessage(null)

    if (mode === 'sign_up') {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) setError(error.message)
      else setMessage('Check your email for a confirmation link.')
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message)
    }
    setLoading(false)
  }

  async function handleGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) setError(error.message)
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4"
      style={{ background: 'var(--paper)' }}
    >
      <div className="w-full max-w-sm space-y-8">
        {/* Header */}
        <div className="text-center space-y-1">
          <h1 className="font-serif text-4xl font-medium" style={{ color: 'var(--ink)' }}>
            Arete
          </h1>
          <p className="text-sm" style={{ color: 'var(--fog)' }}>
            Daily excellence, tracked.
          </p>
        </div>

        {/* Card */}
        <div className="card space-y-5">
          <div className="flex gap-0 rounded overflow-hidden border" style={{ borderColor: 'var(--rule)' }}>
            {(['sign_in', 'sign_up'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setError(null); setMessage(null) }}
                className="flex-1 py-2 text-sm font-medium transition-colors"
                style={{
                  background: mode === m ? 'var(--ember)' : 'var(--bone)',
                  color: mode === m ? 'var(--paper)' : 'var(--fog)',
                }}
              >
                {m === 'sign_in' ? 'Sign in' : 'Sign up'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="field-label block mb-1">Email</label>
              <input
                type="email"
                className="field-input-text"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            <div>
              <label className="field-label block mb-1">Password</label>
              <input
                type="password"
                className="field-input-text"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete={mode === 'sign_in' ? 'current-password' : 'new-password'}
              />
            </div>

            {error && (
              <p className="text-xs px-3 py-2 rounded" style={{ background: 'var(--ember-soft)', color: 'var(--ember)' }}>
                {error}
              </p>
            )}
            {message && (
              <p className="text-xs px-3 py-2 rounded" style={{ background: '#E6F0E6', color: 'var(--olive)' }}>
                {message}
              </p>
            )}

            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? 'Loading…' : mode === 'sign_in' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px" style={{ background: 'var(--rule)' }} />
            <span className="text-xs" style={{ color: 'var(--fog)' }}>or</span>
            <div className="flex-1 h-px" style={{ background: 'var(--rule)' }} />
          </div>

          <button
            type="button"
            className="btn-ghost w-full flex items-center justify-center gap-2"
            onClick={handleGoogle}
          >
            <svg width="16" height="16" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            Continue with Google
          </button>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Screen } from '../App'
import { ScreenShell, Btn, AppLogo } from '../components/ui'
import { ApiError, login, signup } from '../lib/api'

export default function Login({
  navigate,
  onAuthenticated,
}: {
  navigate: (s: Screen) => void
  onAuthenticated: (auth: { token: string; username: string }) => void
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handle = async () => {
    if (!username.trim() || !password.trim()) { setError('Please enter your username and password.'); return }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return }
    setError('')
    setLoading(true)
    try {
      const auth = mode === 'login'
        ? await login(username.trim(), password)
        : await signup(username.trim(), password)
      onAuthenticated(auth)
      navigate('user-home')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <ScreenShell>
      {/* Back */}
      <div className="px-5 pt-14 pb-2">
        <button
          onClick={() => navigate('public-home')}
          className="w-9 h-9 flex items-center justify-center rounded-full"
          style={{ background: 'var(--color-surface)', boxShadow: '0 1px 6px rgba(0,0,0,0.08)' }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-text)" strokeWidth="2.2" strokeLinecap="round">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
        </button>
      </div>

      <div className="flex-1 px-7 pb-12 flex flex-col">
        {/* Logo + heading */}
        <div className="flex flex-col items-center text-center pt-6 pb-10">
          <AppLogo size={72} />
          <h1 className="text-3xl font-bold mt-5 mb-1" style={{ fontFamily: "'Inter:Bold', Inter, sans-serif" }}>
            Welcome
          </h1>
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
            Communicate through lip reading<br />and personalized speech
          </p>
        </div>

        {/* Mode tabs */}
        <div
          className="flex rounded-full p-1 mb-7"
          style={{ background: 'var(--color-surface2)' }}
        >
          {(['login', 'signup'] as const).map(m => (
            <button
              key={m}
              onClick={() => { setMode(m); setError('') }}
              className="flex-1 py-2.5 rounded-full text-sm font-semibold transition-all"
              style={{
                background: mode === m ? 'var(--color-surface)' : 'transparent',
                color: mode === m ? 'var(--color-text)' : 'var(--color-muted)',
                boxShadow: mode === m ? '0 1px 4px rgba(0,0,0,0.1)' : 'none',
              }}
            >
              {m === 'login' ? 'Sign In' : 'Sign Up'}
            </button>
          ))}
        </div>

        {/* Fields */}
        <div className="space-y-4 mb-5">
          {[
            { label: 'Username', value: username, set: setUsername, type: 'text', ph: 'e.g. margaret_h' },
            { label: 'Password', value: password, set: setPassword, type: 'password', ph: '••••••••' },
          ].map(({ label, value, set, type, ph }) => (
            <div key={label}>
              <label className="block text-sm font-semibold mb-2" style={{ color: 'var(--color-text)' }}>
                {label}
              </label>
              <input
                type={type}
                value={value}
                onChange={e => { set(e.target.value); setError('') }}
                placeholder={ph}
                className="w-full px-5 rounded-2xl text-base outline-none transition-all"
                style={{
                  height: 52,
                  background: 'var(--color-surface)',
                  boxShadow: '0 1px 6px rgba(0,0,0,0.06)',
                  color: 'var(--color-text)',
                  border: '1.5px solid transparent',
                }}
                onFocus={e => (e.target.style.borderColor = 'var(--color-coral)')}
                onBlur={e => (e.target.style.borderColor = 'transparent')}
              />
            </div>
          ))}
        </div>

        {error && (
          <div className="rounded-2xl px-4 py-3 mb-5 flex items-center gap-3"
            style={{ background: 'var(--color-red-lt)' }}>
            <span className="text-sm font-medium" style={{ color: 'var(--color-red)' }}>{error}</span>
          </div>
        )}

        <Btn onClick={handle} size="xl" disabled={loading}>
          {loading
            ? <span className="flex items-center gap-2">
                <svg className="animate-spin-slow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M21 12a9 9 0 1 1-6.219-8.56" strokeLinecap="round" /></svg>
                {mode === 'login' ? 'Signing in…' : 'Creating account…'}
              </span>
            : mode === 'login' ? 'Log In' : 'Create Account'
          }
        </Btn>

        <p className="text-sm text-center mt-5" style={{ color: 'var(--color-muted)' }}>
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button
            onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError('') }}
            className="font-bold"
            style={{ color: 'var(--color-coral)' }}
          >
            {mode === 'login' ? 'Get started here' : 'Sign in here'}
          </button>
        </p>
      </div>
    </ScreenShell>
  )
}

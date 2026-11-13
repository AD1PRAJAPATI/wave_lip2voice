import { useEffect, useRef, useState } from 'react'
import { Screen, AppState } from '../App'
import { ApiError, createTranslation } from '../lib/api'

const STEPS = ['Analyzing lip movements…', 'Matching phoneme patterns…', 'Generating phrase candidates…', 'Almost there…']

export default function Processing({
  navigate,
  appState,
  updateState,
}: {
  navigate: (s: Screen) => void
  appState: AppState
  updateState: (p: Partial<AppState>) => void
}) {
  const [step, setStep] = useState(0)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setStep(0)
    setProgress(0)
    const s1 = setInterval(() => setStep(s => Math.min(s + 1, STEPS.length - 1)), 900)
    const s2 = setInterval(() => setProgress(p => (p < 94 ? p + Math.random() * 7 : p)), 200)
    return () => { clearInterval(s1); clearInterval(s2) }
  }, [attempt])

  useEffect(() => {
    if (!appState.videoBlob || !appState.token) {
      navigate('camera')
      return
    }
    setError('')
    const controller = new AbortController()
    controllerRef.current = controller
    createTranslation(appState.token, appState.videoBlob, controller.signal)
      .then(result => {
        updateState({ translationId: result.translation_id, phrases: result.phrases })
        navigate('text-options')
      })
      .catch(err => {
        if (controller.signal.aborted) return
        setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
      })
    return () => controller.abort()
  }, [attempt])

  const cancel = () => {
    controllerRef.current?.abort()
    navigate('user-home')
  }

  if (error) {
    return (
      <div className="min-h-svh flex flex-col items-center justify-center px-8 text-center" style={{ background: 'var(--color-bg)' }}>
        <div className="w-full max-w-xs animate-fade-in">
          <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Inter:Bold', Inter, sans-serif" }}>Something went wrong</h2>
          <p className="text-sm mb-8" style={{ color: 'var(--color-muted)' }}>{error}</p>
          <div className="space-y-3">
            <button onClick={() => setAttempt(a => a + 1)}
              className="w-full py-4 rounded-full text-base font-bold text-white"
              style={{ background: 'var(--color-coral)', boxShadow: '0 4px 20px rgba(237,99,62,0.4)' }}>
              Try Again
            </button>
            <button onClick={() => navigate('camera')}
              className="w-full py-3 rounded-full text-sm font-semibold"
              style={{ background: 'var(--color-surface)', color: 'var(--color-muted)' }}>
              ↺ Record Again
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-svh flex flex-col items-center justify-center px-8" style={{ background: 'var(--color-bg)' }}>
      <div className="text-center w-full max-w-xs animate-fade-in">
        {/* Spinner */}
        <div className="relative w-28 h-28 mx-auto mb-10">
          <svg className="animate-spin-slow absolute inset-0" width="112" height="112" viewBox="0 0 112 112" fill="none">
            <circle cx="56" cy="56" r="50" stroke="#f2ece9" strokeWidth="6"/>
            <path d="M56 6a50 50 0 0 1 50 50" stroke="var(--color-coral)" strokeWidth="6" strokeLinecap="round"/>
          </svg>
          <div className="absolute inset-4 rounded-full flex items-center justify-center"
            style={{ background: 'var(--color-surface)', boxShadow: '0 2px 12px rgba(0,0,0,0.08)' }}>
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
              <ellipse cx="9" cy="12" rx="1.5" ry="2.5" fill="var(--color-coral)"/>
              <ellipse cx="15" cy="12" rx="1.5" ry="2.5" fill="var(--color-coral)"/>
              <path d="M9 17.5q3 2.5 6 0" stroke="var(--color-coral)" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
            </svg>
          </div>
        </div>

        <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Inter:Bold', Inter, sans-serif" }}>Translating…</h2>
        <p className="text-sm mb-8" style={{ color: 'var(--color-muted)', minHeight: 20 }}>{STEPS[step]}</p>

        <div className="h-1.5 rounded-full overflow-hidden mb-10" style={{ background: 'var(--color-surface)' }}>
          <div className="h-full rounded-full" style={{
            width: `${Math.min(progress, 94)}%`,
            background: 'var(--color-coral)',
            transition: 'width 0.3s ease-out',
          }}/>
        </div>

        <button onClick={cancel}
          className="text-sm font-semibold px-6 py-3 rounded-full"
          style={{ background: 'var(--color-surface)', boxShadow: '0 1px 6px rgba(0,0,0,0.07)', color: 'var(--color-muted)' }}>
          Cancel
        </button>
      </div>
    </div>
  )
}

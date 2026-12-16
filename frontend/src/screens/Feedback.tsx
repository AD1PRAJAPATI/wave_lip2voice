import { useState } from 'react'
import { Screen, AppState } from '../App'
import { ScreenShell } from '../components/ui'
import { Accuracy as AccuracyCode, ApiError, submitFeedback } from '../lib/api'

const ACCURACY_OPTIONS = ['Exactly right', 'Right after editing', 'Not quite right'] as const
type Accuracy = typeof ACCURACY_OPTIONS[number]

const ACCURACY_CODES: Record<Accuracy, AccuracyCode> = {
  'Exactly right': 'exact',
  'Right after editing': 'edited',
  'Not quite right': 'wrong',
}

export default function Feedback({ navigate, appState }: { navigate: (s: Screen) => void; appState: AppState }) {
  const [accuracy, setAccuracy] = useState<Accuracy | null>(null)
  const [stars, setStars] = useState(0)
  const [hoverStar, setHoverStar] = useState(0)
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function submit() {
    if (!appState.isLoggedIn) return
    if (!appState.translationId) {
      navigate('user-home')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await submitFeedback(appState.translationId, {
        accuracy: accuracy ? ACCURACY_CODES[accuracy] : null,
        rating: stars || null,
        comment,
      })
      setSubmitted(true)
      setTimeout(() => navigate('user-home'), 1800)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <ScreenShell>
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center animate-fade-in">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center mb-5"
            style={{ background: 'var(--color-coral-lt)' }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="2.5" strokeLinecap="round">
              <path d="M20 6L9 17l-5-5"/>
            </svg>
          </div>
          <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Inter:Bold', Inter, sans-serif" }}>Thank you!</h2>
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>Your feedback helps improve Wave for everyone.</p>
        </div>
      </ScreenShell>
    )
  }

  return (
    <ScreenShell>
      <div className="flex-1 flex flex-col px-6 pt-16 pb-8 gap-7">
        {/* Badge */}
        <div className="flex items-center gap-1.5 self-start px-3 py-1.5 rounded-full"
          style={{ background: 'var(--color-coral-lt)' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="2.5" strokeLinecap="round">
            <path d="M20 6L9 17l-5-5"/>
          </svg>
          <span className="text-xs font-semibold" style={{ color: 'var(--color-coral)' }}>Saved to history</span>
        </div>

        {/* Heading */}
        <div>
          <h1
            className="text-[30px] font-bold leading-tight mb-2"
            style={{ fontFamily: "'Inter:Bold', Inter, sans-serif", color: 'var(--color-text)' }}
          >
            How did that go?
          </h1>
          <p className="text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            Your feedback helps improve the model during the trial. This step is optional.
          </p>
        </div>

        {/* Was the translation accurate? */}
        <div>
          <p className="text-sm font-semibold mb-3" style={{ color: 'var(--color-text)' }}>
            Was the translation accurate?
          </p>
          <div className="flex flex-col gap-2">
            {ACCURACY_OPTIONS.map(opt => (
              <button
                key={opt}
                onClick={() => setAccuracy(opt)}
                className="w-full py-4 rounded-2xl text-sm font-medium transition-all active:scale-[0.98]"
                style={{
                  background: accuracy === opt ? 'var(--color-coral-lt)' : 'var(--color-surface)',
                  color: accuracy === opt ? 'var(--color-coral)' : 'var(--color-muted)',
                  boxShadow: accuracy === opt
                    ? `0 0 0 1.5px var(--color-coral), 0 2px 12px rgba(237,99,62,0.1)`
                    : '0 1px 6px rgba(0,0,0,0.06)',
                  fontWeight: accuracy === opt ? 600 : 400,
                }}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {/* Rate the spoken voice */}
        <div>
          <p className="text-sm font-semibold mb-3" style={{ color: 'var(--color-text)' }}>
            Rate the spoken voice
          </p>
          <div className="flex gap-3">
            {[1, 2, 3, 4, 5].map(i => {
              const filled = i <= (hoverStar || stars)
              return (
                <button
                  key={i}
                  onClick={() => setStars(i)}
                  onMouseEnter={() => setHoverStar(i)}
                  onMouseLeave={() => setHoverStar(0)}
                  className="transition-transform active:scale-90"
                >
                  <svg width="36" height="36" viewBox="0 0 24 24"
                    fill={filled ? 'var(--color-coral)' : 'none'}
                    stroke={filled ? 'var(--color-coral)' : 'var(--color-border)'}
                    strokeWidth="1.5"
                  >
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                </button>
              )
            })}
          </div>
        </div>

        {/* Anything else? */}
        <div className="flex-1 flex flex-col">
          <label className="block text-sm font-semibold mb-2" style={{ color: 'var(--color-text)' }}>
            Anything else?{' '}
            <span className="font-normal" style={{ color: 'var(--color-coral)' }}>(optional)</span>
          </label>
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder="Share what worked or what could be better…"
            className="flex-1 w-full rounded-2xl px-5 py-4 text-base outline-none resize-none"
            style={{
              background: 'var(--color-surface)',
              color: 'var(--color-text)',
              border: '1.5px solid transparent',
              boxShadow: '0 1px 6px rgba(0,0,0,0.06)',
              minHeight: 100,
            }}
            onFocus={e => (e.target.style.borderColor = 'var(--color-coral)')}
            onBlur={e => (e.target.style.borderColor = 'transparent')}
          />
        </div>

        {error && (
          <p className="text-sm text-center -mt-3" style={{ color: 'var(--color-red)' }}>{error}</p>
        )}

        {/* Bottom row: Skip + Submit */}
        <div className="flex items-center gap-4 mt-auto">
          <button
            onClick={() => navigate('user-home')}
            className="text-base font-semibold px-4 py-4"
            style={{ color: 'var(--color-text)' }}
            disabled={submitting}
          >
            Skip
          </button>
          <button
            onClick={submit}
            disabled={submitting}
            className="flex-1 py-4 rounded-2xl text-base font-bold text-white transition-all active:scale-[0.97]"
            style={{
              background: 'var(--color-coral)',
              boxShadow: '0 4px 20px rgba(237,99,62,0.35)',
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? 'Submitting…' : 'Submit feedback'}
          </button>
        </div>
      </div>
    </ScreenShell>
  )
}

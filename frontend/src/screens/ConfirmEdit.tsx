import { useState } from 'react'
import { Screen, AppState } from '../App'
import { ScreenShell, TopBar, Btn } from '../components/ui'
import { ApiError, chooseTranslation } from '../lib/api'

export default function ConfirmEdit({ navigate, appState, updateState }: {
  navigate: (s: Screen) => void
  appState: AppState
  updateState: (p: Partial<AppState>) => void
}) {
  const [phrase, setPhrase] = useState(appState.selectedPhrase)
  const [focused, setFocused] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const updatePhrase = (value: string) => {
    setPhrase(value)
    updateState({ selectedPhrase: value })
    setError('')
  }

  const speak = async () => {
    if (!appState.translationId) return
    setSaving(true)
    setError('')
    try {
      await chooseTranslation(appState.translationId, appState.chosenPhrase || null, phrase.trim())
      navigate('voice-playback')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ScreenShell>
      <TopBar title="Confirm Phrase" onBack={() => navigate('text-options')} />
      <div className="flex-1 px-6 pb-12 flex flex-col gap-5">
        <div>
          <h2 className="text-2xl font-bold mb-1" style={{ fontFamily: "'Inter:Bold', Inter, sans-serif" }}>Does this look right?</h2>
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>Edit the phrase if needed, then speak it aloud.</p>
        </div>

        {/* Editable phrase card */}
        <div className="rounded-3xl p-5 flex-1"
          style={{
            background: 'var(--color-surface)',
            boxShadow: focused ? '0 4px 20px rgba(237,99,62,0.15), 0 0 0 2px var(--color-coral)' : '0 2px 12px rgba(0,0,0,0.06)',
            transition: 'box-shadow 0.2s',
            minHeight: 160,
          }}>
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--color-muted)' }}>Your phrase</span>
            <span className="text-xs" style={{ color: 'var(--color-muted)' }}>Tap to edit</span>
          </div>
          <textarea value={phrase} onChange={e => updatePhrase(e.target.value)}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            className="w-full resize-none outline-none text-xl font-semibold leading-relaxed"
            style={{ background: 'transparent', color: 'var(--color-text)', minHeight: 100 }}
            rows={4}/>
        </div>

        <p className="text-xs text-right -mt-2" style={{ color: 'var(--color-muted)' }}>{phrase.length} characters</p>

        {error && (
          <p className="text-sm text-center" style={{ color: 'var(--color-red)' }}>{error}</p>
        )}

        <div className="space-y-3 mt-auto">
          <Btn onClick={speak} disabled={!phrase.trim() || saving} size="xl">
            <span className="flex items-center gap-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
              </svg>
              Speak This Phrase
            </span>
          </Btn>
          <Btn onClick={() => navigate('text-options')} variant="secondary" size="lg">← Back to Options</Btn>
        </div>
      </div>
    </ScreenShell>
  )
}

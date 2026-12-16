import { useState } from 'react'
import { Screen, AppState } from '../App'
import { ScreenShell, TopBar, Btn } from '../components/ui'

export default function TextOptions({ navigate, appState, updateState }: {
  navigate: (s: Screen) => void; appState: AppState; updateState: (p: Partial<AppState>) => void
}) {
  const [selected, setSelected] = useState<number | null>(null)
  const phrases = appState.phrases

  const recordAgain = () => {
    updateState({ videoBlob: null, translationId: '', phrases: [] })
    navigate('camera')
  }

  return (
    <ScreenShell>
      <TopBar title="Choose Phrase" onBack={() => navigate('camera')} />
      <div className="flex-1 px-6 pb-12 flex flex-col gap-4">
        <div>
          <h2 className="text-2xl font-bold mb-1" style={{ fontFamily: "'Inter:Bold', Inter, sans-serif" }}>What did you say?</h2>
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>Select the phrase that matches what you mouthed.</p>
        </div>

        <div className="flex items-center gap-2 px-4 py-3 rounded-2xl"
          style={{ background: 'var(--color-coral-lt)' }}>
          <span className="text-sm font-semibold" style={{ color: 'var(--color-coral)' }}>✦ {phrases.length} possible phrase{phrases.length !== 1 ? 's' : ''} detected</span>
        </div>

        <div className="space-y-3 flex-1">
          {phrases.map((phrase, i) => {
            const pct = Math.round(phrase.confidence * 100)
            return (
              <button key={phrase.rank} onClick={() => { setSelected(i); updateState({ selectedPhrase: phrase.text, chosenPhrase: phrase.text }) }}
                className="w-full rounded-3xl p-5 text-left transition-all active:scale-[0.98]"
                style={{
                  background: 'var(--color-surface)',
                  boxShadow: selected === i
                    ? '0 4px 20px rgba(237,99,62,0.15), 0 0 0 2px var(--color-coral)'
                    : '0 2px 10px rgba(0,0,0,0.05)',
                }}>
                <div className="flex items-start gap-4">
                  <div className="w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{ borderColor: selected === i ? 'var(--color-coral)' : 'var(--color-border)', background: selected === i ? 'var(--color-coral)' : 'transparent' }}>
                    {selected === i && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>}
                  </div>
                  <div className="flex-1">
                    <p className="text-[15px] font-medium leading-relaxed mb-2" style={{ color: 'var(--color-text)' }}>{phrase.text}</p>
                    <div className="flex items-center gap-2">
                      <div className="h-1 flex-1 rounded-full overflow-hidden" style={{ background: 'var(--color-bg)' }}>
                        <div className="h-full rounded-full"
                          style={{ width: `${pct}%`, background: selected === i ? 'var(--color-coral)' : 'var(--color-border)' }}/>
                      </div>
                      <span className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>{pct}%</span>
                    </div>
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        <div className="space-y-3">
          <Btn onClick={() => selected !== null && navigate('confirm-edit')} disabled={selected === null} size="xl">
            Use This Phrase →
          </Btn>
          <Btn onClick={recordAgain} variant="secondary" size="lg">None of These — Record Again</Btn>
        </div>
      </div>
    </ScreenShell>
  )
}

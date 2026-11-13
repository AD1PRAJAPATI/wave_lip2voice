import { useEffect, useRef, useState } from 'react'
import { Screen, AppState } from '../App'
import { ScreenShell, TopBar, BottomNav } from '../components/ui'
import { ApiError, HistoryRecord, getHistorySpeech, listHistory } from '../lib/api'

function formatDate(createdAt: number) {
  return new Date(createdAt * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatTime(createdAt: number) {
  return new Date(createdAt * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export default function History({ navigate, appState }: { navigate: (s: Screen) => void; appState: AppState }) {
  const [playing, setPlaying] = useState<string | null>(null)
  const [entries, setEntries] = useState<HistoryRecord[] | null>(null)
  const [error, setError] = useState('')
  const [playError, setPlayError] = useState('')
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const cacheRef = useRef<Map<string, string>>(new Map())

  useEffect(() => {
    if (!appState.token) return
    listHistory(appState.token)
      .then(setEntries)
      .catch(err => setError(err instanceof ApiError ? err.message : 'Could not load your history.'))
  }, [appState.token])

  useEffect(() => () => cacheRef.current.forEach(url => URL.revokeObjectURL(url)), [])

  const play = async (id: string) => {
    if (!appState.token || playing === id) return
    setPlayError('')
    setPlaying(id)
    try {
      let url = cacheRef.current.get(id)
      if (!url) {
        const blob = await getHistorySpeech(appState.token, id)
        url = URL.createObjectURL(blob)
        cacheRef.current.set(id, url)
      }
      const audio = audioRef.current
      if (!audio) return
      audio.src = url
      audio.currentTime = 0
      await audio.play()
    } catch (err) {
      setPlaying(null)
      setPlayError(err instanceof ApiError ? err.message : "Couldn't play that recording.")
    }
  }

  const grouped = (entries ?? []).reduce<Record<string, HistoryRecord[]>>((acc, e) => {
    const date = formatDate(e.created_at)
    ;(acc[date] ||= []).push(e)
    return acc
  }, {})

  return (
    <ScreenShell>
      <audio ref={audioRef} onEnded={() => setPlaying(null)} />
      <TopBar title="History" onBack={() => navigate('user-home')} />
      <div className="flex-1 px-6 pb-12">
        {playError && (
          <p className="text-sm text-center mb-4" style={{ color: 'var(--color-red)' }}>{playError}</p>
        )}
        <div className="mb-6">
          <h2 className="text-2xl font-bold" style={{ fontFamily: "'Inter:Bold', Inter, sans-serif" }}>Saved Phrases</h2>
          {entries !== null && (
            <p className="text-sm mt-0.5" style={{ color: 'var(--color-muted)' }}>
              {entries.length} phrase{entries.length !== 1 ? 's' : ''} saved
            </p>
          )}
        </div>

        {error && (
          <p className="text-sm text-center py-8" style={{ color: 'var(--color-red)' }}>{error}</p>
        )}

        {!error && entries === null && (
          <p className="text-sm text-center py-8" style={{ color: 'var(--color-muted)' }}>Loading…</p>
        )}

        {!error && entries !== null && entries.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="text-5xl mb-4">🗂️</div>
            <h3 className="text-lg font-bold mb-2">No saved phrases yet</h3>
            <p className="text-sm mb-6" style={{ color: 'var(--color-muted)' }}>
              Phrases you have spoken aloud will appear here.
            </p>
            <button onClick={() => navigate('camera')}
              className="px-6 py-3 rounded-full text-sm font-bold text-white"
              style={{ background: 'var(--color-coral)', boxShadow: '0 4px 16px rgba(237,99,62,0.3)' }}>
              Start Translating
            </button>
          </div>
        )}

        {!error && entries !== null && entries.length > 0 && (
          <div className="space-y-6">
            {Object.entries(grouped).map(([date, items]) => (
              <div key={date}>
                <p className="text-xs font-bold uppercase tracking-widest mb-3 px-1" style={{ color: 'var(--color-muted)' }}>
                  {date}
                </p>
                <div className="space-y-3">
                  {items.map(entry => (
                    <div key={entry.id} className="rounded-3xl p-4 transition-all"
                      style={{
                        background: playing === entry.id ? 'var(--color-coral-lt)' : 'var(--color-surface)',
                        boxShadow: playing === entry.id
                          ? '0 4px 16px rgba(237,99,62,0.15), 0 0 0 2px var(--color-coral)'
                          : '0 2px 10px rgba(0,0,0,0.05)',
                      }}>
                      <div className="flex items-center gap-4">
                        <button onClick={() => play(entry.id)}
                          className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 transition-all"
                          style={{ background: playing === entry.id ? 'var(--color-coral)' : 'var(--color-bg)' }}
                          aria-label="Play phrase">
                          {playing === entry.id ? (
                            <div className="flex items-end gap-0.5" style={{ height: 16 }}>
                              {[3,5,8,5,3].map((h, i) => (
                                <div key={i} className="rounded-full bg-white" style={{ width: 3, height: h * 2 }}/>
                              ))}
                            </div>
                          ) : (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--color-coral)"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                          )}
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className="text-[15px] font-medium leading-snug mb-1" style={{ color: 'var(--color-text)' }}>
                            {entry.phrase}
                          </p>
                          <p className="text-xs" style={{ color: 'var(--color-muted)' }}>{formatTime(entry.created_at)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <BottomNav current="history" navigate={navigate} />
    </ScreenShell>
  )
}

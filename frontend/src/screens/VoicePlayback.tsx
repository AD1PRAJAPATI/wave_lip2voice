import { useEffect, useRef, useState } from 'react'
import { Screen, AppState } from '../App'
import { ScreenShell } from '../components/ui'
import { ApiError, speakTranslation } from '../lib/api'

export default function VoicePlayback({ navigate, appState }: {
  navigate: (s: Screen) => void; appState: AppState
}) {
  const phrase = appState.selectedPhrase
  const voiceId = appState.activeVoiceId || 'demo'
  const [playing, setPlaying] = useState(false)
  const [played, setPlayed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const blobUrlRef = useRef<string | null>(null)

  const activeVoice = (appState.voices ?? []).find(voice => voice.id === appState.activeVoiceId)
    ?? (appState.voices ?? [])[0]

  const play = async (autoplay = false) => {
    if (loading || playing || !appState.token || !appState.translationId) return
    setError('')
    if (blobUrlRef.current && audioRef.current) {
      try {
        audioRef.current.currentTime = 0
        await audioRef.current.play()
        setPlaying(true)
        return
      } catch {
        // fall through and re-fetch if the cached audio can't play for some reason
      }
    }
    setLoading(true)
    try {
      const blob = await speakTranslation(appState.token, appState.translationId, phrase, voiceId)
      const url = URL.createObjectURL(blob)
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = url
      const audio = audioRef.current
      if (!audio) return
      audio.src = url
      await audio.play()
      setPlaying(true)
    } catch (err) {
      if (!autoplay) {
        setError(err instanceof ApiError ? err.message : "Couldn't generate audio — try again.")
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(() => play(true), 400)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => () => { if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current) }, [])

  return (
    <ScreenShell>
      <audio
        ref={audioRef}
        onEnded={() => { setPlaying(false); setPlayed(true) }}
        onPause={() => setPlaying(false)}
      />
      <div className="flex-1 flex flex-col items-center justify-between px-7 pt-20 pb-10">
        {/* Top content */}
        <div className="flex flex-col items-center gap-8 w-full">
          {/* Badge pill */}
          <div
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full"
            style={{ background: 'var(--color-coral-lt)' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="2" strokeLinecap="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
            </svg>
            <span className="text-xs font-semibold" style={{ color: 'var(--color-coral)' }}>
              {activeVoice?.name ?? (appState.hasVoice ? 'Your voice' : 'Wave Voice')}
            </span>
          </div>

          {/* Heading */}
          <h1
            className="text-[32px] font-bold text-center leading-tight"
            style={{ fontFamily: "'Inter:Bold', Inter, sans-serif", color: 'var(--color-text)' }}
          >
            Spoken in your voice
          </h1>

          {/* Phrase */}
          <p
            className="text-[22px] font-semibold text-center leading-snug"
            style={{ color: 'var(--color-text)', opacity: 0.85 }}
          >
            "{phrase}"
          </p>

          {error && (
            <p className="text-sm text-center" style={{ color: 'var(--color-red)' }}>{error}</p>
          )}

          {/* Dot waveform */}
          <div className="flex items-center gap-[5px] mt-2">
            {Array.from({ length: 14 }, (_, i) => (
              <div
                key={i}
                className="rounded-full transition-all"
                style={{
                  width: 8,
                  height: playing ? (i % 3 === 0 ? 14 : i % 2 === 0 ? 10 : 7) : 8,
                  background: playing ? 'var(--color-coral)' : 'var(--color-border)',
                  transition: `height ${0.15 + (i % 4) * 0.08}s ease-in-out`,
                  opacity: playing ? 1 : 0.7,
                }}
              />
            ))}
          </div>
        </div>

        {/* Play button + label */}
        <div className="flex flex-col items-center gap-3">
          <button
            onClick={() => play()}
            disabled={playing || loading}
            className="flex items-center justify-center rounded-full transition-all active:scale-[0.96]"
            style={{
              width: 88,
              height: 88,
              background: 'var(--color-coral)',
              boxShadow: playing
                ? '0 0 0 16px rgba(237,99,62,0.12), 0 0 0 32px rgba(237,99,62,0.06)'
                : '0 8px 32px rgba(237,99,62,0.4)',
              opacity: playing || loading ? 0.85 : 1,
            }}
          >
            {playing ? (
              <svg width="28" height="28" viewBox="0 0 24 24" fill="white">
                <rect x="6" y="4" width="4" height="16" rx="1"/>
                <rect x="14" y="4" width="4" height="16" rx="1"/>
              </svg>
            ) : (
              <svg width="28" height="28" viewBox="0 0 24 24" fill="white">
                <polygon points="6 3 20 12 6 21 6 3"/>
              </svg>
            )}
          </button>
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
            {loading ? 'Generating audio…' : playing ? 'Playing…' : played ? 'Tap to replay' : 'Tap to hear it'}
          </p>
        </div>

        {/* Bottom: Continue */}
        <button
          onClick={() => navigate('feedback')}
          className="w-full py-4 rounded-2xl text-base font-bold text-white flex items-center justify-center gap-2 transition-all active:scale-[0.97]"
          style={{
            background: 'var(--color-coral)',
            boxShadow: '0 4px 20px rgba(237,99,62,0.35)',
          }}
        >
          Continue →
        </button>
      </div>
    </ScreenShell>
  )
}

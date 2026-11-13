import { useEffect, useRef, useState } from 'react'
import { Screen, AppState } from '../App'
import { ScreenShell, TopBar, Btn } from '../components/ui'

export default function RecordingReview({
  navigate,
  appState,
  updateState,
}: {
  navigate: (s: Screen) => void
  appState: AppState
  updateState: (p: Partial<AppState>) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playbackError, setPlaybackError] = useState('')
  const [url, setUrl] = useState('')

  // Object URL creation and revocation are paired inside one effect (not
  // created during render via useMemo with revocation in a separate effect)
  // so that React 18 Strict Mode's dev-only double-invoke of effects on
  // mount — which runs this effect's cleanup immediately as a "did you
  // handle unmount?" check — revokes the FIRST url it creates and then
  // creates a second, still-valid one that's what actually ends up in
  // state and gets rendered. With creation split out into useMemo, that
  // double-invoke revoked the only url that was ever created, and the
  // <video> element was left pointing at a dead blob: URL (net::ERR_FILE_NOT_FOUND).
  useEffect(() => {
    if (!appState.videoBlob) {
      setUrl('')
      return
    }
    const objectUrl = URL.createObjectURL(appState.videoBlob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [appState.videoBlob])

  useEffect(() => {
    if (appState.videoBlob) {
      console.log('[RecordingReview] videoBlob', appState.videoBlob.size, 'bytes, type:', appState.videoBlob.type)
      if (appState.videoBlob.size === 0) setPlaybackError('The recording captured no data (0 bytes) — try recording again.')
    }
  }, [appState.videoBlob])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      setPlaybackError('')
      video.play().catch(err => {
        setPlaybackError(err instanceof Error ? err.message : 'Could not play this recording.')
      })
    } else {
      video.pause()
    }
  }

  const ts = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  const fmt = (s: number) => `0:${String(Math.max(0, Math.round(s))).padStart(2, '0')}`

  const recordAgain = () => {
    updateState({ videoBlob: null })
    navigate('camera')
  }

  return (
    <ScreenShell>
      <TopBar title="Review Recording" onBack={() => navigate('camera')} />
      <div className="flex-1 px-6 pb-12 flex flex-col gap-5">
        <div>
          <h2 className="text-2xl font-bold mb-1" style={{ fontFamily: "'Inter:Bold', Inter, sans-serif" }}>Review your clip</h2>
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>{ts}</p>
        </div>

        {!url && (
          <p className="text-sm text-center" style={{ color: 'var(--color-red)' }}>
            No recording found — please go back and record again.
          </p>
        )}
        {playbackError && (
          <p className="text-sm text-center" style={{ color: 'var(--color-red)' }}>{playbackError}</p>
        )}

        <div className="relative w-full rounded-3xl overflow-hidden"
          style={{ aspectRatio: '3/4', background: '#1a1a1a', maxHeight: 300 }}>
          {url && (
            <video
              ref={videoRef}
              src={url}
              playsInline
              className="absolute inset-0 w-full h-full object-cover"
              style={{ transform: 'scaleX(-1)' }}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
              onTimeUpdate={e => setProgress(e.currentTarget.currentTime)}
              onError={() => setPlaybackError('This recording could not be played back.')}
            />
          )}
          {!playing && (
            <button onClick={togglePlay} className="absolute inset-0 flex items-center justify-center">
              <div className="w-16 h-16 rounded-full flex items-center justify-center"
                style={{ background: 'rgba(237,99,62,0.9)', boxShadow: '0 4px 20px rgba(0,0,0,0.4)' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z"/></svg>
              </div>
            </button>
          )}
          <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ background: 'rgba(0,0,0,0.55)', color: 'white' }}>{ts}</div>
        </div>

        {/* Playback bar */}
        <div className="rounded-2xl p-4 flex items-center gap-4"
          style={{ background: 'var(--color-surface)', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
          <button onClick={togglePlay}
            className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 transition-all"
            style={{ background: playing ? 'var(--color-coral)' : 'var(--color-bg)' }}>
            {playing ? (
              <div className="flex gap-1">
                <div className="w-1 h-4 rounded-full bg-white"/>
                <div className="w-1 h-4 rounded-full bg-white"/>
              </div>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--color-coral)"><path d="M8 5v14l11-7z"/></svg>
            )}
          </button>
          <div className="flex-1">
            <p className="text-xs font-semibold mb-1.5" style={{ color: 'var(--color-muted)' }}>Play Back</p>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--color-bg)' }}>
              <div className="h-full rounded-full" style={{
                width: duration ? `${Math.min(100, (progress / duration) * 100)}%` : '0%',
                background: 'var(--color-coral)',
              }}/>
            </div>
          </div>
          <span className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>{fmt(duration)}</span>
        </div>

        <div className="space-y-3 mt-auto">
          <Btn onClick={() => navigate('processing')} size="xl">Use This Recording</Btn>
          <Btn onClick={recordAgain} variant="secondary" size="lg">↺ Record Again</Btn>
        </div>
      </div>
    </ScreenShell>
  )
}

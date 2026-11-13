import { useEffect, useRef } from 'react'
import { Screen, AppState } from '../App'
import { useMediaRecorder } from '../lib/useMediaRecorder'

const MAX_SECONDS = 8

export default function Camera({
  navigate,
  updateState,
}: {
  navigate: (s: Screen) => void
  updateState: (p: Partial<AppState>) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const recordedBlobRef = useRef<Blob | null>(null)
  const { state, elapsedSeconds, error, stream, requestAccess, start, stop, reset, release } = useMediaRecorder()
  const recording = state === 'recording'
  const done = state === 'stopped'

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream
  }, [stream])

  const finishRecording = async () => {
    recordedBlobRef.current = await stop()
  }

  useEffect(() => {
    if (recording && elapsedSeconds >= MAX_SECONDS) finishRecording()
  }, [recording, elapsedSeconds])

  useEffect(() => release, [release])

  const startRecording = () => { recordedBlobRef.current = null; reset(); start() }

  const useRecording = () => {
    if (!recordedBlobRef.current) return
    updateState({ videoBlob: recordedBlobRef.current })
    navigate('recording-review')
  }

  const fmt = (s: number) => `0:${String(s).padStart(2, '0')}`

  return (
    <div className="min-h-svh flex flex-col" style={{ background: '#0d0d0d' }}>
      <div className="flex items-center justify-between px-5 pt-14 pb-4">
        <button onClick={() => { release(); navigate('user-home') }}
          className="w-9 h-9 flex items-center justify-center rounded-full"
          style={{ background: 'rgba(255,255,255,0.12)' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
        </button>
        <span className="text-white font-semibold text-[15px]">Camera</span>
        <div className="w-9"/>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6">
        {state === 'idle' || state === 'requesting' || state === 'denied' ? (
          <div className="text-center animate-fade-in">
            <div className="w-24 h-24 rounded-3xl mx-auto mb-7 flex items-center justify-center"
              style={{ background: 'rgba(237,99,62,0.15)', border: '2px solid rgba(237,99,62,0.3)' }}>
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="1.5" strokeLinecap="round">
                <path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>
              </svg>
            </div>
            <h2 className="text-xl font-bold mb-2 text-white">Camera Access Needed</h2>
            <p className="text-sm mb-8 leading-relaxed" style={{ color: 'rgba(255,255,255,0.5)' }}>
              Wave needs your camera to watch your lips and translate what you're saying.
            </p>
            {state === 'denied' && (
              <p className="text-sm mb-5 leading-relaxed" style={{ color: 'var(--color-coral)' }}>
                {error || "Camera access was denied. Check your browser's site settings and try again."}
              </p>
            )}
            <button onClick={() => requestAccess({ video: { facingMode: 'user' }, audio: false })}
              disabled={state === 'requesting'}
              className="px-8 py-4 rounded-full text-base font-bold text-white"
              style={{ background: 'var(--color-coral)', boxShadow: '0 4px 20px rgba(237,99,62,0.4)' }}>
              {state === 'requesting' ? 'Requesting access…' : 'Allow Camera Access'}
            </button>
            <button onClick={() => navigate('user-home')}
              className="mt-4 block w-full py-3 text-sm font-medium"
              style={{ color: 'rgba(255,255,255,0.35)' }}>
              Not now
            </button>
          </div>
        ) : (
          <div className="w-full animate-fade-in">
            {/* Viewfinder */}
            <div className="relative w-full rounded-3xl overflow-hidden mb-6"
              style={{ aspectRatio: '3/4', background: '#1a1a1a', maxHeight: 340 }}>
              <video ref={videoRef} autoPlay muted playsInline
                className="absolute inset-0 w-full h-full object-cover"
                style={{ transform: 'scaleX(-1)' }} />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <svg width="220" height="280" viewBox="0 0 220 280" fill="none">
                  <ellipse cx="110" cy="120" rx="80" ry="100"
                    stroke={recording ? 'var(--color-coral)' : 'rgba(255,255,255,0.5)'}
                    strokeWidth="2" strokeDasharray={recording ? 'none' : '8 6'} fill="none"/>
                  {([[30,20],[190,20],[30,220],[190,220]] as [number,number][]).map(([x,y], i) => {
                    const sx = i % 2 === 0 ? 1 : -1
                    const sy = i < 2 ? 1 : -1
                    return <polyline key={i} points={`${x},${y+sy*16} ${x},${y} ${x+sx*16},${y}`}
                      stroke="var(--color-coral)" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
                  })}
                </svg>
              </div>

              {recording && (
                <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 rounded-full"
                  style={{ background: 'rgba(237,99,62,0.9)' }}>
                  <div className="w-2 h-2 rounded-full bg-white animate-pulse"/>
                  <span className="text-white text-xs font-bold">{fmt(elapsedSeconds)}</span>
                </div>
              )}

              {done && (
                <div className="absolute inset-0 flex items-center justify-center"
                  style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(2px)' }}>
                  <div className="flex flex-col items-center gap-3">
                    <div
                      className="w-14 h-14 rounded-full flex items-center justify-center"
                      style={{ background: 'var(--color-coral)', boxShadow: '0 4px 20px rgba(237,99,62,0.5)' }}
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
                        <path d="M20 6L9 17l-5-5"/>
                      </svg>
                    </div>
                    <p className="text-white text-sm font-semibold tracking-wide" style={{ letterSpacing: '0.04em' }}>
                      Recording saved
                    </p>
                  </div>
                </div>
              )}
            </div>

            {!recording && !done && (
              <p className="text-center text-sm mb-5" style={{ color: 'rgba(255,255,255,0.5)' }}>
                Align your face, then tap to record
              </p>
            )}

            <div className="space-y-3">
              {!done ? (
                recording ? (
                  <button onClick={finishRecording}
                    className="w-full py-4 rounded-full text-base font-bold text-white"
                    style={{ background: '#ff3b30', boxShadow: '0 4px 20px rgba(255,59,48,0.4)' }}>
                    ⏹ Stop Recording
                  </button>
                ) : (
                  <button onClick={startRecording}
                    className="w-full py-4 rounded-full text-base font-bold text-white"
                    style={{ background: 'var(--color-coral)', boxShadow: '0 4px 20px rgba(237,99,62,0.4)' }}>
                    ▶ Start Recording
                  </button>
                )
              ) : (
                <>
                  <button onClick={useRecording}
                    className="w-full py-4 rounded-full text-base font-bold text-white"
                    style={{ background: 'var(--color-coral)', boxShadow: '0 4px 20px rgba(237,99,62,0.4)' }}>
                    Review Recording →
                  </button>
                  <button onClick={startRecording}
                    className="w-full py-3 rounded-full text-sm font-semibold"
                    style={{ background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.75)' }}>
                    ↺ Record Again
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

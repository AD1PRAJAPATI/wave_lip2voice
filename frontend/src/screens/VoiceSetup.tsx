import { useEffect, useRef, useState } from 'react'
import { Screen, AppState } from '../App'
import { ScreenShell, TopBar, Btn, BottomNav } from '../components/ui'
import { ApiError, createVoice } from '../lib/api'
import { useMediaRecorder } from '../lib/useMediaRecorder'

type VoiceOption = 'upload' | 'record' | 'demo'

const VOICE_SCRIPT = [
  'Good morning. Today I am taking a few moments to record my natural speaking voice. I will speak clearly, at a comfortable pace, and pause briefly between sentences.',
  'The weather can change quickly throughout the day. A cool breeze may arrive after a warm afternoon, and quiet rain may fall before sunset. Please close the window, turn on the light, and place the blue book beside the small green cup.',
  'At breakfast, I might choose oatmeal, fresh fruit, and a glass of water. Later, I may call a friend, ask a question, or make an appointment for next Tuesday. Numbers are useful too: one, seven, thirteen, twenty-five, forty, sixty-eight, and one hundred.',
  'Some moments feel calm and peaceful, while others are bright, busy, or surprising. I can say yes or no, speak softly or loudly, and express what I need. I may feel happy, tired, worried, excited, comfortable, or ready to rest.',
  'Could you please help me sit up? I would like my medication now. Please call my family and tell them I am doing well. Thank you for listening carefully and giving me time to finish.',
  'This final section includes a variety of everyday sounds and phrases. The quick brown fox jumps over the lazy dog. She sells seashells near the shore. We watched three cheerful children wave from the yellow train. My voice is personal, familiar, and uniquely mine.',
]

export default function VoiceSetup({
  navigate,
  appState,
  updateState,
}: {
  navigate: (s: Screen) => void
  appState: AppState
  updateState: (p: Partial<AppState>) => void
}) {
  const [selected, setSelected] = useState<VoiceOption | null>(null)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedMessage, setSavedMessage] = useState('')
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const recorder = useMediaRecorder()
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const recording = recorder.state === 'recording'
  const recordingDone = recorder.state === 'stopped' && recordedBlob !== null

  const savedVoices = appState.voices ?? []
  const activeVoiceId = appState.activeVoiceId || savedVoices[0]?.id || ''

  useEffect(() => recorder.release, [recorder.release])

  const startRecord = async () => {
    setRecordedBlob(null)
    let stream = recorder.stream
    if (!stream) stream = await recorder.requestAccess({ audio: true })
    if (!stream) return
    recorder.reset()
    recorder.start()
  }

  const finishRecord = async () => {
    const blob = await recorder.stop()
    setRecordedBlob(blob)
  }

  const selectOption = (option: VoiceOption) => {
    setSelected(option)
    setSavedMessage('')
    setError('')
    setRecordedBlob(null)
    setUploadFile(null)
    recorder.release()
  }

  const saveVoice = async () => {
    if (!selected || !appState.token) return
    setError('')
    setSaving(true)

    try {
      let nextVoice: { id: string; name: string; method: VoiceOption }
      if (selected === 'demo') {
        if (savedVoices.some(v => v.method === 'demo')) {
          nextVoice = savedVoices.find(v => v.method === 'demo')!
        } else {
          nextVoice = { id: 'demo', name: 'Demo voice', method: 'demo' }
        }
      } else {
        const sample = selected === 'record' ? recordedBlob : uploadFile
        if (!sample) return
        const name = `${selected === 'record' ? 'Recorded voice' : 'Uploaded voice'} ${savedVoices.length + 1}`
        const result = await createVoice(appState.token, sample, name, selected)
        nextVoice = { id: result.voice_id, name, method: selected }
      }

      const voices = savedVoices.some(v => v.id === nextVoice.id)
        ? savedVoices
        : [...savedVoices, nextVoice]
      updateState({ hasVoice: true, voices, activeVoiceId: nextVoice.id })
      setSavedMessage(`${nextVoice.name} saved`)
      setSelected(null)
      setRecordedBlob(null)
      setUploadFile(null)
      recorder.release()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const selectedIsReady = selected === 'demo' || (selected === 'record' && recordingDone) || (selected === 'upload' && uploadFile !== null)
  const minutes = Math.floor(recorder.elapsedSeconds / 60)
  const seconds = String(recorder.elapsedSeconds % 60).padStart(2, '0')

  const options: { id: VoiceOption; title: string; desc: string; color: string }[] = [
    { id: 'demo', title: 'Use a demo voice', desc: 'A natural-sounding AI voice while you set up your own.', color: 'var(--color-text)' },
    { id: 'record', title: 'Record voice samples', desc: 'Read a standardized two-minute script aloud.', color: 'var(--color-coral)' },
    { id: 'upload', title: 'Upload a recording', desc: 'Add an existing audio file (MP3, WAV, M4A).', color: 'var(--color-muted)' },
  ]

  return (
    <ScreenShell>
      <TopBar title="Voice Setup" onBack={() => navigate('user-home')} />

      <div className="flex-1 px-6 pb-12 space-y-4">
        <div className="pb-2">
          <h2 className="text-2xl font-bold mb-1" style={{ fontFamily: "'Inter:Bold', Inter, sans-serif" }}>Set up your voice</h2>
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
            Choose a method below. You can save more than one voice.
          </p>
        </div>

        {savedVoices.length > 0 && (
          <div className="rounded-3xl p-4" style={{ background: 'var(--color-green-lt)' }}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-bold" style={{ color: 'var(--color-green)' }}>Saved voices</p>
              <span className="text-xs font-bold px-2 py-1 rounded-full"
                style={{ background: 'var(--color-surface)', color: 'var(--color-green)' }}>
                {savedVoices.length}
              </span>
            </div>
            <div className="space-y-2">
              {savedVoices.map(voice => {
                const isActive = voice.id === activeVoiceId
                return (
                  <button
                    key={voice.id}
                    type="button"
                    onClick={() => updateState({ activeVoiceId: voice.id })}
                    aria-pressed={isActive}
                    className="w-full flex items-center gap-3 p-3 rounded-2xl text-left transition-all active:scale-[0.98]"
                    style={{
                      background: isActive ? 'var(--color-surface)' : 'transparent',
                      boxShadow: isActive ? '0 1px 6px rgba(0,0,0,0.06)' : 'none',
                    }}
                  >
                    <span
                      className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0"
                      style={{
                        borderColor: isActive ? 'var(--color-green)' : 'var(--color-border)',
                        background: isActive ? 'var(--color-green)' : 'transparent',
                      }}
                    >
                      {isActive && (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round">
                          <path d="M20 6L9 17l-5-5"/>
                        </svg>
                      )}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-bold" style={{ color: 'var(--color-text)' }}>{voice.name}</span>
                      <span className="block text-[10px] capitalize" style={{ color: 'var(--color-muted)' }}>{voice.method} setup</span>
                    </span>
                    {isActive && (
                      <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--color-green)' }}>
                        In use
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {options.map(opt => (
          <button
            key={opt.id}
            onClick={() => selectOption(opt.id)}
            className="w-full rounded-3xl p-5 text-left transition-all active:scale-[0.98]"
            style={{
              background: 'var(--color-surface)',
              boxShadow: selected === opt.id
                ? `0 4px 20px rgba(0,0,0,0.1), 0 0 0 2px ${opt.color}`
                : '0 2px 10px rgba(0,0,0,0.05)',
            }}
          >
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <p className="text-sm font-semibold mb-0.5">
                  {opt.title}
                </p>
                <p className="text-xs" style={{ color: 'var(--color-muted)' }}>{opt.desc}</p>
              </div>
              <div className="w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0"
                style={{ borderColor: selected === opt.id ? opt.color : 'var(--color-border)', background: selected === opt.id ? opt.color : 'transparent' }}>
                {selected === opt.id && (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
                )}
              </div>
            </div>
          </button>
        ))}

        {selected === 'record' && (
          <div className="rounded-3xl p-5" style={{ background: 'var(--color-coral-lt)' }}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-sm font-bold">Standard voice script</p>
                <p className="text-xs" style={{ color: 'var(--color-muted)' }}>About 2 minutes</p>
              </div>
              <span className="text-sm font-bold" style={{ color: recording ? 'var(--color-coral)' : 'var(--color-text)' }}>
                {minutes}:{seconds} / 2:00
              </span>
            </div>

            <div className="max-h-44 overflow-y-auto rounded-2xl p-4 mb-4 space-y-3"
              style={{ background: 'var(--color-surface)', boxShadow: 'inset 0 0 0 1px var(--color-border)' }}>
              {VOICE_SCRIPT.map((paragraph, index) => (
                <p key={index} className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
                  {paragraph}
                </p>
              ))}
            </div>

            {recorder.state === 'denied' && (
              <p className="text-xs font-semibold text-center mb-3" style={{ color: 'var(--color-red)' }}>
                {recorder.error || 'Microphone access was denied.'}
              </p>
            )}

            {recording ? (
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: 'var(--color-coral)' }}/>
                  <p className="text-xs font-semibold" style={{ color: 'var(--color-coral)' }}>Recording in progress</p>
                </div>
                <Btn onClick={finishRecord} variant="secondary" size="md">Finish Recording</Btn>
              </div>
            ) : recordingDone ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-center" style={{ color: 'var(--color-green)' }}>
                  Recording complete and ready to save.
                </p>
                <Btn onClick={startRecord} variant="secondary" size="md">Record Again</Btn>
              </div>
            ) : (
              <Btn onClick={startRecord} size="lg">
                {recorder.state === 'requesting' ? 'Requesting mic access…' : 'Start Recording'}
              </Btn>
            )}
          </div>
        )}

        {selected === 'upload' && (
          <div className="rounded-3xl p-5 text-center" style={{ background: 'var(--color-surface2)' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={e => setUploadFile(e.target.files?.[0] ?? null)}
            />
            {uploadFile ? (
              <>
                <p className="text-sm font-bold mb-1 truncate" style={{ color: 'var(--color-green)' }}>{uploadFile.name}</p>
                <p className="text-xs mb-4" style={{ color: 'var(--color-muted)' }}>Your audio file is ready to save.</p>
                <Btn onClick={() => fileInputRef.current?.click()} variant="secondary" size="md">Choose a Different File</Btn>
              </>
            ) : (
              <>
                <p className="text-sm font-bold mb-1">Add your recording</p>
                <p className="text-xs mb-4" style={{ color: 'var(--color-muted)' }}>About 10 seconds of clear speech works best.</p>
                <Btn onClick={() => fileInputRef.current?.click()} variant="secondary" size="md">Choose Audio File</Btn>
              </>
            )}
          </div>
        )}

        {error && (
          <p className="text-sm text-center" style={{ color: 'var(--color-red)' }}>{error}</p>
        )}

        <div className="space-y-3 pt-2">
          {savedMessage ? (
            <div className="rounded-full py-4 flex items-center justify-center gap-2"
              style={{ background: 'var(--color-green-lt)' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-green)" strokeWidth="2.5" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
              <span className="font-bold text-sm" style={{ color: 'var(--color-green)' }}>{savedMessage}</span>
            </div>
          ) : selected && (
            <Btn onClick={saveVoice} disabled={!selectedIsReady || saving || recording} size="xl" variant="primary">
              {saving ? 'Saving…' : 'Save Voice'}
            </Btn>
          )}
          <Btn onClick={() => navigate('user-home')} variant="secondary" size="lg">
            {appState.hasVoice ? 'Back to Home' : 'Skip for Now'}
          </Btn>
        </div>
      </div>
      <BottomNav current="voice-setup" navigate={navigate} />
    </ScreenShell>
  )
}

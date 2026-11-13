import { useState } from 'react'
import { Screen, AppState } from '../App'
import { ScreenShell, BottomNav } from '../components/ui'

// ─── Tutorial bottom-sheet ────────────────────────────────────────────────────

const STEPS = [
  {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>
      </svg>
    ),
    title: 'Record silent speech',
    body: 'Tap the record button, align your face with the guide, and mouth your phrase clearly. A few seconds is enough.',
  },
  {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
      </svg>
    ),
    title: 'Pick the right words',
    body: 'Wave reads your lips and suggests a few likely phrases. Choose the closest one, or edit it until it is exactly right.',
  },
  {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v2M9 12H3M21 12h-6M12 20v2M5.22 5.22l1.42 1.42M17.36 6.64l1.42-1.42M6.64 17.36l-1.42 1.42M18.78 18.78l-1.42-1.42"/>
        <circle cx="12" cy="12" r="4"/>
      </svg>
    ),
    title: 'Heard in your voice',
    body: 'Your confirmed phrase is spoken aloud using VoiceCraft — modeled from your own recorded samples.',
  },
]

function TutorialSheet({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0)
  const isLast = step === STEPS.length - 1
  const current = STEPS[step]

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40"
        style={{ background: 'rgba(0,0,0,0.35)', backdropFilter: 'blur(3px)' }}
        onClick={onDone}
      />
      {/* Sheet */}
      <div
        className="fixed bottom-0 left-0 right-0 z-50 mx-auto animate-fade-in"
        style={{ maxWidth: 430 }}
      >
        <div
          className="rounded-t-3xl px-6 pt-7 pb-10"
          style={{ background: 'var(--color-surface)', boxShadow: '0 -8px 40px rgba(0,0,0,0.15)' }}
        >
          {/* Icon + close */}
          <div className="flex items-start justify-between mb-5">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ background: 'var(--color-coral-lt)' }}
            >
              {current.icon}
            </div>
            <button
              onClick={onDone}
              className="w-9 h-9 flex items-center justify-center rounded-full"
              style={{ background: 'var(--color-bg)' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2.5" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12"/>
              </svg>
            </button>
          </div>

          <h2 className="text-[22px] font-bold mb-3" style={{ fontFamily: "'Inter:Bold', Inter, sans-serif", color: 'var(--color-text)' }}>
            {current.title}
          </h2>
          <p className="text-[15px] leading-relaxed mb-8" style={{ color: 'var(--color-muted)' }}>
            {current.body}
          </p>

          {/* Dots + buttons */}
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              {STEPS.map((_, i) => (
                <div
                  key={i}
                  className="rounded-full transition-all"
                  style={{
                    width: i === step ? 24 : 8,
                    height: 8,
                    background: i === step ? 'var(--color-coral)' : '#e0e0e0',
                  }}
                />
              ))}
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={onDone}
                className="text-[15px] font-semibold px-4 py-2"
                style={{ color: 'var(--color-muted)' }}
              >
                Skip
              </button>
              <button
                onClick={() => isLast ? onDone() : setStep(s => s + 1)}
                className="px-6 py-3 rounded-full text-[15px] font-bold text-white transition-all active:scale-[0.97]"
                style={{ background: 'var(--color-coral)', boxShadow: '0 4px 16px rgba(237,99,62,0.35)' }}
              >
                {isLast ? 'Get started' : 'Next'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

// ─── Home screen ─────────────────────────────────────────────────────────────

export default function UserHome({
  navigate,
  appState,
  updateState,
  darkMode,
  toggleDarkMode,
  onLogout,
}: {
  navigate: (s: Screen) => void
  appState: AppState
  updateState: (p: Partial<AppState>) => void
  darkMode: boolean
  toggleDarkMode: () => void
  onLogout: () => void
}) {
  const [showTutorial, setShowTutorial] = useState(!appState.hasSeenTutorial)

  const dismissTutorial = () => {
    setShowTutorial(false)
    updateState({ hasSeenTutorial: true })
  }

  return (
    <ScreenShell className="!min-h-0 h-svh overflow-hidden">
      {/* Top nav */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 pt-14 pb-4">
        <div className="flex items-center gap-2">
          <svg
            width="32"
            height="32"
            viewBox="0 0 64 64"
            fill="none"
            stroke="var(--color-muted)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            role="img"
            aria-label="Wave logo"
          >
            <defs>
              <clipPath id="wave-logo-clip">
                <circle cx="32" cy="32" r="27"/>
              </clipPath>
            </defs>
            <circle cx="32" cy="32" r="27"/>
            <g clipPath="url(#wave-logo-clip)">
              <path d="M2 39c10 0 17-16 30-16s20 16 30 16"/>
              <path d="M1 46c11 0 18-15 31-15s20 15 31 15"/>
              <path d="M0 53c12 0 19-14 32-14s20 14 32 14"/>
              <path d="M2 60c11 0 18-13 30-13s19 13 30 13"/>
            </g>
          </svg>
          <span className="text-base font-bold" style={{ color: 'var(--color-text)' }}>Wave</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={darkMode}
            className="w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-95"
            style={{ background: 'var(--color-surface)', boxShadow: '0 1px 6px rgba(0,0,0,0.07)' }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2" strokeLinecap="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
          </button>
          <button
            onClick={onLogout}
            className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ background: 'var(--color-surface)', boxShadow: '0 1px 6px rgba(0,0,0,0.07)' }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2" strokeLinecap="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Main content — scrollable but won't push nav out */}
      <div className="flex-1 overflow-y-auto px-6 flex flex-col" style={{ paddingBottom: '16px' }}>
        <h1
          className="text-[32px] font-bold leading-tight mb-6"
          style={{ fontFamily: "'Inter:Bold', Inter, sans-serif", color: 'var(--color-text)' }}
        >
          Ready to speak?
        </h1>

        {/* Voice setup nudge (if not done) */}
        {!appState.hasVoice && (
          <button
            onClick={() => navigate('voice-setup')}
            className="w-full flex items-center gap-4 px-5 py-4 rounded-2xl mb-8 text-left transition-all active:scale-[0.98]"
            style={{
              background: 'var(--color-coral-lt)',
              border: '1px solid rgba(237,99,62,0.2)',
            }}
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(237,99,62,0.12)' }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="2" strokeLinecap="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8"/>
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold mb-0.5" style={{ color: 'var(--color-text)' }}>Set up your voice</p>
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                Record a few samples so Wave can speak in your voice.
              </p>
            </div>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="2.5" strokeLinecap="round">
              <path d="M9 18l6-6-6-6"/>
            </svg>
          </button>
        )}

        {/* Big circular CTA */}
        <div className="flex flex-col items-center mb-8">
          <button
            onClick={() => navigate('pre-camera')}
            className="translate-btn flex flex-col items-center justify-center transition-all active:scale-[0.96]"
            style={{
              width: 200,
              height: 200,
              borderRadius: '50%',
              background: 'var(--color-coral)',
              boxShadow: '0 8px 40px rgba(237,99,62,0.4), 0 4px 4px rgba(0,0,0,0.25)',
              position: 'relative',
            }}
          >
            {/* Pulsing inner ring — animates on hover via CSS */}
            <div
              className="pulse-ring"
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                border: '1.5px solid rgba(255,255,255,0.35)',
                pointerEvents: 'none',
              }}
            />
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8"/>
            </svg>
            <span className="text-white font-bold text-base mt-2">Start translating</span>
          </button>
          <p className="text-sm text-center mt-4" style={{ color: 'var(--color-muted)' }}>
            Tap to open the camera and record your<br />silent speech.
          </p>
        </div>

        {/* List rows */}
        <div className="space-y-3 mt-auto">
          {[
            {
              icon: (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="2" strokeLinecap="round">
                  <path d="M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/>
                </svg>
              ),
              label: 'History',
              sub: 'View your saved phrases',
              action: () => navigate('history'),
            },
            {
              icon: (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="2" strokeLinecap="round">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8"/>
                </svg>
              ),
              label: 'Voice samples',
              sub: appState.hasVoice ? 'Voice ready ✓' : 'Not set up yet',
              action: () => navigate('voice-setup'),
            },
          ].map(({ icon, label, sub, action }) => (
            <button
              key={label}
              onClick={action}
              className="w-full flex items-center gap-4 px-5 py-4 rounded-2xl text-left transition-all active:scale-[0.98]"
              style={{ background: 'var(--color-surface)', boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'var(--color-coral-lt)' }}
              >
                {icon}
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>{label}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--color-muted)' }}>{sub}</p>
              </div>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2.5" strokeLinecap="round">
                <path d="M9 18l6-6-6-6"/>
              </svg>
            </button>
          ))}
        </div>

        {/* How to use Wave — lives in the scroll area */}
        <div className="flex justify-center pt-5 pb-2">
          <button
            onClick={() => setShowTutorial(true)}
            className="flex items-center gap-2 py-2 px-4 rounded-full transition-all active:scale-[0.97]"
            style={{ background: 'var(--color-surface)', boxShadow: '0 1px 6px rgba(0,0,0,0.06)' }}
          >
            <div
              className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ border: '1.5px solid var(--color-muted)' }}
            >
              <span className="text-[11px] font-bold leading-none" style={{ color: 'var(--color-muted)' }}>?</span>
            </div>
            <span className="text-sm font-medium" style={{ color: 'var(--color-muted)' }}>How to use Wave</span>
          </button>
        </div>
      </div>

      <BottomNav current="user-home" navigate={navigate} />

      {/* Tutorial overlay */}
      {showTutorial && <TutorialSheet onDone={dismissTutorial} />}
    </ScreenShell>
  )
}

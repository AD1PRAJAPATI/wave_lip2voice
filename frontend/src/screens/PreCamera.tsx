import { Screen } from '../App'

const TIPS = [
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18h6M12 2a7 7 0 0 1 7 7c0 2.6-1.4 4.9-3.5 6.2V17a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-1.8A7 7 0 0 1 12 2z"/>
      </svg>
    ),
    text: 'Find a well-lit spot and face the camera directly.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="12" cy="12" rx="9" ry="11"/>
        <ellipse cx="12" cy="15" rx="4" ry="2.5" stroke="var(--color-coral)" strokeWidth="1.5"/>
      </svg>
    ),
    text: 'Fit your face inside the guide, mouth in the highlighted zone.',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>
      </svg>
    ),
    text: 'Mouth your phrase clearly and naturally, then stop.',
  },
]

export default function PreCamera({ navigate }: { navigate: (s: Screen) => void }) {
  return (
    <div
      className="min-h-svh flex flex-col"
      style={{ background: 'var(--color-bg)' }}
    >
      {/* Close button */}
      <div className="px-5 pt-14">
        <button
          onClick={() => navigate('user-home')}
          className="w-10 h-10 flex items-center justify-center rounded-2xl"
          style={{ background: 'var(--color-surface)', boxShadow: '0 1px 6px rgba(0,0,0,0.08)' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Card */}
      <div
        className="rounded-t-3xl p-7 pb-12 animate-fade-in"
        style={{ background: 'var(--color-surface)', boxShadow: '0 -4px 24px rgba(0,0,0,0.06)' }}
      >
        {/* Camera icon badge */}
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center mb-6"
          style={{ background: 'var(--color-coral-lt)' }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--color-coral)" strokeWidth="1.8" strokeLinecap="round">
            <path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>
          </svg>
        </div>

        <h2
          className="text-2xl font-bold mb-6"
          style={{ fontFamily: "'Inter:Bold', Inter, sans-serif", color: 'var(--color-text)' }}
        >
          Before you record
        </h2>

        <div className="space-y-5 mb-8">
          {TIPS.map(({ icon, text }, i) => (
            <div key={i} className="flex items-start gap-4">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                style={{ background: 'var(--color-coral-lt)' }}
              >
                {icon}
              </div>
              <p className="text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
                {text}
              </p>
            </div>
          ))}
        </div>

        <button
          onClick={() => navigate('camera')}
          className="w-full py-4 rounded-2xl text-base font-bold text-white transition-all active:scale-[0.97]"
          style={{
            background: 'var(--color-coral)',
            boxShadow: '0 4px 24px rgba(237,99,62,0.45)',
          }}
        >
          Enable camera
        </button>
      </div>
    </div>
  )
}

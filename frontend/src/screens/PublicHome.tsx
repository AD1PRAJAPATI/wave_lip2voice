import { Screen } from '../App'
import { Btn } from '../components/ui'

export default function PublicHome({ navigate }: { navigate: (s: Screen) => void }) {
  return (
    <div className="min-h-svh flex flex-col" style={{ background: 'var(--color-bg)' }}>
      <div className="flex-1 flex flex-col items-center justify-center px-8 pt-24 pb-10">
        {/* Logo — natural aspect ratio, no square crop */}
        <div className="mb-10">
          <svg
            width="120"
            height="120"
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
              <clipPath id="public-wave-logo-clip">
                <circle cx="32" cy="32" r="27"/>
              </clipPath>
            </defs>
            <circle cx="32" cy="32" r="27"/>
            <g clipPath="url(#public-wave-logo-clip)">
              <path d="M2 39c10 0 17-16 30-16s20 16 30 16"/>
              <path d="M1 46c11 0 18-15 31-15s20 15 31 15"/>
              <path d="M0 53c12 0 19-14 32-14s20 14 32 14"/>
              <path d="M2 60c11 0 18-13 30-13s19 13 30 13"/>
            </g>
          </svg>
        </div>

        <h1
          className="text-4xl font-bold text-center mb-3 leading-tight"
          style={{ color: 'var(--color-text)', fontFamily: "'DM Sans', sans-serif", fontWeight: 800, letterSpacing: '-0.02em' }}
        >
          Wave
        </h1>

        <p className="text-base text-center leading-relaxed mb-12" style={{ color: 'var(--color-muted)', fontFamily: "'DM Sans', sans-serif" }}>
          Communicate through lip-reading
        </p>

        <div className="w-full space-y-3">
          <Btn onClick={() => navigate('login')} size="xl">Get Started</Btn>
          <Btn onClick={() => navigate('login')} variant="secondary" size="lg">
            Sign in to existing account
          </Btn>
        </div>
      </div>
    </div>
  )
}

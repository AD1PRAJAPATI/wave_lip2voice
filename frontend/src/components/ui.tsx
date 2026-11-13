import { ReactNode } from 'react'
import type { Screen } from '../App'

export function ScreenShell({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`min-h-svh flex flex-col ${className}`} style={{ background: 'var(--color-bg)' }}>
      {children}
    </div>
  )
}

export function TopBar({
  title,
  onBack,
  action,
}: {
  title?: string
  onBack?: () => void
  action?: ReactNode
}) {
  return (
    <header className="flex items-center justify-between px-5 pt-14 pb-2">
      <div className="w-9">
        {onBack && (
          <button
            onClick={onBack}
            className="w-9 h-9 flex items-center justify-center rounded-full"
            style={{ background: 'var(--color-surface)', boxShadow: '0 1px 6px rgba(0,0,0,0.08)' }}
            aria-label="Go back"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-text)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 5l-7 7 7 7" />
            </svg>
          </button>
        )}
      </div>
      {title && (
        <span className="text-[15px] font-semibold" style={{ color: 'var(--color-text)' }}>{title}</span>
      )}
      <div className="w-9 flex justify-end">{action}</div>
    </header>
  )
}

export function Btn({
  children,
  onClick,
  variant = 'primary',
  size = 'lg',
  fullWidth = true,
  disabled = false,
  className = '',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'
  size?: 'sm' | 'md' | 'lg' | 'xl'
  fullWidth?: boolean
  disabled?: boolean
  className?: string
}) {
  const heights: Record<string, number> = { sm: 40, md: 48, lg: 54, xl: 58 }
  const sizes:   Record<string, string> = { sm: '13px', md: '15px', lg: '16px', xl: '17px' }

  const bg: Record<string, string> = {
    primary:   disabled ? '#f2c0b0' : 'var(--color-coral)',
    secondary: 'var(--color-surface)',
    ghost:     'transparent',
    danger:    disabled ? '#ffb3af' : 'var(--color-red)',
    success:   disabled ? '#a8e6bc' : 'var(--color-green)',
  }
  const color: Record<string, string> = {
    primary:   'white',
    secondary: 'var(--color-text)',
    ghost:     'var(--color-coral)',
    danger:    'white',
    success:   'white',
  }
  const shadow: Record<string, string> = {
    primary:   disabled ? 'none' : '0 4px 16px rgba(237,99,62,0.35)',
    secondary: '0 1px 6px rgba(0,0,0,0.08)',
    ghost:     'none',
    danger:    disabled ? 'none' : '0 4px 16px rgba(255,59,48,0.3)',
    success:   disabled ? 'none' : '0 4px 16px rgba(52,199,89,0.3)',
  }

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center font-semibold transition-all active:scale-[0.97] ${fullWidth ? 'w-full' : ''} ${className}`}
      style={{
        height: heights[size],
        fontSize: sizes[size],
        borderRadius: 999,
        background: bg[variant],
        color: color[variant],
        boxShadow: shadow[variant],
        cursor: disabled ? 'not-allowed' : 'pointer',
        letterSpacing: '0.01em',
      }}
    >
      {children}
    </button>
  )
}

export function Card({ children, className = '', style = {} }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={`rounded-3xl p-5 ${className}`}
      style={{ background: 'var(--color-surface)', boxShadow: '0 2px 16px rgba(0,0,0,0.06)', ...style }}
    >
      {children}
    </div>
  )
}

/** The wave-lips logo from the Figma design */
export function AppLogo({ size = 64 }: { size?: number }) {
  return Logo({ size })
}

/** @deprecated use AppLogo */
export function Logo({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      preserveAspectRatio="xMidYMid meet"
      className="flex-none"
      fill="none"
      stroke="var(--color-muted)"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="Wave logo"
    >
      <defs>
        <clipPath id="app-wave-logo-clip">
          <circle cx="32" cy="32" r="27"/>
        </clipPath>
      </defs>
      <circle cx="32" cy="32" r="27"/>
      <g clipPath="url(#app-wave-logo-clip)">
        <path d="M2 39c10 0 17-16 30-16s20 16 30 16"/>
        <path d="M1 46c11 0 18-15 31-15s20 15 31 15"/>
        <path d="M0 53c12 0 19-14 32-14s20 14 32 14"/>
        <path d="M2 60c11 0 18-13 30-13s19 13 30 13"/>
      </g>
    </svg>
  )
}

export function Chip({ children, color = 'coral' }: { children: ReactNode; color?: 'coral' | 'green' | 'muted' }) {
  const styles: Record<string, { bg: string; text: string }> = {
    coral: { bg: 'var(--color-coral-lt)', text: 'var(--color-coral)' },
    green: { bg: 'var(--color-green-lt)', text: 'var(--color-green)' },
    muted: { bg: 'var(--color-surface2)', text: 'var(--color-muted)' },
  }
  return (
    <span
      className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold"
      style={{ background: styles[color].bg, color: styles[color].text }}
    >
      {children}
    </span>
  )
}

// ─── Bottom navigation bar ───────────────────────────────────────────────────

const NAV_ITEMS: { id: Screen; label: string; icon: (active: boolean) => ReactNode }[] = [
  {
    id: 'user-home',
    label: 'Home',
    icon: (active) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke={active ? 'var(--color-coral)' : 'var(--color-muted)'}
        strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9.5z"/>
        <path d="M9 21V12h6v9"/>
      </svg>
    ),
  },
  {
    id: 'pre-camera',
    label: 'Translate',
    icon: (active) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke={active ? 'var(--color-coral)' : 'var(--color-muted)'}
        strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/>
        <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8"/>
      </svg>
    ),
  },
  {
    id: 'history',
    label: 'History',
    icon: (active) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke={active ? 'var(--color-coral)' : 'var(--color-muted)'}
        strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/>
      </svg>
    ),
  },
  {
    id: 'voice-setup',
    label: 'Voice',
    icon: (active) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke={active ? 'var(--color-coral)' : 'var(--color-muted)'}
        strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/>
        <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
        <line x1="12" y1="19" x2="12" y2="22"/>
      </svg>
    ),
  },
]

export function BottomNav({
  current,
  navigate,
}: {
  current: Screen
  navigate: (s: Screen) => void
}) {
  return (
    <nav
      className="sticky bottom-0 left-0 right-0 flex items-stretch"
      style={{
        background: 'var(--color-surface)',
        borderTop: '1px solid var(--color-border)',
        paddingTop: '10px',
        paddingBottom: '10px',
      }}
    >
      {NAV_ITEMS.map(({ id, label, icon }) => {
        const active = current === id
        return (
          <button
            key={id}
            onClick={() => navigate(id)}
            className="flex-1 flex flex-col items-center justify-center gap-1 py-3 transition-all"
            style={{ color: active ? 'var(--color-coral)' : 'var(--color-muted)' }}
          >
            {icon(active)}
            <span className="text-[10px] font-semibold">{label}</span>
          </button>
        )
      })}
    </nav>
  )
}

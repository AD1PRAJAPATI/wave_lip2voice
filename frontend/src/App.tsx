import React, { useEffect, useState } from 'react'
import PublicHome from './screens/PublicHome'
import Login from './screens/Login'
import UserHome from './screens/UserHome'
import VoiceSetup from './screens/VoiceSetup'
import Camera from './screens/Camera'
import RecordingReview from './screens/RecordingReview'
import Processing from './screens/Processing'
import TextOptions from './screens/TextOptions'
import ConfirmEdit from './screens/ConfirmEdit'
import VoicePlayback from './screens/VoicePlayback'
import Feedback from './screens/Feedback'
import History from './screens/History'
import PreCamera from './screens/PreCamera'
import * as api from './lib/api'
import type { Phrase } from './lib/api'

export type Screen =
  | 'public-home'
  | 'login'
  | 'user-home'
  | 'voice-setup'
  | 'pre-camera'
  | 'camera'
  | 'recording-review'
  | 'processing'
  | 'text-options'
  | 'confirm-edit'
  | 'voice-playback'
  | 'feedback'
  | 'history'

export interface AppState {
  isLoggedIn: boolean
  username: string
  token: string | null
  hasVoice: boolean
  voices: VoiceProfile[]
  activeVoiceId: string
  hasSeenTutorial: boolean
  selectedPhrase: string
  videoBlob: Blob | null
  translationId: string
  phrases: Phrase[]
}

export interface VoiceProfile {
  id: string
  name: string
  method: 'upload' | 'record' | 'demo'
}

const TOKEN_KEY = 'wave-token'

const INITIAL_STATE: AppState = {
  isLoggedIn: false,
  username: '',
  token: null,
  hasVoice: false,
  voices: [],
  activeVoiceId: '',
  hasSeenTutorial: false,
  selectedPhrase: '',
  videoBlob: null,
  translationId: '',
  phrases: [],
}

export default function App() {
  const [darkMode, setDarkMode] = useState(() => window.localStorage.getItem('wave-theme') === 'dark')
  const [screen, setScreen] = useState<Screen>('public-home')
  const [appState, setAppState] = useState<AppState>(INITIAL_STATE)
  const [authChecked, setAuthChecked] = useState(false)

  const navigate = (s: Screen) => setScreen(s)

  const updateState = (patch: Partial<AppState>) => setAppState(prev => ({ ...prev, ...patch }))

  useEffect(() => {
    const theme = darkMode ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('wave-theme', theme)
  }, [darkMode])

  // Rehydrate a session from a token saved in a previous visit, if any.
  useEffect(() => {
    const token = window.localStorage.getItem(TOKEN_KEY)
    if (!token) {
      setAuthChecked(true)
      return
    }
    ;(async () => {
      try {
        const [identity, voiceRecords] = await Promise.all([api.me(token), api.listVoices(token)])
        const voices: VoiceProfile[] = voiceRecords.map(v => ({
          id: v.id,
          name: v.name || 'Saved voice',
          method: (v.method as VoiceProfile['method']) || 'upload',
        }))
        updateState({
          isLoggedIn: true,
          token,
          username: identity.username,
          voices,
          hasVoice: voices.length > 0,
          activeVoiceId: voices[0]?.id ?? '',
        })
        setScreen('user-home')
      } catch {
        window.localStorage.removeItem(TOKEN_KEY)
      } finally {
        setAuthChecked(true)
      }
    })()
  }, [])

  const onAuthenticated = (auth: { token: string; username: string }) => {
    window.localStorage.setItem(TOKEN_KEY, auth.token)
    updateState({ isLoggedIn: true, token: auth.token, username: auth.username })
  }

  const logout = async () => {
    if (appState.token) {
      try {
        await api.logout(appState.token)
      } catch {
        // best-effort — fall through and clear local state regardless
      }
    }
    window.localStorage.removeItem(TOKEN_KEY)
    setAppState(INITIAL_STATE)
    navigate('public-home')
  }

  const screens: Record<Screen, React.ReactElement> = {
    'public-home': <PublicHome navigate={navigate} />,
    'login': <Login navigate={navigate} onAuthenticated={onAuthenticated} />,
    'user-home': (
      <UserHome
        navigate={navigate}
        appState={appState}
        updateState={updateState}
        darkMode={darkMode}
        toggleDarkMode={() => setDarkMode(current => !current)}
        onLogout={logout}
      />
    ),
    'voice-setup': <VoiceSetup navigate={navigate} appState={appState} updateState={updateState} />,
    'pre-camera': <PreCamera navigate={navigate} />,
    'camera': <Camera navigate={navigate} updateState={updateState} />,
    'recording-review': <RecordingReview navigate={navigate} appState={appState} updateState={updateState} />,
    'processing': <Processing navigate={navigate} appState={appState} updateState={updateState} />,
    'text-options': <TextOptions navigate={navigate} appState={appState} updateState={updateState} />,
    'confirm-edit': <ConfirmEdit navigate={navigate} appState={appState} updateState={updateState} />,
    'voice-playback': <VoicePlayback navigate={navigate} appState={appState} />,
    'feedback': <Feedback navigate={navigate} appState={appState} />,
    'history': <History navigate={navigate} appState={appState} />,
  }

  return (
    <div
      className="min-h-svh flex items-start justify-center"
      data-theme={darkMode ? 'dark' : 'light'}
      style={{ background: 'var(--color-bg)' }}
    >
      <div
        className="relative w-full"
        style={{
          maxWidth: '430px',
          minHeight: '100svh',
          background: 'var(--color-bg)',
        }}
      >
        {authChecked && (
          <div key={screen} className="animate-fade-in">
            {screens[screen]}
          </div>
        )}
      </div>
    </div>
  )
}

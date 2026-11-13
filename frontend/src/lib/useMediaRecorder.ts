import { useCallback, useEffect, useRef, useState } from 'react'

export type RecorderState = 'idle' | 'requesting' | 'ready' | 'recording' | 'stopped' | 'denied'

// Explicit, broadly-playable candidates, picked with MediaRecorder.isTypeSupported
// rather than trusting whatever the browser would pick as an unstated default —
// letting the browser choose can land on a container/codec combination that the
// SAME browser's <video>/<audio> then refuses to play back from a blob URL
// ("no supported sources"), even though the bytes are perfectly valid.
const VIDEO_MIME_CANDIDATES = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4']
const AUDIO_MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']

function pickMimeType(candidates: string[]): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return undefined
  return candidates.find(type => MediaRecorder.isTypeSupported(type))
}

/**
 * Wraps getUserMedia + MediaRecorder for both the silent-video camera capture
 * and the voice-sample mic capture.
 *
 * start/stop/reset/release all have stable identities (read the current
 * stream via a ref, not a `stream`-dependent closure) so that a consumer's
 * `useEffect(() => release, [release])` only fires its cleanup on true
 * unmount — not every time the stream itself changes, which would otherwise
 * tear down the just-granted stream in the same tick it was granted.
 */
export function useMediaRecorder() {
  const [state, setState] = useState<RecorderState>('idle')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const clearTimer = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const requestAccess = useCallback(async (constraints: MediaStreamConstraints) => {
    setState('requesting')
    setError(null)
    try {
      const media = await navigator.mediaDevices.getUserMedia(constraints)
      streamRef.current = media
      setStream(media)
      setState('ready')
      return media
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not access the camera or microphone.')
      setState('denied')
      return null
    }
  }, [])

  const start = useCallback(() => {
    const currentStream = streamRef.current
    if (!currentStream) return
    chunksRef.current = []
    const hasVideo = currentStream.getVideoTracks().length > 0
    const mimeType = pickMimeType(hasVideo ? VIDEO_MIME_CANDIDATES : AUDIO_MIME_CANDIDATES)
    const recorder = mimeType ? new MediaRecorder(currentStream, { mimeType }) : new MediaRecorder(currentStream)
    recorder.ondataavailable = e => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }
    recorder.start()
    recorderRef.current = recorder
    setElapsedSeconds(0)
    setState('recording')
    timerRef.current = setInterval(() => setElapsedSeconds(s => s + 1), 1000)
  }, [])

  const stop = useCallback((): Promise<Blob> => {
    return new Promise(resolve => {
      const recorder = recorderRef.current
      clearTimer()
      if (!recorder || recorder.state === 'inactive') {
        resolve(new Blob(chunksRef.current, { type: 'video/webm' }))
        setState('stopped')
        return
      }
      recorder.onstop = () => {
        // Use only the base container (e.g. "video/webm"), not the full
        // negotiated mimeType with codecs — some browsers report a codecs
        // string that implies an audio track (e.g. "...,opus") even when
        // the recorded stream has no audio, and tagging the blob with that
        // mismatched type makes <video>/<audio> refuse to play it at all
        // ("no supported sources") despite the bytes being perfectly valid.
        const baseType = (recorder.mimeType || 'video/webm').split(';')[0]
        resolve(new Blob(chunksRef.current, { type: baseType }))
        setState('stopped')
      }
      recorder.stop()
    })
  }, [])

  const reset = useCallback(() => {
    clearTimer()
    setElapsedSeconds(0)
    setState(streamRef.current ? 'ready' : 'idle')
  }, [])

  const release = useCallback(() => {
    clearTimer()
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    }
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    setStream(null)
    setState('idle')
  }, [])

  useEffect(() => clearTimer, [])

  return { state, elapsedSeconds, error, stream, requestAccess, start, stop, reset, release }
}

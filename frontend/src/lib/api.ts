/** Every call to the Wave backend lives here. Login itself goes to Cognito, see auth.ts. */
import { accessToken } from './auth'

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080').replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export interface Phrase {
  rank: number
  text: string
  confidence: number
}

export interface VoiceRecord {
  id: string
  name: string | null
  method: string | null
  created_at: number
}

async function authHeaders(): Promise<HeadersInit> {
  const token = await accessToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json()
    if (typeof body?.detail === 'string') return body.detail
  } catch {
    // body wasn't JSON — fall through to the generic message below
  }
  return response.statusText || `Request failed with status ${response.status}`
}

async function asJson<T>(pending: Promise<Response>): Promise<T> {
  const response = await pending
  if (!response.ok) throw new ApiError(response.status, await parseErrorMessage(response))
  return response.json() as Promise<T>
}

// ─── Account ──────────────────────────────────────────────────────────────

export async function me(): Promise<{ user_id: string; username: string }> {
  return asJson(fetch(`${BASE_URL}/me`, { headers: await authHeaders() }))
}

// ─── Voices ───────────────────────────────────────────────────────────────

export async function listVoices(): Promise<VoiceRecord[]> {
  return asJson(fetch(`${BASE_URL}/voices`, { headers: await authHeaders() }))
}

export async function createVoice(
  sample: Blob,
  name: string,
  method: 'record' | 'upload',
): Promise<{ voice_id: string }> {
  const form = new FormData()
  form.append('sample', sample, 'sample.audio')
  form.append('name', name)
  form.append('method', method)
  return asJson(
    fetch(`${BASE_URL}/voices`, {
      method: 'POST',
      headers: await authHeaders(),
      body: form,
    }),
  )
}

// ─── Translations ─────────────────────────────────────────────────────────

export interface TranslationResult {
  translation_id: string
  phrases: Phrase[]
  time_taken_ms: number
}

export async function createTranslation(video: Blob, signal?: AbortSignal): Promise<TranslationResult> {
  const form = new FormData()
  form.append('video', video, 'clip.video')
  return asJson(
    fetch(`${BASE_URL}/translations`, {
      method: 'POST',
      headers: await authHeaders(),
      body: form,
      signal,
    }),
  )
}

export async function speakTranslation(
  translationId: string,
  text: string,
  voiceId: string,
): Promise<Blob> {
  const response = await fetch(`${BASE_URL}/translations/${translationId}/speak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({ text, voice_id: voiceId }),
  })
  if (!response.ok) throw new ApiError(response.status, await parseErrorMessage(response))
  return response.blob()
}

export async function chooseTranslation(
  translationId: string,
  chosenPhrase: string | null,
  finalText: string,
): Promise<void> {
  await asJson(
    fetch(`${BASE_URL}/translations/${translationId}/choose`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify({ chosen_phrase: chosenPhrase, final_text: finalText }),
    }),
  )
}

// ─── History ──────────────────────────────────────────────────────────────

export interface HistoryRecord {
  id: string
  translation_id: string
  phrase: string
  voice_id: string | null
  created_at: number
}

export async function listHistory(): Promise<HistoryRecord[]> {
  return asJson(fetch(`${BASE_URL}/history`, { headers: await authHeaders() }))
}

export async function getHistorySpeech(translationId: string): Promise<Blob> {
  const response = await fetch(`${BASE_URL}/translations/${translationId}/audio`, { headers: await authHeaders() })
  if (!response.ok) throw new ApiError(response.status, await parseErrorMessage(response))
  return response.blob()
}

// ─── Feedback ─────────────────────────────────────────────────────────────

export type Accuracy = 'exact' | 'edited' | 'wrong'

export async function submitFeedback(
  translationId: string,
  payload: { accuracy: Accuracy | null; rating: number | null; comment: string },
): Promise<void> {
  await asJson(
    fetch(`${BASE_URL}/translations/${translationId}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify({ accuracy: payload.accuracy, voice_rating: payload.rating, comment: payload.comment }),
    }),
  )
}

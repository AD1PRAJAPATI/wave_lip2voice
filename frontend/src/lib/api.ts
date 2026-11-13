/** Every call to the Wave backend lives here. */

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

function authHeaders(token: string | null): HeadersInit {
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

// ─── Auth ─────────────────────────────────────────────────────────────────

export interface AuthResult {
  token: string
  user_id: string
  username: string
}

export function signup(username: string, password: string): Promise<AuthResult> {
  return asJson(
    fetch(`${BASE_URL}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    }),
  )
}

export function login(username: string, password: string): Promise<AuthResult> {
  return asJson(
    fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    }),
  )
}

export async function logout(token: string): Promise<void> {
  const response = await fetch(`${BASE_URL}/auth/logout`, {
    method: 'POST',
    headers: authHeaders(token),
  })
  if (!response.ok && response.status !== 401) {
    throw new ApiError(response.status, await parseErrorMessage(response))
  }
}

export function me(token: string): Promise<{ user_id: string; username: string }> {
  return asJson(fetch(`${BASE_URL}/auth/me`, { headers: authHeaders(token) }))
}

// ─── Voices ───────────────────────────────────────────────────────────────

export function listVoices(token: string): Promise<VoiceRecord[]> {
  return asJson(fetch(`${BASE_URL}/voices`, { headers: authHeaders(token) }))
}

export function createVoice(
  token: string,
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
      headers: authHeaders(token),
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

export function createTranslation(token: string, video: Blob, signal?: AbortSignal): Promise<TranslationResult> {
  const form = new FormData()
  form.append('video', video, 'clip.video')
  return asJson(
    fetch(`${BASE_URL}/translations`, {
      method: 'POST',
      headers: authHeaders(token),
      body: form,
      signal,
    }),
  )
}

export async function speakTranslation(
  token: string,
  translationId: string,
  text: string,
  voiceId: string,
): Promise<Blob> {
  const response = await fetch(`${BASE_URL}/translations/${translationId}/speak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ text, voice_id: voiceId }),
  })
  if (!response.ok) throw new ApiError(response.status, await parseErrorMessage(response))
  return response.blob()
}

// ─── History ──────────────────────────────────────────────────────────────

export interface HistoryRecord {
  id: string
  translation_id: string
  phrase: string
  voice_id: string | null
  created_at: number
}

export function listHistory(token: string): Promise<HistoryRecord[]> {
  return asJson(fetch(`${BASE_URL}/history`, { headers: authHeaders(token) }))
}

export async function getHistorySpeech(token: string, historyId: string): Promise<Blob> {
  const response = await fetch(`${BASE_URL}/history/${historyId}/speech`, { headers: authHeaders(token) })
  if (!response.ok) throw new ApiError(response.status, await parseErrorMessage(response))
  return response.blob()
}

// ─── Feedback ─────────────────────────────────────────────────────────────

export function submitFeedback(
  token: string,
  payload: { translationId: string | null; accuracy: string | null; rating: number | null; comment: string },
): Promise<{ id: string }> {
  return asJson(
    fetch(`${BASE_URL}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify({
        translation_id: payload.translationId,
        accuracy: payload.accuracy,
        rating: payload.rating,
        comment: payload.comment,
      }),
    }),
  )
}

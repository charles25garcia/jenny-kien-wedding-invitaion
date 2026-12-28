export const MAX_UPLOAD_BYTES = 1024 ** 3
export const MAX_UPLOAD_FILES = 5
export const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']

export interface Attendee {
  id: number
  name: string
  confirmedAt: string
}

export interface AttendeePage {
  attendees: Attendee[]
  total: number
  matchedCount: number
}

export interface MediaItem {
  id: string
  name: string
  mime: string
  bytes: number
  uploadedAt: string
  url: string
}

export interface MediaPage {
  items: MediaItem[]
  total: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value))
}

export function isAttendeePage(value: unknown): value is AttendeePage {
  return isRecord(value) && isCount(value.total) && isCount(value.matchedCount)
    && value.matchedCount <= value.total && Array.isArray(value.attendees)
    && value.attendees.length <= value.matchedCount
    && value.attendees.every((item: unknown) => isRecord(item) && isCount(item.id) && item.id > 0
      && typeof item.name === 'string' && item.name.trim().length > 0 && isDate(item.confirmedAt))
}

export function isMediaItem(value: unknown): value is MediaItem {
  return isRecord(value) && typeof value.id === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value.id)
    && typeof value.name === 'string' && value.name.trim().length > 0
    && typeof value.mime === 'string' && MEDIA_TYPES.includes(value.mime)
    && isCount(value.bytes) && value.bytes > 0 && value.bytes <= MAX_UPLOAD_BYTES
    && isDate(value.uploadedAt) && value.url === `/api/media/${value.id}`
}

export function isMediaPage(value: unknown): value is MediaPage {
  return isRecord(value) && isCount(value.total) && Array.isArray(value.items)
    && value.items.length <= value.total && value.items.every(isMediaItem)
}

export async function requestGuestJson(url: string, options?: RequestInit): Promise<unknown> {
  const response = await fetch(url, options)
  const payload: unknown = await response.json()
  if (!response.ok) {
    throw new Error(isRecord(payload) && typeof payload.error === 'string'
      ? payload.error
      : `Request failed (${response.status}). Please try again.`)
  }
  return payload
}

export async function uploadGuestFile(file: File, signal: AbortSignal): Promise<unknown> {
  if (import.meta.env.VITE_UPLOAD_MODE !== 'chunked') {
    return requestGuestJson('/api/media', {
      method: 'POST', signal,
      headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name), 'X-Public-Sharing-Consent': 'true' },
      body: file,
    })
  }

  const session = await requestGuestJson('/api/uploads', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: file.name, mime: file.type, bytes: file.size, consent: true }),
  })
  if (!isRecord(session) || typeof session.id !== 'string'
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(session.id)
    || session.partBytes !== 8 * 1024 ** 2) {
    throw new Error('The upload server returned an invalid session.')
  }

  let completed = false
  try {
    for (let offset = 0, part = 1; offset < file.size; offset += session.partBytes, part++) {
      const response = await requestGuestJson(`/api/uploads/${session.id}/parts/${part}`, {
        method: 'PUT', signal, body: file.slice(offset, offset + session.partBytes),
      })
      if (!isRecord(response) || response.part !== part) throw new Error('The upload server returned an invalid part response.')
    }
    const result = await requestGuestJson(`/api/uploads/${session.id}/complete`, { method: 'POST', signal })
    completed = true
    return result
  } finally {
    if (!completed) {
      try {
        await requestGuestJson(`/api/uploads/${session.id}`, { method: 'DELETE' })
      } catch (error) {
        console.error('Unable to cancel interrupted upload', error)
      }
    }
  }
}

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, options) => {
    const url = String(input)
    if (url.startsWith('/api/attendees') && (!options?.method || options.method === 'GET')) {
      return new Response(JSON.stringify({ attendees: [], total: 0, matchedCount: 0 }))
    }
    if (url.startsWith('/api/media') && (!options?.method || options.method === 'GET')) {
      return new Response(JSON.stringify({ items: [], total: 0 }))
    }
    throw new Error(`Unexpected test request: ${url}`)
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

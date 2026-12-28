import { afterEach, describe, expect, it, vi } from 'vitest'
import { uploadGuestFile } from '../src/pages/invitation/guest-api'

const id = '00000000-0000-4000-8000-000000000001'
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status })

afterEach(() => vi.unstubAllEnvs())

describe('Cloudflare media uploads', () => {
  it('uploads parts in order and completes the session', async () => {
    vi.stubEnv('VITE_UPLOAD_MODE', 'chunked')
    const calls: string[] = []
    vi.mocked(fetch).mockImplementation(async (input, options) => {
      const path = String(input)
      calls.push(`${options?.method} ${path}`)
      if (path === '/api/uploads') {
        expect(JSON.parse(String(options?.body))).toEqual({ name: 'photo.png', mime: 'image/png', bytes: 8 * 1024 ** 2 + 1 })
        return json({ id, partBytes: 8 * 1024 ** 2 }, 201)
      }
      if (path.endsWith('/parts/1')) return json({ part: 1 })
      if (path.endsWith('/parts/2')) return json({ part: 2 })
      return json({ id })
    })
    const file = new File([new Uint8Array(8 * 1024 ** 2 + 1)], 'photo.png', { type: 'image/png' })
    expect(await uploadGuestFile(file, new AbortController().signal)).toEqual({ id })
    expect(calls).toEqual([
      'POST /api/uploads',
      `PUT /api/uploads/${id}/parts/1`,
      `PUT /api/uploads/${id}/parts/2`,
      `POST /api/uploads/${id}/complete`,
    ])
  })

  it('cancels the session if a part fails', async () => {
    vi.stubEnv('VITE_UPLOAD_MODE', 'chunked')
    const calls: string[] = []
    vi.mocked(fetch).mockImplementation(async (input, options) => {
      const path = String(input)
      calls.push(`${options?.method} ${path}`)
      if (path === '/api/uploads') return json({ id, partBytes: 8 * 1024 ** 2 }, 201)
      if (options?.method === 'DELETE') return json({ cancelled: true })
      return json({ error: 'Upload failed.' }, 500)
    })
    const file = new File(['photo'], 'photo.png', { type: 'image/png' })
    await expect(uploadGuestFile(file, new AbortController().signal)).rejects.toThrow('Upload failed.')
    expect(calls.at(-1)).toBe(`DELETE /api/uploads/${id}`)
  })
})

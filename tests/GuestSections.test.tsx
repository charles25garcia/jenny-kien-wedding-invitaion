import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AttendeesPage, AttendeesSection } from '../src/pages/invitation/AttendeesSection'
import { GuestMediaSection } from '../src/pages/invitation/GuestMediaSection'
import { RsvpSection } from '../src/pages/invitation/RsvpSection'
import { MAX_UPLOAD_BYTES, type MediaItem } from '../src/pages/invitation/guest-api'

const confirmedAt = '2026-12-27T00:00:00.000Z'
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status })

describe('guest sections', () => {
  it('shows attendee counts, searches names, and requests subsequent pages', async () => {
    const fetchGuests = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const query = new URL(String(input), 'http://localhost').searchParams
      const searching = query.get('search') === 'Ada'
      return json({
        attendees: [{ id: 1, name: searching ? 'Ada' : 'Guest', confirmedAt }],
        total: 21, matchedCount: searching ? 1 : 21,
      })
    })
    render(<AttendeesSection credential="test-password" />)
    expect(await screen.findByText('Confirmed attendees: 21')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next attendees' }))
    await waitFor(() => expect(fetchGuests).toHaveBeenCalledWith(expect.stringContaining('offset=20'), expect.anything()))
    await waitFor(() => expect(screen.getByRole('cell', { name: '21', exact: true })).toBeInTheDocument())
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Ada' } })
    expect(await screen.findByRole('cell', { name: 'Ada' })).toBeInTheDocument()
    expect(screen.getByText('Confirmed attendees: 21 | Matching names: 1')).toBeInTheDocument()
    expect(fetchGuests).toHaveBeenLastCalledWith(expect.stringContaining('search=Ada&limit=20&offset=0'),
      expect.objectContaining({ headers: { Authorization: 'Bearer test-password' } }))
  })

  it('rejects invalid attendee responses and permits refresh without displaying a false zero count', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json({ attendees: [], total: '0', matchedCount: 0 }))
      .mockResolvedValueOnce(json({ attendees: [], total: 0, matchedCount: 0 }))
    render(<AttendeesSection credential="test-password" />)
    expect(await screen.findByRole('alert')).toHaveTextContent('invalid response')
    expect(screen.queryByText('Confirmed attendees: 0')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Refresh attendees' }))
    expect(await screen.findByText('No confirmed attendees yet.')).toBeInTheDocument()
  })

  it('ignores an obsolete attendee response after the search changes', async () => {
    let resolveOld!: (response: Response) => void
    const oldRequest = new Promise<Response>((resolve) => { resolveOld = resolve })
    const fetchGuests = vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(oldRequest)
      .mockResolvedValueOnce(json({ attendees: [{ id: 2, name: 'New Guest', confirmedAt }], total: 2, matchedCount: 1 }))
    render(<AttendeesSection credential="test-password" />)
    await waitFor(() => expect(fetchGuests).toHaveBeenCalledTimes(1))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'New' } })
    expect(await screen.findByRole('cell', { name: 'New Guest' })).toBeInTheDocument()
    await act(async () => {
      resolveOld(json({ attendees: [{ id: 1, name: 'Old Guest', confirmedAt }], total: 1, matchedCount: 1 }))
    })
    expect(screen.queryByRole('cell', { name: 'Old Guest' })).not.toBeInTheDocument()
  })

  it.each(['confirmed', 'declined'] as const)('confirms, authenticates and refreshes deleted %s RSVPs', async (attendance) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
    let removed = false
    let attempts = 0
    const fetchGuests = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, options) => {
      if (options?.method === 'DELETE') {
        attempts++
        if (attempts === 1) return json({ error: 'Deletion failed.' }, 500)
        removed = true
        return json({ deleted: true, id: 1 })
      }
      return json({ attendees: removed ? [] : [{ id: 1, name: 'Guest', confirmedAt }], total: removed ? 0 : 1, matchedCount: removed ? 0 : 1 })
    })
    render(<AttendeesSection credential="test-password" attendance={attendance} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Delete RSVP for Guest' }))
    expect(confirm).toHaveBeenCalledWith('Permanently delete the RSVP for "Guest"?')
    expect(attempts).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: 'Delete RSVP for Guest' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Deletion failed.')
    expect(screen.getByRole('cell', { name: 'Guest' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Delete RSVP for Guest' }))
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'Guest' })).not.toBeInTheDocument())
    expect(fetchGuests).toHaveBeenCalledWith('/api/attendees/1', {
      method: 'DELETE', headers: { Authorization: 'Bearer test-password' },
    })
    expect(await screen.findByText(attendance === 'declined' ? 'No declined responses yet.' : 'No confirmed attendees yet.')).toBeInTheDocument()
  })

  it('returns to the previous page after deleting its last RSVP', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    let removed = false
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, options) => {
      if (options?.method === 'DELETE') {
        removed = true
        return json({ deleted: true, id: 21 })
      }
      const offset = new URL(String(input), 'http://localhost').searchParams.get('offset')
      return json({
        attendees: [{ id: offset === '20' ? 21 : 1, name: offset === '20' ? 'Last Guest' : 'First Guest', confirmedAt }],
        total: removed ? 20 : 21, matchedCount: removed ? 20 : 21,
      })
    })
    render(<AttendeesSection credential="test-password" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Next attendees' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete RSVP for Last Guest' }))
    expect(await screen.findByRole('cell', { name: 'First Guest' })).toBeInTheDocument()
    expect(screen.getByText('Confirmed attendees: 20')).toBeInTheDocument()
  })

  it('opens the guest media section when loaded with its direct link', () => {
    const previousUrl = window.location.href
    const scrollIntoView = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView })
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0)
      return 1
    })
    window.history.replaceState(null, '', '#guest-media')
    try {
      render(<GuestMediaSection />)
      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant' })
    } finally {
      window.history.replaceState(null, '', previousUrl)
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
    }
  })

  it('opens RSVP when loaded with its direct link', () => {
    const previousUrl = window.location.href
    const scrollIntoView = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView })
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0)
      return 1
    })
    window.history.replaceState(null, '', '#rsvp')
    try {
      render(<RsvpSection />)
      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant' })
    } finally {
      window.history.replaceState(null, '', previousUrl)
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
    }
  })

  it('does not correct the scroll after the visitor interacts with the page', async () => {
    const previousUrl = window.location.href
    const previousFonts = Object.getOwnPropertyDescriptor(document, 'fonts')
    let resolveFonts!: () => void
    const ready = new Promise<void>((resolve) => { resolveFonts = resolve })
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready } })
    const scrollIntoView = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView })
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0)
      return 1
    })
    window.history.replaceState(null, '', '#guest-media')
    try {
      render(<GuestMediaSection />)
      fireEvent.load(window)
      fireEvent.wheel(window)
      await act(async () => { resolveFonts(); await ready })
      expect(scrollIntoView).toHaveBeenCalledTimes(1)
    } finally {
      window.history.replaceState(null, '', previousUrl)
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
      if (previousFonts) Object.defineProperty(document, 'fonts', previousFonts)
      else Reflect.deleteProperty(document, 'fonts')
    }
  })

  it('enforces file limits and requires a selected file', async () => {
    const fetchGuests = vi.spyOn(globalThis, 'fetch')
    render(<GuestMediaSection />)
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    const picker = screen.getByLabelText('Photos and videos')
    const files = Array.from({ length: 6 }, (_, index) => new File(['photo'], `${index}.png`, { type: 'image/png' }))
    fireEvent.change(picker, { target: { files } })
    expect(screen.getByRole('alert')).toHaveTextContent('up to five files')
    const oversized = new File(['photo'], 'large.png', { type: 'image/png' })
    Object.defineProperty(oversized, 'size', { value: MAX_UPLOAD_BYTES + 1 })
    fireEvent.change(picker, { target: { files: [oversized] } })
    expect(screen.getByRole('alert')).toHaveTextContent('1 GB or smaller')
    fireEvent.submit(screen.getByRole('form', { name: 'Upload photos and videos' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose at least one file.')
    expect(fetchGuests.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(0)
  })

  it('keeps successful uploads and retries only remaining files after a full-disk error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const first = new File(['first'], 'first.png', { type: 'image/png' })
    const second = new File(['second'], 'second.png', { type: 'image/png' })
    const saved: MediaItem[] = []
    const uploadedNames: string[] = []
    let failSecond = true
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, options) => {
      if (options?.method !== 'POST') return json({ items: saved, total: saved.length })
      const file = options.body
      if (!(file instanceof File)) throw new Error('Expected a File request body')
      uploadedNames.push(file.name)
      if (file === second && failSecond) return json({ error: 'Upload storage is full.' }, 507)
      const id = `00000000-0000-4000-8000-00000000000${saved.length + 1}`
      const item = { id, name: file.name, mime: file.type, bytes: file.size, uploadedAt: confirmedAt, url: `/api/media/${id}` }
      saved.push(item)
      return json(item, 201)
    })
    render(<GuestMediaSection />)
    fireEvent.change(screen.getByLabelText('Photos and videos'), { target: { files: [first, second] } })
    fireEvent.submit(screen.getByRole('form'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Uploaded 1 of 2. Upload storage is full.')
    const remaining = screen.getByRole('list', { name: 'Files remaining to upload' })
    expect(within(remaining).queryByText(/first.png/)).not.toBeInTheDocument()
    expect(within(remaining).getByText(/second.png/)).toBeInTheDocument()
    failSecond = false
    fireEvent.submit(screen.getByRole('form'))
    expect(await screen.findByText('Uploaded 1 file. Your memories are now public.')).toBeInTheDocument()
    expect(uploadedNames).toEqual(['first.png', 'second.png', 'second.png'])
    expect(await screen.findByText('2 shared memories')).toBeInTheDocument()
  })

  it('prevents duplicate upload requests while a file is pending', async () => {
    let resolveUpload!: (response: Response) => void
    const pending = new Promise<Response>((resolve) => { resolveUpload = resolve })
    const file = new File(['photo'], 'photo.png', { type: 'image/png' })
    const fetchGuests = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, options) =>
      options?.method === 'POST' ? pending : json({ items: [], total: 0 }))
    render(<GuestMediaSection />)
    fireEvent.change(screen.getByLabelText('Photos and videos'), { target: { files: [file] } })
    fireEvent.submit(screen.getByRole('form'))
    fireEvent.submit(screen.getByRole('form'))
    expect(fetchGuests.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Uploading...' })).toBeDisabled()
    await act(async () => {
      const id = '00000000-0000-4000-8000-000000000001'
      resolveUpload(json({ id, name: file.name, mime: file.type, bytes: file.size, uploadedAt: confirmedAt, url: `/api/media/${id}` }, 201))
    })
    expect(await screen.findByText('Uploaded 1 file. Your memories are now public.')).toBeInTheDocument()
  })

  it('confirms public removal, reports failures, and refreshes the gallery after success', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const id = '00000000-0000-4000-8000-000000000001'
    const item = { id, name: 'photo.png', mime: 'image/png', bytes: 8, uploadedAt: confirmedAt, url: `/api/media/${id}` }
    let removed = false
    let attempts = 0
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
    const fetchGuests = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, options) => {
      if (options?.method === 'DELETE') {
        attempts++
        if (attempts === 1) return json({ error: 'Removal failed.' }, 500)
        removed = true
        return json({ deleted: true, id })
      }
      return json({ items: removed ? [] : [item], total: removed ? 0 : 1 })
    })
    render(<GuestMediaSection />)
    expect(await screen.findByRole('link', { name: 'Download all' })).toHaveAttribute('href', '/api/media/archive')
    fireEvent.click(await screen.findByRole('button', { name: 'Remove photo.png' }))
    expect(confirm).toHaveBeenCalled()
    expect(fetchGuests.mock.calls.filter(([, options]) => options?.method === 'DELETE')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo.png' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Removal failed.')
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo.png' }))
    expect(await screen.findByText('No photos or videos have been shared yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download all' })).toBeDisabled()
    expect(attempts).toBe(2)
  })

  it('discloses that RSVP responses are visible to the couple', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({ id: 1, name: 'Test Guest', firstName: 'Test', lastName: 'Guest', attending: true }, 201))
    render(<RsvpSection />)
    fireEvent.change(screen.getByRole('textbox', { name: 'First name*' }), { target: { value: 'Test' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Last name*' }), { target: { value: 'Guest' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Yes, I will attend' }))
    fireEvent.submit(screen.getByRole('form'))
    expect(await screen.findByRole('status')).toHaveTextContent('Your attendance has been confirmed')
    expect(screen.getByText(/attendance response will be saved and visible to the couple/i)).toBeInTheDocument()
  })

  it('requires the shared password before loading attendees and clears them on sign out', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchGuests = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json({ error: 'Invalid seating admin credentials.' }, 401))
      .mockImplementation(async (input) => {
        const declined = new URL(String(input), 'http://localhost').searchParams.get('attendance') === 'declined'
        return json({ attendees: [{ id: 1, name: declined ? 'Declined Guest' : 'Guest', confirmedAt }], total: 1, matchedCount: 1 })
      })
    render(<AttendeesPage />)
    expect(fetchGuests).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Shared password'), { target: { value: 'wrong-password' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Attendees login' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid seating admin credentials')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Shared password'), { target: { value: 'test-password' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Attendees login' }))
    expect(await screen.findByRole('cell', { name: 'Guest' })).toBeInTheDocument()
    expect(await screen.findByRole('cell', { name: 'Declined Guest' })).toBeInTheDocument()
    expect(fetchGuests).toHaveBeenCalledWith(expect.stringContaining('attendance=declined'),
      expect.objectContaining({ headers: { Authorization: 'Bearer test-password' } }))
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Shared password')).toHaveValue('')
  })

  it('searches and paginates declined responses separately', async () => {
    const fetchGuests = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const query = new URL(String(input), 'http://localhost').searchParams
      return json({ attendees: [{ id: 2, name: query.get('search') ? 'Ada Declined' : 'Declined Guest', confirmedAt }],
        total: 21, matchedCount: query.get('search') ? 1 : 21 })
    })
    render(<AttendeesSection credential="test-password" attendance="declined" />)
    expect(await screen.findByText('Declined responses: 21')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Declined responses' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next declined responses' }))
    await waitFor(() => expect(fetchGuests).toHaveBeenCalledWith(
      expect.stringContaining('offset=20&attendance=declined'), expect.anything()))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search declined responses' }), { target: { value: 'Ada' } })
    expect(await screen.findByRole('cell', { name: 'Ada Declined' })).toBeInTheDocument()
    expect(screen.getByText('Declined responses: 21 | Matching names: 1')).toBeInTheDocument()
    expect(fetchGuests).toHaveBeenLastCalledWith(expect.stringContaining('search=Ada&limit=20&offset=0&attendance=declined'),
      expect.objectContaining({ headers: { Authorization: 'Bearer test-password' } }))
  })
})

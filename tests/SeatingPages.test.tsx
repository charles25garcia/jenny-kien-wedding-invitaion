import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from '../src/App'
import { SeatingLookupPage, SeatingSetupPage } from '../src/pages/seating/SeatingPages'

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status })

describe('seating pages', () => {
  it('shows a table match and clears it when the name changes', async () => {
    const fetchSeats = vi.mocked(fetch).mockResolvedValue(json({ guest: { name: 'Ada Guest', tableNumber: 3 } }))
    render(<SeatingLookupPage />)
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Ada Guest' } })
    fireEvent.submit(screen.getByRole('form'))
    expect(await screen.findByRole('status')).toHaveTextContent('Table 3')
    expect(fetchSeats).toHaveBeenCalledWith('/api/seating?name=Ada+Guest', undefined)
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Other Guest' } })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('distinguishes an unassigned guest from a failed lookup', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(fetch).mockResolvedValueOnce(json({ guest: null })).mockResolvedValueOnce(json({ error: 'Please retry.' }, 503))
    render(<SeatingLookupPage />)
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Ada Guest' } })
    fireEvent.submit(screen.getByRole('form'))
    expect(await screen.findByRole('status')).toHaveTextContent('No table has been assigned')
    fireEvent.submit(screen.getByRole('form'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Please retry.')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('protects setup, defaults capacity to ten, and assigns a confirmed guest', async () => {
    const assignment = { id: 1, name: 'Ada Guest', tableId: 1 }
    const table = { id: 1, number: 2, capacity: 10 }
    let assigned = false
    const requests = vi.mocked(fetch).mockImplementation(async (input, options) => {
      const url = String(input)
      expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer test-password')
      if (url.startsWith('/api/attendees')) return json({ attendees: [{ id: 1, name: 'Ada Guest', confirmedAt: '2026-12-28T00:00:00Z' }], total: 1, matchedCount: 1 })
      if (options?.method === 'POST') {
        assigned = true
        return json(assignment, 201)
      }
      return json({ tables: [table], assignments: assigned ? [assignment] : [] })
    })
    render(<SeatingSetupPage />)
    expect(screen.queryByRole('form', { name: 'Assign guest' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Shared password'), { target: { value: 'test-password' } })
    fireEvent.submit(screen.getByRole('form'))
    expect(await screen.findByLabelText('Guest limit')).toHaveValue(10)
    fireEvent.submit(screen.getByRole('form', { name: 'Search confirmed guests' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Select Ada Guest' }))
    expect(screen.getByLabelText('Guest full name')).toHaveValue('Ada Guest')
    fireEvent.change(screen.getByLabelText('Table', { exact: true }), { target: { value: '1' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Assign guest' }))
    await waitFor(() => expect(screen.getByText('1 / 10 guests')).toBeInTheDocument())
    const guestTable = screen.getByRole('table', { name: 'Guests at table 2' })
    expect(within(guestTable).getByRole('rowheader', { name: 'Ada Guest' })).toBeInTheDocument()
    expect(within(guestTable).getByRole('button', { name: 'Edit Ada Guest' })).toBeInTheDocument()
    expect(within(guestTable).getByRole('button', { name: 'Remove Ada Guest' })).toBeInTheDocument()
    expect(requests).toHaveBeenCalledWith('/api/seating/admin/assignments', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ name: 'Ada Guest', tableId: 1 }),
    }))
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(screen.getByLabelText('Shared password')).toHaveValue('')
    expect(screen.queryByRole('form', { name: 'Assign guest' })).not.toBeInTheDocument()
  })

  it('renders the separate guest page without the invitation or setup form', () => {
    const previous = location.href
    history.replaceState(null, '', '/seating')
    try {
      render(<App />)
      expect(screen.getByRole('heading', { name: 'Find Your Table' })).toBeInTheDocument()
      expect(screen.queryByLabelText('Shared password')).not.toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Home' })).not.toBeInTheDocument()
    } finally {
      history.replaceState(null, '', previous)
    }
  })

  it('routes attendees to the password-protected page', () => {
    const previous = location.href
    history.replaceState(null, '', '/attendees')
    try {
      render(<App />)
      expect(screen.getByRole('form', { name: 'Attendees login' })).toBeInTheDocument()
      expect(screen.queryByRole('region', { name: 'Home' })).not.toBeInTheDocument()
    } finally {
      history.replaceState(null, '', previous)
    }
  })

  it('reports capacity conflicts without discarding the table edit', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(fetch).mockResolvedValueOnce(json({
      tables: [{ id: 1, number: 1, capacity: 10 }],
      assignments: [{ id: 1, name: 'Ada Guest', tableId: 1 }, { id: 2, name: 'Other Guest', tableId: 1 }],
    })).mockResolvedValueOnce(json({ error: 'Capacity is below the assigned guest count.' }, 409))
    render(<SeatingSetupPage />)
    fireEvent.change(screen.getByLabelText('Shared password'), { target: { value: 'test-password' } })
    fireEvent.submit(screen.getByRole('form'))
    fireEvent.click(await screen.findByRole('button', { name: 'Edit table 1' }))
    fireEvent.change(screen.getByLabelText('Guest limit'), { target: { value: '1' } })
    fireEvent.submit(screen.getByRole('form', { name: 'Save table' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Capacity is below')
    expect(screen.getByLabelText('Guest limit')).toHaveValue(1)
    expect(screen.getByRole('button', { name: 'Update table' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Delete table 1' })).toBeDisabled()
  })
})

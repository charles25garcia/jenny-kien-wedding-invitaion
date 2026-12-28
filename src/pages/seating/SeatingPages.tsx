import { useState, type FormEvent, type ReactNode } from 'react'
import { isAttendeePage, requestGuestJson } from '../invitation/guest-api'

interface SeatingTable { id: number, number: number, capacity: number }
interface Assignment { id: number, name: string, tableId: number }
interface Arrangement { tables: SeatingTable[], assignments: Assignment[] }
interface Lookup { guest: { name: string, tableNumber: number } | null }

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function positive(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function arrangement(value: unknown): value is Arrangement {
  return record(value) && Array.isArray(value.tables) && Array.isArray(value.assignments)
    && value.tables.every((item: unknown) => record(item) && positive(item.id) && positive(item.number) && positive(item.capacity))
    && value.assignments.every((item: unknown) => record(item) && positive(item.id) && typeof item.name === 'string' && positive(item.tableId))
}

function lookup(value: unknown): value is Lookup {
  return record(value) && (value.guest === null
    || (record(value.guest) && typeof value.guest.name === 'string' && positive(value.guest.tableNumber)))
}

function errorMessage(error: unknown) {
  console.error('Seating request failed', error)
  return error instanceof Error ? error.message : 'Unable to complete the request. Please try again.'
}

function Page({ title, children }: { title: string, children: ReactNode }) {
  return <main className="seating-page">
    <a href="/">Back to invitation</a>
    <h1>{title}</h1>
    {children}
  </main>
}

export function SeatingLookupPage() {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ name: string, tableNumber: number } | null | undefined>()

  async function search(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    setResult(undefined)
    try {
      const payload = await requestGuestJson(`/api/seating?${new URLSearchParams({ name: name.trim() })}`)
      if (!lookup(payload)) {
        throw new Error('The seating server returned an invalid response.')
      }
      setResult(payload.guest === null ? null : { name: payload.guest.name, tableNumber: payload.guest.tableNumber })
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  return <Page title="Find Your Table">
    <p>Enter your full name as provided to the couple.</p>
    <form className="seating-form seating-form-search" onSubmit={search} aria-label="Find your table" aria-busy={busy}>
      <label>Full name<input autoComplete="name" value={name} maxLength={120} required disabled={busy}
        onChange={(event) => { setName(event.target.value); setResult(undefined); setError(null) }} /></label>
      <button disabled={busy}>{busy ? 'Searching...' : 'Find my table'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result === null && <p role="status">No table has been assigned to this name. Check your full name or contact the couple.</p>}
    {result && <section className="seating-result" aria-label="Your table" role="status">
      <h2>{result.name}</h2><p>Table <strong>{result.tableNumber}</strong></p>
    </section>}
  </Page>
}

export function SeatingSetupPage() {
  const [password, setPassword] = useState('')
  const [credential, setCredential] = useState<string | null>(null)
  const [data, setData] = useState<Arrangement | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tableNumber, setTableNumber] = useState('1')
  const [capacity, setCapacity] = useState('10')
  const [editingTable, setEditingTable] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [tableId, setTableId] = useState('')
  const [editingGuest, setEditingGuest] = useState<number | null>(null)
  const [attendeeSearch, setAttendeeSearch] = useState('')
  const [attendees, setAttendees] = useState<{ id: number, name: string }[]>([])
  const [notice, setNotice] = useState<string | null>(null)

  async function load(key: string) {
    const payload = await requestGuestJson('/api/seating/admin', { headers: { Authorization: `Bearer ${key}` } })
    if (!arrangement(payload)) throw new Error('The seating server returned an invalid response.')
    setData(payload)
  }

  async function login(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await load(password)
      setCredential(password)
      setPassword('')
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function mutate(path: string, method: string, body?: object) {
    if (busy || !credential) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await requestGuestJson(`/api/seating/admin/${path}`, {
        method, headers: { Authorization: `Bearer ${credential}`, 'Content-Type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      await load(credential)
      setEditingTable(null)
      setEditingGuest(null)
      setName('')
      setNotice('Seating arrangement saved.')
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function searchAttendees(event: FormEvent) {
    event.preventDefault()
    if (busy || !credential) return
    setBusy(true)
    setError(null)
    try {
      const payload = await requestGuestJson(`/api/attendees?${new URLSearchParams({ search: attendeeSearch.trim(), limit: '50', offset: '0' })}`, {
        headers: { Authorization: `Bearer ${credential}` },
      })
      if (!isAttendeePage(payload)) throw new Error('The attendee server returned an invalid response.')
      setAttendees(payload.attendees)
      setNotice(payload.matchedCount > 50 ? 'Showing the first 50 matches. Refine your search to find more guests.' : `${payload.matchedCount} confirmed guests found.`)
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  return <Page title="Seating Arrangement Setup">
    <p>For Jenny and Paulo. Guest lookup: <a href="/seating">Find Your Table</a>.</p>
    {!credential || !data ? <form className="seating-form seating-form-search" onSubmit={login} aria-label="Seating setup login">
      <label>Shared password<input type="password" autoComplete="current-password" required value={password}
        disabled={busy} onChange={(event) => setPassword(event.target.value)} /></label>
      <button disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
    </form> : <>
      <button disabled={busy} onClick={() => { setCredential(null); setData(null); setAttendees([]); setNotice(null); setError(null) }}>Sign out</button>
      <section aria-labelledby="tables-title"><h2 id="tables-title">Tables</h2>
        <form className="seating-form" aria-label="Save table" onSubmit={(event) => {
          event.preventDefault()
          void mutate(editingTable ? `tables/${editingTable}` : 'tables', editingTable ? 'PUT' : 'POST',
            { number: Number(tableNumber), capacity: Number(capacity) })
        }}>
          <label>Table number<input type="number" min="1" max="999" step="1" required disabled={busy}
            value={tableNumber} onChange={(event) => setTableNumber(event.target.value)} /></label>
          <label>Guest limit<input type="number" min="1" max="100" step="1" required disabled={busy}
            value={capacity} onChange={(event) => setCapacity(event.target.value)} /></label>
          <div className="seating-actions">
            <button disabled={busy}>{editingTable ? 'Update table' : 'Add table'}</button>
            {editingTable && <button type="button" disabled={busy} onClick={() => { setEditingTable(null); setCapacity('10') }}>Cancel table edit</button>}
          </div>
        </form>
        {!data.tables.length && <p>Add a table to start assigning guests.</p>}
        <div className="seating-tables">{data.tables.map((table) => {
          const guests = data.assignments.filter((guest) => guest.tableId === table.id)
          return <article key={table.id}><h3>Table {table.number}</h3><p>{guests.length} / {table.capacity} guests</p>
            <div className="seating-actions">
              <button disabled={busy} onClick={() => { setEditingTable(table.id); setTableNumber(String(table.number)); setCapacity(String(table.capacity)) }}>Edit table {table.number}</button>
            <button disabled={busy || guests.length > 0} onClick={() => {
              if (window.confirm(`Delete empty table ${table.number}?`)) void mutate(`tables/${table.id}`, 'DELETE')
            }}>Delete table {table.number}</button>
            </div>
            <table className="seating-guest-table" aria-label={`Guests at table ${table.number}`}>
              <thead><tr><th scope="col">Guest</th><th scope="col">Actions</th></tr></thead>
              <tbody>{guests.map((guest) => <tr key={guest.id}>
                <th scope="row">{guest.name}</th>
                <td><div className="seating-actions">
                  <button aria-label={`Edit ${guest.name}`} disabled={busy}
                    onClick={() => { setEditingGuest(guest.id); setName(guest.name); setTableId(String(guest.tableId)) }}>Edit</button>
                  <button aria-label={`Remove ${guest.name}`} disabled={busy} onClick={() => {
                    if (window.confirm(`Remove the table assignment for ${guest.name}?`)) void mutate(`assignments/${guest.id}`, 'DELETE')
                  }}>Remove</button>
                </div></td>
              </tr>)}
                {!guests.length && <tr><td colSpan={2}>No guests assigned.</td></tr>}
              </tbody>
            </table>
          </article>
        })}</div>
      </section>
      <section aria-labelledby="guests-title"><h2 id="guests-title">Assign Guests</h2>
        <form className="seating-form seating-form-search" aria-label="Search confirmed guests" onSubmit={(event) => void searchAttendees(event)}>
          <label>Search confirmed RSVP guests<input value={attendeeSearch} maxLength={120} disabled={busy}
            onChange={(event) => setAttendeeSearch(event.target.value)} /></label>
          <button disabled={busy}>Search guests</button>
        </form>
        <ul>{attendees.map((guest) => <li className="seating-guest-row" key={guest.id}><span>{guest.name}</span><button disabled={busy}
          onClick={() => { setName(guest.name); setEditingGuest(null) }}>Select {guest.name}</button></li>)}</ul>
        <form className="seating-form" aria-label="Assign guest" onSubmit={(event) => {
          event.preventDefault()
          void mutate(editingGuest ? `assignments/${editingGuest}` : 'assignments', editingGuest ? 'PUT' : 'POST',
            { name: name.trim(), tableId: Number(tableId) })
        }}>
          <label>Guest full name<input value={name} maxLength={120} required disabled={busy}
            onChange={(event) => setName(event.target.value)} /></label>
          <label>Table<select value={tableId} required disabled={busy} onChange={(event) => setTableId(event.target.value)}>
            <option value="">Choose a table</option>{data.tables.map((table) => <option key={table.id} value={table.id}>Table {table.number}</option>)}
          </select></label>
          <div className="seating-actions">
            <button disabled={busy || !data.tables.length}>{editingGuest ? 'Update assignment' : 'Assign guest'}</button>
            {editingGuest && <button type="button" disabled={busy} onClick={() => { setEditingGuest(null); setName('') }}>Cancel guest edit</button>}
          </div>
        </form>
        <p>Manual additions are allowed. Use each guest's full name. Guests sharing a full name need distinct names agreed with the couple.</p>
      </section>
    </>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
  </Page>
}

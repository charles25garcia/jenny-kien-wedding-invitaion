import { useEffect, useId, useState } from 'react'
import { isAttendeePage, requestGuestJson, type AttendeePage } from './guest-api'

const PAGE_SIZE = 20

export function AttendeesSection({ refreshVersion = 0 }: { refreshVersion?: number }) {
  const searchId = useId()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [reload, setReload] = useState(0)
  const [data, setData] = useState<AttendeePage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    const timer = window.setTimeout(async () => {
      try {
        const query = new URLSearchParams({ search: search.trim(), limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) })
        const payload = await requestGuestJson(`/api/attendees?${query}`, { signal: controller.signal })
        if (!isAttendeePage(payload)) throw new Error('The attendee server returned an invalid response.')
        if (!controller.signal.aborted) setData(payload)
      } catch (requestError) {
        if (!controller.signal.aborted) {
          console.error('Unable to load attendees', requestError)
          setError(requestError instanceof Error ? requestError.message : 'Unable to load attendees. Please try again.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, search ? 200 : 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [search, page, reload, refreshVersion])

  return (
    <section id="attendees" aria-label="Attendees" className="guest-section">
      <div className="guest-content">
        <h2 className="guest-heading">Our Attendees</h2>
        <p className="guest-introduction">Guests who have confirmed they will attend. This list is public.</p>
        <div className="guest-card" aria-busy={loading}>
          <div className="guest-toolbar">
            <label htmlFor={searchId} className="guest-search">
              Search attendees
              <input id={searchId} type="search" value={search} maxLength={120}
                placeholder="Search by name"
                onChange={(event) => { setSearch(event.target.value); setPage(0) }} />
            </label>
            <button className="guest-button" type="button" disabled={loading}
              onClick={() => { setPage(0); setReload((value) => value + 1) }}>Refresh attendees</button>
          </div>
          {loading && <p role="status">Loading attendees...</p>}
          {error && <p className="guest-error" role="alert">{error}</p>}
          {!loading && !error && data && (
            <>
              <p className="guest-count" role="status">
                Confirmed attendees: {data.total}{search.trim() && ` | Matching names: ${data.matchedCount}`}
              </p>
              <div className="guest-table-wrap">
                <table className="guest-table" aria-label="Confirmed attendees">
                  <thead><tr><th scope="col">#</th><th scope="col">Name</th><th scope="col">Confirmed on</th></tr></thead>
                  <tbody>
                    {data.attendees.map((attendee, index) => (
                      <tr key={attendee.id}>
                        <td>{page * PAGE_SIZE + index + 1}</td>
                        <td>{attendee.name}</td>
                        <td><time dateTime={attendee.confirmedAt}>{new Date(attendee.confirmedAt).toLocaleDateString()}</time></td>
                      </tr>
                    ))}
                    {!data.attendees.length && <tr><td colSpan={3}>
                      {data.total ? 'No attendees match your search.' : 'No confirmed attendees yet.'}
                    </td></tr>}
                  </tbody>
                </table>
              </div>
              {data.matchedCount > PAGE_SIZE && (
                <div className="guest-pagination">
                  <button className="guest-button" type="button" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous attendees</button>
                  <span>Page {page + 1} of {Math.ceil(data.matchedCount / PAGE_SIZE)}</span>
                  <button className="guest-button" type="button" disabled={(page + 1) * PAGE_SIZE >= data.matchedCount}
                    onClick={() => setPage((value) => value + 1)}>Next attendees</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}

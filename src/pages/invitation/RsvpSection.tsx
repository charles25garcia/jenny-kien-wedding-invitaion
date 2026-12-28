import { useId, useRef, useState, type FormEvent } from 'react'
import { useInitialSectionLink } from './useInitialSectionLink'

interface RsvpConfirmation {
  id: number
  name: string
  firstName: string
  lastName: string
  attending: boolean
}

function isConfirmation(value: unknown): value is RsvpConfirmation {
  return typeof value === 'object' && value !== null
    && 'id' in value && typeof value.id === 'number' && Number.isSafeInteger(value.id) && value.id > 0
    && 'name' in value && typeof value.name === 'string'
    && 'firstName' in value && typeof value.firstName === 'string'
    && 'lastName' in value && typeof value.lastName === 'string'
    && 'attending' in value && typeof value.attending === 'boolean'
}

export function RsvpSection({ onSaved }: { onSaved?: () => void }) {
  const formId = useId()
  const sectionRef = useInitialSectionLink('rsvp')
  const submittingRef = useRef(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [attending, setAttending] = useState<boolean | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmation, setConfirmation] = useState<RsvpConfirmation | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current) return

    const trimmedFirstName = firstName.trim()
    const trimmedLastName = lastName.trim()
    if (!trimmedFirstName || !trimmedLastName || attending === null) {
      setError('Enter your first and last name and choose whether you will attend.')
      return
    }
    const fullName = `${trimmedFirstName} ${trimmedLastName}`
    if (fullName.length > 120 || /[\u0000-\u001f\u007f-\u009f]/.test(firstName + lastName)) {
      setError('Enter a first and last name totaling 120 characters or fewer, without control characters.')
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    setError(null)
    try {
      const response = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: trimmedFirstName, lastName: trimmedLastName, attending }),
      })
      const payload: unknown = await response.json()
      if (!response.ok) {
        setError(typeof payload === 'object' && payload !== null && 'error' in payload && typeof payload.error === 'string'
          ? payload.error
          : 'Unable to save your RSVP. Please try again.')
        return
      }
      if (!isConfirmation(payload) || payload.name !== fullName || payload.firstName !== trimmedFirstName
        || payload.lastName !== trimmedLastName || payload.attending !== attending) {
        setError('The RSVP server returned an invalid response. Please try again.')
        return
      }
      setConfirmation(payload)
      setFirstName('')
      setLastName('')
      setAttending(null)
      onSaved?.()
    } catch (requestError) {
      console.error('Unable to save RSVP', requestError)
      setError('Unable to save your RSVP. Please try again.')
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <section ref={sectionRef} id="rsvp" aria-label="RSVP" className="rsvp-section">
      <div className="rsvp-content">
        <h2 id="rsvp-title" className="rsvp-heading" aria-label="Kindly RSVP">
          <span>Kindly</span>
          <span>RSVP</span>
        </h2>
        <p className="rsvp-introduction">
          <span className="rsvp-deadline">Kindly RSVP by <strong><time dateTime="2027-01-30">JANUARY 30, 2027</time></strong>.</span>
          <br />We can't wait to share a day full of love, laughter, and unforgettable memories with you!
        </p>
        <form className="rsvp-form" aria-labelledby={`${formId}-title`} onSubmit={submit} aria-busy={submitting}>
          <h3 id={`${formId}-title`}>Confirm Your Attendance</h3>
          <label className="rsvp-name" htmlFor={`${formId}-first-name`}>
            First name*
            <input
              id={`${formId}-first-name`}
              name="firstName"
              autoComplete="given-name"
              value={firstName}
              onChange={(event) => { setFirstName(event.target.value); setConfirmation(null) }}
              maxLength={120}
              required
              disabled={submitting}
            />
          </label>
          <label className="rsvp-name" htmlFor={`${formId}-last-name`}>
            Last name*
            <input
              id={`${formId}-last-name`}
              name="lastName"
              autoComplete="family-name"
              value={lastName}
              onChange={(event) => { setLastName(event.target.value); setConfirmation(null) }}
              maxLength={120}
              required
              disabled={submitting}
            />
          </label>
          <fieldset className="rsvp-attendance" disabled={submitting}>
            <legend>Will you be attending our wedding?*</legend>
            {[true, false].map((choice) => (
              <label key={String(choice)} className="rsvp-choice" data-selected={attending === choice}>
                <input
                  className="sr-only"
                  type="radio"
                  name={`${formId}-attending`}
                  value={String(choice)}
                  checked={attending === choice}
                  onChange={() => { setAttending(choice); setConfirmation(null) }}
                  required
                />
                {choice ? 'Yes, I will attend' : 'No, I am unable to attend'}
              </label>
            ))}
          </fieldset>
          <button className="rsvp-submit" type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : 'RSVP'}
          </button>
          {error && <p className="rsvp-feedback rsvp-error" role="alert">{error}</p>}
          {confirmation && (
            <p className="rsvp-feedback" role="status">
              {confirmation.attending
                ? 'Thank you. Your attendance has been confirmed.'
                : 'Thank you. We’ve saved that you are unable to attend.'}
            </p>
          )}
          <p className="rsvp-privacy">Your name and attendance response will be saved. If you confirm attendance, your name will appear in the public attendee list. Never submit passwords.</p>
        </form>
      </div>
    </section>
  )
}

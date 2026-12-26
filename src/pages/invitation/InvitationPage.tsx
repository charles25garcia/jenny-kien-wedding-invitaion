import { invitation } from './invitation-content'

function BotanicalDetail() {
  return (
    <svg aria-hidden="true" className="h-20 w-20 text-sage" viewBox="0 0 80 80" fill="none">
      <path d="M19 69C28 54 38 40 61 12M31 51C21 52 16 47 15 39C23 38 30 42 31 51ZM40 39C39 29 44 23 52 21C53 29 49 35 40 39ZM48 29C48 20 53 15 61 12C62 20 57 26 48 29ZM26 58C35 59 42 55 44 47C35 46 29 50 26 58Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function UnavailableAction({ children }: { children: string }) {
  return (
    <button className="mt-5 cursor-not-allowed rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-muted" type="button" disabled>
      {children}
    </button>
  )
}

export function InvitationPage() {
  return (
    <>
      <section id="top" aria-labelledby="invitation-title" className="mx-auto grid max-w-6xl gap-10 px-6 pb-16 pt-16 sm:px-10 sm:pb-24 sm:pt-24 md:grid-cols-[1.3fr_0.7fr] md:items-end">
        <div>
          <p className="eyebrow">A wedding invitation</p>
          <h1 id="invitation-title" className="mt-7 font-display text-6xl leading-none tracking-tight text-wine sm:text-7xl lg:text-8xl">
            Jenny <span className="text-sage">&amp;</span><br />Kien
          </h1>
          <p className="mt-8 max-w-lg text-lg leading-8">{invitation.welcome}</p>
          <a className="mt-8 inline-block rounded-full bg-wine px-6 py-3 text-sm font-semibold text-white hover:bg-wine-dark focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wine" href="#details">
            View the details
          </a>
        </div>
        <div className="border-l border-line pl-6 md:mb-2 md:pl-10">
          <BotanicalDetail />
          <p className="eyebrow mt-6">The date</p>
          <p className="mt-3 font-display text-2xl text-wine">{invitation.date}</p>
          <p className="mt-2 text-sm text-muted">{invitation.timeZone}</p>
        </div>
      </section>

      <section id="details" aria-labelledby="details-title" className="border-y border-line bg-paper">
        <div className="mx-auto max-w-6xl px-6 py-16 sm:px-10 sm:py-24">
          <p className="eyebrow">The occasion</p>
          <h2 id="details-title" className="section-title">The details</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2">
            <article className="border-t border-sage pt-5">
              <h3 className="font-display text-2xl text-wine">Ceremony</h3>
              <p className="mt-4 leading-7">{invitation.ceremonyTime}</p>
              <p className="mt-1 break-words leading-7 text-muted">{invitation.ceremonyVenue}</p>
            </article>
            <article className="border-t border-sage pt-5">
              <h3 className="font-display text-2xl text-wine">Reception</h3>
              <p className="mt-4 leading-7">{invitation.receptionTime}</p>
              <p className="mt-1 break-words leading-7 text-muted">{invitation.receptionVenue}</p>
            </article>
          </div>
          <p className="mt-10 text-sm leading-7"><strong>Dress code:</strong> {invitation.dressCode}</p>
        </div>
      </section>

      <section aria-labelledby="schedule-title" className="mx-auto grid max-w-6xl gap-10 px-6 py-16 sm:px-10 sm:py-24 md:grid-cols-2">
        <div>
          <p className="eyebrow">A note for your diary</p>
          <h2 id="schedule-title" className="section-title">The schedule</h2>
          <p className="mt-5 max-w-sm leading-7 text-muted">The timing and celebration details will be added here.</p>
        </div>
        <ol className="border-t border-line">
          <li className="schedule-item"><span>Ceremony</span><span>{invitation.ceremonyTime}</span></li>
          <li className="schedule-item"><span>Reception</span><span>{invitation.receptionTime}</span></li>
          <li className="schedule-item"><span>Celebration</span><span>{invitation.celebration}</span></li>
        </ol>
      </section>

      <section aria-label="Guest information" className="border-t border-line bg-paper">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 sm:px-10 sm:py-24 md:grid-cols-2">
          <section aria-labelledby="venue-title">
            <p className="eyebrow">Finding your way</p>
            <h2 id="venue-title" className="section-title">Venue &amp; directions</h2>
            <p className="mt-5 break-words leading-7">{invitation.address}</p>
            <p className="mt-2 break-words text-sm leading-7 text-muted">{invitation.directions}</p>
            <UnavailableAction>Directions unavailable</UnavailableAction>
          </section>
          <section aria-labelledby="calendar-title" className="border-t border-line pt-10 md:border-l md:border-t-0 md:pl-10 md:pt-0">
            <p className="eyebrow">Save the date</p>
            <h2 id="calendar-title" className="section-title">Calendar</h2>
            <p className="mt-5 break-words leading-7">{invitation.calendar}</p>
            <p className="mt-2 text-sm leading-7 text-muted">A calendar action will be available when the event details are confirmed.</p>
            <UnavailableAction>Calendar unavailable</UnavailableAction>
          </section>
        </div>
      </section>

      <section aria-labelledby="rsvp-title" className="mx-auto max-w-6xl px-6 py-16 sm:px-10 sm:py-24">
        <div className="border-y border-sage py-10 sm:py-14">
          <p className="eyebrow">Your reply</p>
          <h2 id="rsvp-title" className="section-title">RSVP &amp; contact</h2>
          <p className="mt-5 break-words leading-7">Reply by {invitation.rsvpDeadline}</p>
          <p className="mt-2 break-words leading-7">{invitation.rsvpContact}</p>
          <p className="mt-4 text-sm leading-7 text-muted">Contact details are placeholders. This page does not collect responses.</p>
          <UnavailableAction>RSVP unavailable</UnavailableAction>
        </div>
      </section>
    </>
  )
}

import { InvitationShell } from '@core/components'
import { InvitationPage } from '@pages/invitation'
import { SeatingLookupPage, SeatingSetupPage } from './pages/seating/SeatingPages'
import { AttendeesPage } from './pages/invitation/AttendeesSection'

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '')
  if (path === '/attendees') return <AttendeesPage />
  if (path === '/seating/setup') return <SeatingSetupPage />
  if (path === '/seating') return <SeatingLookupPage />
  return (
    <InvitationShell>
      <InvitationPage />
    </InvitationShell>
  )
}

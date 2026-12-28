import { InvitationShell } from '@core/components'
import { InvitationPage } from '@pages/invitation'
import { SeatingLookupPage, SeatingSetupPage } from './pages/seating/SeatingPages'

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '')
  if (path === '/seating/setup') return <SeatingSetupPage />
  if (path === '/seating') return <SeatingLookupPage />
  return (
    <InvitationShell>
      <InvitationPage />
    </InvitationShell>
  )
}

import type { ReactNode } from 'react'

export function InvitationShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5 sm:px-10">
          <a className="font-display text-xl text-wine focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wine" href="#top">
            Jenny <span aria-hidden="true">&amp;</span> Kien
          </a>
          <nav aria-label="Invitation">
            <a className="text-sm font-semibold text-wine underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wine" href="#details">
              Event details
            </a>
          </nav>
        </div>
      </header>
      <main id="main-content">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-6 py-7 text-sm text-muted sm:px-10">
          <p>Jenny &amp; Kien</p>
          <p>Wedding invitation</p>
        </div>
      </footer>
    </div>
  )
}

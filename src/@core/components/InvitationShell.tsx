import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

export function InvitationShell({ children }: { children: ReactNode }) {
  const headerRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const navigationId = useId()
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  useEffect(() => {
    const header = headerRef.current
    if (!header) return

    const root = document.documentElement
    const previousPadding = root.style.scrollPaddingTop
    const updatePadding = () => {
      const height = `${header.getBoundingClientRect().height}px`
      root.style.scrollPaddingTop = height
      header.style.setProperty('--invitation-header-height', height)
    }
    updatePadding()
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(updatePadding)
    observer?.observe(header)
    window.addEventListener('resize', updatePadding)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', updatePadding)
      root.style.scrollPaddingTop = previousPadding
    }
  }, [])

  return (
    <div className="min-h-screen bg-surface text-ink">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header
        ref={headerRef}
        className="sticky top-0 z-40 border-b border-header bg-header text-base text-white"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && isMenuOpen) {
            event.preventDefault()
            setIsMenuOpen(false)
            menuButtonRef.current?.focus()
          }
        }}
      >
        <div className="relative mx-auto flex min-h-[57px] max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-1 sm:px-10">
          <a className="font-display text-[1.32rem] leading-tight text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#home-page">
            Paulo <span aria-hidden="true">&amp;</span> Jenny
          </a>
          <button
            ref={menuButtonRef}
            type="button"
            aria-expanded={isMenuOpen}
            aria-controls={navigationId}
            className="group flex shrink-0 items-center gap-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            <span>Click here to navigate</span>
            <span className="rounded border border-white/70 px-3 py-2 group-hover:bg-white/10 group-aria-expanded:bg-white/10">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="block h-6 w-6">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </span>
          </button>
          <nav
            id={navigationId}
            aria-label="Invitation"
            hidden={!isMenuOpen}
            className="invitation-navigation absolute right-6 top-full mt-2 w-64 max-w-[calc(100vw-3rem)] overflow-y-auto rounded border border-white/30 bg-header text-[1.32rem] leading-normal shadow-lg sm:right-10"
            style={{ maxHeight: 'calc(100dvh - var(--invitation-header-height, 58px) - 0.5rem)' }}
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest('a')) {
                setIsMenuOpen(false)
              }
            }}
          >
            <ul className="grid py-2 [&_a]:block [&_a]:px-4 [&_a]:py-2 [&_a]:hover:bg-white/10">
              <li><a className="font-semibold text-white" href="/seating">Find Your Table</a></li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#home-page">
                  Home
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#save-the-date">
                  Save the Date
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#celebration-countdown">
                  Countdown
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#wedding-playlist">
                  Wedding Playlist
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#love-story">
                  Love Story
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#wedding-location">
                  Wedding Location
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#dress-code">
                  Dress Code
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#nuptials">
                  Nuptials
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#reminders">
                  Reminders
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#faqs">
                  FAQs
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#rsvp">
                  RSVP
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="/attendees">
                  Attendees
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#guest-media">
                  Photos &amp; Videos
                </a>
              </li>
              <li>
                <a className="font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink" href="#prenup-photos">
                  Prenup Photos
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main id="main-content">{children}</main>
      <footer className="border-t border-line text-white bg-black">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-6 py-2 text-sm text-white sm:px-10">
          <p>Jenny &amp; Kien</p>
          <p>Wedding invitation</p>
        </div>
      </footer>
    </div>
  )
}

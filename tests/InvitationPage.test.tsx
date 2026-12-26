import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../src/App'

describe('wedding invitation', () => {
  it('shows the couple and every editable placeholder', () => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: /Jenny.*Kien/i })).toBeInTheDocument()
    for (const placeholder of [
      '[ADD WEDDING DATE]',
      '[ADD TIME ZONE]',
      '[ADD CEREMONY TIME]',
      '[ADD CEREMONY VENUE]',
      '[ADD RECEPTION TIME]',
      '[ADD RECEPTION VENUE]',
      '[ADD CELEBRATION DETAILS]',
      '[ADD VENUE ADDRESS]',
      '[ADD DIRECTIONS URL]',
      '[ADD RSVP CONTACT OR LINK]',
      '[ADD RSVP DEADLINE]',
      '[ADD EVENT DATE, TIME, AND TIME ZONE]',
      '[ADD DRESS CODE]',
      '[ADD FINAL INVITATION WORDING]',
    ]) {
      expect(document.body).toHaveTextContent(placeholder)
    }
  })

  it('leaves unconfigured actions disabled without destination links', () => {
    render(<App />)

    for (const name of ['Directions unavailable', 'Calendar unavailable', 'RSVP unavailable']) {
      expect(screen.getByRole('button', { name })).toBeDisabled()
    }
    expect(screen.getAllByRole('link').every((link) => link.getAttribute('href')?.startsWith('#'))).toBe(true)
    expect(within(screen.getByRole('main')).queryByRole('form')).not.toBeInTheDocument()
  })

  it('links navigation to existing page sections', () => {
    render(<App />)

    for (const link of screen.getAllByRole('link')) {
      const target = link.getAttribute('href')
      expect(target && document.getElementById(target.slice(1))).toBeInTheDocument()
    }
  })
})

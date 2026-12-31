import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from '../src/App'
import { RsvpSection } from '../src/pages/invitation/RsvpSection'
import { PrenupPhotos } from '../src/pages/invitation/PrenupPhotos'
import { CelebrationCountdown } from '../src/pages/invitation/CelebrationCountdown'
import { InvitationShell } from '../src/@core/components/InvitationShell'

function renderWithNavigation() {
  const view = render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Click here to navigate', exact: true }))
  return view
}

function fillRsvpName(firstName = 'Test', lastName = 'Guest') {
  fireEvent.change(screen.getByRole('textbox', { name: 'First name*' }), { target: { value: firstName } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Last name*' }), { target: { value: lastName } })
}

describe('wedding invitation', () => {
  it('starts invitation navigation collapsed and toggles it with the labeled button', () => {
    render(<InvitationShell><section id="home-page">Home content</section></InvitationShell>)

    const toggle = screen.getByRole('button', { name: 'Click here to navigate', exact: true })
    expect(toggle).toHaveTextContent('Click here to navigate')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('navigation', { name: 'Invitation' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Home', exact: true })).not.toBeInTheDocument()
    fireEvent.click(toggle)
    const navigation = screen.getByRole('navigation', { name: 'Invitation' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveAttribute('aria-controls', navigation.id)
    expect(within(navigation).getByRole('link', { name: 'Prenup Photos' })).toHaveAttribute('href', '#prenup-photos')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('navigation', { name: 'Invitation' })).not.toBeInTheDocument()
  })

  it('collapses navigation when a section link is selected', () => {
    render(<InvitationShell><section id="home-page">Home content</section></InvitationShell>)

    const toggle = screen.getByRole('button', { name: 'Click here to navigate', exact: true })
    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('link', { name: 'Home', exact: true }))
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('navigation', { name: 'Invitation' })).not.toBeInTheDocument()
    expect(screen.getByText('Home content')).toBeInTheDocument()
  })

  it('closes navigation with Escape and returns focus to the button', () => {
    render(<InvitationShell><section id="home-page">Home content</section></InvitationShell>)

    const toggle = screen.getByRole('button', { name: 'Click here to navigate', exact: true })
    fireEvent.click(toggle)
    const link = screen.getByRole('link', { name: 'FAQs', exact: true })
    link.focus()
    fireEvent.keyDown(link, { key: 'Escape' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('navigation', { name: 'Invitation' })).not.toBeInTheDocument()
    expect(toggle).toHaveFocus()
  })

  it('reveals the short closing panel at page end and resets it when leaving the viewport', () => {
    const observers: { observer: IntersectionObserver, callback: IntersectionObserverCallback }[] = []
    vi.stubGlobal('IntersectionObserver', vi.fn(function (callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      const observer: IntersectionObserver = {
        root: options?.root ?? null,
        rootMargin: options?.rootMargin ?? '0px',
        thresholds: [0.05],
        observe: vi.fn(),
        unobserve: vi.fn(),
        disconnect: vi.fn(),
        takeRecords: () => [],
      }
      observers.push({ observer, callback })
      return observer
    }))

    try {
      render(<App />)
      const section = screen.getByRole('region', { name: 'Prenup Photos Closing' })
      const closingObserver = observers.find(({ observer }) =>
        vi.mocked(observer.observe).mock.calls.some(([target]) => target === section))
      if (!closingObserver) throw new Error('The closing panel was not observed.')
      expect(closingObserver.observer.rootMargin).toBe('0px')
      const entry: IntersectionObserverEntry = {
        target: section,
        time: 0,
        boundingClientRect: new DOMRect(0, 552, 360, 119),
        rootBounds: new DOMRect(0, 0, 360, 650),
        intersectionRect: new DOMRect(0, 552, 360, 98),
        isIntersecting: true,
        intersectionRatio: 98 / 119,
      }
      act(() => closingObserver.callback([entry], closingObserver.observer))
      expect(section).toHaveAttribute('data-visible', 'true')
      act(() => closingObserver.callback([{
        ...entry, isIntersecting: false, intersectionRatio: 0, intersectionRect: new DOMRect(),
      }], closingObserver.observer))
      expect(section).toHaveAttribute('data-visible', 'false')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('ends Prenup Photos with the supplied names, date, and city panel', () => {
    const { container } = render(<PrenupPhotos />)

    const section = screen.getByRole('region', { name: 'Prenup Photos Closing' })
    expect(screen.getByRole('region', { name: 'Prenup Photos Continued' }).nextElementSibling).toBe(section)
    expect(container.lastElementChild).toBe(section)
    expect(within(section).getByRole('heading', { name: 'PAULO & JENNY' })).toBeInTheDocument()
    expect(section.querySelector('time')).toHaveAttribute('datetime', '2027-02-20')
    expect(section.querySelector('time')).toHaveTextContent('SATURDAY, FEBRUARY 20, 2027')
    expect(section).toHaveTextContent('GAPAN CITY, NUEVA ECIJA')
  })

  it('appends the supplied twelve-photo section after the first Prenup continuation', () => {
    render(<App />)

    const section = screen.getByRole('region', { name: 'Prenup Photos Continued' })
    expect(screen.getByRole('region', { name: 'More Prenup Photos' }).nextElementSibling).toBe(section)
    expect(within(section).queryByRole('heading')).not.toBeInTheDocument()
    const gallery = within(section).getByRole('group', { name: 'Continued prenup photo gallery' })
    const images = within(gallery).getAllByRole('img')
    expect(images).toHaveLength(12)
    for (const [index, image] of images.entries()) {
      expect(image).toHaveAttribute('src', expect.stringContaining(`prenup-${index + 20}.jpg`))
      expect(image).toHaveAttribute('loading', 'lazy')
      if ([2, 3, 4, 7].includes(index)) {
        expect(image).toHaveClass('prenup-photo-wide')
      } else {
        expect(image).not.toHaveClass('prenup-photo-wide')
      }
    }
    expect(images[0]).toHaveStyle({ 'object-position': '44.18% 50%' })
    expect(images[7]).toHaveStyle({ 'object-position': '50% 59.14%', 'aspect-ratio': '1093.79 / 792.914' })
    expect(images[10]).toHaveStyle({ 'object-position': '50% 100%', transform: 'scale(1.0547)' })
    expect(images[11]).toHaveStyle({ 'object-position': '50% 100%', transform: 'scale(1.0543)' })
    expect(images[10].parentElement).toHaveClass('prenup-photo-frame')
    expect(images[11].parentElement).toHaveClass('prenup-photo-frame')
  })

  it('adds the supplied eleven-photo continuation directly below Prenup Photos', () => {
    render(<App />)

    const section = screen.getByRole('region', { name: 'More Prenup Photos' })
    expect(screen.getByRole('region', { name: 'Prenup Photos', exact: true }).nextElementSibling).toBe(section)
    expect(within(section).queryByRole('heading')).not.toBeInTheDocument()
    const gallery = within(section).getByRole('group', { name: 'Additional prenup photo gallery' })
    const images = within(gallery).getAllByRole('img')
    expect(images).toHaveLength(11)
    for (const [index, image] of images.entries()) {
      expect(image).toHaveAttribute('src', expect.stringContaining(`prenup-${String(index + 9).padStart(2, '0')}.jpg`))
      expect(image).toHaveAttribute('loading', 'lazy')
      if ([0, 5, 10].includes(index)) {
        expect(image).toHaveClass('prenup-photo-wide')
      } else {
        expect(image).not.toHaveClass('prenup-photo-wide')
      }
    }
    expect(images[2]).toHaveStyle({ 'object-position': '50% 21.35%' })
    expect(images[3]).toHaveStyle({ 'object-position': '55.29% 50%' })
    expect(images[10]).toHaveStyle({ 'object-position': '50% 25.63%', 'aspect-ratio': '1086.48 / 495.223' })
    expect(images[10]).toHaveAccessibleName('Paulo and Jenny holding hands beside the sea at sunset')
  })

  it('adds the supplied eight Prenup Photos after the guest gallery in gallery order', () => {
    renderWithNavigation()

    const section = screen.getByRole('region', { name: 'Prenup Photos' })
    expect(screen.getByRole('region', { name: 'Guest Photos and Videos' }).nextElementSibling).toBe(section)
    expect(screen.getByRole('link', { name: 'Prenup Photos', exact: true })).toHaveAttribute('href', '#prenup-photos')
    expect(within(section).getByRole('heading', { name: 'Prenup Photos' })).toBeInTheDocument()
    const gallery = within(section).getByRole('group', { name: 'Prenup photo gallery' })
    const images = within(gallery).getAllByRole('img')
    expect(images).toHaveLength(8)
    for (const [index, image] of images.entries()) {
      expect(image).toHaveAttribute('src', expect.stringContaining(`prenup-0${index + 1}.jpg`))
      expect(image).toHaveAttribute('loading', 'lazy')
    }
    expect(images[2]).toHaveAccessibleName('Paulo and Jenny embracing beside the water with mountains behind them')
    expect(images[5]).toHaveAccessibleName('Paulo and Jenny facing each other in a beachside portrait')
    expect(images[4]).toHaveStyle({ 'object-position': '50% 0%' })
    expect(images[7]).toHaveStyle({ 'object-position': '50% 100%' })
  })

  it('places the supplied RSVP form after FAQs with the January deadline', () => {
    renderWithNavigation()

    const section = screen.getByRole('region', { name: 'RSVP', exact: true })
    expect(screen.getByRole('region', { name: 'FAQs' }).nextElementSibling).toBe(section)
    const media = screen.getByRole('region', { name: 'Guest Photos and Videos' })
    expect(screen.queryByRole('region', { name: 'Attendees' })).not.toBeInTheDocument()
    expect(section.nextElementSibling).toBe(media)
    expect(media.nextElementSibling).toBe(screen.getByRole('region', { name: 'Prenup Photos' }))
    expect(screen.getByRole('link', { name: 'Attendees', exact: true })).toHaveAttribute('href', '/attendees')
    expect(screen.getByRole('link', { name: 'Photos & Videos', exact: true })).toHaveAttribute('href', '#guest-media')
    expect(screen.getAllByRole('region', { name: 'RSVP', exact: true })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'RSVP', exact: true })).toHaveAttribute('href', '#rsvp')
    expect(within(section).getByRole('heading', { name: 'Kindly RSVP' })).toBeInTheDocument()
    expect(section.querySelector('time')).toHaveAttribute('datetime', '2027-01-30')
    expect(section).toHaveTextContent('Kindly RSVP by JANUARY 30, 2027.')
    expect(within(section).getByRole('textbox', { name: 'First name*' })).toBeRequired()
    expect(within(section).getByRole('textbox', { name: 'Last name*' })).toBeRequired()
    expect(within(section).getAllByRole('radio')).toHaveLength(2)
    expect(section).not.toHaveTextContent('Your Canva profile name will be shared')
  })

  it.each([true, false])('saves an RSVP with attending=%s before confirming it', async (attending) => {
    const fetchRsvp = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      id: 1, name: 'Test Guest', firstName: 'Test', lastName: 'Guest', attending,
    }), { status: 201, headers: { 'Content-Type': 'application/json' } }))
    render(<RsvpSection />)

    fillRsvpName('  Test  ', '  Guest  ')
    fireEvent.click(screen.getByRole('radio', { name: attending ? 'Yes, I will attend' : 'No, I am unable to attend' }))
    fireEvent.click(screen.getByRole('button', { name: 'RSVP', exact: true }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(attending
      ? 'Your attendance has been confirmed.'
      : 'We’ve saved that you are unable to attend.'))
    expect(fetchRsvp).toHaveBeenCalledWith('/api/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'Test', lastName: 'Guest', attending }),
    })
    expect(screen.getByRole('textbox', { name: 'First name*' })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: 'Last name*' })).toHaveValue('')
    expect(screen.getByRole('radio', { name: 'Yes, I will attend' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'No, I am unable to attend' })).not.toBeChecked()
    expect(screen.getByRole('button', { name: 'RSVP', exact: true })).toBeEnabled()
  })

  it('accepts another RSVP after a successful save', async () => {
    const fetchRsvp = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({
        id: 1, name: 'Test Guest', firstName: 'Test', lastName: 'Guest', attending: true,
      }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        id: 2, name: 'Another Guest', firstName: 'Another', lastName: 'Guest', attending: false,
      }), { status: 201 }))
    render(<RsvpSection />)
    fillRsvpName()
    fireEvent.click(screen.getByRole('radio', { name: 'Yes, I will attend' }))
    fireEvent.submit(screen.getByRole('form'))
    await screen.findByRole('status')
    fillRsvpName('Another', 'Guest')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'No, I am unable to attend' }))
    fireEvent.submit(screen.getByRole('form'))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('unable to attend.'))
    expect(fetchRsvp).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('textbox', { name: 'First name*' })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: 'Last name*' })).toHaveValue('')
  })

  it('shows a duplicate-name error without clearing the entered RSVP', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      error: 'An RSVP for this name already exists. Please contact the couple if you need to make changes.',
    }), { status: 409 }))
    render(<RsvpSection />)
    fillRsvpName()
    fireEvent.click(screen.getByRole('radio', { name: 'Yes, I will attend' }))
    fireEvent.submit(screen.getByRole('form'))
    expect(await screen.findByRole('alert')).toHaveTextContent('An RSVP for this name already exists.')
    expect(screen.getByRole('textbox', { name: 'First name*' })).toHaveValue('Test')
    expect(screen.getByRole('textbox', { name: 'Last name*' })).toHaveValue('Guest')
    expect(screen.getByRole('radio', { name: 'Yes, I will attend' })).toBeChecked()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('requires both names and an attendance selection before sending an RSVP', () => {
    const fetchRsvp = vi.spyOn(globalThis, 'fetch')
    render(<RsvpSection />)

    fireEvent.submit(screen.getByRole('form', { name: 'Confirm Your Attendance' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your first and last name and choose whether you will attend.')
    expect(fetchRsvp).not.toHaveBeenCalled()
    fillRsvpName('Test', ' ')
    fireEvent.click(screen.getByRole('radio', { name: 'Yes, I will attend' }))
    fireEvent.submit(screen.getByRole('form'))
    expect(fetchRsvp).not.toHaveBeenCalled()
    fillRsvpName(' ', 'Guest')
    fireEvent.submit(screen.getByRole('form'))
    expect(fetchRsvp).not.toHaveBeenCalled()
    fillRsvpName('a'.repeat(120), 'Guest')
    fireEvent.submit(screen.getByRole('form'))
    expect(screen.getByRole('alert')).toHaveTextContent('totaling 120 characters or fewer')
    expect(fetchRsvp).not.toHaveBeenCalled()
  })

  it('prevents duplicate RSVP submissions while saving', async () => {
    let resolveResponse!: (response: Response) => void
    const pending = new Promise<Response>((resolve) => { resolveResponse = resolve })
    const fetchRsvp = vi.spyOn(globalThis, 'fetch').mockReturnValue(pending)
    render(<RsvpSection />)

    fillRsvpName()
    fireEvent.click(screen.getByRole('radio', { name: 'Yes, I will attend' }))
    fireEvent.submit(screen.getByRole('form'))
    fireEvent.submit(screen.getByRole('form'))
    expect(fetchRsvp).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    await act(async () => {
      resolveResponse(new Response(JSON.stringify({ id: 1, name: 'Test Guest', firstName: 'Test', lastName: 'Guest', attending: true }), { status: 201 }))
    })
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Your attendance has been confirmed.'))
  })

  it('keeps RSVP input after a save failure and permits a retry', async () => {
    const fetchRsvp = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Unable to store your response.' }), { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 1, name: 'Test Guest', firstName: 'Test', lastName: 'Guest', attending: false }), { status: 201 }))
    render(<RsvpSection />)

    fillRsvpName()
    fireEvent.click(screen.getByRole('radio', { name: 'No, I am unable to attend' }))
    fireEvent.click(screen.getByRole('button', { name: 'RSVP', exact: true }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Unable to store your response.'))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'First name*' })).toHaveValue('Test')
    expect(screen.getByRole('textbox', { name: 'Last name*' })).toHaveValue('Guest')
    expect(screen.getByRole('radio', { name: 'No, I am unable to attend' })).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'RSVP', exact: true }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('unable to attend.'))
    expect(fetchRsvp).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('rejects an invalid RSVP confirmation instead of showing success', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      id: 1, name: 'Test Guest', firstName: 'Test', lastName: 'Other', attending: true,
    }), { status: 201 }))
    render(<RsvpSection />)

    fillRsvpName()
    fireEvent.click(screen.getByRole('radio', { name: 'Yes, I will attend' }))
    fireEvent.submit(screen.getByRole('form'))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('invalid response'))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('reports RSVP network failures without claiming the response was saved', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    render(<RsvpSection />)

    fillRsvpName()
    fireEvent.click(screen.getByRole('radio', { name: 'Yes, I will attend' }))
    fireEvent.submit(screen.getByRole('form'))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Unable to save your RSVP. Please try again.'))
    expect(logError).toHaveBeenCalledWith('Unable to save RSVP', expect.any(TypeError))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('adds the supplied FAQs after Reminders with five questions and all answer bullets', () => {
    renderWithNavigation()

    const section = screen.getByRole('region', { name: 'FAQs' })
    expect(screen.getByRole('region', { name: 'Little Reminders' }).nextElementSibling).toBe(section)
    expect(section.nextElementSibling).toBe(screen.getByRole('region', { name: 'RSVP', exact: true }))
    expect(screen.getAllByRole('region', { name: 'FAQs' })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'FAQs', exact: true })).toHaveAttribute('href', '#faqs')
    expect(section.style.backgroundImage).toContain('reminders-background.jpg')
    expect(within(section).getByRole('heading', { level: 2, name: 'Wedding Frequently Asked Questions' })).toBeInTheDocument()
    const articles = within(section).getAllByRole('article')
    expect(articles.map((article) => within(article).getByRole('heading', { level: 3 }).textContent?.replace('♥', ''))).toEqual([
      'May I invite a “plus one” to the event?',
      'I said “no” to the RSVP but I had a change of plans - I can attend now! What should I do?',
      'What if I RSVP’d but cannot attend?',
      'Can I seat anywhere at the reception?',
      'When is the appropriate time to leave?',
    ])
    expect(articles.map((article) => within(article).getAllByRole('listitem').length)).toEqual([1, 4, 1, 2, 1])
    expect(articles[0]).toHaveTextContent('this event is strictly by invitation only')
    expect(within(articles[1]).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Please check with us first. Unfortunately, we have a strict guest list.',
      'Kindly inform us if your schedule clear up, so we can try to accommodate you.',
      'If a seat became available, we will let you know as soon as possible.',
      'Please do not attend unannounced, as we may not have any available seats for you.',
    ])
    expect(articles[2]).toHaveTextContent('please let us know as soon as possible so we can reallocate your seat/s.')
    expect(articles[3]).toHaveTextContent('Our coordinators will gladly assist you in finding your designated seat')
    expect(articles[4]).toHaveTextContent('Celebrate with us until the end of the program!')
    expect(within(section).queryByText('When is the wedding?')).not.toBeInTheDocument()
  })

  it('adds the supplied Little Reminders and Gift guide after Nuptials', () => {
    renderWithNavigation()

    const section = screen.getByRole('region', { name: 'Little Reminders' })
    expect(screen.getByRole('region', { name: 'Paulo and Jenny Nuptials' }).nextElementSibling).toBe(section)
    expect(section.nextElementSibling).toBe(screen.getByRole('region', { name: 'FAQs' }))
    expect(screen.getByRole('link', { name: 'Reminders', exact: true })).toHaveAttribute('href', '#reminders')
    expect(section.style.backgroundImage).toContain('reminders-background.jpg')
    const reminders = [
      ['Adult only event', 'The only children attending are those who are part of the entourage.'],
      ['Unplugged Ceremony', 'phones and cameras stay tucked away'],
      ['Snap and Share', '#JennyIsPaulosForever'],
      ['Celebrate!', 'Bring your best energy, your brightest smile'],
      ['Gift guide', 'we kindly prefer cash gifts to help us begin our next chapter together.'],
    ]
    expect(within(section).getAllByRole('article')).toHaveLength(reminders.length)
    for (const [title, text] of reminders) {
      const article = within(section).getByRole('article', { name: title })
      expect(within(article).getByRole('heading', { level: 3, name: title })).toBeInTheDocument()
      expect(article).toHaveTextContent(text)
    }
    expect(screen.getByRole('region', { name: 'FAQs' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'FAQs', exact: true })).toHaveAttribute('href', '#faqs')
  })

  it('places the supplied Nuptials roster after Dress Code with each wedding party role', () => {
    renderWithNavigation()

    const section = screen.getByRole('region', { name: 'Paulo and Jenny Nuptials' })
    expect(screen.getByRole('region', { name: 'Dress Code' }).nextElementSibling).toBe(section)
    expect(section.nextElementSibling).toBe(screen.getByRole('region', { name: 'Little Reminders' }))
    expect(screen.getByRole('link', { name: 'Nuptials', exact: true })).toHaveAttribute('href', '#nuptials')
    const names = (role: string) => within(within(section).getByRole('article', { name: role })).getAllByRole('listitem').map((item) => item.textContent)
    expect(names('Parents of the groom')).toEqual(['EDDIE S. BOTE', 'RHODA R. BOTE'])
    expect(names('Parents of the bride')).toEqual(['ARIEL P. GARCIA', 'MARY GRACE B. SINUTO'])
    expect(names('Ninong')).toHaveLength(12)
    expect(names('Ninang')).toHaveLength(14)
    expect(names('Best man')).toEqual(['NEIL PATRICK BOTE'])
    expect(names('Matron of Honor')).toEqual(['IVY BUNAO'])
    expect(names('Groomsmen')).toHaveLength(11)
    expect(names('Bridesmaids')).toHaveLength(11)
    expect(names('Candle sponsors')).toEqual(['JAN RENEI BATO', 'KAREN JOY MANUEL'])
    expect(names('Cord sponsors')).toEqual(['DWAINE LUIGI RAMOS', 'PAULEEN ANGELICA BOTE'])
    expect(names('Veil sponsors')).toEqual(['ROI MARTIN PAJIMNA', 'ANNE TRISHA BOTE'])
    expect(names('Ring bearer')).toEqual(['JOHN ADRIEL GARCIA'])
    expect(names('Bible bearer')).toEqual(['KYRIE EMMANUEL PAJIMNA'])
    expect(names('Coin bearer')).toEqual(['MATTEUS EVANDER BUNAO'])
    expect(names('Flower girls')).toEqual(['NATALIA JAENELLE BOTE', 'SABRINA DANIELLE BOTE', 'ALEYHRA TOLENTINO'])
    const flowerGirls = within(section).getByRole('article', { name: 'Flower girls' })
    const brideEntrance = within(section).getByRole('article', { name: 'HERE COMES THE BRIDE' })
    expect(flowerGirls.parentElement).toHaveClass('nuptials-pairs')
    expect(flowerGirls.nextElementSibling).toBe(brideEntrance)
    expect(names('HERE COMES THE BRIDE')).toEqual(['AMELITA GARCIA'])
  })

  it('uses the supplied Wedding Playlist heading artwork without changing the Spotify embed', () => {
    render(<App />)

    const section = screen.getByRole('region', { name: 'Our Wedding Playlist' })
    const heading = within(section).getByRole('heading', { level: 2, name: 'Our Wedding Playlist' })
    expect(within(heading).getByRole('img', { name: 'Wedding Playlist', exact: true })).toHaveAttribute('src', expect.stringContaining('wedding-playlist-heading.png'))
    expect(within(section).getByTitle('Our Wedding Playlist on Spotify')).toHaveAttribute('src', 'https://open.spotify.com/embed/playlist/162MKE66RGbIgW8ql1USmD?utm_source=generator')
  })

  it('places the supplied Dress Code after Wedding Location with sponsor and guest attire', () => {
    renderWithNavigation()

    const section = screen.getByRole('region', { name: 'Dress Code' })
    const heading = within(section).getByRole('heading', { level: 2, name: 'Dress Code' })
    expect(within(heading).getByRole('img', { name: 'Dress Code', exact: true })).toHaveAttribute('src', expect.stringContaining('dress-code-heading.png'))
    expect(screen.getByRole('region', { name: 'Wedding Location' }).nextElementSibling).toBe(section)
    expect(section.nextElementSibling).toBe(screen.getByRole('region', { name: 'Paulo and Jenny Nuptials' }))
    expect(screen.getByRole('link', { name: 'Dress Code', exact: true })).toHaveAttribute('href', '#dress-code')
    expect(section).toHaveTextContent('We kindly request all guests to honor the dress code by avoiding overly casual attire, such as polo shirts, slippers, denim, jeans, mini dresses, and any white-colored attire.')
    const principal = within(section).getByRole('article', { name: 'Principal sponsors' })
    expect(principal).toHaveTextContent('Ladies: Champagne Gold')
    expect(principal).toHaveTextContent('Gentlemen: Black')
    expect(within(principal).getByRole('img')).toHaveAttribute('src', expect.stringContaining('dress-code-principal-sponsors.png'))
    const secondary = within(section).getByRole('article', { name: 'Secondary sponsors' })
    expect(secondary).toHaveTextContent('Ladies: Dusty Blue')
    expect(secondary).toHaveTextContent('Gentlemen: Light Gray')
    expect(within(secondary).getByRole('img')).toHaveAttribute('src', expect.stringContaining('dress-code-secondary-sponsors.png'))
    expect(section).toHaveTextContent('FORMAL/SEMI FORMAL')
    expect(section).toHaveTextContent('Ladies: Long Dress | Maxi Dress')
    expect(section).toHaveTextContent('Gentlemen: Long Sleeves | Suit | Slacks')
    expect(section).toHaveTextContent('Please wear shades of BEIGE and BLUE to complement the theme')
    expect(within(section).getByRole('img', { name: 'Semi-formal guest outfit examples in beige and blue' })).toHaveAttribute('src', expect.stringContaining('dress-code-guests-semi-formal.png'))
    expect(within(section).getByRole('img', { name: 'Formal guest outfit examples in beige and blue' })).toHaveAttribute('src', expect.stringContaining('dress-code-guests-formal.png'))
    const palette = within(section).getByRole('list', { name: 'Guest color palette' })
    expect(within(palette).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Cream', 'Light Beige', 'Beige', 'Navy Blue', 'Royal Blue', 'Dusty Blue', 'Light Blue', 'Pale Blue',
    ])
    const photo = within(section).getByRole('img', { name: 'Paulo and Jenny smiling together' })
    expect(photo).toHaveAttribute('src', expect.stringContaining('dress-code-photo.jpg'))
    expect(section.lastElementChild).toBe(photo)
    expect(photo.previousElementSibling).toHaveTextContent('Gentlemen: Long Sleeves | Suit | Slacks')
  })

  it('adds the supplied wedding venues after Love Story with separate map links', () => {
    renderWithNavigation()

    const section = screen.getByRole('region', { name: 'Wedding Location' })
    expect(within(section).getByText('Saturday, February 20, 2027')).toHaveAttribute('datetime', '2027-02-20')
    expect(screen.getByRole('region', { name: 'Our Love Story' }).nextElementSibling).toBe(section)
    expect(section.nextElementSibling).toBe(screen.getByRole('region', { name: 'Dress Code' }))
    const ceremony = within(section).getByRole('article', { name: 'Ceremony' })
    const reception = within(section).getByRole('article', { name: 'Reception' })
    expect(within(ceremony).getByText('1:30 PM')).toHaveAttribute('datetime', '13:30')
    expect(within(reception).getByText('4:00 PM')).toHaveAttribute('datetime', '16:00')
    expect(ceremony).toHaveTextContent('Minor Basilica & National Shrine of La Virgen Divina Pastora')
    expect(ceremony).toHaveTextContent('Three Kings Parish Church Compound, Delos Reyes St., Gapan City, Nueva Ecija')
    expect(reception).toHaveTextContent('Casa Granja 8 Events Venue')
    expect(reception).toHaveTextContent('7XR6+7CM, Purok Garcia, Brgy. Sto. Cristo, Gapan City, Nueva Ecija')
    for (const [card, url, image] of [
      [ceremony, 'https://maps.app.goo.gl/r4TcrmaE8QKHZPM97', 'ceremony-venue.jpg'],
      [reception, 'https://maps.app.goo.gl/Wdssrax4H8r6YxjG8', 'reception-venue.jpg'],
    ] as const) {
      const link = within(card).getByRole('link')
      expect(link).toHaveAttribute('href', url)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      expect(within(card).getByRole('img')).toHaveAttribute('src', expect.stringContaining(image))
    }
    expect(screen.getByRole('link', { name: 'Wedding Location', exact: true })).toHaveAttribute('href', '#wedding-location')
  })

  it('places the celebration video and countdown between the invitation and calendar', () => {
    renderWithNavigation()

    const section = screen.getByRole('region', { name: 'Celebration Countdown' })
    expect(screen.getByRole('region', { name: 'Save the Date' }).nextElementSibling).toBe(section)
    expect(section.nextElementSibling).toBe(screen.getByRole('region', { name: 'Save the Date calendar' }))
    expect(within(section).getByLabelText('Paulo and Jenny celebration video')).toHaveAttribute('src', '/video/celebration.mp4')
    expect(within(section).getByRole('img', { name: 'Celebration Countdown', exact: true })).toHaveAttribute('src', expect.stringContaining('celebration-heading.png'))
    expect(section.querySelector('time')).toHaveAttribute('datetime', '2027-02-20T00:00:00+08:00')
    expect(screen.getByRole('link', { name: 'Countdown', exact: true })).toHaveAttribute('href', '#celebration-countdown')
  })

  it('updates the countdown each second and stays at zero after midnight in Manila', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2027-02-19T00:00:00+08:00'))
      render(<App />)
      const timer = screen.getByRole('timer', { name: 'Time until the celebration' })
      const values = () => Array.from(timer.querySelectorAll('dd'), (element) => element.textContent)
      expect(values()).toEqual(['01', '00', '00', '00'])
      act(() => vi.advanceTimersByTime(1000))
      expect(values()).toEqual(['00', '23', '59', '59'])
      vi.setSystemTime(new Date('2027-02-20T00:00:00+08:00'))
      act(() => vi.advanceTimersByTime(1000))
      expect(values()).toEqual(['00', '00', '00', '00'])
      act(() => vi.advanceTimersByTime(1000))
      expect(values()).toEqual(['00', '00', '00', '00'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows celebration video load failures', () => {
    render(<App />)
    const section = screen.getByRole('region', { name: 'Celebration Countdown' })
    fireEvent.error(screen.getByLabelText('Paulo and Jenny celebration video'))
    expect(within(section).getByRole('status')).toHaveTextContent('Unable to load the celebration video')
    fireEvent.loadedData(screen.getByLabelText('Paulo and Jenny celebration video'))
    expect(within(section).queryByText(/Unable to load the celebration video/)).not.toBeInTheDocument()
  })

  it('plays the celebration video muted when visible and reports playback failures', async () => {
    let callback!: IntersectionObserverCallback
    const observer: IntersectionObserver = {
      root: null, rootMargin: '0px', thresholds: [0.1],
      observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn(), takeRecords: () => [],
    }
    vi.stubGlobal('IntersectionObserver', vi.fn(function (handler: IntersectionObserverCallback) {
      callback = handler
      return observer
    }))
    const play = vi.mocked(HTMLMediaElement.prototype.play)
    play.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Autoplay blocked'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const { unmount } = render(<CelebrationCountdown />)
      const video = screen.getByLabelText<HTMLVideoElement>('Paulo and Jenny celebration video')
      expect(observer.observe).toHaveBeenCalledWith(video)
      const entry = (visible: boolean): IntersectionObserverEntry => ({
        target: video, isIntersecting: visible, intersectionRatio: visible ? 0.1 : 0,
        time: 0, boundingClientRect: new DOMRect(), intersectionRect: new DOMRect(), rootBounds: null,
      })
      act(() => callback([entry(false)], observer))
      expect(play).not.toHaveBeenCalled()
      video.muted = false
      await act(async () => callback([entry(true)], observer))
      expect(video.muted).toBe(true)
      expect(play).toHaveBeenCalledTimes(1)
      await act(async () => callback([entry(true)], observer))
      expect(screen.getByRole('status')).toHaveTextContent('Use the video controls')
      fireEvent.playing(video)
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
      unmount()
      expect(observer.disconnect).toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('places the supplied Love Story after Wedding Playlist', () => {
    renderWithNavigation()

    const section = screen.getByRole('region', { name: 'Our Love Story' })
    expect(screen.getByRole('region', { name: 'Our Wedding Playlist' }).nextElementSibling).toBe(section)
    expect(section.nextElementSibling).toBe(screen.getByRole('region', { name: 'Wedding Location' }))
    expect(within(section).getByRole('heading', { level: 2, name: 'Our Love Story' })).toBeInTheDocument()
    expect(within(section).getByRole('img', { name: 'Our Love Story', exact: true })).toHaveAttribute('src', expect.stringContaining('love-story-heading.png'))
    expect(screen.getByRole('link', { name: 'Love Story', exact: true })).toHaveAttribute('href', '#love-story')
    expect(section).toHaveTextContent('Eight years ago, two hearts crossed paths')
    expect(section).toHaveTextContent('choosing each other every single day.')
    expect(section).toHaveTextContent("With God's perfect timing")
    expect(section).toHaveTextContent('not just as two people in love, but as husband and wife.')
    expect(within(section).getByRole('img', { name: 'Paulo and Jenny', exact: true })).toHaveAttribute('src', expect.stringContaining('love-story-signature.png'))
  })

  it('keeps the Spotify card and starts Tahanan without music controls', () => {
    render(<App />)

    const section = screen.getByRole('region', { name: 'Our Wedding Playlist' })
    expect(screen.getByRole('region', { name: 'Save the Date calendar' }).nextElementSibling).toBe(section)
    const audio = within(section).getByLabelText('Wedding music')
    expect(audio).toHaveAttribute('src', '/audio/Tahanan%20-%20Wedding%20Version%20(c)%20El%20Manu%20&%20Jessy%20Kang%20%5BOfficial%20Audio%5D%20-%20El%20Manu.mp3')
    expect(audio).not.toHaveAttribute('controls')
    expect(audio).not.toBeVisible()
    expect(within(section).getByTitle('Our Wedding Playlist on Spotify')).toHaveAttribute('src', 'https://open.spotify.com/embed/playlist/162MKE66RGbIgW8ql1USmD?utm_source=generator')
    expect(within(section).queryByText('Music controls')).not.toBeInTheDocument()
    expect(within(section).queryByRole('button')).not.toBeInTheDocument()
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
  })

  it('advances background songs after playback ends and wraps the playlist', () => {
    render(<App />)
    const audio = screen.getByLabelText('Wedding music')
    fireEvent.ended(audio)
    expect(audio).toHaveAttribute('src', `/audio/${encodeURIComponent('December Avenue - Saksi Ang Langit (OFFICIAL LYRIC VIDEO) - December Avenue.mp3')}`)
    for (let index = 0; index < 7; index++) fireEvent.ended(audio)
    expect(audio).toHaveAttribute('src', `/audio/${encodeURIComponent('Pangako – Kyle Echarri (Lyric Video) - BS Lyrics.mp3')}`)
    fireEvent.ended(audio)
    expect(audio).toHaveAttribute('src', `/audio/${encodeURIComponent('Amiel Sol - Ikaw Lang Patutunguhan (Official Lyric Visualizer) - Amiel Sol.mp3')}`)
  })

  it('explains blocked autoplay and clears the message once playback starts', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('Blocked', 'NotAllowedError'))
    render(<App />)
    const playlist = within(screen.getByRole('region', { name: 'Our Wedding Playlist' }))
    await waitFor(() => expect(playlist.getByRole('status')).toHaveTextContent('Tap anywhere'))
    fireEvent.playing(screen.getByLabelText('Wedding music'))
    expect(playlist.queryByRole('status')).not.toBeInTheDocument()
  })

  it.each(['pointerdown', 'keydown'])('retries blocked autoplay on %s and stops retrying once playback succeeds', async (event) => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play')
      .mockRejectedValueOnce(new DOMException('Blocked', 'NotAllowedError'))
      .mockResolvedValue(undefined)
    render(<App />)
    const playlist = within(screen.getByRole('region', { name: 'Our Wedding Playlist' }))
    await waitFor(() => expect(playlist.getByRole('status')).toHaveTextContent('Tap anywhere'))
    fireEvent(document, new Event(event, { bubbles: true }))
    await waitFor(() => expect(playlist.queryByRole('status')).not.toBeInTheDocument())
    expect(play).toHaveBeenCalledTimes(2)
    fireEvent(document, new Event(event, { bubbles: true }))
    expect(play).toHaveBeenCalledTimes(2)
  })

  it('reports playback failures without retrying them as autoplay restrictions', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play')
      .mockRejectedValue(new DOMException('Unsupported audio', 'NotSupportedError'))
    render(<App />)
    const playlist = within(screen.getByRole('region', { name: 'Our Wedding Playlist' }))
    await waitFor(() => expect(playlist.getByRole('status')).toHaveTextContent('Unable to play Tahanan'))
    fireEvent.pointerDown(document)
    expect(play).toHaveBeenCalledTimes(1)
  })

  it.each([
    { type: 'playback_started', payload: { playingURI: 'spotify:track:example' } },
    { type: 'playback_update', payload: { isPaused: false, isBuffering: false } },
  ])('stops background music on Spotify $type without restarting it', async (data) => {
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    render(<App />)
    const frame = screen.getByTitle('Our Wedding Playlist on Spotify') as HTMLIFrameElement
    const audio = screen.getByLabelText('Wedding music')
    await waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1))
    fireEvent(window, new MessageEvent('message', { origin: 'https://open.spotify.com', source: frame.contentWindow, data }))
    expect(pause).toHaveBeenCalledTimes(1)
    fireEvent.ended(audio)
    fireEvent.pointerDown(document)
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
    fireEvent.playing(audio)
    expect(pause).toHaveBeenCalledTimes(2)
  })

  it('ignores unrelated messages and Spotify paused or buffering states', () => {
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    render(<App />)
    const frame = screen.getByTitle('Our Wedding Playlist on Spotify') as HTMLIFrameElement
    for (const event of [
      { origin: 'https://example.com', source: frame.contentWindow, data: { type: 'playback_started', payload: { playingURI: 'spotify:track:example' } } },
      { origin: 'https://open.spotify.com', source: window, data: { type: 'playback_started', payload: { playingURI: 'spotify:track:example' } } },
      { origin: 'https://open.spotify.com', source: frame.contentWindow, data: null },
      { origin: 'https://open.spotify.com', source: frame.contentWindow, data: { type: 'playback_update', payload: { isPaused: true, isBuffering: false } } },
      { origin: 'https://open.spotify.com', source: frame.contentWindow, data: { type: 'playback_update', payload: { isPaused: false, isBuffering: true } } },
    ]) fireEvent(window, new MessageEvent('message', event))
    expect(pause).not.toHaveBeenCalled()
  })

  it('acknowledges Spotify readiness without stopping background music', () => {
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    render(<App />)
    const frame = screen.getByTitle('Our Wedding Playlist on Spotify') as HTMLIFrameElement
    const postMessage = vi.spyOn(frame.contentWindow!, 'postMessage')
    fireEvent(window, new MessageEvent('message', { origin: 'https://open.spotify.com', source: frame.contentWindow, data: { type: 'ready' } }))
    expect(postMessage).toHaveBeenCalledWith({ command: 'load_complete_ack' }, 'https://open.spotify.com')
    expect(pause).not.toHaveBeenCalled()
  })

  it('cancels blocked autoplay retries when Spotify starts playing', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('Blocked', 'NotAllowedError'))
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    render(<App />)
    const playlist = within(screen.getByRole('region', { name: 'Our Wedding Playlist' }))
    await waitFor(() => expect(playlist.getByRole('status')).toHaveTextContent('Tap anywhere'))
    const frame = screen.getByTitle('Our Wedding Playlist on Spotify') as HTMLIFrameElement
    fireEvent(window, new MessageEvent('message', { origin: 'https://open.spotify.com', source: frame.contentWindow, data: { type: 'playback_started', payload: { playingURI: 'spotify:track:example' } } }))
    expect(playlist.queryByRole('status')).not.toBeInTheDocument()
    fireEvent.pointerDown(document)
    fireEvent.keyDown(document, { key: 'Enter' })
    expect(play).toHaveBeenCalledTimes(1)
  })

  it('shows the wedding week with February 20 marked in the calendar panel', () => {
    render(<App />)

    const section = screen.getByRole('region', { name: 'Save the Date calendar' })
    expect(screen.getByRole('region', { name: 'Celebration Countdown' }).nextElementSibling).toBe(section)
    const table = within(section).getByRole('table', { name: 'Wedding week, February 14 to 20, 2027' })
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'])
    expect(within(table).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['14', '15', '16', '17', '18', '19', '20'])
    expect(section.querySelector('time')).toHaveAttribute('datetime', '2027-02-20')
  })

  it('opens an all-day wedding event in Google Calendar', () => {
    render(<App />)
    const section = screen.getByRole('region', { name: 'Save the Date calendar' })
    const link = within(section).getByRole('link', { name: 'Save to Google Calendar' })
    const url = new URL(link.getAttribute('href')!)
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render')
    expect(url.searchParams.get('action')).toBe('TEMPLATE')
    expect(url.searchParams.get('text')).toBe("Paulo & Jenny's Wedding")
    expect(url.searchParams.get('dates')).toBe('20270220/20270221')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('does not restart the Save the Date reveal just from a navigation click', () => {
    renderWithNavigation()

    const section = screen.getByRole('region', { name: 'Save the Date' })
    const link = screen.getByRole('link', { name: 'Save the Date' })
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) fireEvent.click(screen.getByRole('button', { name: 'Click here to navigate', exact: true }))
      const content = section.firstElementChild
      fireEvent.click(link)
      expect(section.firstElementChild).toBe(content)
    }
  })

  it('shows the Save the Date invitation directly after Home', () => {
    render(<App />)

    const section = screen.getByRole('region', { name: 'Save the Date' })
    expect(screen.getByRole('region', { name: 'Home' }).nextElementSibling).toBe(section)
    expect(within(section).getByRole('img', { name: 'Paulo and Jenny, the wedding' })).toHaveAttribute('src', expect.stringContaining('invitation-names.png'))
    expect(section).toHaveTextContent('Together with our families,')
    expect(section).toHaveTextContent('we request your presence with love and joy')
    expect(section).toHaveTextContent('at the celebration of our marriage')
    expect(section).toHaveTextContent('SATURDAY, FEBRUARY 20, 2027')
    expect(section).toHaveTextContent('at 1:30 in the afternoon')
  })

  it('does not restart the Home reveal just from a navigation click', () => {
    renderWithNavigation()

    const heading = screen.getByRole('heading', { level: 1, name: 'The Wedding of' })
    fireEvent.click(screen.getByRole('link', { name: 'Home' }))
    expect(screen.getByRole('heading', { level: 1, name: 'The Wedding of' })).toBe(heading)
  })

  it('shows the couple and the supplied event details without placeholders', () => {
    render(<App />)

    expect(screen.getByRole('link', { name: /Jenny.*Kien/i })).toBeInTheDocument()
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
      '[ADD EVENT DATE, TIME, AND TIME ZONE]',
      '[ADD DRESS CODE]',
    ]) {
      expect(document.body).not.toHaveTextContent(placeholder)
    }
  })

  it('links only to configured section destinations', () => {
    renderWithNavigation()

    expect(within(screen.getByRole('navigation', { name: 'Invitation' })).getAllByRole('link').every((link) => link.getAttribute('href')?.startsWith('#'))).toBe(true)
  })

  it('links navigation to existing page sections', () => {
    renderWithNavigation()

    const navigation = screen.getByRole('navigation', { name: 'Invitation' })
    for (const [label, target] of [
      ['Home', '#home-page'],
      ['Save the Date', '#save-the-date'],
      ['Countdown', '#celebration-countdown'],
      ['Wedding Playlist', '#wedding-playlist'],
      ['Love Story', '#love-story'],
      ['Wedding Location', '#wedding-location'],
      ['Dress Code', '#dress-code'],
      ['Nuptials', '#nuptials'],
      ['Reminders', '#reminders'],
      ['FAQs', '#faqs'],
      ['RSVP', '#rsvp'],
      ['Photos & Videos', '#guest-media'],
      ['Prenup Photos', '#prenup-photos'],
    ]) {
      expect(within(navigation).getByRole('link', { name: label })).toHaveAttribute('href', target)
    }

    for (const link of within(navigation).getAllByRole('link')) {
      const target = link.getAttribute('href')
      if (target?.startsWith('#')) expect(document.getElementById(target.slice(1))).toBeInTheDocument()
    }

    expect(screen.getByRole('region', { name: 'Home' })).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('link', { name: /Jenny.*Kien/i })).toHaveAttribute('href', '#home-page')
  })

  it('displays the caption and authorized wedding photo in the home section', () => {
    render(<App />)

    const home = screen.getByRole('region', { name: 'Home' })
    const photo = within(home).getByRole('img', { name: /couple in wedding attire/i })
    expect(photo).toHaveAttribute('src', expect.stringContaining('wedding-photo.jpg'))
    expect(within(home).getByRole('heading', { level: 1, name: 'The Wedding of' })).toBeInTheDocument()
    expect(within(home).getByRole('img', { name: 'P and J wedding monogram' })).toBeInTheDocument()
    expect(within(home).getByRole('heading', { level: 2, name: 'Paulo & Jenny' })).toBeInTheDocument()
    expect(home.querySelector('time[datetime="2027-02-20"]')).toHaveTextContent(/^02\.20\.2027$/)
  })
})

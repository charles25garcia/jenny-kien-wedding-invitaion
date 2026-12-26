# Jenny and Kien Wedding Invitation

## Purpose and scope

A public, mobile-first wedding invitation for Jenny and Kien. The site presents the couple, event schedule, venue and directions, calendar information, and RSVP contact details. Unprovided event information remains clearly marked as editable placeholders.

The site is a static frontend. It has no login, API, RSVP submission, database, media uploads, or hosting configuration. The supplied HTML is used only for broad structural reference; the app uses original wording, layout, styling, and effects.

## Architecture

- React, TypeScript, and Vite.
- Tailwind CSS with original, accessible visual styling.
- Page-specific UI and content live under `src/pages/invitation/`; cross-cutting page framing lives under `src/@core/components/`.
- Event copy is static and editable in the invitation content module. No browser persistence or shared state is used.
- No third-party images, fonts, or component library.

## Setup and verification

Use Node.js and npm from this application directory:

```sh
npm install
npm run dev
npm test
npm run build
```

## Invitation behavior

The `/` route is a single public invitation page. Navigation links move to sections on that page. Event, schedule, directions, calendar, dress-code, and RSVP details are placeholders until the couple provides final information. The page does not collect or save RSVP responses. Do not expose directions or calendar actions as working links until valid destinations and event details are supplied.

The layout uses responsive mobile and desktop styles, keyboard navigation, visible focus, semantic headings and landmarks, and no decorative animations. Browser checks at 375px and 1440px viewport widths found no horizontal overflow.

## Content updates

Replace the clearly marked values in `src/pages/invitation/invitation-content.ts` when event details are confirmed. Verify date, time zone, venues, schedule, dress code, directions URL, calendar data, RSVP contact, and response deadline before publishing. Directions, calendar, and RSVP controls are disabled in the page component; updating placeholder text alone does not activate them.

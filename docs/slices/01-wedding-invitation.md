# Slice 01: Wedding invitation

## Outcome

Deliver an original, static wedding invitation page for Jenny and Kien.

## Actors

- Guests viewing the public invitation.
- Jenny and Kien updating event details before publication.

## Requirements

- Present the couple and editable placeholders for the date, time zone, ceremony, reception, schedule, venue, dress code, directions, calendar, RSVP contact, and deadline.
- Provide clear section navigation on a responsive single page.
- Use original, accessible styling and no decorative animations. The supplied HTML is a broad structural reference only.
- Do not require login, a backend, external media, or persistent storage.
- Do not submit or save RSVP responses. Do not activate directions or calendar links without valid values.

## Acceptance criteria

- The site runs locally using the documented frontend command and builds as a static app.
- Jenny and Kien are shown, and missing event details remain clearly identified as placeholders.
- The layout works at mobile and desktop widths, with keyboard focus and no horizontal overflow.
- Tests cover the public invitation content and placeholder behavior.
- No API, login, database, RSVP submission, or external asset dependency is introduced.

## Dependencies

- React, TypeScript, Vite, Tailwind CSS, and the project's test tooling.
- Final wedding details and contact information are pending.

## Delivery status

Implemented. The focused invitation tests and production build pass. Event details
remain placeholders; directions, calendar, and RSVP actions are disabled. Visual
checks at mobile and desktop widths have not been independently verified.

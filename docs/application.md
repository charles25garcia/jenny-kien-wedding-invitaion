# Jenny and Kien Wedding Invitation

## Purpose and scope

A public wedding invitation for Jenny and Kien. The site presents the couple, event schedule, venue and directions, calendar information, and RSVP contact details. Unprovided event information remains clearly marked as editable placeholders.

The React frontend uses a standalone Node backend to store RSVP confirmations and uploaded-media metadata in SQLite. Guest photos and videos are stored on the backend disk. The attendee list and seating setup require a shared password; uploaded media is public. Supplied HTML and images guide the invitation content and styling.

## Architecture

- React, TypeScript, and Vite.
- Cloudflare deployment uses a Worker with static assets, D1 for RSVP and media metadata, and R2 for guest media. Local development can still use the Node backend and SQLite.
- Tailwind CSS with original, accessible visual styling.
- Mobile browsers render a 1200px layout viewport scaled to fit the screen, retaining the desktop arrangement. Text and controls appear smaller on phones; visitors can zoom in.
- The sticky header uses muted teal `#7CA6B2` with white text, a 1.32rem brand and navigation, and a minimum height of 58px. Navigation starts collapsed at every screen size. The hamburger button has a "Click here to navigate" label to the left of the icon and opens a right-aligned, single-column dropdown below the button without changing the page's scroll offset. The dropdown fades and slides into view over 180ms, except when reduced motion is requested. It scrolls when its options exceed the available viewport height. Selecting a link closes the options; Escape closes them and returns focus to the hamburger button.
- Page-specific UI and content live under `src/pages/invitation/`; cross-cutting page framing lives under `src/@core/components/`.
- Event copy is static and editable in the invitation content module. RSVP confirmations are stored in the backend's SQLite database, not in each guest's browser.
- The home photo is the user-authorized image bundled at `src/pages/invitation/assets/wedding-photo.jpg`. It is enlarged by 5% around its center and clipped to the section, without resizing the caption or changing the section height. Its caption uses locally bundled Sloop Script Pro for The Wedding of and Manison Condensed Light for the names and date, matching the supplied screenshots. The date is a single text value, 02.20.2027, without hand-drawn digits. The monogram is centered within the caption at every viewport width. No component library is used.
- Link previews use Open Graph metadata in `index.html` and the supplied photo at `public/wedding-share-preview-v2.jpg`. Messaging platforms may cache earlier previews and crop the image.

## Setup and verification

Use Node.js and npm from this application directory:

```sh
npm install
npm run dev
npm run dev:backend
npm test
npm run test:backend
npm run build
```

## Invitation behavior

### Seating arrangement

`/seating/setup` is the password-protected setup page. Jenny and Paulo can add tables, edit their guest limits (10 by default), and assign confirmed RSVP guests or manually entered full names. Assigned tables cannot be deleted, and their limits cannot be reduced below their current guest count. A full name can have only one assignment.

Setup forms align their fields and actions in columns on desktop and stack them at narrow widths. Each table's guest roster uses an HTML table with Guest and Actions columns, including edit and removal controls.

`/seating` is the public guest lookup page and the destination of the seating QR code. Guests enter their full name to see their table number. Lookup ignores letter case, repeated whitespace, and Unicode canonical differences. It does not expose the seating roster. Guests with the same full name need distinct names agreed with the couple.

Set `SEATING_ADMIN_PASSWORD` using `npx wrangler secret put SEATING_ADMIN_PASSWORD`; never put it in frontend code or commit it. The setup page keeps the password in memory until sign-out or reload. Local development uses the same environment variable, and creates the seating tables automatically. Cloudflare requires the additive `0002_seating.sql` migration: run `npx wrangler d1 migrations apply wedding-rsvp --remote` before deploying this feature. Keep the generated password file private.

For local Vite development, set `SEATING_ALLOWED_ORIGIN` to `http://127.0.0.1:5173` before starting the backend. It must match the browser's frontend origin exactly. Cloudflare accepts only its own origin for seating changes and RSVP deletion.

`/attendees` requires the same shared password as seating setup. It shows separate lists of confirmed and declined responses, each with a total count, name search, refresh, and 20-row pagination. An administrator can permanently delete an RSVP after confirmation; this does not remove a seating assignment. The API requires the password for every request, and the page holds it in memory only until sign-out or reload.

Guest Photos and Videos follows RSVP. Visitors can select up to five files per submission, with a 1 GiB (1,073,741,824-byte) limit per file. JPEG, PNG, WebP, GIF, MP4, and WebM are supported. Successful files stay saved if a later file fails; retry uploads only the remaining files. The public gallery shows six items per page, with image/video previews, individual downloads, a streamed ZIP download of all media, counts, refresh, and pagination. Anyone can permanently remove a gallery item after a confirmation prompt.

The `#guest-media` link opens the guest upload section directly.

Prenup Photos follows the guest gallery and is linked from the header. It uses the eight supplied local photographs in their visual reading order: a portrait pair, a full-width landscape, another portrait pair, a second landscape, and the final portrait pair. A thin teal frame surrounds the Sloop Script Pro and Lovera heading on an ivory background. The gallery preserves the supplied crop positions, lazy-loads photographs, and uses the shared viewport transition.

An untitled photo section follows Prenup Photos with eleven more local images in the supplied visual order: a landscape, two portrait pairs, a landscape, two portrait pairs, and a shorter sunset panorama. It preserves the individual row proportions and crop positions, uses the same ivory background, and reveals separately on entering the viewport.

A second untitled continuation adds twelve photos after that section: a portrait pair, three landscapes, another portrait pair, a full-width cropped portrait, and two taller portrait pairs. It preserves the supplied crop positions and bottom-aligned zoom on the closing photographs. The added section uses the same background, lazy loading, and replaying viewport reveal.

The final Prenup panel displays PAULO & JENNY in the local Lovera font, followed by SATURDAY, FEBRUARY 20, 2027 and GAPAN CITY, NUEVA ECIJA in local Red Hat Display. It preserves the supplied colors, letter spacing, and ivory background and scales for mobile. Its reveal observes the full viewport so the short panel can appear at page end; other sections keep their existing inset observation area.

Kindly RSVP follows Wedding FAQs and replaces the placeholder contact section. The `#rsvp` link opens it directly. The heading uses the authorized local Sloop Script Pro and Lovera fonts. The form collects required first and last names and an attending/not-attending choice. The selected attendance option has a teal background and white text. The deadline is January 30, 2027. Submission sends `{firstName, lastName, attending}` to `POST /api/rsvp`; the UI confirms only a valid saved response, clears all fields after saving, prevents repeated clicks while saving, and preserves input after failures. The form does not use Canva or share a Canva profile name.

Run `npm run dev:backend` in a second terminal alongside `npm run dev`. Vite proxies `/api` to `127.0.0.1:3001`. The backend requires Node 22.13 or newer and has no external dependencies. On Node 22, `node:sqlite` reports an experimental warning. Start without watch mode using `npm run start:backend`. The default database is `backend/data/rsvp.sqlite` and is excluded from Git. `HOST`, `PORT`, and `SQLITE_PATH` configure the server; changing its port also requires updating the Vite proxy.

The backend exposes `POST /api/rsvp`, `GET /api/health`, `GET /api/attendees`, `DELETE /api/attendees/:id`, `GET /api/media`, `GET /api/media/archive`, `POST /api/media`, and `GET`/`HEAD`/`DELETE /api/media/:id`. Attendee requests require the shared password as a bearer token. Each successful RSVP stores first and last names separately, along with their combined display name, attendance choice, and timestamp. Names are trimmed and the combined name is limited to 120 characters. Existing RSVP names remain unchanged; their separate name fields are left empty because their original parts are unknown. Attendee queries accept `attendance` (`confirmed` by default, or `declined`), `search`, `limit`, and `offset`; media queries accept `limit` and `offset`. Pagination limits range from 1 to 50. Search treats `%` and `_` literally.

RSVP names must be unique regardless of attendance. First and last names are compared separately, ignoring case, repeated whitespace, and Unicode canonical differences. For older records without separate fields, the combined name is compared. Existing duplicates are retained; new duplicates receive HTTP 409. The duplicate check and insertion share a SQLite write transaction to prevent concurrent submissions from creating duplicates.

Each upload request contains one raw file, its supported `Content-Type`, and a URL-encoded `X-File-Name`. The form sends at most five such requests per submission. The server checks file signatures and streamed byte limits, allows two simultaneous uploads, and stores files under `uploads/` beside the SQLite database using generated identifiers. Failed or interrupted uploads are removed. Media routes support byte ranges for video playback and seeking. No total storage quota is imposed; uploads use available disk space and return HTTP 507 if it runs out. Individual uploads have a one-hour request deadline and a 60-second inactivity timeout.

## Cloudflare deployment

The Cloudflare deployment starts with an empty D1 database and R2 bucket. Local SQLite records and uploads are not migrated. The local Node backend remains available for development.

The Worker serves `/api/*`; other requests go to Vite's static build. Files are uploaded in 8 MiB parts through the Worker to R2, so the 1 GiB per-file limit does not require a single large request. No R2 signing credentials, public bucket access, or R2 CORS policy are needed. Successful uploads are public through the Worker.

The Worker reserves up to 20 GiB across gallery files and in-progress uploads. A full gallery returns an explicit error. Interrupted uploads are cancelled when possible; R2 automatically aborts unfinished multipart uploads after seven days. Reservations for expired uploads remain counted until cancelled or cleaned up after that period. A completed R2 object whose D1 update failed keeps its reservation and requires manual investigation. Objects added outside the application are not counted. The quota does not cap total Cloudflare charges.

Uploads and removals are rate-limited per visitor IP. Cloudflare's limits are approximate and apply per location; visitors sharing an IP also share a limit. They do not prevent abuse or guarantee a billing limit. The application has no authentication, moderation, or malware scanning. **Anyone can permanently remove any gallery item**, and anyone can upload or submit RSVPs. File signature checks are not malware scanning. Monitor content and billing, and confirm rights to publish the bundled audio.

### Setup

1. In Cloudflare, enable R2 and billing, create an R2 Standard bucket named `wedding-guest-media`, and create a D1 database named `wedding-rsvp`. Leave public bucket access disabled.
2. Replace the placeholder `database_id` in `wrangler.jsonc` with the D1 database ID. If the bucket or database uses another name, update the corresponding entries in that file. Keep the `DB` and `MEDIA` binding names unchanged. The two rate-limit namespace IDs must be unique within the Cloudflare account; change them if they are already used.
3. In PowerShell, from the project directory, install dependencies and sign in to the intended Cloudflare account:

   ```powershell
   npm install
   npx wrangler login
   npx wrangler whoami
   ```

   Wrangler and the Worker tests require Node.js 22.19 or newer.

4. Run checks and build the Cloudflare version. `build:cloudflare` enables multipart uploads; the ordinary `build` keeps the local Node upload protocol. Wrangler also runs `build:cloudflare` automatically for `dev` and `deploy`.

   ```powershell
   npm test
   npm run test:backend
   npm run test:worker
   npm run build:cloudflare
   ```

   To run the optional 1 GiB upload test in the isolated local emulator, allow at least 2 GiB of temporary disk space:

   ```powershell
   $env:TEST_LARGE_UPLOAD = '1'
   npm run test:worker
   Remove-Item Env:\TEST_LARGE_UPLOAD
   ```

5. To test against local D1 and R2 emulators, apply the migration and start the Worker:

   ```powershell
   npx wrangler d1 migrations apply DB --local
   npx wrangler dev --local
   ```

   Open the local URL Wrangler prints. Local emulator data is separate from the Node backend and Cloudflare. Stop the development server before deploying.

6. After confirming the account and resource names, apply the migration to the fresh cloud database and deploy the built site:

   ```powershell
   npx wrangler d1 migrations apply DB --remote
   npx wrangler deploy
   ```

7. Open the `workers.dev` URL printed by Wrangler. Verify RSVP submission, duplicate-name rejection, attendee search, image and video upload, gallery playback, and video seeking. Test with files you are allowed to publish. Monitor Worker and R2 usage and configure billing alerts.

For each later deployment, run the tests and `npm run build:cloudflare`, apply any new D1 migrations with `--remote`, then run `npx wrangler deploy`. Deployments from Git require the intended changes to be committed and pushed; a local Wrangler deployment uses the current workspace.

The site and uploaded media are public. No backups are configured.

## Remaining invitation sections

Wedding FAQs follows Little Reminders and replaces the placeholder questions. It reuses the supplied blue floral background, with locally bundled Sloop Script Pro for Wedding and Lovera for the two lines of capitals, above a rounded ivory card. Five heart-marked questions and nine answer bullets cover plus ones, RSVP changes, cancellations, assigned seating, and departure time. The supplied wording is retained. Answers remain visible, text wraps on mobile, and the section uses the shared viewport transition. The existing FAQs header link targets this section.

Little Reminders follows Nuptials and is linked from the header. It uses the supplied blue floral background, enlarged Pinyon Script lettering overlapping Bodoni Moda capitals, a rounded ivory card with four reminders, and a separate Gift guide card. The reminders cover adults-only attendance, an unplugged ceremony, photo sharing with the supplied hashtag, and celebrating. The two-column reminder layout uses the shared viewport transition.

Nuptials follows Dress Code and is linked from the header. The supplied roster includes parents, principal sponsors, the wedding party, secondary sponsors, bearers, flower girls, and the bride's entrance. It uses the supplied layout with an ivory background, thin teal border, Times New Roman heading, compact black sans-serif names, and Pinyon Script sponsor headings. Paired columns align toward their central gap, with the bride's entrance to the right of the flower girls; secondary sponsors and bearers use centered three-column rows. The section participates in the shared viewport transition.

The Save the Date invitation uses the supplied Paulo and Jenny / THE WEDDING artwork, scaled proportionally with accessible alternative text. The calendar panel includes a Google Calendar link for an all-day event on February 20, 2027. The family introduction, invitation wording, ceremony date and time, and viewport reveal remain unchanged.

Dress Code follows Wedding Location and is linked from the header. The ivory section has a sage border, supplied Dress Code heading artwork scaled proportionally, supplied sponsor and guest outfit illustrations, and labeled color swatches. Principal sponsors wear champagne gold (ladies) and black (gentlemen); secondary sponsors wear dusty blue (ladies) and light gray (gentlemen). Guests are asked to wear formal or semi-formal attire in beige and blue, avoiding the casual and white attire listed in the supplied guidance. The guest figures are scaled to matching heights; the first formal couple is cropped to match the supplied reference. The supplied couple photo appears below all instructions within the same section, filling the page width and scaled proportionally without cropping. The instructions retain their inset spacing and centered border. The section uses the shared viewport transition.

Wedding Location follows Love Story and is linked from the header. It displays Saturday, February 20, 2027 below its heading. It uses the supplied floral background and zoomed venue photos, with ceremony and reception cards side by side. The cards display the venue times, Gapan City venue names and addresses, with separate View Map links that open in a new tab. The section uses the shared viewport transition. Existing unconfigured Details remain unchanged.

Celebration Countdown follows the Save the Date invitation, with a 2rem top margin, a Countdown header link, and the shared viewport transition. Its video starts muted when it enters view and retains native playback controls. If autoplay is unavailable, visitors can use those controls. The supplied Celebration Countdown heading artwork scales proportionally. The timer is centered with black text and a thin black border. The countdown updates once per second to February 20, 2027 at midnight in Manila (UTC+08:00), matching the supplied reference, and stays at zero after that time. It runs locally without the Canva or TickCounter iframe.

Love Story follows Wedding Playlist and is linked from the header. It uses the supplied four-paragraph story, an ivory background, teal border, supplied combined Our Love Story heading artwork, and supplied Paulo and Jenny signature artwork. The heading and signature artwork scale proportionally without exceeding their containers. The section replays the shared viewport transition when it re-enters view and respects reduced-motion preferences.

The Wedding Playlist uses the supplied heading artwork scaled proportionally and retains the Spotify card design without local music controls. Ten supplied MP3 files under `public/audio/` use their original filenames, URL-encoded by the player. It attempts background playback of Tahanan - Wedding Version on load. If the browser blocks autoplay, a message appears and playback retries on a click, tap, or key press. Load and playback failures are shown explicitly. Songs advance automatically and loop through the playlist. The supplied LIHAM file was empty and is not included. Confirm distribution rights for all audio before publishing.

When the embedded Spotify player reports playback starting, background audio stops for the rest of the visit, including pending autoplay retries and playlist advancement. Playback messages are accepted only from the Spotify iframe at `https://open.spotify.com`. Pausing Spotify does not restart the background audio. Music played in a separate Spotify app or browser tab cannot be detected by this page.

The `/` route is a public invitation page. The header links to invitation sections and the separate attendee page. Home and the brand link target the focusable `home-page` section. RSVP responses are saved by the backend, and confirmed and declined names appear in password-protected tables. Guest photos and videos appear in the public gallery after successful uploads.

The layout supports keyboard navigation, visible focus, and semantic headings and landmarks. Section links scroll smoothly unless reduced motion is requested.

## Content updates

Replace the clearly marked values in `src/pages/invitation/invitation-content.ts` when event details are confirmed. Verify date, time zone, venues, schedule, dress code, directions URL, calendar data, RSVP contact, and response deadline before publishing. RSVP uses the live backend. Keep unconfigured placeholder actions disabled until their destinations and event details are supplied.

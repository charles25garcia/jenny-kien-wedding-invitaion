import { useEffect, useId, useRef, useState } from "react";
import { invitation } from "./invitation-content";
import weddingPhoto from "./assets/wedding-photo.jpg";
import saveTheDatePhoto from "./assets/save-the-date-photo.jpg";
import trueLovePhoto from "./assets/true-love-photo.jpg";
import playlistPhoto from "./assets/playlist-photo.jpg";
import weddingPlaylistHeading from "./assets/wedding-playlist-heading.png";
import loveStoryHeading from "./assets/love-story-heading.png";
import loveStorySignature from "./assets/love-story-signature.png";
import invitationNames from "./assets/invitation-names.png";
import { WeddingAudioPlayer } from "./WeddingAudioPlayer";
import { CelebrationCountdown } from "./CelebrationCountdown";
import { WeddingLocation } from "./WeddingLocation";
import { DressCode } from "./DressCode";
import { Nuptials } from "./Nuptials";
import { Reminders } from "./Reminders";
import { WeddingFaqs } from "./WeddingFaqs";
import { RsvpSection } from "./RsvpSection";
import { PrenupPhotos } from "./PrenupPhotos";
import { AttendeesSection } from "./AttendeesSection";
import { GuestMediaSection } from "./GuestMediaSection";
// import introCaption from './assets/intro-caption.png'

function UnavailableAction({ children }: { children: string }) {
  return (
    <button
      className="mt-5 cursor-not-allowed rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-muted"
      type="button"
      disabled
    >
      {children}
    </button>
  );
}

export function InvitationPage() {
  const homeRef = useRef<HTMLElement>(null);
  const spotifyFrameRef = useRef<HTMLIFrameElement>(null);
  const monogramId = useId();
  const [attendeeRefresh, setAttendeeRefresh] = useState(0);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    const sections =
      homeRef.current?.parentElement?.querySelectorAll<HTMLElement>(
        ":scope > section",
      );
    if (!sections) return;
    const updateVisibility: IntersectionObserverCallback = (entries) => {
      for (const entry of entries) {
        entry.target.setAttribute(
          "data-visible",
          String(entry.isIntersecting && entry.intersectionRatio >= 0.05),
        );
      }
    };
    const observer = new IntersectionObserver(updateVisibility, {
      threshold: 0.05,
      rootMargin: "0px 0px -20% 0px",
    });
    // The closing panel cannot scroll into the inset observation area at page end.
    const closingObserver = new IntersectionObserver(updateVisibility, {
      threshold: 0.05,
      rootMargin: "0px",
    });
    for (const section of sections) {
      section.dataset.visible = "false";
      const sectionObserver =
        section.id === "prenup-photos-closing" ? closingObserver : observer;
      sectionObserver.observe(section);
    }
    return () => {
      observer.disconnect();
      closingObserver.disconnect();
    };
  }, []);

  return (
    <>
      <section
        ref={homeRef}
        id="home-page"
        aria-label="Home"
        tabIndex={-1}
        className="relative w-full overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-wine"
      >
        <img
          src={weddingPhoto}
          alt="A couple in wedding attire standing on coastal rocks"
          className="block h-auto w-full scale-105"
        />
        {/* <img
          src={introCaption}
          alt="The Wedding of Paulo and Jenny, 02.20.2027"
          width={630}
          height={480}
          className="absolute left-1/2 top-16 h-auto w-[calc(100%-2rem)] max-w-[630px] -translate-x-1/2"
        /> */}
        <div className="wedding-banner absolute left-1/2 top-2 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 text-center">
          <h1 className="wedding-title" aria-label="The Wedding of">
            The Wedding of
          </h1>
          <div className="monogram-wrap">
            <svg
              className="monogram-svg h-[40%] w-[40%] md:h-[70%] md:w-[70%]"
              viewBox="0 0 320 320"
              role="img"
              aria-label="P and J wedding monogram"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <mask
                  id={`${monogramId}-p`}
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width="320"
                  height="320"
                >
                  <path
                    className="mono-write mono-write-p-stem"
                    pathLength="1"
                    d="M110 14 L110 170"
                    fill="none"
                    stroke="white"
                    strokeWidth="70"
                  />
                  <path
                    className="mono-write mono-write-p-bowl"
                    pathLength="1"
                    d="M112 29 C196 15 191 102 116 104"
                    fill="none"
                    stroke="white"
                    strokeWidth="70"
                  />
                </mask>
                <mask
                  id={`${monogramId}-j`}
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width="320"
                  height="320"
                >
                  <path
                    className="mono-write mono-write-j"
                    pathLength="1"
                    d="M198 160 L233 160 L216 160 L216 250 C216 289 179 310 150 275 L159 267"
                    fill="none"
                    stroke="white"
                    strokeWidth="34"
                  />
                </mask>
              </defs>
              <g mask={`url(#${monogramId}-p)`}>
                <text
                  x="83"
                  y="162"
                  className="mono-letter"
                  fontSize="214"
                  transform="translate(83, 162) scale(0.84, 1.04) translate(-83, -162)"
                >
                  P
                </text>
              </g>
              <g fill="currentColor" mask={`url(#${monogramId}-j)`}>
                <rect x="200" y="159" width="32" height="3.2" rx="1" />
                <path d="M 212 161 L 220 161 L 220 250 C 220 282, 200 296, 178 296 C 159 296, 146 286, 146 272 C 146 263, 152 257, 159 257 C 165 257, 170 262, 170 268 C 170 274, 165 278, 159 278 C 156 278, 153 276, 151 273 C 152 284, 164 291, 178 291 C 198 291, 212 276, 212 250 Z" />
              </g>
              <path
                className="mono-finish"
                fill="currentColor"
                d="M 212 183 C 188 180, 160 160, 134 143 C 110 127, 74 114, 52 126 C 34 136, 30 156, 39 172 C 49 189, 76 196, 108 186 C 138 176, 168 153, 198 139 C 234 122, 274 118, 294 134 C 308 145, 307 166, 292 178 C 300 166, 301 149, 288 140 C 268 127, 232 132, 199 148 C 169 162, 140 186, 109 195 C 73 206, 43 197, 32 176 C 22 157, 26 132, 49 120 C 74 107, 112 120, 138 138 C 162 155, 189 178, 212 183 Z"
              />
              <g
                className="mono-finish"
                transform="translate(248, 178) rotate(12) scale(0.95)"
              >
                <path
                  fill="currentColor"
                  d="M 0 6 C -8 -2, -16 4, -10 13 L 0 23 L 10 13 C 16 4, 8 -2, 0 6 Z"
                />
              </g>
            </svg>
          </div>
          <div className="save-the-date-card">
            <h2 className="couple-names md:text-[2.75rem] text-[2.0625rem]">
              Paulo &amp; Jenny
            </h2>
            <time
              className="wedding-date md:text-[2.75rem] text-[2.0625rem]"
              dateTime="2027-02-20"
            >
              02.20.2027
            </time>
          </div>
        </div>
      </section>

      <section
        id="save-the-date"
        aria-labelledby="save-the-date-title"
        className="save-the-date-section"
      >
        <div className="save-the-date-invitation">
          <h2 id="save-the-date-title" className="sr-only">
            Save the Date
          </h2>
          <p className="invitation-family">Together with our families,</p>
          <div className="invitation-names" aria-label="Paulo and Jenny">
            <img
              src={invitationNames}
              alt="Paulo and Jenny, the wedding"
              width={926}
              height={581}
              loading="lazy"
            />
          </div>
          <p className="invitation-request">
            we request your presence with love and joy
            <br />
            at the celebration of our marriage
          </p>
          <p className="invitation-when">
            <time dateTime="2027-02-20">SATURDAY, FEBRUARY 20, 2027</time>
            <br />
            at 1:30 in the afternoon
          </p>
        </div>
      </section>

      <CelebrationCountdown />

      <section
        id="save-the-date-calendar"
        aria-labelledby="save-the-date-calendar-title"
        className="date-calendar-section"
      >
        <img
          className="date-calendar-background"
          src={saveTheDatePhoto}
          alt=""
        />
        <div className="date-calendar-layout">
          <div className="date-calendar-card">
            <h2
              id="save-the-date-calendar-title"
              className="date-calendar-title"
              aria-label="Save the Date calendar"
            >
              <span>Save</span>
              <span>The Date</span>
            </h2>
            <p className="date-calendar-month">FEBRUARY 20, 2027</p>
            <table className="date-calendar-week">
              <caption className="sr-only">
                Wedding week, February 14 to 20, 2027
              </caption>
              <thead>
                <tr>
                  {["sun", "mon", "tue", "wed", "thu", "fri", "sat"].map(
                    (day) => (
                      <th key={day} scope="col">
                        {day}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {[14, 15, 16, 17, 18, 19, 20].map((day) => (
                    <td key={day}>
                      {day === 20 ? (
                        <span className="date-calendar-selected">
                          <svg
                            viewBox="0 0 64 64"
                            fill="none"
                            aria-hidden="true"
                          >
                            <circle cx="36" cy="36" r="26" />
                            <circle cx="36" cy="36" r="21" />
                            <path d="M4 13 L14 3 L21 5 L24 15 L14 22 L5 19 Z M4 13 L15 12 L14 3 M15 12 L21 5 M15 12 L24 15 M15 12 L14 22 M5 19 L15 12 M14 22 L20 26 M24 15 L28 20" />
                          </svg>
                          <time
                            dateTime="2027-02-20"
                            aria-label="Wedding day, February 20, 2027"
                          >
                            20
                          </time>
                        </span>
                      ) : (
                        day
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <figure className="true-love-card">
            <img
              src={trueLovePhoto}
              alt="Paulo and Jenny together"
              loading="lazy"
            />
            <br />
            <a
              className="true-love-calendar-link underline rounded-full"
              href="https://calendar.google.com/calendar/render?action=TEMPLATE&amp;text=Paulo%20%26%20Jenny%27s%20Wedding&amp;dates=20270220%2F20270221"
              target="_blank"
              rel="noopener noreferrer"
            >
              Add to calendar
            </a>
          </figure>
        </div>
      </section>

      <section
        id="wedding-playlist"
        aria-labelledby="wedding-playlist-title"
        className="wedding-playlist-section"
      >
        <div className="wedding-playlist-content">
          <h2
            id="wedding-playlist-title"
            className="wedding-playlist-heading"
            aria-label="Our Wedding Playlist"
          >
            <img
              src={weddingPlaylistHeading}
              alt="Wedding Playlist"
              width={795}
              height={330}
              loading="lazy"
            />
          </h2>
          <div className="wedding-playlist-card">
            <div className="wedding-playlist-card-header">
              <img
                className="wedding-playlist-photo"
                src={playlistPhoto}
                alt=""
                loading="lazy"
              />
              <p>Our Wedding Playlist</p>
              <span className="wedding-playlist-more" aria-hidden="true">
                ...
              </span>
            </div>
            <iframe
              ref={spotifyFrameRef}
              className="wedding-playlist-player"
              title="Our Wedding Playlist on Spotify"
              src="https://open.spotify.com/embed/playlist/162MKE66RGbIgW8ql1USmD?utm_source=generator"
              width="100%"
              height="352"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
            />
          </div>
          <WeddingAudioPlayer spotifyFrameRef={spotifyFrameRef} />
        </div>
      </section>

      <section
        id="love-story"
        aria-labelledby="love-story-title"
        className="love-story-section"
      >
        <div className="love-story-content">
          <h2
            id="love-story-title"
            className="love-story-heading"
            aria-label="Our Love Story"
          >
            <img
              src={loveStoryHeading}
              alt="Our Love Story"
              width={1085}
              height={351}
              loading="lazy"
            />
          </h2>
          <div className="love-story-text">
            <p>
              Eight years ago, two hearts crossed paths and began a journey
              neither could have imagined. What started as a simple beginning
              slowly grew into a beautiful story of love, friendship, patience,
              and faith.
            </p>
            <p>
              Through the years, they shared countless memories, faced
              challenges, celebrated little victories, and learned that love is
              not just about finding the right person, but choosing each other
              every single day.
            </p>
            <p>
              With God's perfect timing, their love grew stronger, their dreams
              became shared dreams, and forever became a promise they were both
              ready to make.
            </p>
            <p>
              Now, as they turn another page in their story, Paulo and Jenny are
              excited to begin their greatest adventure yet, not just as two
              people in love, but as husband and wife.
            </p>
          </div>
          <p className="love-story-signature">
            <img
              src={loveStorySignature}
              alt="Paulo and Jenny"
              width={551}
              height={201}
              loading="lazy"
            />
          </p>
        </div>
      </section>

      <WeddingLocation />
      <DressCode />
      <Nuptials />
      <Reminders />
      <WeddingFaqs />
      <RsvpSection onSaved={() => setAttendeeRefresh((value) => value + 1)} />
      <AttendeesSection refreshVersion={attendeeRefresh} />
      <GuestMediaSection />
      <PrenupPhotos />
    </>
  );
}

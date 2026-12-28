import { useEffect, useRef, useState } from 'react'
import celebrationHeading from './assets/celebration-heading.png'

const celebrationDate = new Date('2027-02-20T00:00:00+08:00').getTime()

function getTimeRemaining() {
  const seconds = Math.max(0, Math.ceil((celebrationDate - Date.now()) / 1000))
  return [
    { label: 'Days', value: Math.floor(seconds / 86400) },
    { label: 'Hours', value: Math.floor(seconds / 3600) % 24 },
    { label: 'Minutes', value: Math.floor(seconds / 60) % 60 },
    { label: 'Seconds', value: seconds % 60 },
  ]
}

export function CelebrationCountdown() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [remaining, setRemaining] = useState(getTimeRemaining)
  const [videoError, setVideoError] = useState(false)
  const [playbackError, setPlaybackError] = useState(false)

  useEffect(() => {
    const interval = window.setInterval(() => setRemaining(getTimeRemaining()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (typeof IntersectionObserver === 'undefined') {
      setPlaybackError(true)
      return
    }

    let active = true
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.target === video && entry.isIntersecting && entry.intersectionRatio >= 0.1)) return
      video.muted = true
      void video.play().catch((error: unknown) => {
        if (!active) return
        console.error('Unable to autoplay celebration video', error)
        setPlaybackError(true)
      })
    }, { threshold: 0.1 })
    observer.observe(video)
    return () => {
      active = false
      observer.disconnect()
    }
  }, [])

  return (
    <section id="celebration-countdown" aria-labelledby="celebration-countdown-title" className="celebration-section">
      <div className="celebration-content">
        <video
          ref={videoRef}
          className="celebration-video"
          aria-label="Paulo and Jenny celebration video"
          src={`${import.meta.env.BASE_URL}video/celebration.mp4`}
          controls
          muted
          playsInline
          preload="metadata"
          onError={() => setVideoError(true)}
          onLoadedData={() => setVideoError(false)}
          onPlaying={() => setPlaybackError(false)}
        />
        {videoError
          ? <p role="status">Unable to load the celebration video. Reload the page to try again.</p>
          : playbackError && <p role="status">Unable to autoplay the celebration video. Use the video controls to play it.</p>}
        <h2 id="celebration-countdown-title" className="celebration-heading" aria-label="Celebration Countdown">
          <img src={celebrationHeading} alt="Celebration Countdown" width={1043} height={330} loading="lazy" />
        </h2>
        <p className="sr-only">Counting down to <time dateTime="2027-02-20T00:00:00+08:00">February 20, 2027 at midnight in Manila</time>.</p>
        <div role="timer" aria-label="Time until the celebration" className="celebration-timer">
          <dl className="celebration-countdown">
            {remaining.map(({ label, value }) => (
              <div key={label} className="celebration-countdown-unit">
                <dt>{label}</dt>
                <dd>{String(value).padStart(2, '0')}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

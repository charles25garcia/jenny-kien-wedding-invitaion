import { useEffect, useRef, useState, type RefObject } from 'react'

const tracks = [
  { title: 'Ikaw Lang Patutunguhan', artist: 'Amiel Sol', file: 'Amiel Sol - Ikaw Lang Patutunguhan (Official Lyric Visualizer) - Amiel Sol.mp3' },
  { title: 'Tahanan - Wedding Version', artist: 'El Manu & Jessy Kang', file: 'Tahanan - Wedding Version (c) El Manu & Jessy Kang [Official Audio] - El Manu.mp3' },
  { title: 'Saksi Ang Langit', artist: 'December Avenue', file: 'December Avenue - Saksi Ang Langit (OFFICIAL LYRIC VIDEO) - December Avenue.mp3' },
  { title: 'Palagi - Wedding Version', artist: 'TJ Monterde', file: 'TJ Monterde - Palagi (Wedding Version) (Lyrics) - RiseJa Music.mp3' },
  { title: 'Risk It All', artist: 'Bruno Mars', file: 'Bruno Mars - Risk It All (Lyrics) - WaveMusic.mp3' },
  { title: 'Libu-Libong Buwan (Uuwian)', artist: 'Kyle Raphael', file: 'Libu-Libong Buwan (Uuwian) - Kyle Raphael (Lyric Visualizer) - Kyle Raphael.mp3' },
  { title: 'Bawat Daan', artist: 'Ebe Dancel', file: 'Ebe Dancel - Bawat Daan (Lyrics) - 7clouds Philippines.mp3' },
  { title: 'Ikaw at Ako', artist: 'Johnoy Danao', file: 'Ikaw at ako ( with lyrics) ~ johnoy danao - PINOkYoPINOYAko.mp3' },
  { title: 'Ito Lamang', artist: 'Project Romeo', file: 'Project Romeo - Ito Lamang (Lyrics) - 7clouds Philippines.mp3' },
  { title: 'Pangako', artist: 'Kyle Echarri', file: 'Pangako – Kyle Echarri (Lyric Video) - BS Lyrics.mp3' },
]

export function WeddingAudioPlayer({ spotifyFrameRef }: { spotifyFrameRef: RefObject<HTMLIFrameElement | null> }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const spotifyHasStarted = useRef(false)
  const [trackIndex, setTrackIndex] = useState(1)
  const [message, setMessage] = useState<string | null>(null)
  const track = tracks[trackIndex]

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (spotifyHasStarted.current) return
    let active = true
    const removeInteractionListeners = () => {
      document.removeEventListener('pointerdown', play)
      document.removeEventListener('keydown', play)
    }
    const play = () => {
      if (!active) return
      audio.play().then(() => {
        if (!active) return
        setMessage(null)
        removeInteractionListeners()
      }).catch((error: unknown) => {
        if (!active) return
        if ((error instanceof DOMException || error instanceof Error) && error.name === 'NotAllowedError') {
          setMessage('Your browser blocked autoplay. Tap anywhere or press a key to start the music.')
          document.addEventListener('pointerdown', play)
          document.addEventListener('keydown', play)
        } else {
          removeInteractionListeners()
          setMessage(`Unable to play ${track.title}. Reload the page to try again.`)
        }
      })
    }
    const onSpotifyMessage = (event: MessageEvent<unknown>) => {
      if (event.origin !== 'https://open.spotify.com' || event.source !== spotifyFrameRef.current?.contentWindow) return
      const data = event.data
      if (!data || typeof data !== 'object' || !('type' in data)) return
      if (data.type === 'ready') {
        spotifyFrameRef.current?.contentWindow?.postMessage({ command: 'load_complete_ack' }, event.origin)
        return
      }
      if (!('payload' in data) || !data.payload || typeof data.payload !== 'object') return
      const payload = data.payload
      const started = data.type === 'playback_started' && 'playingURI' in payload && typeof payload.playingURI === 'string' && payload.playingURI.length > 0
      const playing = data.type === 'playback_update' && 'isPaused' in payload && payload.isPaused === false && 'isBuffering' in payload && payload.isBuffering === false
      if (!started && !playing) return
      spotifyHasStarted.current = true
      active = false
      removeInteractionListeners()
      audio.pause()
      setMessage(null)
    }
    window.addEventListener('message', onSpotifyMessage)
    setMessage(null)
    play()
    return () => {
      active = false
      removeInteractionListeners()
      window.removeEventListener('message', onSpotifyMessage)
    }
  }, [track, spotifyFrameRef])

  const nextTrack = () => {
    if (!spotifyHasStarted.current) setTrackIndex((index) => (index + 1) % tracks.length)
  }

  return (
    <>
      {message && <p role="status" className="wedding-audio-message">{message}</p>}
      <audio
        ref={audioRef}
        aria-label="Wedding music"
        src={`${import.meta.env.BASE_URL}audio/${encodeURI(track.file)}`}
        hidden
        preload="auto"
        onEnded={nextTrack}
        onPlaying={() => {
          if (spotifyHasStarted.current) audioRef.current?.pause()
          else setMessage(null)
        }}
        onError={() => setMessage(`Unable to load ${track.title}. Reload the page to try again.`)}
      />
    </>
  )
}

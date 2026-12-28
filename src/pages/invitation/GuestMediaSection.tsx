import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  MAX_UPLOAD_BYTES, MAX_UPLOAD_FILES, MEDIA_TYPES,
  isMediaItem, isMediaPage, requestGuestJson, uploadGuestFile, type MediaItem, type MediaPage,
} from './guest-api'

const PAGE_SIZE = 6

function MediaPreview({ item, onRemoved }: { item: MediaItem, onRemoved: () => void }) {
  const [failed, setFailed] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState<string | null>(null)

  async function remove() {
    if (removing || !window.confirm(`Permanently remove "${item.name}" from the public gallery?`)) return
    setRemoving(true)
    setRemoveError(null)
    try {
      const response = await requestGuestJson(item.url, { method: 'DELETE' })
      if (typeof response !== 'object' || response === null || !('deleted' in response) || response.deleted !== true
        || !('id' in response) || response.id !== item.id) {
        throw new Error('The server returned an invalid removal response.')
      }
      onRemoved()
    } catch (error) {
      console.error('Unable to remove guest media', error)
      setRemoveError(error instanceof Error ? error.message : 'Unable to remove this file. Please try again.')
    } finally {
      setRemoving(false)
    }
  }

  return (
    <figure className="guest-media-item">
      {item.mime.startsWith('video/')
        ? <video controls preload="metadata" aria-label={item.name} src={item.url} onError={() => setFailed(true)} />
        : <img src={item.url} alt={item.name} loading="lazy" onError={() => setFailed(true)} />}
      <figcaption>
        <p>{item.name}</p>
        {failed && <p className="guest-error" role="alert">This file could not be previewed in your browser.</p>}
        <div className="guest-media-actions">
          <a href={item.url} download={item.name}>Download original</a>
          <button className="guest-button" type="button" disabled={removing} onClick={() => void remove()}>
            {removing ? 'Removing...' : `Remove ${item.name}`}
          </button>
        </div>
        {removeError && <p className="guest-error" role="alert">{removeError}</p>}
      </figcaption>
    </figure>
  )
}

export function GuestMediaSection() {
  const formId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadControllerRef = useRef<AbortController | null>(null)
  const uploadingRef = useRef(false)
  const [files, setFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadMessage, setUploadMessage] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [reload, setReload] = useState(0)
  const [data, setData] = useState<MediaPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [galleryError, setGalleryError] = useState<string | null>(null)

  useEffect(() => {
    if (window.location.hash !== '#guest-media') return
    let active = true
    let frame = window.requestAnimationFrame(scrollToSection)
    const interactions = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
    function scrollToSection() {
      if (active && window.location.hash === '#guest-media') {
        sectionRef.current?.scrollIntoView({ behavior: 'instant' })
      }
    }
    function cancelCorrection() {
      active = false
    }
    function correctAfterLoad() {
      void (document.fonts?.ready ?? Promise.resolve()).then(() => {
        if (active) frame = window.requestAnimationFrame(scrollToSection)
      })
    }
    interactions.forEach((event) => window.addEventListener(event, cancelCorrection, { once: true }))
    if (document.readyState === 'complete') correctAfterLoad()
    else window.addEventListener('load', correctAfterLoad, { once: true })
    return () => {
      active = false
      window.cancelAnimationFrame(frame)
      window.removeEventListener('load', correctAfterLoad)
      interactions.forEach((event) => window.removeEventListener(event, cancelCorrection))
    }
  }, [])

  useEffect(() => () => uploadControllerRef.current?.abort(), [])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setGalleryError(null)
    async function load() {
      try {
        const payload = await requestGuestJson(`/api/media?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`, { signal: controller.signal })
        if (!isMediaPage(payload)) throw new Error('The gallery server returned an invalid response.')
        if (!controller.signal.aborted) setData(payload)
      } catch (requestError) {
        if (!controller.signal.aborted) {
          console.error('Unable to load guest media', requestError)
          setGalleryError(requestError instanceof Error ? requestError.message : 'Unable to load the gallery. Please try again.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [page, reload])

  function chooseFiles(selected: File[]) {
    setUploadMessage(null)
    const invalid = selected.find((file) => !MEDIA_TYPES.includes(file.type) || !file.size || file.size > MAX_UPLOAD_BYTES)
    if (selected.length > MAX_UPLOAD_FILES || invalid) {
      setUploadError(selected.length > MAX_UPLOAD_FILES
        ? 'Choose up to five files per submission.'
        : `${invalid?.name}: use a nonempty JPEG, PNG, WebP, GIF, MP4, or WebM file of 1 GB or smaller.`)
      setFiles([])
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    setUploadError(null)
    setFiles(selected)
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (uploadingRef.current) return
    if (!files.length) {
      setUploadError('Choose at least one file.')
      return
    }
    uploadingRef.current = true
    const controller = new AbortController()
    uploadControllerRef.current = controller
    setUploading(true)
    setUploadError(null)
    const batch = [...files]
    let completed = 0
    try {
      for (const file of batch) {
        setUploadMessage(`Uploading ${completed + 1} of ${batch.length}: ${file.name}. Large files may take several minutes.`)
        const payload = await uploadGuestFile(file, controller.signal)
        if (!isMediaItem(payload) || payload.bytes !== file.size || payload.name !== file.name.trim() || payload.mime !== file.type) {
          throw new Error('The upload server returned an invalid response.')
        }
        completed++
        setFiles((pending) => pending.filter((item) => item !== file))
      }
      setUploadMessage(`Uploaded ${completed} ${completed === 1 ? 'file' : 'files'}. Your memories are now public.`)
      if (fileInputRef.current) fileInputRef.current.value = ''
    } catch (requestError) {
      if (!controller.signal.aborted) {
        console.error('Unable to upload guest media', requestError)
        setUploadMessage(null)
        setUploadError(`Uploaded ${completed} of ${batch.length}. ${requestError instanceof Error ? requestError.message : 'Upload failed.'} Retry the remaining files.`)
      }
    } finally {
      uploadingRef.current = false
      uploadControllerRef.current = null
      if (!controller.signal.aborted) {
        setUploading(false)
        if (completed) {
          setPage(0)
          setReload((value) => value + 1)
        }
      }
    }
  }

  return (
    <section ref={sectionRef} id="guest-media" aria-label="Guest Photos and Videos" className="guest-section">
      <div className="guest-content">
        <h2 className="guest-heading">Share Your Memories</h2>
        <p className="guest-introduction">Upload your photos and videos for everyone to enjoy.</p>
        <p className="guest-introduction">Anyone visiting this page can permanently remove shared files.</p>
        <form className="guest-card guest-upload-form" aria-label="Upload photos and videos" aria-busy={uploading} onSubmit={upload}>
          <label htmlFor={`${formId}-files`}>Photos and videos
            <input ref={fileInputRef} id={`${formId}-files`} type="file" multiple accept={MEDIA_TYPES.join(',')} disabled={uploading}
              aria-describedby={`${formId}-limits`} onChange={(event) => chooseFiles(Array.from(event.target.files ?? []))} />
          </label>
          <p id={`${formId}-limits`}>Up to five files per submission, 1 GB per file. JPEG, PNG, WebP, GIF, MP4, and WebM are supported.</p>
          {!!files.length && <ul className="guest-selected-files" aria-label="Files remaining to upload">
            {files.map((file, index) => <li key={`${file.name}-${index}`}>{file.name} ({(file.size / (1024 * 1024)).toFixed(1)} MB)</li>)}
          </ul>}
          <button className="guest-button" type="submit" disabled={uploading}>{uploading ? 'Uploading...' : 'Upload files'}</button>
          {uploadMessage && <p role="status">{uploadMessage}</p>}
          {uploadError && <p className="guest-error" role="alert">{uploadError}</p>}
        </form>
        <div className="guest-card" aria-busy={loading}>
          <div className="guest-toolbar">
            <h3>Guest Gallery</h3>
            <button className="guest-button" type="button" disabled={loading} onClick={() => { setPage(0); setReload((value) => value + 1) }}>Refresh gallery</button>
          </div>
          {loading && <p role="status">Loading gallery...</p>}
          {galleryError && <p className="guest-error" role="alert">{galleryError}</p>}
          {!loading && !galleryError && data && (
            <>
              <p className="guest-count">{data.total} shared {data.total === 1 ? 'memory' : 'memories'}</p>
              {!data.items.length && <p>No photos or videos have been shared yet.</p>}
              <div className="guest-media-grid">
                {data.items.map((item) => <MediaPreview key={item.id} item={item} onRemoved={() => {
                  if (data.items.length === 1 && page > 0) setPage((value) => value - 1)
                  else setReload((value) => value + 1)
                }} />)}
              </div>
              {data.total > PAGE_SIZE && <div className="guest-pagination">
                <button className="guest-button" type="button" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous memories</button>
                <span>Page {page + 1} of {Math.ceil(data.total / PAGE_SIZE)}</span>
                <button className="guest-button" type="button" disabled={(page + 1) * PAGE_SIZE >= data.total} onClick={() => setPage((value) => value + 1)}>Next memories</button>
              </div>}
            </>
          )}
        </div>
      </div>
    </section>
  )
}

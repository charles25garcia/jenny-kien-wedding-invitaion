import photo01 from './assets/prenup-01.jpg'
import photo02 from './assets/prenup-02.jpg'
import photo03 from './assets/prenup-03.jpg'
import photo04 from './assets/prenup-04.jpg'
import photo05 from './assets/prenup-05.jpg'
import photo06 from './assets/prenup-06.jpg'
import photo07 from './assets/prenup-07.jpg'
import photo08 from './assets/prenup-08.jpg'
import photo09 from './assets/prenup-09.jpg'
import photo10 from './assets/prenup-10.jpg'
import photo11 from './assets/prenup-11.jpg'
import photo12 from './assets/prenup-12.jpg'
import photo13 from './assets/prenup-13.jpg'
import photo14 from './assets/prenup-14.jpg'
import photo15 from './assets/prenup-15.jpg'
import photo16 from './assets/prenup-16.jpg'
import photo17 from './assets/prenup-17.jpg'
import photo18 from './assets/prenup-18.jpg'
import photo19 from './assets/prenup-19.jpg'
import photo20 from './assets/prenup-20.jpg'
import photo21 from './assets/prenup-21.jpg'
import photo22 from './assets/prenup-22.jpg'
import photo23 from './assets/prenup-23.jpg'
import photo24 from './assets/prenup-24.jpg'
import photo25 from './assets/prenup-25.jpg'
import photo26 from './assets/prenup-26.jpg'
import photo27 from './assets/prenup-27.jpg'
import photo28 from './assets/prenup-28.jpg'
import photo29 from './assets/prenup-29.jpg'
import photo30 from './assets/prenup-30.jpg'
import photo31 from './assets/prenup-31.jpg'

type PrenupPhoto = {
  src: string
  alt: string
  width: number
  height: number
  wide: boolean
  position: string
  aspectRatio?: string
  zoom?: number
}

const photos: PrenupPhoto[] = [
  { src: photo01, alt: 'Jenny resting her head against Paulo beside the water', width: 533, height: 800, wide: false, position: 'center' },
  { src: photo02, alt: 'Paulo and Jenny holding hands as they walk along the beach', width: 533, height: 800, wide: false, position: 'center' },
  { src: photo03, alt: 'Paulo and Jenny embracing beside the water with mountains behind them', width: 1599, height: 1066, wide: true, position: 'center' },
  { src: photo04, alt: 'Jenny embracing Paulo in a close-up portrait', width: 533, height: 800, wide: false, position: 'center' },
  { src: photo05, alt: 'Jenny resting against Paulo with her eyes closed', width: 533, height: 800, wide: false, position: 'top' },
  { src: photo06, alt: 'Paulo and Jenny facing each other in a beachside portrait', width: 1599, height: 1066, wide: true, position: 'center' },
  { src: photo07, alt: 'Paulo and Jenny embracing on the beach beneath green mountains', width: 533, height: 800, wide: false, position: 'center' },
  { src: photo08, alt: 'Paulo carrying Jenny on the beach with mountains in the distance', width: 533, height: 800, wide: false, position: 'bottom' },
]

const additionalPhotos: PrenupPhoto[] = [
  { src: photo09, alt: 'Paulo and Jenny embracing at a picnic in a sunlit meadow', width: 1599, height: 1066, wide: true, position: 'center' },
  { src: photo10, alt: 'Paulo and Jenny smiling at each other while holding picnic glasses', width: 533, height: 800, wide: false, position: 'center', aspectRatio: '540.561 / 681.982' },
  { src: photo11, alt: 'Jenny smiling at Paulo as they raise their glasses at a picnic', width: 533, height: 800, wide: false, position: '50% 21.35%', aspectRatio: '540.561 / 681.982' },
  { src: photo12, alt: 'Paulo holding Jenny as they sit together on a picnic blanket', width: 1599, height: 1066, wide: false, position: '55.29% 50%' },
  { src: photo13, alt: 'Paulo and Jenny sitting face to face beneath sunlit trees', width: 1599, height: 1066, wide: false, position: 'center' },
  { src: photo14, alt: 'Jenny reaching toward Paulo during their picnic', width: 1599, height: 1066, wide: true, position: 'center' },
  { src: photo15, alt: 'Paulo and Jenny posing in wedding attire on coastal rocks', width: 640, height: 800, wide: false, position: 'center' },
  { src: photo16, alt: 'Paulo and Jenny walking along a grassy coastal path', width: 533, height: 800, wide: false, position: 'center' },
  { src: photo17, alt: 'Paulo standing above Jenny among large coastal boulders', width: 533, height: 800, wide: false, position: 'center', aspectRatio: '540.561 / 676.492' },
  { src: photo18, alt: 'Paulo and Jenny standing together on a coastal boulder', width: 533, height: 800, wide: false, position: 'center', aspectRatio: '540.561 / 676.492' },
  { src: photo19, alt: 'Paulo and Jenny holding hands beside the sea at sunset', width: 1599, height: 1066, wide: true, position: '50% 25.63%', aspectRatio: '1086.48 / 495.223' },
]

const continuedPhotos: PrenupPhoto[] = [
  { src: photo20, alt: 'Paulo kissing Jenny on the forehead beside the sea at sunset', width: 1599, height: 1066, wide: false, position: '44.18% 50%' },
  { src: photo21, alt: 'Paulo and Jenny embracing with the sunset reflected on the sea', width: 533, height: 800, wide: false, position: 'center' },
  { src: photo22, alt: 'Paulo and Jenny kissing beneath a flowing veil on coastal rocks', width: 1599, height: 1066, wide: true, position: 'center', aspectRatio: '1088.68 / 736.256' },
  { src: photo23, alt: 'Jenny embracing Paulo with her veil flowing across the shore', width: 1599, height: 1066, wide: true, position: 'center', aspectRatio: '1088.68 / 736.256' },
  { src: photo24, alt: 'Paulo and Jenny standing apart among coastal boulders', width: 1599, height: 1066, wide: true, position: 'center', aspectRatio: '1088.68 / 736.256' },
  { src: photo25, alt: 'Paulo and Jenny holding a parasol in an ornate courtyard', width: 533, height: 800, wide: false, position: 'center', aspectRatio: '540.561 / 688.595' },
  { src: photo26, alt: 'Paulo and Jenny smiling together in an ornate courtyard', width: 533, height: 800, wide: false, position: 'center', aspectRatio: '540.561 / 688.595' },
  { src: photo27, alt: 'Paulo and Jenny posing together beside a courtyard archway', width: 1066, height: 1599, wide: true, position: '50% 59.14%', aspectRatio: '1093.79 / 792.914' },
  { src: photo28, alt: 'Paulo and Jenny holding hands across an arched window', width: 533, height: 800, wide: false, position: 'center', aspectRatio: '540.561 / 783.585' },
  { src: photo29, alt: 'Paulo and Jenny standing together in an arched window', width: 533, height: 800, wide: false, position: 'center', aspectRatio: '540.561 / 783.585' },
  { src: photo30, alt: 'Paulo and Jenny holding hands beside an ornate wall', width: 533, height: 800, wide: false, position: '50% 100%', aspectRatio: '540.561 / 783.585', zoom: 1.0547 },
  { src: photo31, alt: 'Paulo and Jenny facing each other beside an ornate tower', width: 533, height: 800, wide: false, position: '50% 100%', aspectRatio: '540.561 / 783.585', zoom: 1.0543 },
]

function PrenupGallery({ photos, label }: { photos: PrenupPhoto[], label: string }) {
  return (
    <div className="prenup-gallery" role="group" aria-label={label}>
      {photos.map(({ src, alt, width, height, wide, position, aspectRatio, zoom }) => {
        const image = <img
          key={src}
          className={wide ? 'prenup-photo prenup-photo-wide' : 'prenup-photo'}
          src={src}
          alt={alt}
          width={width}
          height={height}
          style={{
            objectPosition: position,
            aspectRatio,
            transform: zoom ? `scale(${zoom})` : undefined,
            transformOrigin: zoom ? position : undefined,
          }}
          loading="lazy"
        />
        return zoom
          ? <div key={src} className="prenup-photo-frame" style={{ aspectRatio }}>{image}</div>
          : image
      })}
    </div>
  )
}

export function PrenupPhotos() {
  return (
    <>
      <section id="prenup-photos" aria-labelledby="prenup-photos-title" className="prenup-section">
        <div className="prenup-content">
          <div className="prenup-heading-frame">
            <h2 id="prenup-photos-title" className="prenup-heading" aria-label="Prenup Photos">
              <span>Prenup</span>
              <span>PHOTOS</span>
            </h2>
          </div>
          <PrenupGallery photos={photos} label="Prenup photo gallery" />
        </div>
      </section>
      <section id="prenup-photos-continuation" aria-label="More Prenup Photos" className="prenup-continuation-section">
        <div className="prenup-content">
          <PrenupGallery photos={additionalPhotos} label="Additional prenup photo gallery" />
        </div>
      </section>
      <section id="prenup-photos-continuation-2" aria-label="Prenup Photos Continued" className="prenup-continued-section">
        <div className="prenup-content">
          <PrenupGallery photos={continuedPhotos} label="Continued prenup photo gallery" />
        </div>
      </section>
      <section id="prenup-photos-closing" aria-label="Prenup Photos Closing" className="prenup-closing-section">
        <div className="prenup-content">
          <h2 className="prenup-closing-names">PAULO &amp; JENNY</h2>
          <p className="prenup-closing-details">
            <time dateTime="2027-02-20">SATURDAY, FEBRUARY 20, 2027</time><br />
            GAPAN CITY, NUEVA ECIJA
          </p>
        </div>
      </section>
    </>
  )
}

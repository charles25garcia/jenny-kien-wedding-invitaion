import locationBackground from './assets/location-background.jpg'
import ceremonyPhoto from './assets/ceremony-venue.jpg'
import receptionPhoto from './assets/reception-venue.jpg'

const venues = [
  {
    label: 'Ceremony',
    name: 'Minor Basilica & National Shrine of La Virgen Divina Pastora',
    address: 'Three Kings Parish Church Compound, Delos Reyes St., Gapan City, Nueva Ecija',
    photo: ceremonyPhoto,
    map: 'https://maps.app.goo.gl/r4TcrmaE8QKHZPM97',
    time: "1:30 PM",
    dateTime: '13:30',
  },
  {
    label: 'Reception',
    name: 'Casa Granja 8 Events Venue',
    address: '7XR6+7CM, Purok Garcia, Brgy. Sto. Cristo, Gapan City, Nueva Ecija',
    photo: receptionPhoto,
    map: 'https://maps.app.goo.gl/Wdssrax4H8r6YxjG8',
    time: "4:00 PM",
    dateTime: '16:00',
  },
]

export function WeddingLocation() {
  return (
    <section id="wedding-location" aria-labelledby="wedding-location-title" className="wedding-location-section" style={{ backgroundImage: `url(${locationBackground})` }}>
      <div className="wedding-location-content">
        <h2 id="wedding-location-title" className="wedding-location-heading" aria-label="Wedding Location">
          <span>Wedding</span>
          <span>LOCATION</span>
        </h2>
        <p className="wedding-location-date">
          <time dateTime="2027-02-20">Saturday, February 20, 2027</time>
        </p>
        <div className="wedding-location-venues">
          {venues.map((venue) => (
            <article key={venue.label} className="wedding-location-card" aria-label={venue.label}>
              <div className={`wedding-location-photo wedding-location-photo--${venue.label.toLowerCase()}`}>
                <img src={venue.photo} alt={`${venue.label} venue: ${venue.name}`} loading="lazy" />
              </div>
              <div className="wedding-location-details">
                <h3><span>{venue.label}</span><time dateTime={venue.dateTime}>{venue.time}</time></h3>
                <p className="wedding-location-name">{venue.name}</p>
                <address>{venue.address}</address>
              </div>
              <a className="wedding-location-map" href={venue.map} target="_blank" rel="noopener noreferrer" aria-label={`View ${venue.label.toLowerCase()} map (opens in a new tab)`}>
                VIEW MAP
              </a>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

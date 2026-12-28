import principalSponsors from './assets/dress-code-principal-sponsors.png'
import secondarySponsors from './assets/dress-code-secondary-sponsors.png'
import semiFormalGuests from './assets/dress-code-guests-semi-formal.png'
import formalGuests from './assets/dress-code-guests-formal.png'
import dressCodeHeading from './assets/dress-code-heading.png'
import dressCodePhoto from './assets/dress-code-photo.jpg'

const sponsors = [
  {
    name: 'Principal sponsors',
    ladies: 'Champagne Gold',
    gentlemen: 'Black',
    illustration: principalSponsors,
    colors: [
      { name: 'Black', value: '#000000' },
      { name: 'Champagne Gold', value: '#e9cfa6' },
    ],
  },
  {
    name: 'Secondary sponsors',
    ladies: 'Dusty Blue',
    gentlemen: 'Light Gray',
    illustration: secondarySponsors,
    colors: [
      { name: 'Light Gray', value: '#bfb9c1' },
      { name: 'Dusty Blue', value: '#8ea4bf' },
    ],
  },
]

const guestColors = [
  { name: 'Cream', value: '#f7ecd4' },
  { name: 'Light Beige', value: '#e4cbaa' },
  { name: 'Beige', value: '#d7c1a8' },
  { name: 'Navy Blue', value: '#00357a' },
  { name: 'Royal Blue', value: '#004aad' },
  { name: 'Dusty Blue', value: '#8ea4bf' },
  { name: 'Light Blue', value: '#99c5ff' },
  { name: 'Pale Blue', value: '#d6e6f2' },
]

export function DressCode() {
  return (
    <section id="dress-code" aria-labelledby="dress-code-title" className="dress-code-section">
      <div className="dress-code-content">
        <h2 id="dress-code-title" className="dress-code-heading" aria-label="Dress Code">
          <img src={dressCodeHeading} alt="Dress Code" width={554} height={327} loading="lazy" />
        </h2>
        <p className="dress-code-request">
          We kindly request all guests to honor the dress code by avoiding overly casual attire,
          such as polo shirts, slippers, denim, jeans, mini dresses, and any white-colored attire.
        </p>
        <div className="dress-code-sponsors">
          {sponsors.map((sponsor) => (
            <article key={sponsor.name} aria-label={sponsor.name}>
              <h3>{sponsor.name}</h3>
              <p>Ladies: {sponsor.ladies}</p>
              <p>Gentlemen: {sponsor.gentlemen}</p>
              <div className="dress-code-sponsor-illustration">
                <img
                  src={sponsor.illustration}
                  alt={`${sponsor.name}: ladies in ${sponsor.ladies.toLowerCase()} and gentlemen in ${sponsor.gentlemen.toLowerCase()}`}
                  className={sponsor.illustration === principalSponsors ? 'dress-code-principal-illustration' : undefined}
                  loading="lazy"
                />
              </div>
              <ul className="dress-code-sponsor-colors" aria-label={`${sponsor.name} colors`}>
                {sponsor.colors.map((color) => (
                  <li key={color.name} style={{ backgroundColor: color.value }}>
                    <span className="sr-only">{color.name}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <div className="dress-code-guests">
          <h3>Guests</h3>
          <p>FORMAL/SEMI FORMAL</p>
          <p>Ladies: Long Dress | Maxi Dress</p>
          <p>Gentlemen: Long Sleeves | Suit | Slacks</p>
        </div>
        <div className="dress-code-palette">
          <h3>Color palette</h3>
          <p>Please wear shades of BEIGE and BLUE to complement the theme</p>
          <ul aria-label="Guest color palette">
            {guestColors.map((color) => (
              <li key={color.name} style={{ backgroundColor: color.value }}>
                <span className="sr-only">{color.name}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="dress-code-guest-illustrations">
          <img src={semiFormalGuests} alt="Semi-formal guest outfit examples in beige and blue" width={1535} height={1024} loading="lazy" />
          <div className="dress-code-formal-illustration">
            <img src={formalGuests} alt="Formal guest outfit examples in beige and blue" width={1536} height={1024} loading="lazy" />
          </div>
        </div>
      </div>
      <img className="dress-code-photo" src={dressCodePhoto} alt="Paulo and Jenny smiling together" width={2400} height={1600} loading="lazy" />
    </section>
  )
}

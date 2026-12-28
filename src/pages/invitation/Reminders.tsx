import remindersBackground from './assets/reminders-background.jpg'

const reminders = [
  {
    title: 'Adult only event',
    text: 'As much we love kids, we want the event to be for adults only. The only children attending are those who are part of the entourage. We encourage you to use this day to have fun and enjoy. Thank you for understanding.',
  },
  {
    title: 'Unplugged Ceremony',
    text: 'During the ceremony, we kindly ask that phones and cameras stay tucked away. We’d love for you to be fully present in the moment with us. Don’t worry—our photographer will capture it all.',
  },
  {
    title: 'Snap and Share',
    text: 'Once the ceremony ends, feel free to take and post photos. Don’t forget to tag your moments using our wedding hashtag #JennyIsPaulosForever so we can enjoy them too!',
  },
  {
    title: 'Celebrate!',
    text: 'We’ve planned a night full of laughter, dancing, and happy memories. Bring your best energy, your brightest smile, and get ready to enjoy every part of this special day with us.',
  },
]

export function Reminders() {
  return (
    <section
      id="reminders"
      aria-labelledby="reminders-title"
      className="reminders-section"
      style={{ backgroundImage: `url(${remindersBackground})` }}
    >
      <div className="reminders-content">
        <h2 id="reminders-title" className="reminders-heading" aria-label="Little Reminders">
          <span>Little</span>
          <span>REMINDERS</span>
        </h2>
        <div className="reminders-card">
          {reminders.map(({ title, text }) => (
            <article key={title} aria-label={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
        <article className="reminders-gift-guide" aria-labelledby="gift-guide-title">
          <h3 id="gift-guide-title">Gift guide</h3>
          <p>
            Your presence is the most meaningful gift of all. But if you'd like to give something extra,
            we kindly prefer cash gifts to help us begin our next chapter together.
          </p>
        </article>
      </div>
    </section>
  )
}

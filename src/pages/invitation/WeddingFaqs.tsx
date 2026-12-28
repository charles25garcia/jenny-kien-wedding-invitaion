import floralBackground from './assets/reminders-background.jpg'

const questions = [
  {
    question: 'May I invite a “plus one” to the event?',
    answers: [
      'As much as we would love to accommodate more, we have limited number of guests to ensure the genuine connection and bond. Please understand that this event is strictly by invitation only. Guest not found on the guest list will unfortunately not be allowed to enter.',
    ],
  },
  {
    question: 'I said “no” to the RSVP buit I had a change of plans - I can attend now! What shoul I do?',
    answers: [
      'Please check with us first. Unfortunately, we have a strict guest list.',
      'Kindly Inform us if your schedule clear up, so we can try to accommodate you.',
      'If a seat became available, we will let you know as soon as possible.',
      'Please do not attend unannounced, as we may not have any available seats for you.',
    ],
  },
  {
    question: 'What if I RSVP’d but cannot attend?',
    answers: [
      'We would love to have you at our wedding, but we understand that there are circumstances beyound our control. However, please let us know as soon as possible so we can reallocate your seat/s.',
    ],
  },
  {
    question: 'Can I seat anywhere at the reception?',
    answers: [
      'Please don’t. It took us a lot of effort and discussion to finish the seating arrangement, whice is planned for evereone’s convenience and preferencem but there is no need to worry! You’ll surely be seated with your friends or people that you have some interest with.',
      'Our coordinators will gladly assist you in finding your designated seat after registration. feel free to ask them for assisstance and they will gladly assist help you.',
    ],
  },
  {
    question: 'When is the appropriate time to leave?',
    answers: [
      'This event took us months to plan, and we want to celebrate it with the people that are very dear to our hearts. We want to have fun! Celebrate with us until the end of the program!',
    ],
  },
]

export function WeddingFaqs() {
  return (
    <section id="faqs" aria-label="FAQs" className="faqs-section" style={{ backgroundImage: `url(${floralBackground})` }}>
      <div className="faqs-content">
        <h2 id="faqs-title" className="faqs-heading" aria-label="Wedding Frequently Asked Questions">
          <span>Wedding</span>
          <span>FREQUENTLY ASKED<br />QUESTIONS</span>
        </h2>
        <div className="faqs-card">
          {questions.map(({ question, answers }, index) => (
            <article key={question} aria-labelledby={`faq-question-${index + 1}`}>
              <h3 id={`faq-question-${index + 1}`}>
                <span className="faqs-heart" aria-hidden="true">&#9829;</span>
                <span>{question}</span>
              </h3>
              <ul>
                {answers.map((answer) => <li key={answer}>{answer}</li>)}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

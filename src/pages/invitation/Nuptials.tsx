const parents = [
  { title: 'Parents of the groom', names: ['EDDIE S. BOTE', 'RHODA R. BOTE'] },
  { title: 'Parents of the bride', names: ['ARIEL P. GARCIA', 'MARY GRACE B. SINUTO'] },
]

const principalSponsors = [
  {
    title: 'Ninong',
    names: [
      'MR. ELMER BOTE',
      'MR. KIT GALLAGHER',
      'MR. JOEY FAJARDO',
      'MR. RONNIE BATO',
      'MR. MASANARI GONDA',
      'MR. WILLY BALITON',
      'MR. DAVIE RAMOS',
      'MR. MARLOU ALVARO PANGILINAN',
      'MR. RENAN SALVADOR',
      'MR. DAVE RIC SINUTO',
      'MR. MICHAEL DEL ROSARIO',
      'MR. MENARD ABRIGOS',
    ],
  },
  {
    title: 'Ninang',
    names: [
      'MRS. ROSEMARIE BOTE',
      'MRS. LOVELY JOY GALLAGHER',
      'MRS. DONABELLE FAJARDO',
      'MRS. JENNIFER BATO',
      'MRS. GLECY GONDA',
      'MRS. JUDITH BALITON',
      'MS. JINGLE SERRANO',
      'MS. NARCISA RIVERA',
      'MRS. VENUS SALVADOR',
      'MRS. ANGELICA SINUTO',
      'MRS. MICHELLE DEL ROSARIO',
      'MS. GINA ANGUSTIA',
      'MS. LEA GARCIA',
      'MS. LEVY GARCIA',
    ],
  },
]

const weddingParty = [
  { title: 'Best man', names: ['NEIL PATRICK BOTE'] },
  { title: 'Matron of Honor', names: ['IVY BUNAO'] },
  {
    title: 'Groomsmen', 
    names: [
      'JAN RENEI BATO',
      'DWAINE LUIGI RAMOS',
      'ROI MARTIN PAJIMNA',
      'MAC DANIELE GABRIEL MANAHAN',
      'JEGO RONI BATO',
      'JACK GALLAGHER',
      'GABRIEL KEINN GARCIA',
      'CHARLES ALVIN GARCIA',
      'AMOR ALEXIS SINUTO',
      'WILLIAM JEANRENAUD',
      'MIKE WESLEY JEANRENAUD',
    ],
  },
  {
    title: 'Bridesmaids',
    names: [
      'KAREN JOY MANUEL',
      'PAULEEN ANGELICA BOTE',
      'ANNE TRISHA BOTE',
      'ROANNE CASTILLO',
      'ARELI CAYASAN',
      'DIOSA MARIZ DE BORJA',
      'KRISTINE JOICE ROBRIGADO',
      'VENICE EDRALYN DALANGIN',
      'TRICIA MAE ABESAMIS',
      'AXLE JEWEL PADIERNOS',
      'YVONNE LOU GARCIA',
    ],
  },
]

const secondarySponsors = [
  { title: 'Candle sponsors', names: ['JAN RENEI BATO', 'KAREN JOY MANUEL'] },
  { title: 'Cord sponsors', names: ['DWAINE LUIGI RAMOS', 'PAULEEN ANGELICA BOTE'] },
  { title: 'Veil sponsors', names: ['ROI MARTIN PAJIMNA', 'ANNE TRISHA BOTE'] },
]

const bearers = [
  { title: 'Ring bearer', names: ['JOHN ADRIEL GARCIA'] },
  { title: 'Bible bearer', names: ['KYRIE EMMANUEL PAJIMNA'] },
  { title: 'Coin bearer', names: ['MATTEUS EVANDER BUNAO'] },
]

function NuptialGroup({ title, names }: { title: string; names: string[] }) {
  return (
    <article className="nuptials-group" aria-label={title}>
      <h3>{title}</h3>
      <ul>
        {names.map((name) => <li key={name}>{name}</li>)}
      </ul>
    </article>
  )
}

export function Nuptials() {
  return (
    <section id="nuptials" aria-labelledby="nuptials-title" className="nuptials-section">
      <div className="nuptials-content">
        <h2 id="nuptials-title" className="nuptials-heading" aria-label="Paulo and Jenny Nuptials">
          <span>PAULO &amp; JENNY</span>
          <span>NUPTIALS</span>
        </h2>
        <div className="nuptials-pairs">
          {parents.map((group) => <NuptialGroup key={group.title} {...group} />)}
        </div>
        <h3 className="nuptials-sponsors-title">Principal Sponsors</h3>
        <div className="nuptials-pairs nuptials-sponsors">
          {principalSponsors.map((group) => <NuptialGroup key={group.title} {...group} />)}
        </div>
        <div className="nuptials-pairs nuptials-party">
          {weddingParty.map((group) => <NuptialGroup key={group.title} {...group} />)}
        </div>
        <h3 className="nuptials-sponsors-title">Secondary Sponsors</h3>
        <div className="nuptials-triples nuptials-sponsors">
          {secondarySponsors.map((group) => <NuptialGroup key={group.title} {...group} />)}
        </div>
        <div className="nuptials-triples">
          {bearers.map((group) => <NuptialGroup key={group.title} {...group} />)}
        </div>
        <div className="nuptials-centered-group">
          <NuptialGroup title="Flower girls" names={['NATALIA JAENELLE BOTE', 'SABRINA DANIELLE BOTE', 'ALEYHRA TOLENTINO']} />
        </div>
        <div className="nuptials-centered-group">
          <NuptialGroup title="HERE COMES THE BRIDE" names={['AMELITA GARCIA']} />
        </div>
      </div>
    </section>
  )
}

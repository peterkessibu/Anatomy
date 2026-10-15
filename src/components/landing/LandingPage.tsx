import { useState, type FormEvent } from 'react'
import { mamboReply } from '../../lib/mamboReply.ts'
import { HeartDemo } from './HeartDemo.tsx'
import { Mambo } from './Mambo.tsx'
import './landing.css'

const FEATURES = [
  {
    title: 'Hand gestures',
    body: 'Open palm orbits, pinch selects, spread explodes, and a flick peels a layer. The camera stays off until you turn it on.',
  },
  {
    title: 'Voice with Mambo',
    body: 'Hold the mic and ask the bench to dissect a part. Mambo is the guide. The wake phrase Hey Mambo comes later.',
  },
  {
    title: 'HD teaching meshes',
    body: 'Heart, brain, limbs, and the full body load real meshes when you are in the lab, with a faster simplified view.',
  },
  {
    title: 'Dissection layers',
    body: 'All, skin, fascia, muscle, bone. Peel from the HUD or with a point and a flick.',
  },
  {
    title: 'Cases and Socratic quiz',
    body: 'A vignette highlights the anatomy. A free-text question is graded against the catalog note.',
  },
  {
    title: 'Spaced repetition',
    body: 'Misses stay due today. Correct answers return tomorrow, then in six days.',
  },
]

const STEPS = [
  { n: '1', title: 'Get started', body: 'Create an account, then tell the lab your role and what you are studying for.' },
  { n: '2', title: 'Peel or ask', body: 'Point at a structure, peel a layer, or say “dissect the heart.”' },
  { n: '3', title: 'Review', body: 'Quiz and cases write the misses into a deck you can open tomorrow.' },
]

const AUDIENCES = [
  { title: 'Students', body: 'Learn a region, then quiz the names before they fade.' },
  { title: 'Doctors', body: 'Revisit a chamber, a nerve, or a vignette between cases.' },
  { title: 'Lecturers', body: 'Peel the same model on a projector. The mouse works with the camera off.' },
]

const FAQS = [
  {
    q: 'Does “Hey Mambo” work yet?',
    a: 'Not yet. That wake phrase is planned. Today you hold the mic, or type on this page. The typed answers here are scripted and are not sent to a server.',
  },
  {
    q: 'Do I need the camera?',
    a: 'No. Drag to orbit, scroll to zoom, and use the layer HUD. Hand tracking downloads only after you turn the camera on.',
  },
  {
    q: 'Are these clinical scans?',
    a: 'No. They are teaching meshes. Schematic packs are original. The reference skeleton and several HD regions are CC BY-SA or CC BY, listed in the credits.',
  },
  {
    q: 'Where does my account live?',
    a: 'Email and password sign-in uses Convex. Your name, role, institution, and goal are stored with that account. This browser keeps a copy so the lab can paint quickly.',
  },
]

type LandingPageProps = {
  onStart: (flow: 'signUp' | 'signIn') => void
}

export function LandingPage({ onStart }: LandingPageProps) {
  const [draft, setDraft] = useState('Mambo, dissect the heart')
  const [answer, setAnswer] = useState<string | null>(null)
  const [faq, setFaq] = useState<number | null>(0)

  const ask = (event?: FormEvent) => {
    event?.preventDefault()
    setAnswer(mamboReply(draft))
  }

  return (
    <div className="landing">
      <a className="landing-skip" href="#features">
        Skip to features
      </a>
      <header className="landing-bar">
        <p className="mark">Anatomy</p>
        <nav aria-label="Page">
          <a href="#demo">Demo</a>
          <a href="#features">Features</a>
          <a href="#faq">FAQ</a>
        </nav>
        <button type="button" className="landing-primary" onClick={() => onStart('signUp')}>
          Get started
        </button>
      </header>

      <section className="landing-hero">
        <Mambo />
        <div className="landing-hero-copy">
          <p className="mark">Your anatomy guide</p>
          <h1>Meet Mambo, your anatomy guide</h1>
          <p className="landing-lead">
            A study bench you can peel, point at, and talk to. Built for the hours between a lecture and a ward.
          </p>
          <div className="landing-cta">
            <button type="button" className="landing-primary" onClick={() => onStart('signUp')}>
              Get started
            </button>
            <a className="landing-ghost" href="#demo">
              Watch demo
            </a>
          </div>
          <button type="button" className="landing-text" onClick={() => onStart('signIn')}>
            I already have an account
          </button>
        </div>
      </section>

      <section id="demo" className="landing-section">
        <HeartDemo />
      </section>

      <section id="features" className="landing-section">
        <p className="mark">In the lab</p>
        <h2>What you can do with Mambo</h2>
        <ul className="feature-grid">
          {FEATURES.map((feature) => (
            <li key={feature.title}>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="landing-section" aria-labelledby="how-title">
        <p className="mark">How it works</p>
        <h2 id="how-title">Three steps into the bench</h2>
        <ol className="step-grid">
          {STEPS.map((step) => (
            <li key={step.n}>
              <span>{step.n}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section landing-ask" aria-labelledby="ask-title">
        <div>
          <p className="mark">Try a line</p>
          <h2 id="ask-title">Say: Mambo, dissect the heart</h2>
          <p className="landing-lead">This reply is written ahead of time. It does not call Gemini.</p>
          <form onSubmit={ask}>
            <label>
              <span className="visually-hidden">Ask Mambo</span>
              <input
                name="ask"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                autoComplete="off"
              />
            </label>
            <button type="submit" className="landing-primary">
              Ask Mambo
            </button>
          </form>
          <div className="ask-suggestions">
            {['Mambo, dissect the heart', 'Go deeper', 'Hey Mambo'].map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setDraft(suggestion)
                  setAnswer(mamboReply(suggestion))
                }}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
        <Mambo compact bubble={answer} label="Mambo answers the typed line" />
      </section>

      <section className="landing-section" aria-labelledby="who-title">
        <p className="mark">Who it’s for</p>
        <h2 id="who-title">Students, doctors, lecturers</h2>
        <ul className="who-grid">
          {AUDIENCES.map((audience) => (
            <li key={audience.title}>
              <h3>{audience.title}</h3>
              <p>{audience.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="faq" className="landing-section">
        <p className="mark">FAQ</p>
        <h2>Before you open the lab</h2>
        <div className="faq-list">
          {FAQS.map((item, index) => {
            const expanded = faq === index
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setFaq(expanded ? null : index)}
                >
                  {item.q}
                </button>
                {expanded ? <p>{item.a}</p> : null}
              </div>
            )
          })}
        </div>
      </section>

      <footer className="landing-foot">
        <p>
          Teaching meshes include Open3Dmodel, Z-Anatomy, and BodyParts3D, under CC BY-SA and CC BY.{' '}
          <a href="https://github.com/peterkessibu/Anatomy/blob/main/ATTRIBUTIONS.md">Credits in ATTRIBUTIONS.md</a>
        </p>
        <button type="button" className="landing-primary" onClick={() => onStart('signUp')}>
          Get started
        </button>
      </footer>
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { mamboReply } from '../../lib/mamboReply.ts'
import { HeartDemo } from './HeartDemo.tsx'
import './landing.css'

const FEATURES = [
  {
    title: 'Dissection layers',
    body: 'All, skin, fascia, muscle, bone. Peel from the layer bar, or point at a structure and flick.',
  },
  {
    title: 'High-definition meshes',
    body: 'Heart, brain, limbs, and the full body load detailed teaching meshes, with a lighter view for slower machines.',
  },
  {
    title: 'Two-hand gestures',
    body: 'Your right hand orbits, pinches, and peels. Your left gives commands: labels, details, focus. Pull both hands apart to separate the model.',
  },
  {
    title: 'Voice',
    body: 'Tap the mic and talk to the bench hands-free. Mambo, the lab’s guide, answers and moves the model.',
  },
  {
    title: 'Notes per structure',
    body: 'Every part opens a study panel with its catalog note, its neighbours, and space for your own notes.',
  },
  {
    title: 'Packs by region',
    body: 'Full body, heart, brain, skull, and limbs. Switch packs from the bar, or hold up three fingers.',
  },
]

const STEPS = [
  { title: 'Set up', body: 'Create an account and tell the lab your role and what you are studying for.' },
  { title: 'Take it apart', body: 'Point at a structure, peel a layer, or say “dissect the heart.”' },
  { title: 'Read and note', body: 'Open the study panel for the part in front of you and write down what you want to remember.' },
]

const AUDIENCES = [
  { title: 'Students', body: 'Learn a region layer by layer, with the names on the model.' },
  { title: 'Clinicians', body: 'Revisit a chamber, a nerve, or a vignette between cases.' },
  { title: 'Lecturers', body: 'Peel the same model on a projector. The mouse works with the camera off.' },
]

const FAQS = [
  {
    q: 'Does “Hey Mambo” work yet?',
    a: 'Not yet. The wake phrase is planned. Today you tap the mic, or type. The typed replies on this page are scripted and are not sent to a server.',
  },
  {
    q: 'Do I need a camera?',
    a: 'No. The lab asks for the camera when it opens so it can look for your hands. Decline, or turn it off from the camera panel, and the mouse does everything: drag to orbit, scroll to zoom, use the layer bar.',
  },
  {
    q: 'Are these clinical scans?',
    a: 'No. They are teaching meshes. The schematic packs are original; other meshes keep their license terms, listed under Licenses.',
  },
  {
    q: 'Where does my account live?',
    a: 'Sign-in is just your email, through Convex. Your name, role, institution, and goal are stored with that account. This browser keeps a copy so the lab opens quickly.',
  },
]

const PROMPTS = ['Mambo, dissect the heart', 'Go deeper', 'Hey Mambo']

type LandingPageProps = {
  onStart: (flow: 'signUp' | 'signIn') => void
}

export function LandingPage({ onStart }: LandingPageProps) {
  const [draft, setDraft] = useState(PROMPTS[0])
  const [asked, setAsked] = useState<{ q: string; a: string } | null>(null)
  const [faq, setFaq] = useState<number | null>(0)

  const ask = (line: string) => setAsked({ q: line, a: mamboReply(line) })
  const onAsk = (event: FormEvent) => {
    event.preventDefault()
    if (draft.trim()) ask(draft.trim())
  }

  return (
    <div className="landing">
      <a className="landing-skip" href="#main">
        Skip to content
      </a>

      <header className="lp-bar">
        <div className="lp-wrap lp-bar-inner">
          <p className="lp-wordmark">
            Anatomy<span>Lab</span>
          </p>
          <nav aria-label="Page">
            <a href="#plate">Plate</a>
            <a href="#bench">The bench</a>
            <a href="#faq">Questions</a>
          </nav>
          <div className="lp-bar-actions">
            <button type="button" className="lp-link" onClick={() => onStart('signIn')}>
              Sign in
            </button>
            <button type="button" className="lp-btn" onClick={() => onStart('signUp')}>
              Get started
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="lp-wrap lp-hero" id="plate" aria-labelledby="hero-title">
          <div className="lp-hero-copy">
            <h1 id="hero-title">Anatomy you can take apart.</h1>
            <p className="lp-lead">
              A 3D study bench for the hours between a lecture and a ward. Peel layers, work the model with both hands,
              and ask out loud.
            </p>
            <div className="lp-cta">
              <button type="button" className="lp-btn lp-btn-lg" onClick={() => onStart('signUp')}>
                Open the lab
              </button>
              <button type="button" className="lp-btn-quiet" onClick={() => onStart('signIn')}>
                I have an account
              </button>
            </div>
            <dl className="lp-facts">
              <div>
                <dt>Input</dt>
                <dd>Mouse, hands, or voice</dd>
              </div>
              <div>
                <dt>Layers</dt>
                <dd>Skin to bone</dd>
              </div>
              <div>
                <dt>Hands</dt>
                <dd>Both, tracked on device</dd>
              </div>
            </dl>
          </div>
          <HeartDemo />
        </section>

        <section className="lp-section" id="bench" aria-labelledby="bench-title">
          <div className="lp-wrap">
            <h2 id="bench-title">What the bench does</h2>
            <p className="lp-sub">One model, three ways in. Everything works with a mouse; hands and voice are optional.</p>
            <ul className="lp-features">
              {FEATURES.map((f) => (
                <li key={f.title}>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp-section lp-tinted" aria-labelledby="method-title">
          <div className="lp-wrap">
            <h2 id="method-title">A session, start to finish</h2>
            <ol className="lp-steps">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <span className="lp-step-n" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section" aria-labelledby="ask-title">
          <div className="lp-wrap lp-ask">
            <div>
              <h2 id="ask-title">Talk to the bench</h2>
              <p className="lp-sub">
                In the lab, Mambo listens and moves the model. Here, try a line — the replies are written ahead of time
                and do not call a model.
              </p>
              <div className="lp-prompts">
                {PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setDraft(p)
                      ask(p)
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div className="lp-transcript">
              <form onSubmit={onAsk}>
                <label htmlFor="lp-ask-input" className="visually-hidden">
                  Say something to Mambo
                </label>
                <input
                  id="lp-ask-input"
                  name="ask"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  autoComplete="off"
                />
                <button type="submit" className="lp-btn">
                  Ask
                </button>
              </form>
              <div className="lp-log" role="status" aria-live="polite">
                {asked ? (
                  <>
                    <p className="lp-log-q">
                      <span>You</span>
                      {asked.q}
                    </p>
                    <p className="lp-log-a">
                      <span>Mambo</span>
                      {asked.a}
                    </p>
                  </>
                ) : (
                  <p className="lp-log-empty">The reply appears here.</p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="lp-section lp-tinted" aria-labelledby="who-title">
          <div className="lp-wrap">
            <h2 id="who-title">Who it’s for</h2>
            <ul className="lp-who">
              {AUDIENCES.map((a) => (
                <li key={a.title}>
                  <h3>{a.title}</h3>
                  <p>{a.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp-section" id="faq" aria-labelledby="faq-title">
          <div className="lp-wrap lp-faq-wrap">
            <h2 id="faq-title">Before you open the lab</h2>
            <div className="lp-faq">
              {FAQS.map((item, index) => {
                const expanded = faq === index
                const panelId = `lp-faq-${index}`
                return (
                  <div key={item.q} className="lp-faq-item">
                    <h3>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={panelId}
                        onClick={() => setFaq(expanded ? null : index)}
                      >
                        {item.q}
                        <span className="lp-faq-mark" aria-hidden="true" />
                      </button>
                    </h3>
                    <p id={panelId} hidden={!expanded}>
                      {item.a}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <section className="lp-close" aria-labelledby="close-title">
          <div className="lp-wrap lp-close-inner">
            <h2 id="close-title">The model is on the bench.</h2>
            <button type="button" className="lp-btn lp-btn-lg" onClick={() => onStart('signUp')}>
              Open the lab
            </button>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-inner">
          <p className="lp-wordmark">
            Anatomy<span>Lab</span>
          </p>
          <p>Teaching meshes, not clinical scans.</p>
          <a href="https://github.com/peterkessibu/Anatomy/blob/main/ATTRIBUTIONS.md">Licenses</a>
        </div>
      </footer>
    </div>
  )
}

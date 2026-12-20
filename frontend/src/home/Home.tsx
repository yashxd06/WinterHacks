import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react'
import type { Feed } from '../App'
import Contours from '../Contours'
import RevealWords from '../RevealWords'
import './home.css'

// Home has no cards to catch snow. Paint two seamless tiles once, then
// drift them at different speeds without drawing a full canvas every frame.
function LakeSnow() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 640
    const ctx = tile.getContext('2d')!
    for (const layer of Array.from(ref.current!.querySelectorAll('div'))) {
      ctx.clearRect(0, 0, 640, 640)
      for (let i = 0; i < 14; i++) {
        const radius = .7 + Math.random() * 1.7
        ctx.beginPath()
        ctx.fillStyle = 'rgba(216,241,255,.76)'
        ctx.shadowColor = '#b8e7ff'
        ctx.shadowBlur = radius * 4
        ctx.arc(16 + Math.random()*608, 16 + Math.random()*608, radius, 0, 2*Math.PI)
        ctx.fill()
      }
      layer.style.backgroundImage = 'url(' + tile.toDataURL() + ')'
    }
  }, [])
  return <div ref={ref} className="lake-snow" aria-hidden="true"><div /><div /></div>
}

function WinterScene({ today }: { today: Feed | null }) {
  const scene = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = scene.current!
    let active = true
    let dispose: (() => void) | undefined
    import('./scene').then(({ mountScene }) => {
      if (active) dispose = mountScene(root)
    }).catch(() => { /* Static art stays visible on devices without WebGL. */ })
    return () => { active = false; dispose?.() }
  }, [])

  const steps = today?.summary.healthConnect?.steps
  const events = today?.summary.githubPublicEvents
  return <div className="winter-scene" ref={scene}>
    <button className="frost-tree" type="button"
      aria-label="Scatter the frost on the tree" disabled>
      <img alt="" src="/winter-tree.webp" />
    </button>
    <div className="specimens">
      <button type="button" className="specimen" disabled aria-label="Turn the GitHub branch">
        <span>GitHub</span>
        <canvas width="192" height="192" style={{ backgroundImage: 'url(/branch.webp)' }} />
        <span>{events != null && <strong>{events} </strong>}{events === 1 ? 'Public event' : 'Public events'}</span>
      </button>
      <button type="button" className="specimen" disabled aria-label="Turn the icy footsteps">
        <span>Health</span>
        <canvas width="192" height="192" style={{ backgroundImage: 'url(/steps.webp)' }} />
        <span>{steps != null ? <><strong>{steps.toLocaleString()} </strong>steps</> : 'Daily steps'}</span>
      </button>
    </div>
  </div>
}

export default function Home({ signedIn, today }: { signedIn: boolean; today: Feed | null }) {
  const story = useRef<HTMLElement>(null)
  return <>
    <LakeSnow />
    <section className="lake" aria-labelledby="home-title">
      <WinterScene today={today} />
      <div className="lake-copy">
        <h1 id="home-title"><RevealWords>Your life,</RevealWords><br /><RevealWords>in one feed.</RevealWords></h1>
        <RevealWords as="p">Bring your code, steps and everyday moments together in a personal feed you control.</RevealWords>
        <a href="#feed" className="lake-action">
          <span><ArrowRight size={21} strokeWidth={1.5} /></span>
          {signedIn ? 'Open my feed' : 'Explore the feed'}
        </a>
      </div>
      <button className="story-jump" onClick={() => {
        story.current?.focus({ preventScroll: true })
        story.current?.scrollIntoView()
      }}>Our story <ArrowDown size={16} /></button>
    </section>
    <section className="winter-story" ref={story} tabIndex={-1} aria-labelledby="story-title">
      <Contours />
      <div className="story-title">
        <h2 id="story-title"><RevealWords>One more</RevealWords><br /><RevealWords>swipe.</RevealWords></h2>
        <p>Why we built Lifelog</p>
      </div>
      <div className="chapters">
        <article>
          <RevealWords as="h3">The winter scroll</RevealWords>
          <RevealWords as="p">It’s dark by five. You curl up on the couch and open your phone for a minute. A photo, a clip, another stranger’s weekend. An hour slips by, one small swipe at a time.</RevealWords>
        </article>
        <article>
          <RevealWords as="h3">What if the feed were yours?</RevealWords>
          <RevealWords as="p">A problem you solved before breakfast. A walk in the cold. A chapter you finished on the train. Lifelog brings those moments back in familiar, bite-sized pieces. When you reach the end of your day, the feed ends too.</RevealWords>
        </article>
        <article>
          <RevealWords as="h3">One endpoint, yours to use</RevealWords>
          <RevealWords as="p">GitHub, LeetCode, Health Connect and activities you log yourself come together through one personal API. Choose what shows up, build your own dashboard or bring your day into the tools you already use.</RevealWords>
        </article>
        <a href="#feed">Explore your feed <ArrowUpRight size={18} /></a>
      </div>
    </section>
  </>
}

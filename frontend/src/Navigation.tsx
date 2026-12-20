import { ArrowRight, Snowflake } from 'lucide-react'
import RevealWords from './RevealWords'
import { lazy, Suspense } from 'react'

const Crystal = lazy(() => import('./Crystal'))

type NavigationProps = {
  home: boolean
  signedIn: boolean
  onAuth: () => void
  onSources: () => void
}

export function Navigation({ home, signedIn, onAuth, onSources }: NavigationProps) {
  return <header className="top">
    <nav aria-label="Main">
      <a className="brand" href="#feed" aria-label="Lifelog feed">
        <Snowflake aria-hidden="true" />lifelog
      </a>
      <button className="auth" onClick={onAuth}>{signedIn ? 'Sign out' : 'Sign in'}</button>
      <a href="#home" aria-current={home ? 'page' : undefined}>Home</a>
      <a href="#feed" aria-current={!home ? 'page' : undefined}>Feed</a>
      <button onClick={onSources} aria-haspopup="dialog">Sources</button>
    </nav>
  </header>
}

export function Hero({ signedIn, onSignIn }: { signedIn: boolean; onSignIn: () => void }) {
  const action = <>Explore your day <ArrowRight size={18} aria-hidden="true" /></>
  return <section className="intro">
    <h1>
      <span className="snow-text" data-text="Your Day in">Your <span className="day-word">Day<span className="winter-cap" aria-hidden="true"><svg viewBox="0 0 100 76" focusable="false"><path className="cap-pom" d="M56 12c0 7-5 12-12 12s-12-5-12-12S37 0 44 0s12 5 12 12Z"/><path className="cap-body" d="M12 51c3-21 18-34 40-34 19 0 32 13 35 34Z"/><path className="cap-knit" d="M22 46c7-14 18-21 30-21 13 0 23 7 28 21"/><path className="cap-snowflake" d="M50 27v18m-8-13 16 9m0-9-16 9m8-14-4 4m4-4 4 4m-12 1 1 5m-1-5 5-1m11-1-5 1m5-1-1 5m-7 10-4-4m4 4 4-4"/><path className="cap-rim" d="M10 47c20-4 55-4 79 0 5 1 8 5 8 10 0 6-4 10-10 10H11C5 67 2 63 2 57c0-5 3-9 8-10Z"/><path className="cap-rib" d="M13 50v14m8-15v15m8-16v16m8-17v17m8-17v17m8-17v17m8-17v17m8-17v17m8-16v15m8-14v14"/><path className="cap-frost" d="M8 49c22-5 56-5 82 0"/></svg></span></span> in</span>{' '}
      <span className="snow-text" data-text="Motion.">Motion.</span>
    </h1>
    <Suspense fallback={<div className="crystal" />}><Crystal /></Suspense>
    <div className="lead">
      <RevealWords as="p">Code, steps and the moments in between.</RevealWords>
      {signedIn
        ? <a className="primary" href="#daily">{action}</a>
        : <button className="primary" onClick={onSignIn}>{action}</button>}
    </div>
  </section>
}

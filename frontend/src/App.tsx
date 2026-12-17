import { useEffect, useState } from 'react'
import type { User } from 'oidc-client-ts'
import { auth } from './auth'

type LifeEvent = { id: string; title: string; timestamp: string; type: string }
type Feed = { date: string; timezone: string; events: LifeEvent[] }
const apiBase = import.meta.env.VITE_API_BASE_URL as string

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [feed, setFeed] = useState<Feed | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function load(current: User) {
    setBusy(true); setError('')
    try {
      const response = await fetch(`${apiBase}/api/v1/feed/yesterday`, { headers: { Authorization: `Bearer ${current.access_token}` } })
      if (!response.ok) throw new Error(`Feed request failed (${response.status})`)
      setFeed(await response.json() as Feed)
    } catch (reason) { setError(String(reason)) }
    finally { setBusy(false) }
  }

  useEffect(() => {
    async function start() {
      try {
        const result = window.location.search.includes('code=') ? await auth.signinRedirectCallback() : await auth.getUser()
        if (window.location.search.includes('code=')) window.history.replaceState({}, '', window.location.pathname)
        if (result && !result.expired) { setUser(result); await load(result) }
      } catch (reason) { setError(`Sign-in failed: ${String(reason)}`) }
    }
    void start()
  }, [])

  async function sync() {
    if (!user) return
    setBusy(true); setError('')
    try {
      const response = await fetch(`${apiBase}/api/v1/integrations/github/sync`, { method: 'POST', headers: { Authorization: `Bearer ${user.access_token}` } })
      if (!response.ok) throw new Error(`GitHub sync failed (${response.status})`)
      await load(user)
    } catch (reason) { setError(String(reason)); setBusy(false) }
  }

  async function signOut() {
    await auth.removeUser()
    setUser(null)
    setFeed(null)
  }

  return <main className="mx-auto max-w-2xl px-6 py-12">
    <header className="mb-12"><p className="text-sm uppercase tracking-widest text-sky-300">LIFELOG</p><h1 className="mt-3 text-4xl font-semibold">Yesterday, in your own words.</h1><p className="mt-3 text-slate-300">A finite look at your real GitHub activity.</p></header>
    {!user ? <><button onClick={() => void auth.signinRedirect()} className="button">Sign in</button>{error && <p role="alert" className="mt-5 text-rose-300">{error}</p>}</> : <>
      <div className="mb-8 flex items-center gap-3"><button onClick={() => void sync()} disabled={busy} className="button">Sync GitHub</button><button onClick={() => void signOut()} className="text-sm text-slate-300 underline">Sign out</button></div>
      {busy && <p role="status">Loading…</p>}
      {error && <p role="alert" className="mb-6 text-rose-300">{error}</p>}
      {feed && <section><h2 className="text-2xl font-medium">{feed.date}</h2><p className="mb-6 text-sm text-slate-400">{feed.timezone} · GitHub public events</p>
        {feed.events.length === 0 ? <p className="rounded-xl border border-slate-700 p-6">No GitHub events were available for yesterday. Public activity can appear with a delay.</p> :
          <ol className="space-y-3">{feed.events.map(item => <li key={item.id} className="rounded-xl border border-slate-700 bg-slate-900 p-5"><p className="font-medium">{item.title}</p><p className="mt-2 text-sm text-slate-400">{new Date(item.timestamp).toLocaleTimeString('en-IN', { timeZone: feed.timezone, hour: '2-digit', minute: '2-digit' })} · {item.type}</p></li>)}</ol>}
      </section>}
    </>}
  </main>
}

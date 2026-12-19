import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { User } from 'oidc-client-ts'
import { auth } from './auth'
import ApiExplorer from './ApiExplorer'
import ManualManager from './ManualManager'

type LifeEvent = { id: string; title: string; timestamp: string; type: string; source: string }
type Feed = { date: string; timezone: string; events: LifeEvent[]; limit: number; partial: boolean; summary: { githubPublicEvents: number; leetcode: null | { calendarSubmissions: number; totalSolved: number; syncedAt: string }; healthConnect: null | { steps: number | null; distanceMeters: number | null; activeCaloriesKcal: number | null; syncedAt: string } } }
type TodayHealth = { date: string; timezone: string; aggregate: Feed['summary']['healthConnect'] }
type WeekStats = { weekStart: string; timezone: string; through: string; eventCount: number; eventsBySource: Record<string, number>; eventsByCategory: Record<string, number>; eventsByDay: Record<string, number>; partial: boolean; limit: number; leetcode: null | { calendarSubmissions: number; dailySubmissions: Record<string, number>; totalSolved: number; syncedAt: string; partialCalendar: boolean }; healthConnectDays: Array<{ date: string; steps: number | null; distanceMeters: number | null; activeCaloriesKcal: number | null }> }
type Integration = { source: string; connected: boolean; enabled: boolean; visible: boolean; status?: string; lastSyncAt: string | null; lastAttemptAt: string | null; lastError: string | null }
const apiBase = import.meta.env.VITE_API_BASE_URL as string
const olderThanDay = (timestamp: string) => Date.now() - new Date(timestamp).getTime() > 86_400_000

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [feed, setFeed] = useState<Feed | null>(null)
  const [todayFeed, setTodayFeed] = useState<Feed | null>(null)
  const [todayHealth, setTodayHealth] = useState<TodayHealth | null>(null)
  const [week, setWeek] = useState<WeekStats | null>(null)
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [view, setView] = useState<'today' | 'yesterday' | 'week'>('today')
  const [error, setError] = useState('')
  const [syncNotice, setSyncNotice] = useState('')
  const [syncRetryAt, setSyncRetryAt] = useState(0)
  const [syncWaitSeconds, setSyncWaitSeconds] = useState(0)
  const [leetcodeRetryAt, setLeetcodeRetryAt] = useState(0)
  const [leetcodeWaitSeconds, setLeetcodeWaitSeconds] = useState(0)
  const [busy, setBusy] = useState(false)
  const [lastLoadedAt, setLastLoadedAt] = useState<string | null>(null)
  const [manualTitle, setManualTitle] = useState('')
  const [manualCategory, setManualCategory] = useState('reading')
  const [manualTime, setManualTime] = useState('')
  const [manualRefreshKey, setManualRefreshKey] = useState(0)

  async function load(current: User) {
    setBusy(true); setError('')
    try {
      const headers = { Authorization: `Bearer ${current.access_token}` }
      const [feedResponse, weekResponse, integrationsResponse, todayResponse, todayFeedResponse] = await Promise.all([
        fetch(`${apiBase}/api/v1/feed/yesterday`, { headers }),
        fetch(`${apiBase}/api/v1/stats/week`, { headers }),
        fetch(`${apiBase}/api/v1/integrations`, { headers }),
        fetch(`${apiBase}/api/v1/integrations/health-connect/today`, { headers }),
        fetch(`${apiBase}/api/v1/feed/today`, { headers }),
      ])
      const failures: string[] = []
      if (feedResponse.ok) setFeed(await feedResponse.json() as Feed)
      else failures.push(`Yesterday request failed (${feedResponse.status})`)
      if (weekResponse.ok) setWeek(await weekResponse.json() as WeekStats)
      else failures.push(`Week request failed (${weekResponse.status})`)
      if (integrationsResponse.ok) setIntegrations((await integrationsResponse.json() as { integrations: Integration[] }).integrations)
      else failures.push(`Settings request failed (${integrationsResponse.status})`)
      if (todayResponse.ok) setTodayHealth(await todayResponse.json() as TodayHealth)
      else failures.push(`Today health request failed (${todayResponse.status})`)
      if (todayFeedResponse.ok) setTodayFeed(await todayFeedResponse.json() as Feed)
      else failures.push(`Today feed request failed (${todayFeedResponse.status})`)
      if (failures.length) setError(`Some data could not refresh; shown values may be old. ${failures.join('; ')}`)
      else setLastLoadedAt(new Date().toISOString())
    } catch (reason) { setError(`Could not refresh; shown values may be old. ${String(reason)}`) }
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

  useEffect(() => {
    if (!syncRetryAt) return
    const tick = () => setSyncWaitSeconds(Math.max(0, Math.ceil((syncRetryAt - Date.now()) / 1000)))
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [syncRetryAt])

  useEffect(() => {
    if (!leetcodeRetryAt) return
    const tick = () => setLeetcodeWaitSeconds(Math.max(0, Math.ceil((leetcodeRetryAt - Date.now()) / 1000)))
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [leetcodeRetryAt])

  async function syncLeetCode() {
    if (!user) return
    setBusy(true); setError(''); setSyncNotice('')
    try {
      const response = await fetch(`${apiBase}/api/v1/integrations/leetcode/sync`, { method: 'POST', headers: { Authorization: `Bearer ${user.access_token}` } })
      if (response.status === 429) {
        const result = await response.json() as { retryAfterSeconds?: number }
        const wait = Math.max(1, Math.min(60, result.retryAfterSeconds ?? 60))
        setLeetcodeWaitSeconds(wait); setLeetcodeRetryAt(Date.now() + wait * 1000)
        setSyncNotice('LeetCode was synced recently.')
        return
      }
      if (!response.ok) throw new Error(`LeetCode sync failed (${response.status})`)
      const result = await response.json() as { totalSolved: number; yesterdaySubmissions: number }
      setLeetcodeWaitSeconds(60); setLeetcodeRetryAt(Date.now() + 60_000)
      setSyncNotice(`LeetCode sync completed: ${result.totalSolved} total problems solved; ${result.yesterdaySubmissions} submissions on yesterday's LeetCode calendar date.`)
      await load(user)
    } catch (reason) { setError(String(reason)) }
    finally { setBusy(false) }
  }

  async function updateIntegration(source: string, change: { enabled?: boolean; visible?: boolean }) {
    if (!user) return
    setBusy(true); setError('')
    try {
      const response = await fetch(`${apiBase}/api/v1/integrations/${source}`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${user.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(change),
      })
      if (!response.ok) throw new Error(`Could not update ${source} settings (${response.status})`)
      await load(user)
    } catch (reason) { setError(String(reason)); setBusy(false) }
  }

  async function removeHealthData() {
    if (!user || !window.confirm('Delete all uploaded Health Connect daily totals from LIFELOG?')) return
    setBusy(true); setError('')
    try {
      const response = await fetch(`${apiBase}/api/v1/integrations/health-connect`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${user.access_token}` },
      })
      if (!response.ok) throw new Error(`Could not delete Health Connect data (${response.status})`)
      await load(user)
    } catch (reason) { setError(String(reason)); setBusy(false) }
  }

  async function sync() {
    if (!user) return
    setBusy(true); setError(''); setSyncNotice('')
    try {
      const response = await fetch(`${apiBase}/api/v1/integrations/github/sync`, { method: 'POST', headers: { Authorization: `Bearer ${user.access_token}` } })
      if (response.status === 429) {
        const result = await response.json() as { retryAfterSeconds?: number }
        const wait = Math.max(1, Math.min(60, result.retryAfterSeconds ?? 60))
        setSyncWaitSeconds(wait)
        setSyncRetryAt(Date.now() + wait * 1000)
        setSyncNotice('GitHub was synced recently.')
        return
      }
      if (!response.ok) throw new Error(`GitHub sync failed (${response.status})`)
      setSyncWaitSeconds(60)
      setSyncRetryAt(Date.now() + 60_000)
      setSyncNotice('GitHub sync completed.')
      await load(user)
    } catch (reason) { setError(String(reason)) }
    finally { setBusy(false) }
  }

  async function signOut() {
    await auth.removeUser()
    setUser(null)
    setFeed(null)
    setTodayFeed(null)
    setTodayHealth(null)
    setWeek(null)
    setIntegrations([])
    setSyncNotice('')
    setSyncRetryAt(0)
    setSyncWaitSeconds(0)
    setLeetcodeRetryAt(0)
    setLeetcodeWaitSeconds(0)
    setLastLoadedAt(null)
  }

  async function addManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    const timestamp = new Date(manualTime)
    if (Number.isNaN(timestamp.getTime())) { setError('Choose a valid date and time.'); return }
    setBusy(true); setError('')
    try {
      const response = await fetch(`${apiBase}/api/v1/events`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: manualTitle, category: manualCategory, timestamp: timestamp.toISOString() }),
      })
      if (!response.ok) {
        const result = await response.json() as { error?: string }
        throw new Error(result.error ?? `Manual entry failed (${response.status})`)
      }
      setManualTitle(''); setManualTime('')
      setManualRefreshKey(value => value + 1)
      await load(user)
    } catch (reason) { setError(String(reason)); setBusy(false) }
  }

  return <main className="mx-auto max-w-2xl px-6 py-12">
    <header className="mb-12"><p className="text-sm uppercase tracking-widest text-sky-300">LIFELOG</p><h1 className="mt-3 text-4xl font-semibold">Yesterday, in your own words.</h1><p className="mt-3 text-slate-300">A finite look at GitHub, LeetCode, and manually logged activity.</p></header>
    {!user ? <><button onClick={() => void auth.signinRedirect()} className="button">Sign in</button>{error && <p role="alert" className="mt-5 text-rose-300">{error}</p>}</> : <>
      <div className="mb-2 flex flex-wrap items-center gap-3"><button onClick={() => void sync()} disabled={busy || syncWaitSeconds > 0 || integrations.find(item => item.source === 'github')?.enabled === false} className="button">{syncWaitSeconds > 0 ? `GitHub in ${syncWaitSeconds}s` : 'Sync GitHub'}</button><button onClick={() => void syncLeetCode()} disabled={busy || leetcodeWaitSeconds > 0 || integrations.find(item => item.source === 'leetcode')?.enabled === false} className="button">{leetcodeWaitSeconds > 0 ? `LeetCode in ${leetcodeWaitSeconds}s` : 'Sync LeetCode'}</button><button onClick={() => void load(user)} disabled={busy} className="text-sm text-sky-300 underline">Refresh data</button><button onClick={() => void signOut()} className="text-sm text-slate-300 underline">Sign out</button></div>
      {lastLoadedAt && <p className="mb-2 text-xs text-slate-400">Views last checked: {new Date(lastLoadedAt).toLocaleString()}</p>}
      {syncNotice && <p role="status" className="mb-6 text-sm text-slate-300">{syncNotice}</p>}
      <section className="mb-8 rounded-xl border border-slate-700 p-5"><h2 className="mb-3 text-lg font-medium">Sources</h2><p className="mb-4 text-sm text-slate-400">Hiding a source removes it from views without deleting saved activity.</p><ul className="space-y-4">{integrations.map(item => <li key={item.source}><p className="font-medium capitalize">{item.source.replace('_', ' ')}</p>{item.status === 'requires_android_app' ? <p className="text-sm text-slate-400">Requires an Android companion app; not connected yet.</p> : <><div className="mt-1 flex gap-5 text-sm"><label><input type="checkbox" checked={item.enabled} disabled={busy} onChange={event => void updateIntegration(item.source, { enabled: event.target.checked })} className="mr-2" />Enabled</label><label><input type="checkbox" checked={item.visible} disabled={busy} onChange={event => void updateIntegration(item.source, { visible: event.target.checked })} className="mr-2" />Show in views</label></div>{item.lastSyncAt && <p className="mt-1 text-xs text-slate-400">Last synced: {new Date(item.lastSyncAt).toLocaleString()}{olderThanDay(item.lastSyncAt) ? ' · more than a day ago' : ''}</p>}{item.lastError && <p className="mt-1 text-xs text-amber-300">Last sync error: {item.lastError}</p>}{item.source === 'health_connect' && <button disabled={busy} onClick={() => void removeHealthData()} className="mt-2 text-sm text-rose-300 underline">Delete uploaded health data</button>}</>}</li>)}</ul></section>
      <form onSubmit={event => void addManual(event)} className="mb-10 space-y-3 rounded-xl border border-slate-700 p-5">
        <h2 className="text-lg font-medium">Log an activity</h2>
        <fieldset disabled={busy || integrations.find(item => item.source === 'manual')?.enabled === false} className="space-y-3">
        <label className="block text-sm">Title<input required maxLength={120} value={manualTitle} onChange={event => setManualTitle(event.target.value)} className="mt-1 block w-full rounded bg-slate-800 p-2" /></label>
        <label className="block text-sm">Category<select value={manualCategory} onChange={event => setManualCategory(event.target.value)} className="mt-1 block w-full rounded bg-slate-800 p-2"><option value="reading">Reading</option><option value="entertainment">Movie or entertainment</option><option value="other">Other</option></select></label>
        <label className="block text-sm">When (your device's local time)<input required type="datetime-local" value={manualTime} onChange={event => setManualTime(event.target.value)} className="mt-1 block w-full rounded bg-slate-800 p-2" /></label>
        <button disabled={busy} className="button">Add activity</button>
        </fieldset>
      </form>
      <ManualManager apiBase={apiBase} accessToken={user.access_token} refreshKey={manualRefreshKey} onChanged={() => load(user)} />
      {busy && <p role="status">Loading…</p>}
      {error && <p role="alert" className="mb-6 text-rose-300">{error}</p>}
      {todayHealth?.aggregate && <section className="mb-6 rounded-xl border border-slate-700 p-5"><h2 className="text-lg font-medium">Today so far · {todayHealth.date}</h2><p className="text-sm text-slate-400">Health Connect · {todayHealth.timezone} · last uploaded {new Date(todayHealth.aggregate.syncedAt).toLocaleString()}</p><p className="mt-2">{todayHealth.aggregate.steps ?? 'No data'} steps · {todayHealth.aggregate.distanceMeters ?? 'No data'} m · {todayHealth.aggregate.activeCaloriesKcal ?? 'No data'} active kcal</p></section>}
      <nav aria-label="Activity views" className="mb-6 flex gap-4"><button className={view === 'today' ? 'font-semibold text-sky-300' : 'text-slate-300'} onClick={() => setView('today')}>Today</button><button className={view === 'yesterday' ? 'font-semibold text-sky-300' : 'text-slate-300'} onClick={() => setView('yesterday')}>Yesterday</button><button className={view === 'week' ? 'font-semibold text-sky-300' : 'text-slate-300'} onClick={() => setView('week')}>This week</button></nav>
      {view === 'today' && todayFeed && <section><h2 className="text-2xl font-medium">Today so far · {todayFeed.date}</h2><p className="mb-3 text-sm text-slate-400">{todayFeed.timezone} · saved GitHub public events and LeetCode calendar submissions</p>
        {todayFeed.partial && <p role="status" className="mb-4 text-sm text-amber-300">Only the first {todayFeed.limit} visible events are shown; counts from this event list are partial.</p>}
        <div className="mb-6 rounded-xl border border-slate-700 p-5"><p>GitHub: {todayFeed.summary.githubPublicEvents} public events{todayFeed.partial ? ' shown' : ''}</p><p>LeetCode: {integrations.find(item => item.source === 'leetcode')?.visible === false ? 'hidden' : todayFeed.summary.leetcode ? `${todayFeed.summary.leetcode.calendarSubmissions} calendar submissions` : 'sync to see submissions'}</p>{todayFeed.summary.leetcode && <p>LeetCode total: {todayFeed.summary.leetcode.totalSolved} lifetime distinct problems solved</p>}<p className="mt-2 text-xs text-slate-400">Sync each source to fetch recent activity. GitHub public events can arrive late. LeetCode calendar counts include all submission outcomes and may use a different day boundary.</p></div>
        {todayFeed.events.length === 0 ? <p className="rounded-xl border border-slate-700 p-6">No individual events are available for today yet. LeetCode calendar submissions appear above when synced.</p> : <ol className="space-y-3">{todayFeed.events.map(item => <li key={item.id} className="rounded-xl border border-slate-700 bg-slate-900 p-5"><p className="font-medium">{item.title}</p><p className="mt-2 text-sm text-slate-400">{new Date(item.timestamp).toLocaleTimeString('en-IN', { timeZone: todayFeed.timezone, hour: '2-digit', minute: '2-digit' })} · {item.source} · {item.type}</p></li>)}</ol>}
      </section>}
      {view === 'yesterday' && feed && <section><h2 className="text-2xl font-medium">{feed.date}</h2><p className="mb-3 text-sm text-slate-400">{feed.timezone} · GitHub events and manual activity</p>
        {feed.partial && <p role="status" className="mb-4 text-sm text-amber-300">Only the first {feed.limit} visible events are shown for yesterday; counts from this event list are partial.</p>}
        <div className="mb-6 rounded-xl border border-slate-700 p-5"><p>GitHub: {feed.summary.githubPublicEvents} public events{feed.partial ? ' shown' : ''}</p><p>LeetCode: {integrations.find(item => item.source === 'leetcode')?.visible === false ? 'hidden' : feed.summary.leetcode ? `${feed.summary.leetcode.calendarSubmissions} calendar submissions` : 'sync to see submissions'}</p>{feed.summary.leetcode && <p>LeetCode total: {feed.summary.leetcode.totalSolved} distinct problems solved</p>}{feed.summary.healthConnect && <p>Health Connect: {feed.summary.healthConnect.steps ?? 'No data'} steps · {feed.summary.healthConnect.distanceMeters ?? 'No data'} m · {feed.summary.healthConnect.activeCaloriesKcal ?? 'No data'} active kcal</p>}<p className="mt-2 text-xs text-slate-400">LeetCode daily counts use its calendar date and include all submissions, not only accepted ones.</p></div>
        {feed.events.length === 0 ? <p className="rounded-xl border border-slate-700 p-6">No individual events are available for yesterday. LeetCode calendar counts appear above; GitHub public activity can appear with a delay.</p> :
          <ol className="space-y-3">{feed.events.map(item => <li key={item.id} className="rounded-xl border border-slate-700 bg-slate-900 p-5"><p className="font-medium">{item.title}</p><p className="mt-2 text-sm text-slate-400">{new Date(item.timestamp).toLocaleTimeString('en-IN', { timeZone: feed.timezone, hour: '2-digit', minute: '2-digit' })} · {item.source} · {item.type}</p></li>)}</ol>}
      </section>}
      {view === 'week' && week && <section><h2 className="text-2xl font-medium">This week</h2><p className="mb-6 text-sm text-slate-400">Since Monday {week.weekStart} · {week.timezone}</p><p className="mb-5 text-xl">{week.eventCount} individual events</p>{week.partial && <p role="status" className="mb-5 text-amber-300">Only the first {week.limit} events are counted.</p>}
        {week.eventCount === 0 ? <p className="rounded-xl border border-slate-700 p-6">No individual events are available for this week yet.</p> : <><h3 className="mb-2 font-medium">Events by source</h3><ul className="mb-6">{Object.entries(week.eventsBySource).map(([source, count]) => <li key={source}>{source}: {count} events</li>)}</ul><h3 className="mb-2 font-medium">Events by day</h3><ul>{Object.entries(week.eventsByDay).map(([day, count]) => <li key={day}>{day}: {count} events</li>)}</ul></>}
        {week.leetcode && <section className="mt-6 rounded-xl border border-slate-700 p-5"><h3 className="font-medium">LeetCode calendar</h3><p>{week.leetcode.calendarSubmissions} submissions this week · {week.leetcode.totalSolved} lifetime distinct problems solved</p><p className="text-xs text-slate-400">Last synced: {new Date(week.leetcode.syncedAt).toLocaleString()}</p>{week.leetcode.partialCalendar && <p className="text-sm text-amber-300">This week crosses a year boundary; the prior year's calendar is unavailable.</p>}<ul className="mt-2 text-sm text-slate-300">{Object.entries(week.leetcode.dailySubmissions).map(([day, count]) => <li key={day}>{day}: {count} submissions</li>)}</ul></section>}
        {week.healthConnectDays.length > 0 && <section className="mt-6 rounded-xl border border-slate-700 p-5"><h3 className="font-medium">Health Connect uploaded days</h3><p className="text-sm text-slate-400">Daily totals only. Today may be incomplete until you upload again.</p><ul className="mt-2 text-sm text-slate-300">{week.healthConnectDays.map(day => <li key={day.date}>{day.date}: {day.steps ?? 'No data'} steps · {day.distanceMeters ?? 'No data'} m · {day.activeCaloriesKcal ?? 'No data'} active kcal</li>)}</ul></section>}
      </section>}
      <ApiExplorer apiBase={apiBase} accessToken={user.access_token} />
    </>}
  </main>
}

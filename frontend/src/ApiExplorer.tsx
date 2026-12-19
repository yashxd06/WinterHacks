import { useState } from 'react'

const routes = [
  { path: '/api/v1/feed/today', label: 'Today feed' },
  { path: '/api/v1/feed/yesterday', label: 'Yesterday feed' },
  { path: '/api/v1/stats/week', label: 'This week' },
  { path: '/api/v1/integrations', label: 'Source status' },
  { path: '/api/v1/integrations/health-connect/today', label: 'Today health aggregate' },
] as const

type Props = { apiBase: string; accessToken: string }

export default function ApiExplorer({ apiBase, accessToken }: Props) {
  const [path, setPath] = useState<string>(routes[0].path)
  const [response, setResponse] = useState<string | null>(null)
  const [status, setStatus] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  async function run() {
    setBusy(true)
    setResponse(null)
    setStatus(null)
    try {
      const result = await fetch(`${apiBase}${path}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      setStatus(result.status)
      const body: unknown = await result.json()
      setResponse(JSON.stringify(body, null, 2))
    } catch {
      setResponse('Could not read the API response. Check your connection or sign in again.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="mt-10 rounded-xl border border-slate-700 p-5">
    <h2 className="text-lg font-medium">API explorer</h2>
    <p className="mt-1 text-sm text-slate-400">Read-only requests using your current sign-in. The access token is never shown here.</p>
    <div className="mt-4 flex flex-wrap items-end gap-3">
      <label className="text-sm">Endpoint
        <select value={path} onChange={event => { setPath(event.target.value); setResponse(null); setStatus(null) }}
          className="mt-1 block max-w-full rounded bg-slate-800 p-2">
          {routes.map(route => <option key={route.path} value={route.path}>{route.label}</option>)}
        </select>
      </label>
      <button onClick={() => void run()} disabled={busy} className="button">{busy ? 'Reading…' : 'Send GET'}</button>
    </div>
    <p className="mt-3 break-all font-mono text-xs text-slate-400">GET {path}</p>
    {status !== null && <p className="mt-3 text-sm" role="status">HTTP {status}</p>}
    {response !== null && <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-all rounded bg-slate-900 p-3 text-xs text-slate-200" aria-label="API JSON response">{response}</pre>}
  </section>
}

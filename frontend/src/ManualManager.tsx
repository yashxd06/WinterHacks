import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { manualLabel } from './manualLabel'

type ManualEvent = { id: string; timestamp: string; title: string; category: string; description?: string }
type Props = { apiBase: string; accessToken: string; refreshKey: number; onChanged: () => Promise<void> }

export default function ManualManager({ apiBase, accessToken, refreshKey, onChanged }: Props) {
  const [events, setEvents] = useState<ManualEvent[]>([])
  const [partial, setPartial] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('reading')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    try {
      const response = await fetch(`${apiBase}/api/v1/events/manual/recent`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      if (!response.ok) throw new Error(`Manual activities request failed (${response.status})`)
      const body = await response.json() as { events: ManualEvent[]; partial: boolean }
      setEvents(body.events)
      setPartial(body.partial)
      setError('')
    } catch (reason) { setError(`Could not refresh manual activities. ${String(reason)}`) }
  }

  useEffect(() => { void load() }, [refreshKey])

  function beginEdit(event: ManualEvent) {
    setEditingId(event.id)
    setTitle(event.title)
    setCategory(event.category)
    setDescription(event.description ?? '')
    setError('')
  }

  async function save(event: FormEvent<HTMLFormElement>, item: ManualEvent) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const response = await fetch(`${apiBase}/api/v1/events/manual/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ timestamp: item.timestamp, title, category, description: description.trim() || null }),
      })
      if (!response.ok) throw new Error(`Update failed (${response.status})`)
      setEditingId(null)
      await load()
      await onChanged()
    } catch (reason) { setError(String(reason)) }
    finally { setBusy(false) }
  }

  async function remove(item: ManualEvent) {
    if (!window.confirm('Delete this manual activity?')) return
    setBusy(true); setError('')
    try {
      const response = await fetch(
        `${apiBase}/api/v1/events/manual/${encodeURIComponent(item.id)}?timestamp=${encodeURIComponent(item.timestamp)}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } },
      )
      if (!response.ok) throw new Error(`Delete failed (${response.status})`)
      setEditingId(null)
      await load()
      await onChanged()
    } catch (reason) { setError(String(reason)) }
    finally { setBusy(false) }
  }

  return <section className="mb-10 rounded-xl border border-slate-700 p-5">
    <h2 className="text-lg font-medium">Manual activities this week</h2>
    <p className="mt-1 text-sm text-slate-400">Edit a title, category, or description. Hidden manual activities appear here so you can manage them.</p>
    {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
    {partial && <p role="status" className="mt-3 text-sm text-amber-300">Only the first 100 manual activities are shown.</p>}
    {events.length === 0 ? <p className="mt-4 text-sm text-slate-300">No manual activities this week.</p> :
      <ul className="mt-4 space-y-4">{events.map(item => <li key={item.id} className="rounded-lg border border-slate-700 p-3">
        {editingId === item.id ? <form onSubmit={event => void save(event, item)} className="space-y-2">
          <label className="block text-sm">Title<input required maxLength={120} value={title} onChange={event => setTitle(event.target.value)} className="mt-1 block w-full rounded bg-slate-800 p-2" /></label>
          <label className="block text-sm">Category<select value={category} onChange={event => setCategory(event.target.value)} className="mt-1 block w-full rounded bg-slate-800 p-2"><option value="reading">Reading</option><option value="entertainment">Movie or entertainment</option><option value="other">Other</option></select></label>
          <label className="block text-sm">Description (optional)<textarea maxLength={500} value={description} onChange={event => setDescription(event.target.value)} className="mt-1 block w-full rounded bg-slate-800 p-2" /></label>
          <div className="flex gap-4"><button disabled={busy} className="button">Save</button><button type="button" disabled={busy} onClick={() => setEditingId(null)} className="text-sm text-slate-300 underline">Cancel</button></div>
        </form> : <><p className="font-medium">{manualLabel(item.category, item.title)}</p><p className="mt-1 text-xs text-slate-400">{new Date(item.timestamp).toLocaleDateString()}</p>{item.description && <p className="mt-1 text-sm text-slate-300">{item.description}</p>}<div className="mt-2 flex gap-4"><button disabled={busy} onClick={() => beginEdit(item)} className="text-sm text-sky-300 underline">Edit</button><button disabled={busy} onClick={() => void remove(item)} className="text-sm text-rose-300 underline">Delete</button></div></>}
      </li>)}</ul>}
  </section>
}

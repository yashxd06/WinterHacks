import type { PointerEvent } from 'react'
import useWeeklyTransition from './useWeeklyTransition'
import Contours from './Contours'
import { manualLabel } from './manualLabel'
import RevealWords from './RevealWords'
import { ArrowUpRight, BookOpen, CodeXml, Footprints, GitBranch, Plus, RefreshCw } from 'lucide-react'
import type { Feed, WeekStats } from './App'

type Day = 'today' | 'yesterday'
type Props = {
  day: Feed | null
  health: Feed['summary']['healthConnect'] | undefined
  week: WeekStats | null
  view: Day
  select: (day: Day) => void
  hidden: (source: string) => boolean
  refresh: () => void
  open: (panel: string) => void
  busy: boolean
  error: string
}

function Metric({ value, unit }: { value?: number | null; unit: string }) {
  return <span className="metric">
    <strong>{value?.toLocaleString() ?? '—'}</strong> {unit}
  </span>
}

function Sculpture({ name }: { name: string }) {
  return <img className="sculpture" alt="" src={'/' + name + '.webp'} width="480" height="480" />
}

// Keep the highlight local to the hovered card, without re-rendering the grid.
function moveLight(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType === 'touch' || !(event.target instanceof Element)) return
  const card = event.target.closest<HTMLElement>('.mosaic > *')
  if (!card) return
  const box = card.getBoundingClientRect()
  const x = (event.clientX - box.left) / box.width
  const y = (event.clientY - box.top) / box.height
  card.style.setProperty('--beam', `${x * 100}% ${y * 100}%`)
}

export default function Dashboard({ day, health, week, view, select, hidden, refresh, open, busy, error }: Props) {
  const stage = useWeeklyTransition()
  const entries = day?.events.filter(event => event.source === 'manual') ?? []
  const github = day?.summary.githubPublicEvents
  const leetcode = day?.summary.leetcode
  function choose(next: Day) {
    select(next)
    if (stage.current?.classList.contains('summary')) stage.current.scrollIntoView()
  }

  return <div ref={stage} className="stage" id="daily">
    <Contours fadeEdges />
    <section className="board" aria-label="Activity">
      <div className="switcher">
        <div role="group" aria-label="Day">
          {(['today', 'yesterday'] as const).map(d =>
            <button key={d} aria-pressed={view === d} onClick={() => choose(d)}>
              {d === 'today' ? 'Today' : 'Yesterday'}
            </button>)}
        </div>
        <span aria-live="polite">{day && <><time>{day.date}</time> · {day.timezone}</>}</span>
        <button className="refresh" aria-label="Refresh saved data" disabled={busy} onClick={refresh}>
          <RefreshCw size={16} />
        </button>
      </div>
      {busy && <p role="status" className="sr-only">Loading…</p>}
      {error && <p role="alert">{error}</p>}
      {day?.partial && <p>Showing the first {day.limit} events. Counts are partial.</p>}

      <div className="mosaic" onPointerMove={moveLight}>
        <button className="add" onClick={() => open('Manual')}>
          <span className="add-content"><Plus size={48} aria-hidden="true" />Add activity</span>
        </button>
        <article className="git">
          <h2><GitBranch /><RevealWords>GitHub</RevealWords></h2>
          <Sculpture name="cookie" />
          {hidden('github') ? <small>Hidden</small> : <>
            <Metric value={github} unit={github === 1 ? 'public event' : 'public events'} />
            <small>{day?.events.find(e => e.source === 'github')?.title ?? 'Public events can take time to appear.'}</small>
          </>}
        </article>
        <article className="leet">
          <h2><CodeXml /><RevealWords>LeetCode</RevealWords></h2>
          <Sculpture name="campfire" />
          {hidden('leetcode') ? <small>Hidden</small> : <>
            <Metric value={leetcode?.calendarSubmissions} unit={leetcode?.calendarSubmissions === 1 ? 'submission' : 'submissions'} />
            <small>{leetcode ? leetcode.totalSolved.toLocaleString() + ' lifetime solves · All attempts counted' : 'Calendar unavailable'}</small>
          </>}
        </article>
        <button className="other" onClick={() => open('Manual')}>
          <span className="other-content">
            <span className="card-title"><BookOpen /><RevealWords>Other activities</RevealWords><ArrowUpRight /></span>
            {hidden('manual') ? <small>Hidden</small> : entries.length
              ? entries.slice(0, 2).map(e => <small key={e.id}>{manualLabel(e.category, e.title)}</small>)
              : <small>No entries for this day.</small>}
          </span>
        </button>
        <div className="mark"><span>lifelog</span></div>
        <article className="health">
          <h2><Footprints /><RevealWords>Health Connect</RevealWords></h2>
          <Sculpture name="steps" />
          {hidden('health_connect') ? <small>Hidden</small> : health ? <>
            <Metric value={health.steps} unit="steps" />
            <small>{health.distanceMeters ?? '—'} m distance</small>
            <small>{health.activeCaloriesKcal ?? '—'} active kcal</small>
          </> : <small>No upload for this day.</small>}
        </article>
        <button className="weekly" onClick={() => open('Week')}>
          <span className="card-title"><RevealWords>This week</RevealWords><ArrowUpRight /></span>
          <Sculpture name="flake" />
          <Metric value={week?.eventCount} unit={week?.partial ? 'events shown' : 'individual events'} />
          <span className="week-totals">
            {week && <small>{week.eventsBySource.github ?? 0} GitHub events · {week.eventsBySource.manual ?? 0} manual entries</small>}
            {week?.leetcode && <small>{week.leetcode.calendarSubmissions} LeetCode {week.leetcode.calendarSubmissions === 1 ? 'submission' : 'submissions'} {week.leetcode.partialCalendar && '(partial)'}</small>}
          </span>
        </button>
      </div>
      <div className="links">
        <button onClick={() => open('Sources')}>Sync sources</button>
        <button onClick={() => open('Week')}>Week details</button>
        <button onClick={() => open('API')}>API explorer</button>
      </div>
    </section>
  </div>
}

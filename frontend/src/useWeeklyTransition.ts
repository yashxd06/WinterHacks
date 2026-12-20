import { useLayoutEffect, useRef } from 'react'

// All tracks share a clock. Going back plays the same paths in reverse,
// including when a change of direction interrupts a transition.
function cardTracks(grid: HTMLElement) {
  const find = (name: string) => grid.querySelector<HTMLElement>('.' + name)!
  const add = find('add'), other = find('other'), mark = find('mark')
  const leet = find('leet'), health = find('health'), weekly = find('weekly')
  const daily = [find('git'), leet, health]
  const left = add.getBoundingClientRect(), right = leet.getBoundingClientRect()
  const bottom = other.getBoundingClientRect(), logo = mark.getBoundingClientRect()
  const weeklyWidth = weekly.getBoundingClientRect().width
  const shift = right.x - logo.x
  const drop = bottom.y - left.y
  const growth = right.width - left.width
  const tracks: Animation[] = []
  const duration = 820

  function track(element: Element, frames: Keyframe[]) {
    // Hold each pose outside its interval instead of interpolating back to CSS.
    if (frames[0].offset) frames.unshift({ ...frames[0], offset: 0 })
    const last = frames[frames.length - 1]
    if (last.offset !== 1) frames.push({ ...last, offset: 1 })
    const animation = element.animate(frames, { duration, fill: 'both' })
    animation.pause()
    tracks.push(animation)
  }

  // The shared cards slide as a group to clear the lower left slot. Only
  // the shell stretches. Sample the inverse scale to keep type and icons
  // at their original proportions throughout the move.
  function move(card: HTMLElement, width: number, start: number, end: number,
                x: number, y: number, expand: number, slide = 0) {
    const shell: Keyframe[] = [], content: Keyframe[] = [], arrow: Keyframe[] = []
    if (slide) {
      shell.push({ offset: .09, transform: 'translate(0,0) scaleX(1)', easing: 'cubic-bezier(.333,0,.667,1)' })
    }
    for (let i = 0; i <= 16; i++) {
      const t = i / 16
      const offset = start + (end - start) * t
      const p = t * t * (3 - 2 * t)
      const scale = 1 + expand * p / width
      shell.push({ offset, transform: `translate(${slide + x*p}px,${y*p}px) scaleX(${scale})` })
      content.push({ offset, transform: `scaleX(${1/scale})` })
      if (card === other) arrow.push({ offset, transform: `translateX(${expand*p}px)` })
    }
    track(card, shell)
    track(card.firstElementChild!, content)
    if (card === other) track(card.querySelector('.card-title svg:last-child')!, arrow)
  }

  for (const card of daily) {
    track(card, [
      { offset: 0, opacity: 1, transform: 'none', visibility: 'visible', easing: 'ease-in-out' },
      { offset: .26, opacity: 0, transform: 'translateY(-12px) scale(.94)', visibility: 'hidden' },
    ])
  }
  move(mark, logo.width, .09, .55, shift, -drop, right.width - logo.width)
  move(other, bottom.width, .55, .97, growth, 0, weeklyWidth - bottom.width, shift)
  move(add, left.width, .51, .97, 0, drop, growth)
  track(weekly, [
    { offset: .36, opacity: 0, transform: 'translateY(-16px) scale(.95)', visibility: 'hidden', easing: 'cubic-bezier(.2,.75,.25,1)' },
    { offset: .86, opacity: 1, transform: 'none', visibility: 'visible' },
  ])
  // Reveal the weekly text as Add activity clears each line.
  for (const line of Array.from(weekly.querySelectorAll(':scope > :not(.sculpture)'))) {
    const start = line.matches('.card-title') ? .66 : line.matches('.metric') ? .74 : .82
    track(line, [
      { offset: start, opacity: 0, transform: 'translateY(6px)', easing: 'ease-out' },
      { offset: start + .18, opacity: 1, transform: 'none' },
    ])
  }

  return {
    show(summary: boolean, instant: boolean) {
      weekly.inert = !summary
      for (const card of daily) card.inert = summary
      for (const animation of tracks) {
        if (instant) animation.currentTime = summary ? duration : 0
        else {
          animation.updatePlaybackRate(summary ? 1 : -1)
          animation.play()
        }
      }
    },
    dispose() {
      for (const animation of tracks) animation.cancel()
      for (const card of [...daily, weekly]) card.inert = false
    },
  }
}

export default function useWeeklyTransition() {
  const stage = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = stage.current!
    const board = root.querySelector<HTMLElement>('.board')!
    const grid = root.querySelector<HTMLElement>('.mosaic')!
    const enabled = matchMedia('(min-width: 1024px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)')
    let tracks: ReturnType<typeof cardTracks> | undefined
    let forward = Infinity, back = Infinity
    let width = 0, height = 0

    function scroll() {
      if (!tracks) return
      const summary = root.classList.contains('summary')
      // A small dead band prevents trackpad bounce from restarting the move.
      if (summary ? scrollY >= back : scrollY <= forward) return
      root.classList.toggle('summary', !summary)
      tracks.show(!summary, false)
    }
    function reset() {
      tracks?.dispose()
      tracks = undefined
      root.classList.remove('pinned', 'summary')
    }
    function measure() {
      const wasSummary = root.classList.contains('summary')
      reset()
      if (!enabled.matches) return
      root.classList.add('pinned')
      if (board.offsetHeight > Math.ceil(innerHeight * .92)) return reset()
      forward = root.offsetTop + innerHeight * .32
      back = root.offsetTop + innerHeight * .22
      const summary = scrollY > (wasSummary ? back : forward)
      root.classList.toggle('summary', summary)
      width = grid.offsetWidth
      height = grid.offsetHeight
      tracks = cardTracks(grid)
      tracks.show(summary, true)
    }
    measure()
    const observer = new ResizeObserver(() => {
      if (tracks && board.offsetHeight > Math.ceil(innerHeight * .92)) reset()
      else if (tracks && (width !== grid.offsetWidth || height !== grid.offsetHeight)) measure()
    })
    observer.observe(board)
    observer.observe(grid)
    enabled.addEventListener('change', measure)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      observer.disconnect()
      enabled.removeEventListener('change', measure)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', scroll)
      reset()
    }
  }, [])
  return stage
}

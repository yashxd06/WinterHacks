import { useEffect, useRef } from 'react'

// Illustrative terrain. Sample once per resize and trace equal heights through
// triangles so neighbouring contour segments meet even across a saddle.
function contours(width: number, height: number) {
  const lines = new Path2D()
  const elevation = (x: number, y: number) => {
    const u = x / width, v = y / height
    return 15 * Math.sin(u * 6 + v * 3) + 10 * Math.cos(7 * v - u * 4)
      + 2 * Math.sin(14 * u + 9 * v) + Math.sin(17 * v - 25 * u)
  }
  type Vertex = [number, number, number]
  function trace(a: Vertex, b: Vertex, c: Vertex) {
    const [low, mid, high] = [a,b,c].sort((a,b) => a[2] - b[2])
    for (let z = Math.ceil(low[2]); z < high[2]; z++) {
      const next = z < mid[2] ? low : high
      const s = (z-low[2]) / (high[2]-low[2])
      const t = (z-mid[2]) / (next[2]-mid[2])
      lines.moveTo(low[0]+s*(high[0]-low[0]), low[1]+s*(high[1]-low[1]))
      lines.lineTo(mid[0]+t*(next[0]-mid[0]), mid[1]+t*(next[1]-mid[1]))
    }
  }
  const step = 10
  const row = (y: number) => Array.from({ length: Math.ceil(width/step)+1 },
    (_, i): Vertex => [i*step, y, elevation(i*step,y)])
  let prev = row(0)
  for (let y=step; y<height+step; y+=step) {
    const next = row(y)
    for (let x=1; x<prev.length; x++) {
      trace(prev[x-1],prev[x],next[x])
      trace(prev[x-1],next[x-1],next[x])
    }
    prev = next
  }
  return lines
}

export default function Contours({ fadeEdges = false }: { fadeEdges?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!, section = canvas.parentElement!
    const ctx = canvas.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, x = 0, y = 0, start = -Infinity, hovering = false
    // Keep a raster of the lines. Hover and ripples only change their light.
    const lines = document.createElement('canvas')
    const ink = lines.getContext('2d')!
    function paint(now: number) {
      frame = 0
      const w = canvas.clientWidth, h = canvas.clientHeight
      const progress = Math.max(0, (now-start) / 1500)
      ctx.globalCompositeOperation = 'copy'
      if (!reduced.matches && (hovering || progress < 1)) {
        const r = progress < 1 ? progress * Math.hypot(w,h) : 0
        const glow = ctx.createRadialGradient(x,y,Math.max(0,r-120),x,y,r+120)
        glow.addColorStop(0,r ? '#a8ddf529' : '#a8ddf5b0')
        glow.addColorStop(.5,'#a8ddf582')
        glow.addColorStop(1,'#a8ddf529')
        ctx.fillStyle = glow
        ctx.fillRect(0,0,w,h)
        ctx.globalCompositeOperation = 'destination-in'
        if (progress < 1) frame = requestAnimationFrame(paint)
      } else {
        ctx.globalAlpha = .16
      }
      ctx.drawImage(lines,0,0,w,h)
      ctx.globalAlpha = 1
    }
    function resize() {
      // Cap the backing buffer for tall, high-density Feed layouts.
      const w = canvas.clientWidth, h = canvas.clientHeight
      if (!w || !h) return
      const dpr = Math.min(2, devicePixelRatio, Math.sqrt(4000000 / (w*h)))
      canvas.width = lines.width = Math.round(w*dpr)
      canvas.height = lines.height = Math.round(h*dpr)
      ctx.setTransform(dpr,0,0,dpr,0,0)
      ink.setTransform(dpr,0,0,dpr,0,0)
      ink.lineWidth = .72
      if (fadeEdges) {
        // Bake the Feed edge fade into the stroke once, before scrolling.
        const fade = ink.createLinearGradient(0,0,0,h)
        fade.addColorStop(0,'transparent')
        fade.addColorStop(.05,'#a8ddf5')
        fade.addColorStop(.95,'#a8ddf5')
        fade.addColorStop(1,'transparent')
        ink.strokeStyle = fade
      } else ink.strokeStyle = '#a8ddf5'
      ink.stroke(contours(w,h))
      cancelAnimationFrame(frame)
      paint(performance.now())
    }
    const controller = new AbortController()
    const options = { signal: controller.signal }
    function move(event: PointerEvent) {
      if (reduced.matches) return
      const now = performance.now()
      hovering = event.pointerType !== 'touch' && event.type !== 'pointerleave'
      if (event.type === 'pointerdown') start = now
      else if (now - start < 1500) return
      const rect = canvas.getBoundingClientRect()
      x = event.clientX - rect.left
      y = event.clientY - rect.top
      if (!frame) frame = requestAnimationFrame(paint)
    }
    section.addEventListener('pointermove', move, options)
    section.addEventListener('pointerdown', move, options)
    section.addEventListener('pointerleave', move, options)
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    return () => { controller.abort(); observer.disconnect(); cancelAnimationFrame(frame) }
  }, [fadeEdges])
  return <canvas ref={ref} className="contours" aria-hidden="true" />
}

import * as T from 'three'
import { frostTree } from './frost'
import { iceMaterial } from '../ice'

function ornament(steps: boolean) {
  const group = new T.Group()
  const material = iceMaterial()
  function part(geometry: T.BufferGeometry, x: number, y: number) {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, 0)
    group.add(mesh)
    return mesh
  }
  if (steps) {
    for (const sign of [-1, 1]) {
      for (const heel of [false, true]) {
        const shape = new T.Shape()
        if (heel) {
          shape.moveTo(-.17, 0)
          shape.lineTo(.17, 0)
          shape.bezierCurveTo(.23, -.5, -.23, -.5, -.17, 0)
        } else {
          shape.moveTo(-.15, 0)
          shape.lineTo(.15, 0)
          shape.bezierCurveTo(.48, .88, -.42, 1.04, -.15, 0)
        }
        const sole = part(new T.ExtrudeGeometry(shape, {
          depth: .08, bevelThickness: .03, bevelSize: .03, bevelSegments: 4,
        }), sign * (heel ? .3 : .32), sign * .18 - (heel ? .27 : .1))
        sole.rotation.z = -sign * .16
      }
    }
  } else {
    for (const [x, y] of [[-.4,.6],[-.4,-.6],[.45,.47]]) {
      part(new T.TorusGeometry(.17,.078,12,36), x, y)
    }
    part(new T.CylinderGeometry(.072,.072,.9,16), -.4, 0)
    const curve = new T.CubicBezierCurve3(new T.Vector3(-.4,-.44,0),
      new T.Vector3(-.4,.1,0), new T.Vector3(.45,-.2,0), new T.Vector3(.45,.31,0))
    part(new T.TubeGeometry(curve,32,.075,12,false), 0, 0)
  }
  group.rotation.set(.2,-.36,-.13)
  return group
}

// The orthographic camera and tree never move. Cache the intact mesh once,
// including depth, so brushing a fine twig doesn't raycast every triangle.
function makePicker(renderer: T.WebGLRenderer, buffer: T.WebGLRenderTarget) {
  const { width: w, height: h } = buffer
  const pixels = new Uint8Array(w * h * 4)
  renderer.readRenderTargetPixels(buffer, 0, 0, w, h, pixels)

  return (u: number, v: number, target: T.Vector3) => {
    const x = Math.floor(u*w), y = Math.floor(v*h)
    // A small hit tolerance lets a pointer catch subpixel frost.
    const radius = Math.round(.0175 * w)
    let best = radius * radius
    for (let i = Math.max(0,y-radius); i <= Math.min(h-1,y+radius); i++) {
      for (let j = Math.max(0,x-radius); j <= Math.min(w-1,x+radius); j++) {
        const index = (i*w+j)*4
        const d = (x-j)**2 + (y-i)**2
        if (d < best && pixels[index+3]) {
          best = d
          target.set((j/w-.5)*1.44, i/h*1.08-.02, 2*pixels[index]/pixels[index+3]-1)
        }
      }
    }
    return best < radius * radius
  }
}

export function mountScene(root: HTMLElement) {
  const tree = root.querySelector<HTMLButtonElement>('.frost-tree')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false })
  const canvas = renderer.domElement
  const camera = new T.OrthographicCamera(-.72,.72,1.06,-.02,.1,8)
  camera.position.z = 3
  const world = new T.Scene()
  const { tree: branches, grains, uniforms, surfaceMap } = frostTree(renderer, camera, innerWidth < 800)
  world.add(branches, grains)
  renderer.compile(world, camera)
  const hitTest = makePicker(renderer, surfaceMap)
  const target = new T.Vector3()
  const abort = new AbortController()
  const options = { signal: abort.signal }
  const lens = new T.OrthographicCamera(-1,1,1,-1,.1,8)
  lens.position.z = 3
  const objects = Array.from(root.querySelectorAll<HTMLButtonElement>('.specimen')).map((el, i) => {
    const ctx = el.querySelector('canvas')!.getContext('2d')!
    const pivot = new T.Scene()
    pivot.add(ornament(i === 1))
    el.disabled = false
    el.setAttribute('aria-label', el.getAttribute('aria-label') + ', ' + el.innerText)
    const obj = { pivot, ctx, hovered: false, turn: 0, offset: 0, dirty: true }
    function leave() { obj.hovered = false; obj.offset = 0; obj.turn = 0; wake() }
    el.addEventListener('pointermove', event => {
      if (reduced.matches || event.pointerType === 'touch') return
      const box = el.getBoundingClientRect()
      obj.hovered = true
      obj.offset = ((event.clientX - box.left) / box.width - .5) * 1.4
      wake()
    }, options)
    el.addEventListener('pointerleave', leave, options)
    el.addEventListener('pointercancel', leave, options)
    el.addEventListener('click', () => { obj.turn += 1.25; wake() }, options)
    return obj
  })

  // Render small objects into the corner of the same buffer before the tree.
  function drawObjects(dt: number) {
    let moving = false
    for (const obj of objects) {
      if (obj.hovered && !reduced.matches) obj.turn += dt * .58
      const delta = obj.turn + obj.offset - obj.pivot.rotation.y
      const step = Math.atan2(Math.sin(delta), Math.cos(delta))
      if (!obj.dirty && Math.abs(step) < .001 && !obj.hovered) continue
      obj.pivot.rotation.y += step * (reduced.matches ? 1 : 1 - Math.exp(-10 * dt))
      moving ||= !reduced.matches && (obj.hovered || Math.abs(step) > .001)
      const size = obj.ctx.canvas.width
      renderer.setViewport(0, 0, size, size)
      renderer.render(obj.pivot, lens)
      obj.ctx.clearRect(0, 0, size, size)
      obj.ctx.drawImage(canvas, 0, canvas.height - size, size, size, 0, 0, size, size)
      obj.ctx.canvas.style.backgroundImage = 'none'
      obj.dirty = false
    }
    renderer.setViewport(0, 0, canvas.width, canvas.height)
    return moving
  }

  let visible = true, active = false
  let frame = 0, last = 0, timer = 0
  let resolutionLimit = 720, elapsed = 0, frames = 0, slowFrames = 0
  function wake() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function draw(now: number) {
    frame = 0
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60
    last = now
    // Drop one resolution tier only after sustained missed frames. Keep
    // the same particle homes and brush state so the motion stays continuous.
    if (active && canvas.width > 540) {
      elapsed += dt
      if (dt > .025) slowFrames++
      if (++frames === 30) {
        if (elapsed > 30 / 55 || slowFrames >= 2) {
          resolutionLimit = 540
          sizeBuffer()
        }
        elapsed = frames = slowFrames = 0
      }
    }
    const turning = drawObjects(dt)
    uniforms.center.value.lerp(target, 1 - Math.exp(-16 * dt))
    const level = uniforms.exposure
    level.value = reduced.matches ? 0 : T.MathUtils.damp(level.value, active ? 1 : 0, active ? 8 : 4, dt)
    if (!active && level.value < .002) level.value = 0
    uniforms.time.value = now / 1000
    grains.visible = level.value > 0
    renderer.render(world, camera)
    if (grains.visible || turning) wake()
    else last = 0
  }
  function sizeBuffer() {
    const width = Math.max(320, Math.min(resolutionLimit, tree.clientWidth * Math.min(1.5, devicePixelRatio)))
    renderer.setSize(width, width * .75, false)
    uniforms.density.value = Math.max(.72, width / 765)
  }
  function resize() {
    sizeBuffer()
    wake()
  }
  function release() {
    clearTimeout(timer)
    timer = 0
    active = false
    wake()
  }
  function brush(event: PointerEvent) {
    if (reduced.matches) return
    const box = tree.getBoundingClientRect()
    const hit = hitTest((event.clientX-box.left)/box.width, 1-(event.clientY-box.top)/box.height, target)
    if (hit) {
      clearTimeout(timer)
      timer = 0
      if (!active && uniforms.exposure.value < .02) uniforms.center.value.copy(target)
      active = true
      wake()
    } else if (active && !timer) {
      timer = window.setTimeout(release, 110)
    }
  }
  function preview() {
    if (reduced.matches) return
    clearTimeout(timer)
    target.set(0, .62, 0)
    uniforms.center.value.copy(target)
    active = true
    timer = window.setTimeout(release, 1600)
    wake()
  }
  function motion() { tree.disabled = reduced.matches; release() }
  tree.addEventListener('pointermove', brush, options)
  tree.addEventListener('pointerdown', brush, options)
  tree.addEventListener('pointerleave', release, options)
  tree.addEventListener('pointercancel', release, options)
  tree.addEventListener('click', event => { if (event.detail === 0 || matchMedia('(pointer: coarse)').matches) preview() }, options)
  tree.addEventListener('blur', release, options)
  window.addEventListener('blur', release, options)
  document.addEventListener('visibilitychange', release, options)
  reduced.addEventListener('change', motion, options)
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) wake()
    else release()
  })
  observer.observe(root)
  const sizeObserver = new ResizeObserver(resize)
  sizeObserver.observe(tree)
  resize()
  motion()
  tree.append(canvas)
  return () => {
    abort.abort()
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    observer.disconnect()
    sizeObserver.disconnect()
    for (const scene of [world, ...objects.map(obj => obj.pivot)]) {
      scene.traverse(node => {
        if (node instanceof T.Mesh || node instanceof T.Points) {
          node.geometry.dispose()
          node.material.dispose()
        }
      })
    }
    canvas.remove()
    surfaceMap.dispose()
    renderer.dispose()
  }
}

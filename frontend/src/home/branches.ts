import { IcosahedronGeometry, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Vector3 } from 'three'

type Point = [number, number, number]

// Seven main boughs fan out from a shared, curved trunk. Side shoots grow
// from points on those curves, so the joins survive changes to the silhouette.
export function winterTree() {
  const positions: number[] = [], frost: number[] = [], indices: number[] = []
  let seed = 137
  function random() {
    seed = Math.imul(1664525, seed) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }

  const up = new Vector3(0, 1, 0)
  const trunk = new CatmullRomCurve3([
    [0,0,0], [.003,.08,.004], [-.005,.18,.01], [.005,.27,.005],
    [-.014,.35,0], [.008,.445,-.01], [-.016,.53,0], [.015,.635,.01],
  ].map(p => new Vector3(...p)))

  // Small snow caps share the same surface and dissolve as the wood.
  const cap = new IcosahedronGeometry(1)
  const facets = cap.getAttribute('position')
  function powder(point: Vector3, size: number) {
    const first = positions.length / 3
    for (let i = 0; i < facets.count; i++) {
      positions.push(point.x + size * facets.getX(i), point.y + size * .78 * facets.getY(i),
        point.z + size * facets.getZ(i))
      indices.push(first+i)
      frost.push(1)
    }
  }

  // Keep the cross section aligned along a bent limb. Snow sits higher on
  // upward-facing surfaces and wraps farther around the fine outer twigs.
  function sweep(path: CatmullRomCurve3, radius: number, order: number) {
    const stem = order === 5
    const rings = [5, 6, 8, 10, 19, 48][order]
    const sides = [5, 5, 6, 8, 12, 36][order]
    const axis = new Vector3(0, 0, 1)
    const phase = random() * Math.PI * 2
    const first = positions.length / 3
    for (let i = 0; i <= rings; i++) {
      const t = i / rings
      const point = path.getPoint(t)
      const tangent = path.getTangent(t)
      const across = new Vector3().crossVectors(tangent, axis).normalize()
      axis.crossVectors(across, tangent).normalize()
      const width = radius * (1 - .96 * t ** 1.25)
      const drift = .65 + .35 * Math.sin(phase + t * 17) + .36 * random()
      for (let j = 0; j < sides; j++) {
        const a = j * Math.PI * 2 / sides
        const radial = across.clone().multiplyScalar(Math.cos(a)).addScaledVector(axis, Math.sin(a))
        let r = width
        let cover = radial.y + .15 * (random() - .5)
        if (stem) {
          // Uneven, twisting root flares give the foot depth from all angles.
          const twist = a + .19 * Math.sin(9*t) + .25 * t
          const roots = Math.pow(.5 + .5 * Math.cos(6*twist + Math.sin(3*a)), 2)
          r = radius * (1 - .77*t + .06*Math.sin(5*twist) + .035*Math.sin(9*twist))
          r += (.009 + .051 * roots) * Math.exp(-point.y * 27)
          cover = radial.y - .32 + .88 * Math.exp(-point.y * 95)
        } else {
          const tip = (4 - order + t) / 5
          cover += tip * .82 - .22
          const pile = Math.max(0, Math.min(1, cover * 1.7))
          r *= .92 + random() * .16
          r += pile * drift * (.0028 + tip * .003) * (1 - t ** 9)
        }
        const vertex = point.clone().addScaledVector(radial, r)
        if (stem && i === 0) vertex.y = -.002 - .17 * vertex.z
        positions.push(vertex.x, vertex.y, vertex.z)
        frost.push(cover)
        if (i === 0) continue
        const start = first + (i - 1) * sides, end = start + sides
        const k = (j + 1) % sides
        indices.push(start+j, end+j, start+k, start+k, end+j, end+k)
      }
    }
  }

  function grow(path: CatmullRomCurve3, radius: number, order: number) {
    sweep(path, radius, order)
    if (order <= 1) {
      const tip = path.getPoint(.8)
      const size = .004 + .006 * (.5 + .5 * Math.sin(320*tip.x + 77*tip.z))
      for (let i = 0; i < 3; i++) {
        const p = path.getPoint(.47 + i * .22)
        p.y += size * .5
        powder(p, size * (i === 1 ? 1 : .71))
      }
    }
    if (!order) return
    const children = [0, 2, 2, 3, 4][order]
    const phase = random() * Math.PI * 2
    const length = path.getLength()
    for (let i = 0; i < children; i++) {
      const t = .26 + .66 * (i + .45 * random()) / children
      const start = path.getPoint(t)
      const tangent = path.getTangent(t)
      const angle = phase + 2.4 * i + .35 * random()
      const side = new Vector3(Math.cos(angle), 0, Math.sin(angle))
      const direction = tangent.clone().multiplyScalar(.7).add(side)
        .addScaledVector(up, .18 + .53 * random()).normalize()
      const reach = length * (.53 + .27 * random()) * (1 - .49 * t)
      const points = [start]
      for (let k = 0; k < 4; k++) {
        direction.x += (random() - .5) * .65
        direction.z += (random() - .5) * .65
        direction.y += (random() - .38) * .56
        direction.normalize()
        points.push(points[k].clone().addScaledVector(direction, reach / 4))
      }
      grow(new CatmullRomCurve3(points), Math.max(.00125, radius * (.61 - .29 * t)), order - 1)
    }
  }

  sweep(trunk, .036, 5)
  function bough(at: number, radius: number, ...points: Point[]) {
    grow(new CatmullRomCurve3([trunk.getPoint(at), ...points.map(p => new Vector3(...p))]), radius, 4)
  }
  bough(.46, .016, [-.064,.374,.02], [-.14,.387,.044], [-.235,.44,.04], [-.37,.489,.07])
  bough(.51, .017, [.064,.406,-.02], [.132,.425,-.06], [.198,.501,-.11], [.352,.558,-.09])
  bough(.60, .015, [-.054,.483,-.04], [-.151,.532,-.12], [-.21,.623,-.14], [-.302,.666,-.14])
  bough(.68, .016, [.088,.528,.066], [.149,.619,.095], [.216,.648,.13], [.276,.735,.14])
  bough(.77, .013, [-.06,.582,.06], [-.084,.668,.098], [-.164,.722,.14], [-.192,.82,.14])
  bough(.88, .012, [.055,.653,-.06], [.062,.75,-.11], [.14,.815,-.16], [.18,.88,-.17])
  bough(1, .009, [-.007,.717,.027], [.018,.783,.01], [-.048,.876,0], [-.035,.935,-.04])

  cap.dispose()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('frost', new Float32BufferAttribute(frost, 1))
  geometry.setIndex(indices)
  geometry.computeBoundingBox()
  const size = 1 / geometry.boundingBox!.max.y
  geometry.scale(1.11 * size, size, size)
  geometry.computeVertexNormals()
  return geometry
}

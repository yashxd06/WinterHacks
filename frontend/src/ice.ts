import * as T from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Trace one fork from the valley between arms. Bevel one continuous outline
// so the joins stay smooth when the flake is turned edge-on.
export function snowflake() {
  const fork = [
    [-.036,.222], [-.036,.607], [-.317,.784], [-.279,.845],
    [-.036,.692], [-.036,.95], [.036,.95], [.036,.692],
    [.279,.845], [.317,.784], [.036,.607], [.036,.222],
  ]
  const points = Array.from({ length: 6 }, (_, i) =>
    fork.map(([x, y]) => new T.Vector2(x, y).rotateAround(new T.Vector2(), -i * Math.PI / 3))
  ).flat()
  const shape = new T.Shape()
  const radius = .021
  const start = points[0].clone().lerp(points.at(-1)!, radius / points[0].distanceTo(points.at(-1)!))
  shape.moveTo(start.x, start.y)
  points.forEach((point, i) => {
    const prev = points.at(i - 1)!
    const next = points[(i + 1) % points.length]
    const a = point.clone().lerp(prev, radius / point.distanceTo(prev))
    const b = point.clone().lerp(next, radius / point.distanceTo(next))
    if (i) shape.lineTo(a.x, a.y)
    shape.quadraticCurveTo(point.x, point.y, b.x, b.y)
  })
  shape.closePath()
  // Match the logo's open hexagon. Extruding the hole with the outline
  // gives the inner wall the same depth and bevel as the six arms.
  const opening = new T.Path()
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3
    const x = .173 * Math.sin(angle), y = -.173 * Math.cos(angle)
    if (i === 0) opening.moveTo(x, y)
    else opening.lineTo(x, y)
  }
  opening.closePath()
  shape.holes.push(opening)
  const outline = new T.ExtrudeGeometry(shape, {
    depth: .067, bevelSize: .021, bevelThickness: .024, bevelSegments: 6, curveSegments: 5,
  })
  outline.center()
  outline.deleteAttribute('normal')
  outline.deleteAttribute('uv')
  const geometry = mergeVertices(outline)
  outline.dispose()
  geometry.computeVertexNormals()
  return geometry
}

// A studio reflection in view space keeps the ice light without loading an
// environment map or rendering a second scene for glass transmission.
export function iceMaterial() {
  return new T.ShaderMaterial({
    vertexShader: `
      varying vec3 n;
      varying vec3 p;
      void main() {
        n = normalMatrix * normal;
        vec4 view = modelViewMatrix * vec4(position, 1.);
        p = view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 p;
      void main() {
        vec3 normal = normalize(n);
        vec3 r = reflect(vec3(0.,0.,-1.), normal);
        float light = dot(normal, normalize(vec3(-.4,.85,.6)));
        float rim = 1. - max(normal.z,0.);
        float band = p.y - .42*p.x + .35*r.x;
        float glow = .5 + .5 * sin(6.*band + .85);
        vec3 color = mix(vec3(.10,.32,.61), vec3(.63,.86,.99),
          clamp(.46 + light*.38 + glow*.23 + p.y*.16,0.,1.));
        color += vec3(.18,.12,.09) * smoothstep(.66,1.,glow);
        color *= 1. - .38 * smoothstep(.08,.48,rim);
        color += vec3(.62,.73,.84) * pow(rim,3.);
        float edge = abs(dot(r, normalize(vec3(.5,1.,-.18))));
        color += vec3(.50,.64,.72) * smoothstep(.85,1.,edge);
        color += vec3(.6,.78,.9) * smoothstep(.94,1.,abs(r.x));
        gl_FragColor = vec4(color,1.);
      }`,
  })
}

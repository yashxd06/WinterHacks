import * as T from 'three'
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js'
import { winterTree } from './branches'

// Both passes use the same undisturbed surface position. Tiny irregularities
// break up the edge as the brush reaches the next cluster of twigs.
const brush = `
  uniform vec3 center;
  uniform float exposure;
  float erosion(vec3 home) {
    vec3 d = (home - center) * vec3(1.,1.,.42);
    float fleck = sin(home.x * 124.) * sin(home.y * 103.) + .5 * cos(home.z * 160.);
    return exposure * .39 - length(d) - .018 + .012 * fleck;
  }
`

export function frostTree(renderer: T.WebGLRenderer, camera: T.OrthographicCamera, compact: boolean) {
  const uniforms = {
    center: { value: new T.Vector3() }, exposure: { value: 0 },
    time: { value: 0 }, density: { value: 1 },
  }
  const solid = new T.Mesh(winterTree(), new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
      attribute float frost;
      varying float cover;
      varying vec3 home, surfaceNormal;
      void main() {
        home = position;
        cover = frost;
        surfaceNormal = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying float cover;
      varying vec3 home, surfaceNormal;
      float noise(vec2 p) {
        vec2 cell = floor(p), t = fract(p);
        t = t*t*(3.-2.*t);
        vec4 corners = dot(cell,vec2(117.,49.)) + vec4(0.,117.,49.,166.);
        vec4 n = fract(sin(corners)*43758.5453);
        return mix(mix(n.x,n.y,t.x),mix(n.z,n.w,t.x),t.y);
      }
      void main() {
        vec3 n = normalize(surfaceNormal);
        vec2 p = home.xy + home.z * vec2(.37,.2);
        float grain = noise(p*vec2(108.,31.));
        float ridges = noise(p*vec2(285.,69.) + 3.*grain);
        float detail = noise(p*530.);
        float key = dot(n,normalize(vec3(-.86,.54,.44)));
        float rim = pow(1. - abs(n.z), 3.);
        float wood = .27 + .43*key + .26*rim + .24*grain + .22*ridges + .14*detail - .28;
        wood *= .63 + .37*smoothstep(0.,.09,home.y);
        float snow = smoothstep(.01,.32,cover + .32*(detail-.5) + .24*(grain-.5));
        snow *= .86 + .12*key + .09*detail;
        gl_FragColor = vec4(home.z * .5 + .5, clamp(wood,0.,1.), clamp(snow,0.,1.), 1.);
      }`,
  }))

  const count = compact ? 8000 : 16000
  const samples = new T.BufferGeometry()
  const homes = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const seeds = new Float32Array(count)
  const surface = new MeshSurfaceSampler(solid).build()
  const point = new T.Vector3(), normal = new T.Vector3()
  for (let i = 0; i < count; i++) {
    surface.sample(point, normal)
    point.toArray(homes, 3*i)
    normal.toArray(normals, 3*i)
    seeds[i] = Math.random()
  }
  samples.setAttribute('position', new T.BufferAttribute(homes, 3))
  samples.setAttribute('normal', new T.BufferAttribute(normals, 3))
  samples.setAttribute('seed', new T.BufferAttribute(seeds, 1))
  const grains = new T.Points(samples, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      ${brush}
      uniform float time, density;
      attribute float seed;
      varying float alpha;
      varying float tint;
      void main() {
        float spread = erosion(position);
        if (spread <= -.015) {
          gl_Position = vec4(2.,2.,2.,1.);
          gl_PointSize = 1.;
          return;
        }
        float amount = smoothstep(-.012,.23,spread) * exposure;
        alpha = smoothstep(-.015,.007,spread) * (.48 + seed * .52) * exposure;
        float reach = seed < .65 ? .041 : seed < .91 ? .145 : .34;
        float phase = seed * 741. + time * .74;
        vec3 wind = vec3(.78 + .58 * cos(phase + 11.*position.y),
                         .48 + sin(phase * 1.44 + position.x*8.), sin(phase));
        vec3 offset = wind * reach + normal * (.025 + .03*sin(phase));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + offset * amount, 1.);
        gl_PointSize = density * (1.6 + 2.65 * fract(seed * 32.));
        tint = fract(seed * 7.);
      }`,
    fragmentShader: `
      varying float alpha;
      varying float tint;
      void main() {
        float falloff = 1. - smoothstep(.18,.5,length(gl_PointCoord - .5));
        gl_FragColor = vec4(mix(vec3(.56,.81,1.),vec3(1.,.99,.93),tint), alpha * falloff);
      }`,
  }))
  // The model and camera are fixed. Cache surface Z, bark lighting, snow and
  // coverage in one pass. Only the brush and free grains move each frame.
  const size = compact ? 800 : 1080
  const surfaceMap = new T.WebGLRenderTarget(size, size * .75, { samples: 4 })
  renderer.setRenderTarget(surfaceMap)
  renderer.render(solid, camera)
  renderer.setRenderTarget(null)
  solid.geometry.dispose()
  solid.material.dispose()

  const tree = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: {
      ...uniforms, surfaceMap: { value: surfaceMap.texture },
      clip: { value: new T.Vector2(camera.near, camera.far) },
    },
    vertexShader: `
      varying vec2 texel;
      void main() {
        texel = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      ${brush}
      varying vec2 texel;
      uniform sampler2D surfaceMap;
      uniform vec2 clip;
      void main() {
        vec4 pixel = texture2D(surfaceMap, texel);
        if (pixel.a < .01) discard;
        vec3 data = pixel.rgb / pixel.a;
        vec3 home = vec3((texel.x - .5)*1.44, texel.y*1.08 - .02, data.r*2. - 1.);
        float coverage = pixel.a * (1. - smoothstep(-.006,.012,erosion(home)));
        if (coverage < .01) discard;
        vec3 wood = mix(vec3(.105,.061,.048), vec3(.67,.435,.265), data.g);
        vec3 ice = mix(vec3(.65,.79,.94), vec3(1.), data.g);
        vec3 color = mix(wood, ice, data.b);
        gl_FragColor = vec4(color * coverage, coverage);
        gl_FragDepth = (cameraPosition.z - home.z - clip.x) / (clip.y - clip.x);
      }`,
  }))
  return { uniforms, tree, grains, surfaceMap }
}

import * as THREE from 'three'

/*
  Weather. `weather.rain` runs 0..1 and every rain effect reads it:
  streaks falling with the wind, splashes on the street, the sill and on her,
  ripples in the puddles, a wetter road. It never rains inside the room.
*/

export const weather = {
  rain: 0, // current, smoothed
  target: 0, // where it is heading
  next: 14, // seconds of clock when the weather next changes
}

const WALL_Z = 0.32

/** clear for a while, then rain for a while; the first shower comes early so it is seen */
export function stepWeather(t: number, dt: number) {
  if (t > weather.next) {
    weather.target = weather.target > 0.5 ? 0 : 1
    weather.next = t + (weather.target ? 40 + Math.random() * 35 : 35 + Math.random() * 45)
  }
  const k = 1 - Math.exp(-dt / 5)
  weather.rain += (weather.target - weather.rain) * k
}

/** shared rain amount for every shader that reacts to the weather */
export const rainU = { value: 0 }

export function buildRain(scene: THREE.Scene, time: { value: number }, mobile: boolean) {
  const uRain = rainU

  /* falling streaks: one line per drop, recycled through a tall box outside the house */
  const N = mobile ? 2600 : 5200
  const pos = new Float32Array(N * 2 * 3)
  const seed = new Float32Array(N * 2)
  const end = new Float32Array(N * 2)
  for (let i = 0; i < N; i++) {
    const x = (Math.random() * 2 - 1) * 14
    const z = WALL_Z - 0.06 - Math.random() * 30
    const s = Math.random()
    for (let e = 0; e < 2; e++) {
      pos.set([x, 0, z], (i * 2 + e) * 3)
      seed[i * 2 + e] = s
      end[i * 2 + e] = e
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1))
  const streaks = new THREE.LineSegments(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: { uTime: time, uRain },
      vertexShader: /* glsl */ `
        attribute float aSeed; attribute float aEnd; uniform float uTime; uniform float uRain; varying float vA;
        void main(){
          float H = 12.0;
          float speed = 9.0 + aSeed * 3.0;
          float y = H - mod(uTime * speed + aSeed * 97.0, H);
          vec3 vel = normalize(vec3(-0.22, -1.0, 0.06));        // wind from the right
          vec3 p = position + vec3(-(H - y) * 0.22, y, (H - y) * 0.06);
          p += vel * aEnd * (0.35 + aSeed * 0.25);               // streak length
          // only part of the drops fall in a light shower
          vA = step(aSeed, uRain) * (0.18 + 0.22 * aEnd);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA *= smoothstep(60.0, 8.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main(){ gl_FragColor = vec4(vec3(0.75, 0.82, 0.95) * vA, vA); }`,
    }),
  )
  streaks.frustumCulled = false
  streaks.renderOrder = 6
  scene.add(streaks)

  /* splashes: each point is a little drop that jumps from a surface and falls back,
     re-placed at a new random spot every cycle */
  type Patch = { n: number; c: THREE.Vector3; size: THREE.Vector3; up: number }
  const patches: Patch[] = [
    { n: mobile ? 900 : 1800, c: new THREE.Vector3(-1.5, 0.01, -14), size: new THREE.Vector3(13, 0, 14), up: 1 }, // street and grass
    { n: mobile ? 160 : 260, c: new THREE.Vector3(0, 0.915, 0.36), size: new THREE.Vector3(0.85, 0, 0.12), up: 0.7 }, // outer sill
  ]
  const total = patches.reduce((a, p) => a + p.n, 0)
  const sp = new Float32Array(total * 3)
  const ss = new Float32Array(total * 3) // size xyz of its patch
  const sd = new Float32Array(total * 2) // seed, upness
  let k = 0
  for (const p of patches)
    for (let i = 0; i < p.n; i++, k++) {
      sp.set(p.c.toArray(), k * 3)
      ss.set(p.size.toArray(), k * 3)
      sd.set([Math.random(), p.up], k * 2)
    }
  const sg = new THREE.BufferGeometry()
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3))
  sg.setAttribute('aSize', new THREE.BufferAttribute(ss, 3))
  sg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 2))
  const splashes = new THREE.Points(
    sg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: time, uRain, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: /* glsl */ `
        attribute vec3 aSize; attribute vec2 aSeed; uniform float uTime; uniform float uRain; uniform float uPx;
        varying float vA;
        float h(float n){ return fract(sin(n * 127.1) * 43758.5453); }
        void main(){
          float rate = 2.6 + aSeed.x * 1.4;
          float cyc = uTime * rate + aSeed.x * 31.0;
          float id = floor(cyc);
          float u = fract(cyc);
          // new spot each cycle inside the patch
          vec3 j = vec3(h(id + aSeed.x * 13.1) * 2.0 - 1.0, 0.0, h(id * 1.7 + aSeed.x * 7.3) * 2.0 - 1.0);
          vec3 p = position + j * aSize;
          // a drop hops out sideways and falls back
          float ang = h(id * 3.1 + aSeed.x) * 6.2831;
          float r = u * (0.03 + 0.03 * aSeed.y);
          p += vec3(cos(ang) * r, sin(u * 3.14159) * (0.035 + 0.04 * aSeed.y), sin(ang) * r);
          vA = (1.0 - u) * step(h(id * 5.3 + aSeed.x * 3.0), uRain * 0.9);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(uPx * 22.0 / -mv.z, 1.0, 6.0);
          vA *= smoothstep(40.0, 3.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.1, d) * vA;
          gl_FragColor = vec4(vec3(0.82, 0.88, 0.98), a * 0.85);
        }`,
    }),
  )
  splashes.frustumCulled = false
  splashes.renderOrder = 6
  scene.add(splashes)

  return { uRain }
}

/** puddle ripples and extra wetness on a ground material */
export function rippleGround(mat: THREE.MeshStandardMaterial, time: { value: number }, uRain: { value: number }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time
    sh.uniforms.uRain = uRain
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uTime; uniform float uRain;\nfloat rh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }')
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.45 + 0.04, uRain);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // expanding rings: one drop per cell, restarting at a random time
          vec2 g = vWp.xz * 2.2;
          vec2 grad = vec2(0.0);
          for (int i = -1; i <= 1; i++) for (int k = -1; k <= 1; k++) {
            vec2 cell = floor(g) + vec2(float(i), float(k));
            float s = rh(cell);
            vec2 c = cell + vec2(rh(cell + 3.1), rh(cell + 7.7));
            float ph = fract(uTime * (0.9 + s * 0.6) + s * 9.0);
            vec2 d = g - c;
            float r = length(d);
            float ring = sin((r - ph * 0.9) * 40.0) * smoothstep(0.12, 0.0, abs(r - ph * 0.9)) * (1.0 - ph);
            grad += normalize(d + 1e-4) * ring;
          }
          vec3 nWorld = vec3(grad.x, 0.0, grad.y) * 0.5 * uRain;
          normal = normalize(normal + (viewMatrix * vec4(nWorld, 0.0)).xyz);
        }`,
      )
  }
  mat.customProgramCacheKey = () => 'ripple-ground'
}

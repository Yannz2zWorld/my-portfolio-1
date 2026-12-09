import * as THREE from 'three'
import { FAR_LAYER } from './reflect'

/*
  Wind from the right. A steady breeze with gusts every so often: in a gust her hair streams
  out like in anime, curtains billow, pines lean, rain slants harder, leaves fly past the window
  and a few thin wind lines streak across.
  `windS.value`: 0.35 in a breeze, up to ~1.5 at the peak of a gust.
*/

export const windS = { value: 0.35 }
/** where the wind blows (world, horizontal unit vector): it wanders, and each gust can swing it round */
export const windDir = { value: new THREE.Vector3(-1, 0, 0.3).normalize() }
const head = { ang: Math.atan2(0.3, -1), target: Math.atan2(0.3, -1), drift: 0 }
/** the steady part of the wind, set by the weather mode (0.35 is a breeze, ~1 is a storm) */
export const windBase = { value: 0.35 }
const g = { next: 6, start: -1, dur: 3, peak: 1.2 }

const forceGust = typeof location !== 'undefined' && new URLSearchParams(location.search).has('gust')

export function stepWind(t: number) {
  if (forceGust) { windS.value = 1.4; return }
  if (t > g.next) {
    g.start = t
    g.dur = 2.6 + Math.random() * 1.8
    g.peak = 1.0 + Math.random() * 0.55
    const stormy = windBase.value > 0.7
    if (stormy) g.peak += 0.35
    g.next = t + g.dur + (stormy ? 2 + Math.random() * 4 : 7 + Math.random() * 9)
    // a gust comes from somewhere new: mostly a swing of up to ~110 degrees, now and then a full turn
    head.target = head.ang + (Math.random() < 0.15 ? Math.PI * (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.3) : (Math.random() * 2 - 1) * 1.9)
  }
  // the heading eases toward its target and never sits perfectly still
  head.ang += (head.target - head.ang) * 0.012
  const wobble = 0.35 * Math.sin(t * 0.21) + 0.18 * Math.sin(t * 0.57 + 1.7)
  windDir.value.set(Math.cos(head.ang + wobble), 0, Math.sin(head.ang + wobble))
  let gust = 0
  if (g.start >= 0) {
    const k = (t - g.start) / g.dur
    // rises quickly, lingers, dies away slowly
    if (k >= 0 && k <= 1) gust = Math.pow(Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5), 2) * (1 - Math.pow(Math.max(0, k - 0.45) / 0.55, 1.5))
  }
  const breeze = windBase.value + (0.08 + 0.15 * Math.max(0, windBase.value - 0.35)) * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1.1)
  windS.value = breeze + gust * g.peak
}

/** trees and bushes lean with the wind; works on instanced foliage, in world space */
export function swayFoliage(mat: THREE.Material, time: { value: number }) {
  const prev = mat.onBeforeCompile.bind(mat)
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r)
    sh.uniforms.uTime = time
    sh.uniforms.uWindS = windS
    sh.uniforms.uWindDir = windDir
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWindS; uniform vec3 uWindDir;')
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          vec3 root = instanceMatrix[3].xyz;
        #else
          vec3 root = vec3(0.0);
        #endif
        mvPosition = modelMatrix * mvPosition;
        {
          float hgt = clamp((mvPosition.y - root.y) / 12.0, 0.0, 1.0);
          float ph = dot(root.xz, vec2(0.37, 0.71));
          float sway = (0.35 + 0.65 * uWindS) * (0.55 + 0.45 * sin(uTime * 1.3 + ph)) + 0.12 * sin(uTime * 3.1 + ph * 2.0 + mvPosition.y);
          mvPosition.xz += uWindDir.xz * hgt * hgt * sway * 0.56;
        }
        mvPosition = viewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      )
  }
  const key = mat.customProgramCacheKey.bind(mat)
  mat.customProgramCacheKey = () => key() + '|sway'
}

/** leaves blowing past and anime wind lines in gusts */
export function buildWindFx(scene: THREE.Scene, time: { value: number }, mobile: boolean) {
  /* leaves: small tumbling quads crossing from right to left */
  const N = mobile ? 70 : 140
  const quad = new THREE.PlaneGeometry(1, 1)
  const ig = new THREE.InstancedBufferGeometry()
  ig.index = quad.index
  ig.setAttribute('position', quad.getAttribute('position'))
  ig.setAttribute('uv', quad.getAttribute('uv'))
  const a = new Float32Array(N * 4)
  for (let i = 0; i < N; i++) a.set([Math.random(), 0.4 + Math.random() * 3.6, -0.6 - Math.random() * 14, Math.random()], i * 4)
  ig.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(a, 4))
  ig.instanceCount = N
  const leaves = new THREE.Mesh(
    ig,
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: { uTime: time, uWindS: windS },
      vertexShader: /* glsl */ `
        attribute vec4 aLeaf; uniform float uTime; uniform float uWindS; varying vec2 vUv; varying float vA; varying float vShade;
        mat3 rot(vec3 a){ vec3 s = sin(a), c = cos(a);
          return mat3(c.y*c.z, c.y*s.z, -s.y, s.x*s.y*c.z - c.x*s.z, s.x*s.y*s.z + c.x*c.z, s.x*c.y, c.x*s.y*c.z + s.x*s.z, c.x*s.y*s.z - s.x*c.z, c.x*c.y); }
        void main(){
          vUv = uv;
          float span = 24.0;
          // each leaf drifts across, faster in gusts; restarts on the right
          float speed = 1.6 + aLeaf.w * 1.4;
          float x = 12.0 - mod(uTime * speed * (0.5 + uWindS) + aLeaf.x * span, span);
          vec3 p = vec3(x, aLeaf.y + sin(uTime * 1.7 + aLeaf.w * 20.0) * 0.35 - (12.0 - x) * 0.03, aLeaf.z + sin(uTime * 0.9 + aLeaf.x * 9.0) * 0.4);
          p.y = max(p.y, 0.05);
          vec3 r = vec3(uTime * (2.0 + aLeaf.w * 3.0), uTime * (1.3 + aLeaf.x * 2.0), aLeaf.w * 6.0);
          vec3 local = rot(r) * vec3(position.xy * vec2(0.05, 0.08), 0.0);
          // fewer leaves in a calm breeze
          vA = step(aLeaf.w, 0.25 + 0.6 * clamp(uWindS, 0.0, 1.0));
          vShade = 0.6 + 0.4 * abs((rot(r) * vec3(0.0, 0.0, 1.0)).y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p + local, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying float vA; varying float vShade;
        void main(){
          vec2 q = (vUv - 0.5) * vec2(2.0, 2.0);
          float leaf = 1.0 - smoothstep(0.85, 1.0, length(q * vec2(1.0, 0.8)) + abs(q.x) * 0.3);
          if (leaf * vA < 0.5) discard;
          vec3 c = mix(vec3(0.16, 0.22, 0.12), vec3(0.32, 0.26, 0.14), step(0.5, fract(vUv.x * 3.1 + vUv.y))) * vShade;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  )
  leaves.frustumCulled = false
  leaves.layers.set(FAR_LAYER)
  scene.add(leaves)

  /* wind lines: a few long thin strokes that sweep across in a gust, as drawn in anime */
  const lines: THREE.Mesh[] = []
  const lm = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uWindS: windS, uSeed: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime; uniform float uWindS; uniform float uSeed; varying vec2 vUv; varying float vA;
      void main(){
        vUv = uv;
        float cyc = 3.2;
        float t = mod(uTime + uSeed * 7.3, cyc) / cyc;
        vec3 p = position;
        // the stroke slides right to left and bends a little as it goes
        p.x += mix(7.0, -7.0, t);
        p.y += sin(p.x * 0.6 + uSeed * 4.0) * 0.18 + sin(p.x * 1.7 + uTime * 2.0) * 0.04;
        p.z += cos(p.x * 0.4 + uSeed) * 0.3;
        vA = smoothstep(0.65, 1.15, uWindS) * sin(t * 3.14159);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vA;
      void main(){
        float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float along = smoothstep(0.0, 0.35, vUv.x) * (1.0 - smoothstep(0.6, 1.0, vUv.x));
        float a = pow(clamp(across, 0.0, 1.0), 2.0) * along * vA * 0.22;
        gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * a, a);
      }`,
  })
  for (let i = 0; i < (mobile ? 5 : 8); i++) {
    const len = 2.5 + Math.random() * 2.5
    const geo = new THREE.PlaneGeometry(len, 0.012 + Math.random() * 0.01, 48, 1)
    const m = lm.clone()
    m.uniforms.uTime = time
    m.uniforms.uWindS = windS
    m.uniforms.uSeed = { value: Math.random() * 10 }
    const l = new THREE.Mesh(geo, m)
    l.position.set(0, 0.8 + Math.random() * 1.9, -0.8 - Math.random() * 4)
    l.frustumCulled = false
    l.renderOrder = 7
    l.layers.set(FAR_LAYER)
    lines.push(l)
    scene.add(l)
  }
}

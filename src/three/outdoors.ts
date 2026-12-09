import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { rainU, rippleGround } from './rain'
import { swayFoliage } from './wind'
import { FAR_LAYER, FOREST_LAYER } from './reflect'
import { MOON_DIR, skyU, lampU } from './atmos'

/*
  Night outside the window: a quiet housing street at the edge of a pine forest.
  Moon behind-right, a few lit windows, one street lamp, fireflies low over the grass.
*/

const rand = (() => {
  let s = 7
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
})()
const r = (a: number, b: number) => a + rand() * (b - a)

/** shared with the stage: when the opening starts, and how heavy the device can go */
export const intro = { start: -1 }
export const isMobile = typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 600)

export { MOON_DIR }

export function buildNight(scene: THREE.Scene, time: { value: number }) {
  scene.fog = new THREE.FogExp2('#0b1119', 0.03)

  /* sky: deep blue to ink, stars, moon with halo, thin moving clouds */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: time, uMoon: { value: MOON_DIR }, ...skyU },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: /* glsl */ `
        varying vec3 vDir; uniform float uTime; uniform vec3 uMoon;
        uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uSunCol; uniform float uSunDisc; uniform float uSunGlow;
        uniform float uStars; uniform float uMoonA; uniform float uCloud; uniform vec3 uCloudCol; uniform float uFlash;
        float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
        void main(){
          float y = vDir.y;
          // gradient: horizon colour low, zenith colour high; under the horizon a darker band
          vec3 c = mix(uHor, uTop, pow(smoothstep(-0.02, 0.75, y), 0.7));
          c *= mix(0.55, 1.0, smoothstep(-0.25, 0.0, y));
          float m = dot(vDir, uSun);
          float sm = max(m, 0.0);
          // light scattered around the sun, warmest along the horizon
          float horizon = 1.0 - smoothstep(0.0, 0.35, abs(y));
          c += uSunCol * (pow(sm, 6.0) * 0.35 + pow(sm, 40.0) * 0.6 + horizon * pow(sm, 2.0) * 0.25) * uSunGlow;
          // sun: a disc hot enough to bloom, a tight corona round it
          float disc = smoothstep(0.99955, 0.99975, m);
          c += uSunCol * (disc * 22.0 + pow(sm, 900.0) * 3.0) * uSunDisc;
          // stars: two sizes, twinkling, only above the trees
          vec3 q = vDir * 420.;
          vec3 id = floor(q);
          float st = h(id);
          float tw = 0.55 + 0.45 * sin(uTime * (1.5 + st * 3.) + st * 40.);
          float star = step(0.9962, st) * (1.0 - smoothstep(0.0, mix(0.32, 0.55, step(0.9992, st)), length(fract(q) - 0.5))) * tw;
          vec3 q2 = vDir * 160.; float st2 = h(floor(q2) + 3.1);
          star += step(0.9988, st2) * (1.0 - smoothstep(0.0, 0.42, length(fract(q2) - 0.5))) * 1.6;
          vec3 starCol = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.88, 0.75), h(id + 9.0));
          c += starCol * star * smoothstep(0.03, 0.25, y) * uStars;
          // a faint milky band across the stars
          float band = exp(-pow(dot(vDir, normalize(vec3(0.6, 0.25, 0.75))) * 6.0, 2.0)) * fbm(vDir.xz * 9.0);
          c += vec3(0.16, 0.17, 0.24) * band * uStars * smoothstep(0.05, 0.4, y) * 0.35;
          // moon: larger disc with seas on it, a soft halo
          float mm = dot(vDir, uMoon);
          c += (vec3(0.55,0.65,0.85) * pow(max(mm,0.), 60.) * 0.45 + vec3(0.6,0.7,0.9) * pow(max(mm,0.), 6.) * 0.08) * uMoonA;
          float mdisc = smoothstep(0.99905, 0.9992, mm);
          float seas = fbm(vDir.xy * 520.) * 0.28 + fbm(vDir.xy * 1500.) * 0.08;
          c = mix(c, (vec3(1.5, 1.5, 1.42) - seas * 1.4) * 1.1, mdisc * uMoonA);
          // clouds sliding with the wind, lit from the sun side
          if (y > 0.) {
            vec2 uv = vDir.xz / (y + 0.15);
            uv.x += uTime * 0.01;
            float f = fbm(uv * 1.1);
            float cl = smoothstep(0.78 - 0.5 * uCloud, 0.98 - 0.25 * uCloud, f);
            vec3 cc = uCloudCol * (0.75 + 0.45 * f) + uSunCol * pow(sm, 4.0) * 0.6 * uSunGlow;
            cc += vec3(0.25,0.28,0.32) * pow(max(mm,0.), 8.) * uMoonA;
            c = mix(c, cc, cl * smoothstep(0.0, 0.12, y) * min(1.0, 0.5 + uCloud));
          }
          // lightning lights the whole cloud deck
          c += vec3(0.55, 0.6, 0.75) * uFlash * (0.6 + 0.8 * smoothstep(0.0, 0.5, y));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
  scene.add(sky)

  loadWorld(scene, time)
  return sky

  /* fireflies: few, slow, low */
  const N = 40
  const pos = new Float32Array(N * 3)
  const seed = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    pos.set([r(-6, 6), r(0.3, 2.2), -r(2, 12)], i * 3)
    seed[i] = r(0, 100)
  }
  const fg = new THREE.BufferGeometry()
  fg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  fg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  const flies: THREE.Points = new THREE.Points(
    fg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: time, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uTime; uniform float uPx; varying float vA;
        void main(){
          vec3 p = position;
          float t = uTime * 0.25 + aSeed;
          p += vec3(sin(t * 1.3) * 0.6 - uTime * 0.0, sin(t * 1.7 + 2.) * 0.25, cos(t * 1.1) * 0.5);
          vA = smoothstep(0.2, 1.0, sin(uTime * (0.8 + fract(aSeed) * 0.9) + aSeed * 7.));
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_PointSize = 9. * uPx / -mv.z * 3.;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = (1.0 - smoothstep(0.0, 0.5, d));
          gl_FragColor = vec4(vec3(0.95, 0.88, 0.55) * a * vA, a * vA);
        }`,
    }),
  )
  flies.layers.set(FAR_LAYER)
  scene.add(flies)
}

function glowTex() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.25, 'rgba(255,255,255,0.35)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/* ---------------------------------------------------------------- the street, from Blender */

async function fetchGlb(url: string) {
  const res = await fetch(url)
  return res.arrayBuffer()
}

/** solid things the camera may not pass through: house boxes and upright posts (tree trunks, lamps) */
export const colliders = { boxes: [] as THREE.Box3[], posts: [] as { x: number; z: number; r: number; h: number }[] }

/** resolves once the trees, houses and street are in the scene (or failed to load) */
export let worldReady: Promise<void> = Promise.resolve()
function loadWorld(scene: THREE.Scene, time: { value: number }) {
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  worldReady = fetchGlb('./world.glb')
    .then((buf) => loader.parseAsync(buf, './'))
    .then((gltf) => placeWorld(scene, gltf.scene, time))
    .catch((e) => console.error(e))
}

type Asset = { meshes: { geo: THREE.BufferGeometry; mat: THREE.Material; local: THREE.Matrix4 }[] }

function placeWorld(scene: THREE.Scene, root: THREE.Object3D, time: { value: number }) {
  const q = new URLSearchParams(location.search)
  if (q.has('notrees')) return
  root.updateMatrixWorld(true)
  const assets: Record<string, Asset> = {}
  for (const node of root.children) {
    const a: Asset = { meshes: [] }
    node.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      a.meshes.push({ geo: m.geometry, mat: m.material as THREE.Material, local: m.matrixWorld.clone() })
    })
    assets[node.name] = a
  }

  // materials: tune for night
  const seen = new Set<THREE.Material>()
  for (const a of Object.values(assets))
    for (const { mat } of a.meshes) {
      if (seen.has(mat)) continue
      seen.add(mat)
      const m = mat as THREE.MeshStandardMaterial
      if (m.name === 'Leaves') { m.alphaTest = 0.4; m.alphaToCoverage = !isMobile; m.side = THREE.DoubleSide }
      if (m.name === 'Needles') {
        m.alphaTest = 0.4; m.alphaToCoverage = !isMobile; m.transparent = false; m.side = THREE.DoubleSide
        m.color.setRGB(1.6, 1.8, 1.65)
        m.emissive.set('#0b1712'); m.emissiveMap = m.map; m.emissiveIntensity = 0.9
      }
      if (m.name.startsWith('WinLit')) { m.emissiveIntensity = 3.6; m.toneMapped = false }
      if (m.name === 'LampGlass') { m.emissive.set('#ffc27a'); m.emissiveIntensity = 9; m.toneMapped = false }
      if (m.name === 'Grass' || m.name === 'Gravel') {
        for (const t of [m.map, m.normalMap]) if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8 }
      }
    }

  // the inner cone only fills the crown with shade; it must never catch light itself
  const core = new THREE.MeshBasicMaterial({ color: '#040706', fog: true })
  swayFoliage(core, time)
  for (const a of Object.values(assets)) for (const mm of a.meshes) if (mm.mat.name === 'Needles' || mm.mat.name === 'Leaves') { if (!(mm.mat as any).__sway) { swayFoliage(mm.mat, time); (mm.mat as any).__sway = 1 } }
  for (const a of Object.values(assets)) for (const mm of a.meshes) if (mm.mat.name === 'NeedleCore') mm.mat = core

  const put = (name: string, list: THREE.Matrix4[], shadow = true) => {
    const a = assets[name]
    if (!a || !list.length) return
    // remember what is solid
    if (name.startsWith('House')) {
      for (const M of list) {
        const bb = new THREE.Box3()
        for (const { geo, local } of a.meshes) { geo.computeBoundingBox(); bb.union(geo.boundingBox!.clone().applyMatrix4(M.clone().multiply(local))) }
        colliders.boxes.push(bb)
      }
    } else if (name.startsWith('Pine') && name !== 'Pine_Far') {
      for (const M of list) { const p = new THREE.Vector3().setFromMatrixPosition(M); const sc = new THREE.Vector3().setFromMatrixScale(M).x; colliders.posts.push({ x: p.x, z: p.z, r: 0.45 * sc, h: 14 * sc }) }
    } else if (name === 'Lamp') {
      for (const M of list) { const p = new THREE.Vector3().setFromMatrixPosition(M); colliders.posts.push({ x: p.x, z: p.z, r: 0.14, h: 4.2 }) }
    }
    for (const { geo, mat, local } of a.meshes) {
      // bushes are full enough on their own; their dark core only shows as a hard shape
      if (name.startsWith('Bush') && mat.name === 'NeedleCore') continue
      if (name.startsWith('Bush') && (mat as THREE.Material).type === 'MeshBasicMaterial') continue
      const im = new THREE.InstancedMesh(geo, mat, list.length)
      list.forEach((M, i) => im.setMatrixAt(i, M.clone().multiply(local)))
      im.castShadow = shadow
      im.receiveShadow = true
      im.computeBoundingSphere()
      if (name === 'Pine_Far') im.layers.set(FOREST_LAYER)
      scene.add(im)
    }
  }
  const at = (x: number, z: number, rot = 0, s = 1) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(s, s, s))

  // ground: one big grass tile with its texture repeated, and a gravel path
  const grass = assets.GroundTile.meshes[0]
  const gm = (grass.mat as THREE.MeshStandardMaterial)
  gm.map!.repeat.set(70, 70); gm.normalMap?.repeat.set(70, 70)
  gm.color.setRGB(0.75, 0.8, 0.75)
  const g = new THREE.Mesh(grass.geo, gm)
  g.applyMatrix4(grass.local)
  g.scale.multiplyScalar(110)
  g.position.set(0, -0.02, -60)
  g.receiveShadow = true
  scene.add(g)
  // the street: wet asphalt, puddles mirror the lamps and windows
  const tl = new THREE.TextureLoader()
  const tex = (f: string, srgb: boolean) => {
    const t = tl.load(f)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(2, 19.6)
    t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 80),
    new THREE.MeshStandardMaterial({
      map: tex('./asphalt.jpg', true),
      roughnessMap: tex('./asphalt_rough.jpg', false),
      normalMap: tex('./asphalt_n.jpg', false),
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 1,
      metalness: 0,
      envMapIntensity: 1.4,
    }),
  )
  rippleGround(road.material as THREE.MeshStandardMaterial, time, rainU)
  road.rotation.x = -Math.PI / 2
  road.rotation.z = -0.1 // runs along roadX: the lamps, the clearing in the trees and the reflections all follow it
  // the street stops at the front yard: it never runs under the house
  road.position.set(-1.6 + 5.8 * 0.1, 0.005, -41.8)
  road.receiveShadow = true
  scene.add(road)
  // curbs
  const curbMat = new THREE.MeshStandardMaterial({ color: '#55585c', roughness: 0.5, envMapIntensity: 0.8 })
  for (const sd of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 80), curbMat)
    c.rotation.y = -0.1
    c.position.set(-1.02 + sd * 2.6 * Math.cos(0.1), 0.07, -41.8 + sd * 2.6 * Math.sin(0.1))
    c.receiveShadow = true
    scene.add(c)
  }
  // a curb across the end of the street
  {
    const c = new THREE.Mesh(new THREE.BoxGeometry(5.42, 0.14, 0.22), curbMat)
    c.rotation.y = -0.1
    c.position.set(-1.02 - 39.9 * Math.sin(0.1), 0.07, -41.8 + 39.9 * Math.cos(0.1))
    c.receiveShadow = true
    scene.add(c)
  }
  // grass is damp too
  gm.roughness = 0.75
  gm.envMapIntensity = 0.5
  rippleGround(gm, time, rainU)

  // houses along the street, fronts turned toward the window
  put('House_A', [at(-11.5, -15, 0.32), at(-9.6, -36, 0.12)]) // set back from the street, never on it
  put('House_B', [at(9.5, -19, -0.42), at(21, -31, -0.3)])
  put('Fence', [at(-14.1, -10.6, 0.32), at(-12.1, -10.0, 0.32), at(-10.2, -9.4, 0.32), at(7.6, -14.2, -0.42), at(9.4, -15.0, -0.42), at(11.3, -15.8, -0.42)])

  // street lamps down the road: real lights, dusty light cones, halos; one of them is failing
  const roadX = (z: number) => -1.6 + (z + 36) * -0.1
  const lamps = [
    { z: -8, side: -1, flick: false },
    { z: -19, side: 1, flick: true },
    { z: -31, side: -1, flick: false },
    { z: -44, side: 1, flick: false },
    { z: -58, side: -1, flick: false },
  ]
  put('Lamp', lamps.map((l) => at(roadX(l.z) + l.side * 3.0, l.z, l.side * 0.2)))
  const coneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uI: { value: 1 } },
    vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vH;
      void main(){ vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - w.xyz); vH = uv.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; uniform float uI; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vH;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float edge = pow(clamp(abs(dot(normalize(vN), vV)), 0.0, 1.0), 1.6);              // thick in the middle, gone at the rim
        float fall = pow(clamp(vH, 0.0, 1.0), 1.4);                            // bright at the lantern, fades to the ground
        float dust = 0.65 + 0.35 * n3(vP * 3. + vec3(uTime * 0.15, -uTime * 0.08, 0.));
        float a = max(edge * fall * dust * 0.3 * uI, 0.0);
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.42) * a, a);
      }`,
  })
  const glow = glowTex()
  lamps.forEach((l, i) => {
    const x = roadX(l.z) + l.side * 3.0
    const pos = new THREE.Vector3(x, 3.72, l.z)
    // only the two nearest lamps are real lights: phones have a hard limit on lights per shader
    const light = new THREE.PointLight('#ffb06a', 22, 13, 1.7)
    light.position.copy(pos)
    if (i < 2) scene.add(light)
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffb866', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6, fog: false }))
    halo.scale.set(2.2, 2.2, 1)
    halo.position.copy(pos)
    scene.add(halo)
    const cg = new THREE.CylinderGeometry(0.12, 2.1, 3.7, 28, 1, true)
    cg.translate(0, -3.7 / 2, 0)
    const m = coneMat.clone()
    m.uniforms.uTime = time
    const cone = new THREE.Mesh(cg, m)
    cone.position.copy(pos)
    cone.renderOrder = 4
    scene.add(cone)
    // every lamp stays dark until the opening, then stutters on, nearest first;
    // one of them is failing and keeps stuttering afterwards
    halo.onBeforeRender = () => {
      const t = time.value
      let on = 0
      if (intro.start >= 0) {
        const k = (t - intro.start - 0.9 - i * 0.32) / 0.45
        on = k <= 0 ? 0 : k >= 1 ? 1 : (Math.sin(k * 40 + i) > -0.2 ? k : 0.05)
      }
      let st = 1
      if (l.flick) {
        const burst = Math.sin(t * 0.43) > 0.72 ? 1 : 0
        st = burst ? (Math.sin(t * 37) * Math.sin(t * 23.3) > 0.1 ? 1 : 0.08) : 0.92 + 0.08 * Math.sin(t * 9.1)
      }
      const v = on * st * lampU.value
      light.intensity = 22 * v
      halo.material.opacity = 0.6 * v
      m.uniforms.uI.value = v
    }
  })

  // ground mist: thin layers drifting with the wind, lit a little by whatever is near
  const mistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: 'varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; varying vec3 vW; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.02; a*=.5; } return s; }
      void main(){
        vec2 p = vW.xz * 0.12 + vec2(uTime * 0.035, uTime * 0.01);
        float m = smoothstep(0.42, 0.85, fbm(p) * 0.7 + fbm(p * 2.3 - uTime * 0.02) * 0.4);
        float edge = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x)) * smoothstep(0.0, 0.2, vUv.y) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
        float nearCam = smoothstep(3.0, 9.0, length(vW.xz - cameraPosition.xz));
        gl_FragColor = vec4(vec3(0.36, 0.41, 0.48), m * edge * nearCam * 0.16);
      }`,
  })
  for (const [y, sc] of [[0.18, 1], [0.45, 1.15]]) {
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), mistMat)
    mist.rotation.x = -Math.PI / 2
    mist.position.set(sc * 2, y, -38)
    mist.renderOrder = 3
    mist.layers.set(FAR_LAYER)
    scene.add(mist)
  }

  // bushes: along the house fronts, by the fences, and a few by the street
  const bushes: THREE.Matrix4[] = []
  for (const [x, z, sc] of [[-11.5, -11.2, 1], [-6.4, -12.4, 0.9], [-12.8, -15.6, 1.2], [7.2, -15.2, 1], [12.4, -17.1, 1.1], [6.4, -20.5, 0.8],
    [-8.4, -6.6, 0.8], [2.4, -9.5, 0.9], [-5.8, -28.5, 1.2], [4.8, -26, 1], [17, -27.5, 1.1], [-5.4, -31.5, 0.9], [5.2, -6.2, 0.7], [-8.6, -4.6, 0.75]])
    bushes.push(at(x, z, r(0, 6.28), sc * r(0.85, 1.15)))
  put('Bush_A', bushes.filter((_, i) => i % 2 === 0))
  put('Bush_B', bushes.filter((_, i) => i % 2 === 1))

  // pines: detailed near the clearing, light versions deep in the forest
  const near: Record<string, THREE.Matrix4[]> = { Pine_A: [], Pine_B: [], Pine_C: [] }
  const far: THREE.Matrix4[] = []
  const kinds = ['Pine_A', 'Pine_B', 'Pine_C'] as const
  const clear = (x: number, z: number) => {
    const path = Math.abs(x + 1.6 + (z + 30) * 0.1) < 2.6
    const houses = [[-11.5, -15], [-9.6, -36], [9.5, -19], [21, -31]].some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 8.5)
    const view = (Math.abs(x) < 7.5 + (-z) * 0.2 && z > -30) || (Math.abs(x) < 11 && z > -9) // keep the view from the window and the house front open
    return path || houses || view
  }
  let tries = 0
  while (tries++ < 2600) {
    const x = r(-45, 45)
    const z = -r(5, 95)
    if (clear(x, z)) continue
    const s = r(0.8, 1.25)
    const M = at(x, z, r(0, 6.28), s)
    if (z > -42 && Math.abs(x) < 34) {
      if (near.Pine_A.length + near.Pine_B.length + near.Pine_C.length > (isMobile ? 40 : 70)) continue
      near[kinds[Math.floor(rand() * 3)]].push(M)
    } else {
      if (far.length > (isMobile ? 130 : 240)) continue
      far.push(M)
    }
  }
  // a few close ones that frame the window
  near.Pine_B.push(at(-12.5, -9, 0.5, 0.95), at(13, -10.5, 2.1, 0.95))
  near.Pine_C.push(at(-14.5, -13, 1.2, 1.05), at(11.5, -14.5, 0.7, 0.9))
  for (const k of kinds) put(k, near[k])
  put('Pine_Far', far, false)
}

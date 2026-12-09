import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { buildNight, intro, isMobile, worldReady, colliders } from './outdoors'
import { buildInterior } from './interior'
import { buildHomeExterior } from './house'
import { buildWindFx, stepWind, windS, windBase, windDir } from './wind'
import { atmos, setMood, stepAtmos, snapAtmos, flashBegan, auto, startMood, autoStep, type Mood } from './atmos'
import { buildSnow, snowify } from './snow'
import { Outfit } from './outfit'
import { Marks } from './emote'
import { LOOKS, lookFor, ITEMS, SETS, type Item, type Look } from './wardrobe'
import { buildStreetReflection, FAR_LAYER, FOREST_LAYER } from './reflect'
const ROOM_LAYER = 3
import { buildRain, rainGlass, rainU, stepWeather, weather, wetSill, wetU } from './rain'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

export type CamMode = 'window' | 'orbit' | 'free'
type Gesture = 'tap' | 'slide' | 'lift' | 'cheek' | 'blow' | 'rub' | 'catch' | 'fan' | 'shade' | 'stretch' | 'yawn' | 'tuck' | 'startle' | 'ribbon' | 'tired' | 'pout' | 'fidget'
/** little scenes she plays in any weather: fixing her ribbon, a tired sigh, a sulk, getting flustered */
const MOOD_GESTURES: [Gesture, number, number][] = [['ribbon', 0, 3.6], ['tired', -1, 4.2], ['pout', -1, 3.8], ['fidget', 2, 4.0]]
/** what she tends to do in each kind of weather; arm 2 = both hands */
const SEASON_GESTURES: Record<string, [Gesture, number, number][]> = {
  snow: [['blow', 2, 3.4], ['catch', 0, 4.2], ['rub', 2, 3.0]],
  rain: [['catch', 0, 4.0]],
  storm: [],
  sunrise: [['stretch', 2, 4.2], ['yawn', 0, 3.0]],
  day: [['fan', 0, 4.2], ['shade', 0, 4.0]],
  sunset: [['tuck', 0, 2.8]],
  night: [],
}
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'

/*
  The room. We stand inside, facing an open window. She waits on the other side,
  hands on the sill, in the wind. Everything here is built in code except her model.
  Axes: +X = viewer's right, +Y = up, +Z = toward the viewer.
*/

const WIND = new THREE.Vector3(-1, 0, 0.3).normalize() // from the right, blowing left and a little inward
const SILL_Y = 0.9
const WALL_Z = 0.32 // outer face of the wall
const WALL_D = 0.26
const WIN_W = 0.78 // half width of the opening
const WIN_TOP = 2.28

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const damp = (cur: number, target: number, lambda: number, dt: number) => THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt))
const smooth = (t: number) => t * t * (3 - 2 * t)

/** second-order spring: f = natural frequency (Hz), z = damping ratio (<1 overshoots a little) */
class Spring {
  x: number
  v = 0
  constructor(x = 0) { this.x = x }
  step(target: number, dt: number, f: number, z: number) {
    const w = 2 * Math.PI * f
    // two half steps keep it stable at low frame rates
    for (let i = 0; i < 2; i++) {
      const h = dt / 2
      const a = w * w * (target - this.x) - 2 * z * w * this.v
      this.v += a * h
      this.x += this.v * h
    }
    return this.x
  }
}

export interface RoomOptions {
  onProgress?: (p: number) => void
  onReady?: () => void
  /** the GPU gave up (common on weak phones); the page shows a still instead */
  onLost?: () => void
}

type Bones = Record<string, THREE.Bone>

interface Arm {
  side: 1 | -1
  upper: THREE.Bone
  fore: THREE.Bone
  hand: THREE.Bone
  tip: THREE.Object3D
  a: number
  b: number
  rest: THREE.Vector3 // wrist target at rest, world
  cur: THREE.Vector3
}

export class RoomStage {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.05, 400)
  private clock = new THREE.Clock()
  private composer!: EffectComposer
  private bloom!: UnrealBloomPass
  private grade!: ShaderPass
  private controls!: OrbitControls
  mode: CamMode = 'window'
  private lastCamZ = 3
  private interior?: { group: THREE.Group; update: () => void }
  private clockTick = 0
  private moonLight!: THREE.DirectionalLight
  private hemi!: THREE.HemisphereLight
  private keyLamp!: THREE.SpotLight
  private rays!: ShaderPass
  private pmrem!: THREE.PMREMGenerator
  private envScene = new THREE.Scene()
  private envGlow!: THREE.MeshBasicMaterial
  private envAt = [0.05]
  private snowReady = false
  private outfit?: Outfit
  private marks!: Marks
  private hatU = { uHatC: { value: new THREE.Vector3() }, uHatUp: { value: new THREE.Vector3(0, 1, 0) }, uHatR: { value: new THREE.Vector2(0.13, 0.12) }, uHatK: { value: 0 }, uHatA0: { value: 0 }, uHatFwd: { value: new THREE.Vector3(0, 0, 1) }, uScarfC: { value: new THREE.Vector3() }, uScarfR: { value: new THREE.Vector2(0.15, 0.13) }, uScarfK: { value: 0 }, uSkullC: { value: new THREE.Vector3() }, uSkullR: { value: new THREE.Vector3(0.1, 0.1, 0.1) } }
  private hairMesh?: THREE.Object3D
  private hairMeshes: THREE.SkinnedMesh[] = []
  private refl?: ReturnType<typeof buildStreetReflection>
  private tmpH = new THREE.Vector3(); private tmpQ = new THREE.Quaternion(); private tmpA = new THREE.Vector3(); private tmpB = new THREE.Vector3(); private tmpC = new THREE.Vector3(); private tmpM = new THREE.Matrix4()
  costume?: THREE.SkinnedMesh
  private snowAt = -9
  private wasRaining = false
  private move = new THREE.Vector3()
  private lastInteract = -99
  private keys = new Set<string>()
  private onKey = (e: KeyboardEvent) => {
    if (this.mode !== 'free') return
    const k = e.key.toLowerCase()
    if (!['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) return
    if (e.type === 'keydown') this.keys.add(k)
    else this.keys.delete(k)
    e.preventDefault()
  }

  /** on-screen movement for free mode on touch screens */
  /** weather, time of day and season together */
  setMood(m: Mood) {
    const t = this.time.value
    setMood(m, t)
    if (m === 'rain' || m === 'storm') { weather.target = 1; weather.next = 1e9 }
    else if (m === 'night') { weather.target = 0; weather.next = t + 25 }
    else { weather.target = 0; weather.next = 1e9 }
    this.envAt = [t + 0.8, t + 4.5] // reflections of the sky: rebuilt twice while it changes, not every frame
    // she reacts to the change: a look up at the sky, a blink
    this.st.headXT = -0.28; this.st.headYT = 0.1; this.st.glanceEnd = t + 2.2; this.st.nextGlance = t + 6
    this.st.nextBlink = t + 0.3
    this.st.nextGesture = Math.max(this.st.nextGesture, t + 2.6)
    this.st.cute = null
    if (this.lookAuto && this.outfit) this.applyLook(lookFor(m, this.outfit.look.id))
  }
  get mood() { return atmos.mood }

  /** Compile every shader variant and upload every texture now, while the loader is showing, so no
      first rain, first snow, first hat or first glasses ever makes the page hitch. */
  private async prewarm() {
    try {
      await Promise.race([worldReady, new Promise((r) => setTimeout(r, 8000))])
      snowify(this.scene); this.snowReady = true
      // one of each kind of accessory, tiny and out of sight, only so their programs exist
      const kinds = new Map<string, number>()
      for (const l of LOOKS) for (const k of [l.head, l.neck, l.face, l.ears ? 'ears' : '']) if (k && !kinds.has(k)) kinds.set(k, l.id)
      const sets = this.outfit ? [...new Set(kinds.values())].map((id) => this.outfit!.preview(LOOKS[id])) : []
      if (this.refl) this.refl.mirror.visible = true
      this.marks.prewarm(true)
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
        for (const mm of Array.isArray(m) ? m : m ? [m] : []) for (const v of Object.values(mm)) {
          const tx = v as THREE.Texture
          if (!tx?.isTexture) continue
          // sharp at grazing angles: full anisotropic filtering on desktop, a moderate amount on phones
          if (!(tx as THREE.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture && tx.generateMipmaps !== false) tx.anisotropy = Math.max(tx.anisotropy, isMobile ? 4 : this.renderer.capabilities.getMaxAnisotropy())
          this.renderer.initTexture(tx)
        }
      })
      await this.renderer.compileAsync(this.scene, this.camera)
      // one real frame with everything on, to settle the render targets
      this.renderer.shadowMap.needsUpdate = true
      this.composer.render()
      for (const s of sets) s.dispose()
      this.marks.prewarm(false)
      // the catalogue's own lighting: build its shaders now too, with a few varied sets on the form
      if (this.outfit) {
        this.ensureThumbScene()
        const shows = [LOOKS.length - 1, LOOKS.length - 8, LOOKS.length - 16, 5, 11].map((id) => this.outfit!.showcase(LOOKS[Math.max(0, id)], this.thumbScene!, { head: true, top: true, skirt: true }))
        this.thumbCam.position.set(0, 1.2, 2); this.thumbCam.lookAt(0, 1.1, 0); this.thumbCam.updateMatrixWorld()
        await this.renderer.compileAsync(this.thumbScene!, this.thumbCam)
        for (const sh of shows) { sh.set.dispose(); sh.form.removeFromParent() }
      }
    } catch (e) { console.warn(e) }
  }

  /** keep the free and orbit cameras out of solid things: never under the ground, never inside a
      neighbour's house, a tree trunk or a lamp post, and in or out of her room only through the window */
  private camPrev = new THREE.Vector3(0, 1.34, 2.5)
  private collideCamera(cp: THREE.Vector3) {
    const M = 0.22
    const before = cp.clone()
    // ground (and the room floor)
    cp.y = Math.max(cp.y, 0.25)
    if (this.closet) { this.camPrev.copy(cp); return } // dressing her: the house is hidden, only the ground counts
    // her house: the room is inside; walls are solid except the open window
    const inBox = (p: THREE.Vector3) => p.x > -4.75 && p.x < 4.75 && p.z > WALL_Z - 0.05 && p.z < 6.75 && p.y < 5.2
    const inRoom = (p: THREE.Vector3) => p.x > -3.35 && p.x < 3.35 && p.z > WALL_Z + WALL_D + 0.08 && p.z < 6.4 && p.y < 2.5
    const wasIn = inBox(this.camPrev), nowIn = inBox(cp)
    if (wasIn && inRoom(this.camPrev)) {
      // inside the room: stay within its walls, unless heading out through the window
      const viaWindow = Math.abs(cp.x) < WIN_W - 0.06 && cp.y > SILL_Y + 0.06 && cp.y < WIN_TOP - 0.06
      if (!viaWindow || cp.z > WALL_Z + WALL_D) {
        cp.x = THREE.MathUtils.clamp(cp.x, -3.35, 3.35)
        cp.y = THREE.MathUtils.clamp(cp.y, 0.25, 2.5)
        cp.z = THREE.MathUtils.clamp(cp.z, viaWindow ? cp.z : WALL_Z + WALL_D + 0.08, 6.4)
      }
    } else if (!wasIn && nowIn) {
      const viaWindow = Math.abs(cp.x) < WIN_W - 0.06 && cp.y > SILL_Y + 0.06 && cp.y < WIN_TOP - 0.06 && this.camPrev.z < WALL_Z
      if (!viaWindow) cp.copy(this.camPrev)
    }
    // neighbours' houses
    for (const b of colliders.boxes) {
      if (cp.x > b.min.x - M && cp.x < b.max.x + M && cp.z > b.min.z - M && cp.z < b.max.z + M && cp.y < b.max.y + M) {
        // push out the short way
        const dx = Math.min(cp.x - (b.min.x - M), b.max.x + M - cp.x), dz = Math.min(cp.z - (b.min.z - M), b.max.z + M - cp.z), dy = b.max.y + M - cp.y
        if (dy < dx && dy < dz) cp.y = b.max.y + M
        else if (dx < dz) cp.x = cp.x - (b.min.x - M) < b.max.x + M - cp.x ? b.min.x - M : b.max.x + M
        else cp.z = cp.z - (b.min.z - M) < b.max.z + M - cp.z ? b.min.z - M : b.max.z + M
      }
    }
    // trunks and posts
    for (const p of colliders.posts) {
      if (cp.y > p.h) continue
      const dx = cp.x - p.x, dz = cp.z - p.z, d = Math.hypot(dx, dz), r = p.r + M
      if (d < r) { const k = r / Math.max(d, 1e-4); cp.x = p.x + dx * k; cp.z = p.z + dz * k }
    }
    // keep orbiting smooth: move the target with any push in free mode
    if (this.mode === 'free') this.controls.target.add(cp.clone().sub(before))
    this.camPrev.copy(cp)
  }

  /* ---------------------------------------------------------------- avatar editor */

  private closet = false
  private closetHidden: THREE.Object3D[] = []
  private closetPrev: CamMode = 'window'
  private closetSide: 'bottom' | 'right' = 'bottom'
  private customN = 0
  /** open or close the avatar editor: the camera comes round in front of her and she can be turned
      with a drag; the picture is shifted so she stays clear of the panel */
  setCloset(on: boolean, side: 'bottom' | 'right' = 'bottom') {
    if (on === this.closet) return
    this.closet = on
    this.closetSide = side
    if (on) {
      this.closetPrev = this.mode
      this.setMode('orbit')
      const c = this.controls
      c.autoRotate = false
      // all the way round her, from high above to down low
      c.minPolarAngle = 0.08
      c.maxPolarAngle = Math.PI * 0.62
      c.rotateSpeed = 0.9
      c.enableDamping = true
      // two fingers (or right-drag) slide the view to look closely at a piece; pinch or scroll to zoom
      c.enablePan = true
      c.screenSpacePanning = true
      c.panSpeed = 0.8
      c.minDistance = 0.3
      // her house is taken away while she is dressed, so the camera can circle her freely
      this.closetHidden = []
      const hb = new THREE.Box3(new THREE.Vector3(-6.5, -0.6, -0.4), new THREE.Vector3(6.5, 7.5, 8.5)), ob = new THREE.Box3()
      for (const o of this.scene.children) {
        if (o === this.character || o === this.marks.root || !o.visible || (o as THREE.Light).isLight) continue
        ob.setFromObject(o)
        if (ob.isEmpty() || ob.getSize(new THREE.Vector3()).length() > 20) continue
        if (hb.containsBox(ob)) { o.visible = false; this.closetHidden.push(o) }
      }
      c.target.set(0, side === 'bottom' ? 1.26 : 1.2, 0.06)
      c.minDistance = 0.55; c.maxDistance = 3.2
      if (side === 'bottom') this.camera.position.set(0.48, 1.42, 2.15)
      else this.camera.position.set(0.4, 1.3, 1.65)
      c.update()
    } else {
      this.camera.clearViewOffset()
      for (const o of this.closetHidden) o.visible = true
      this.closetHidden = []
      this.controls.enableDamping = false
      this.camPrev.set(0, 1.34, 2.5)
      this.setMode(this.closetPrev)
    }
    this.resize()
  }
  /** put on one catalogue item (or a whole set) */
  wearItem(it: Item) {
    if (!this.outfit) return
    this.lookAuto = false
    if (it.cat === 'set') { const id = +it.key.slice(4); if (LOOKS[id]) this.applyLook(LOOKS[id]); return }
    const base = this.outfit.look
    this.applyLook({ ...base, ...it.patch, id: 1000 + ++this.customN, name: 'Gaya sendiri' })
  }
  get currentLook() { return this.outfit?.look ?? LOOKS[0] }

  /* catalogue pictures: each item rendered in 3D on a dress form, one per frame, while the editor is open */
  private thumbScene?: THREE.Scene
  private thumbCam = new THREE.PerspectiveCamera(26, 1, 0.01, 10)
  private thumbRT?: THREE.WebGLRenderTarget
  private thumbQ: { it: Item; res: (url: string) => void }[] = []
  private thumbCache = new Map<string, Promise<string>>()
  thumb(it: Item): Promise<string> {
    const hit = this.thumbCache.get(it.key)
    if (hit) return hit
    const p = new Promise<string>((res) => this.thumbQ.push({ it, res }))
    this.thumbCache.set(it.key, p)
    return p
  }
  private ensureThumbScene() {
    if (this.thumbScene) return
    const sc = new THREE.Scene()
    sc.add(new THREE.HemisphereLight('#ffffff', '#8a8e99', 1.6))
    const d = new THREE.DirectionalLight('#ffffff', 2.4); d.position.set(1.2, 2, 2.4); sc.add(d)
    const r = new THREE.DirectionalLight('#cfe0ff', 1.2); r.position.set(-2, 1, -1.5); sc.add(r)
    sc.environment = this.scene.environment
    this.thumbScene = sc
    const S = isMobile ? 160 : 224
    this.thumbRT = new THREE.WebGLRenderTarget(S, S, { samples: isMobile ? 0 : 4 })
  }
  private thumbBusy = false
  private renderThumb() {
    if (this.thumbBusy) return
    const job = this.thumbQ.shift()
    if (!job || !this.outfit) return
    this.thumbBusy = true
    const px = this.drawThumb(job.it)
    const S = this.thumbRT!.width
    this.renderer.readRenderTargetPixelsAsync(this.thumbRT!, 0, 0, S, S, px).then(() => this.finishThumb(job, px, S)).catch(() => { this.thumbBusy = false; job.res('') })
  }

  /** every catalogue item in tab order, baked into sheets */
  bakeAll(perRow = 8) {
    const order = ['head', 'top', 'skirt', 'neck', 'face', 'ears', 'back']
    return this.bakeThumbs([...SETS, ...order.flatMap((c) => ITEMS.filter((i) => i.cat === c))], perRow)
  }
  /** for the build: every catalogue picture, read back at once into sprite sheets (see scripts/thumbs.py) */
  bakeThumbs(items: Item[], perRow = 8) {
    const S = this.thumbRT?.width ?? (this.ensureThumbScene(), this.thumbRT!.width)
    const sheets: string[] = []
    const index: Record<string, [number, number, number]> = {}
    const per = perRow * perRow
    for (let sh = 0; sh * per < items.length; sh++) {
      const cv = document.createElement('canvas'); cv.width = cv.height = S * perRow
      const g = cv.getContext('2d')!
      items.slice(sh * per, (sh + 1) * per).forEach((it, i) => {
        const px = this.drawThumb(it)
        this.renderer.readRenderTargetPixels(this.thumbRT!, 0, 0, S, S, px)
        const img = this.toImage(px, S, g)
        const c = i % perRow, r = Math.floor(i / perRow)
        g.putImageData(img, c * S, r * S)
        index[it.key] = [sh, c, r]
      })
      sheets.push(cv.toDataURL('image/png'))
    }
    return { sheets, index, size: S, perRow }
  }

  /** render one catalogue item on the dress form into the picture target; returns the buffer to read into */
  private drawThumb(it: Item) {
    this.ensureThumbScene()
    const sc = this.thumbScene!
    sc.environment = this.scene.environment
    // the look to show: the item alone on the form (a set shows everything); always from the same base,
    // so a picture never depends on what she happens to be wearing
    const cur = LOOKS[0]
    const blank: Partial<Look> = { head: 'none', neck: 'none', face: 'none', ears: false, back: 'none' }
    const look: Look = it.cat === 'set' ? LOOKS[+it.key.slice(4)] : { ...cur, ...blank, ...it.patch }
    const parts = { head: it.cat !== 'top' && it.cat !== 'skirt', top: it.cat === 'top' || it.cat === 'set', skirt: it.cat === 'skirt' || it.cat === 'set' }
    const { set, form, fit } = this.outfit!.showcase(look, sc, parts)
    // under a hat the wig is pressed down as her hair is, so the hat sits on it properly
    if (set.fit) form.traverse((o) => { if (o.userData.wig) o.scale.set(Math.min(o.scale.x, set.fit!.rh * 0.93), Math.min(o.scale.y, set.fit!.rv * 0.93), Math.min(o.scale.z, set.fit!.rh * 0.93)) })
    // frame it
    const box = new THREE.Box3()
    if (it.cat === 'top' || it.cat === 'skirt' || it.cat === 'set') box.setFromObject(form)
    else {
      box.setFromObject(set.group)
      if (box.isEmpty() || it.cat === 'face' || it.cat === 'ears') box.setFromCenterAndSize(fit.shellC.clone().add(new THREE.Vector3(0, -0.02, 0.02)), new THREE.Vector3(0.26, 0.26, 0.26))
      // head pieces: always the whole head in frame, so small clips and big hats look in proportion
      if (it.cat === 'head') box.union(new THREE.Box3().setFromCenterAndSize(fit.shellC.clone().add(new THREE.Vector3(0, -0.03, 0)), new THREE.Vector3(0.3, 0.3, 0.3)))
      if (it.cat === 'neck') box.union(new THREE.Box3().setFromCenterAndSize(fit.collarC, new THREE.Vector3(0.24, 0.12, 0.24)))
    }
    const c = box.getCenter(new THREE.Vector3())
    const r = box.getSize(new THREE.Vector3()).length() * 0.5
    const dir = it.cat === 'back' ? new THREE.Vector3(0.6, 0.25, -1).normalize() : new THREE.Vector3(0.42, 0.18, 1).normalize()
    this.thumbCam.position.copy(c).addScaledVector(dir, r / Math.sin(THREE.MathUtils.degToRad(13)) * 1.02)
    this.thumbCam.lookAt(c)
    this.thumbCam.updateMatrixWorld()
    const rd = this.renderer
    const prevT = rd.getRenderTarget(), prevC = rd.getClearColor(new THREE.Color()), prevA = rd.getClearAlpha()
    rd.setRenderTarget(this.thumbRT!)
    rd.setClearColor(0x000000, 0); rd.clear()
    rd.render(sc, this.thumbCam)
    const S = this.thumbRT!.width
    rd.setRenderTarget(prevT); rd.setClearColor(prevC, prevA)
    set.dispose(); form.removeFromParent()
    form.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mt = m.material as THREE.MeshToonMaterial; mt.map?.dispose(); mt.dispose() } })
    return new Uint8Array(S * S * 4)
  }
  private finishThumb(job: { res: (url: string) => void }, px: Uint8Array, S: number) {
    const cv = document.createElement('canvas'); cv.width = cv.height = S
    const g = cv.getContext('2d')!
    g.putImageData(this.toImage(px, S, g), 0, 0)
    cv.toBlob((b) => { this.thumbBusy = false; job.res(b ? URL.createObjectURL(b) : '') }, 'image/png')
  }
  /** linear light to screen colour, flipped right way up */
  private toImage(px: Uint8Array, S: number, g: CanvasRenderingContext2D) {
    const img = g.createImageData(S, S)
    const lut = new Uint8ClampedArray(256)
    for (let i = 0; i < 256; i++) { const l = i / 255; const t = 1 - Math.exp(-l * 1.25); lut[i] = Math.round(Math.pow(t, 1 / 2.2) * 255) }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const si = ((S - 1 - y) * S + x) * 4, di = (y * S + x) * 4
      img.data[di] = lut[px[si]]; img.data[di + 1] = lut[px[si + 1]]; img.data[di + 2] = lut[px[si + 2]]; img.data[di + 3] = px[si + 3]
    }
    return img
  }

  /** wardrobe: wear look `id`, or null to let the weather choose */
  setLook(id: number | null) {
    if (id === null) { this.lookAuto = true; if (this.outfit) this.applyLook(lookFor(atmos.mood, this.outfit.look.id)); return }
    this.lookAuto = false
    if (LOOKS[id]) this.applyLook(LOOKS[id])
  }
  get lookId() { return this.outfit?.look.id ?? -1 }
  get lookIsAuto() { return this.lookAuto }
  onLook?: (id: number) => void
  private applyLook(l: Look) {
    this.outfit?.wear(l)
    const u = this.lookU
    u.uTopCol.value.set(l.top); u.uTopAcc.value.set(l.topAcc); u.uTopPat.value = l.topPat
    u.uSkirtCol.value.set(l.skirt); u.uSkirtAcc.value.set(l.skirtAcc); u.uSkirtPat.value = l.skirtPat
    this.onLook?.(l.id)
  }
  snapMood() { snapAtmos(); this.envAt = [this.time.value] }

  setMove(x: number, y: number, z: number) {
    this.move.set(x, y, z)
  }

  /** window: the scripted view from the room. orbit: circle her, see her back. free: go anywhere. */
  setMode(m: CamMode) {
    this.mode = m
    const c = this.controls
    c.enabled = m !== 'window'
    this.keys.clear()
    c.autoRotate = m === 'orbit'
    c.autoRotateSpeed = -1.1
    if (m === 'orbit') {
      c.target.set(0, 1.12, 0)
      c.enablePan = false
      c.minDistance = 0.45
      c.maxDistance = 6
      c.minPolarAngle = 0.15
      c.maxPolarAngle = 1.75
      c.rotateSpeed = 0.7
    } else if (m === 'free') {
      c.target.set(0, 1.12, 0)
      c.enablePan = true
      c.screenSpacePanning = true
      c.minDistance = 0.2
      c.maxDistance = 60
      c.minPolarAngle = 0.02
      c.maxPolarAngle = Math.PI - 0.02
      c.rotateSpeed = 0.7
      c.panSpeed = 1
    }
    c.update()
  }
  private raf = 0
  private running = false
  private disposed = false
  private time = { value: 0 }
  private windU = { value: new THREE.Vector3() }
  private rootInv = new THREE.Quaternion()
  /** the look: her top and skirt colours and patterns, read by the clothing shaders */
  private lookU = {
    uTopCol: { value: new THREE.Color('#f4ece6') }, uTopAcc: { value: new THREE.Color('#c9566a') }, uTopPat: { value: 0 },
    uSkirtCol: { value: new THREE.Color('#2a2a2f') }, uSkirtAcc: { value: new THREE.Color('#9a9aa2') }, uSkirtPat: { value: 0 },
  }
  private lookAuto = true
  private pointer = new THREE.Vector2()
  private pointerS = new THREE.Vector2()
  private dolly = 0
  private character = new THREE.Group()
  private bones: Bones = {}
  private rest = new Map<THREE.Bone, THREE.Quaternion>()
  private arms: Arm[] = []
  private face?: THREE.Mesh
  private blinkIdx = -1
  private curtains: THREE.Mesh[] = []
  // behaviour state
  private st = {
    sway: 0, swayT: 0, lean: 0.12, leanT: 0.12, twist: 0, twistT: 0,
    headY: 0, headYT: 0, headX: 0, headXT: 0, tilt: 0, tiltT: 0,
    nextShift: 2, nextGlance: 4, glanceEnd: 0,
    nextBlink: 1.5, blink: -1, doubleBlink: false,
    gesture: null as null | { kind: Gesture; arm: number; t: number; dur: number },
    lastPuff: 0, prevCyc: 0,
    nextGesture: 3.5,
    nextSigh: 9, sighT0: -1,
    cute: null as null | { kind: 'happy' | 'hum' | 'shy' | 'peek'; t: number; dur: number; side: number },
    nextCute: 7,
  }
  private sp = { sway: new Spring(), lean: new Spring(0.12), twist: new Spring(), tilt: new Spring(), headY: new Spring(), headX: new Spring() }
  private armSp: { x: Spring; y: Spring; z: Spring }[] = []
  private headLag = new THREE.Vector2()
  private cuteSp = { hipZ: new Spring(), hipY: new Spring(), lean: new Spring(), headZ: new Spring(), headY: new Spring(), headX: new Spring(), shoulder: new Spring() }
  private hipsRest?: THREE.Vector3
  private greeted = false
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(private canvas: HTMLCanvasElement, private opts: RoomOptions = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    const coarse = window.matchMedia('(pointer: coarse)').matches
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.75 : 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.stop()
      this.opts.onLost?.()
    })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.0
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false // refreshed by the frame loop (every frame on desktop, every other on phones)

    this.scene.background = new THREE.Color('#05070c')
    const sky = buildNight(this.scene, this.time)
    // the sky becomes the reflection source for wet and glossy surfaces; rebuilt when the sky changes
    {
      this.pmrem = new THREE.PMREMGenerator(this.renderer)
      this.envScene.add(sky.clone())
      this.envGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.7, 0.42).multiplyScalar(6) })
      for (const [x, z] of [[-6, -8], [4, -19], [-6, -31], [6, -44]]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), this.envGlow)
        b.position.set(x, 3.7, z)
        this.envScene.add(b)
      }
      this.scene.environmentIntensity = 0.7
    }
    if (new URLSearchParams(location.search).has('noshadow')) this.renderer.shadowMap.enabled = false
    this.buildRoom()
    this.interior = buildInterior(this.scene, WIN_W, SILL_Y, WIN_TOP)
    this.marks = new Marks(this.scene)
    this.interior.group.traverse((o: THREE.Object3D) => { if ((o as THREE.Mesh).isMesh) o.layers.set(ROOM_LAYER) }) // the room never shows in the puddles
    buildHomeExterior(this.scene, WIN_W, SILL_Y, WIN_TOP)
    buildWindFx(this.scene, this.time, isMobile)
    if (!new URLSearchParams(location.search).has('norefl')) this.refl = buildStreetReflection(this.scene, this.time, isMobile)
    this.camera.layers.enable(FAR_LAYER)
    this.camera.layers.enable(FOREST_LAYER)
    this.camera.layers.enable(ROOM_LAYER)
    buildRain(this.scene, this.time, isMobile)
    buildSnow(this.scene, this.time, isMobile)
    {
      const m = new URLSearchParams(location.search).get('mode') as Mood | null
      if (m) { auto.on = false; this.setMood(m); snapAtmos() }
      else { this.setMood(startMood(this.time.value)); snapAtmos() }
    }
    if (new URLSearchParams(location.search).has('rain')) { weather.target = 1; weather.rain = 1; weather.next = 1e9 }
    this.buildLights()
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enabled = false
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keyup', this.onKey)
    // stop the turntable while you drag, start it again a few seconds after you let go
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; this.lastInteract = this.time.value })
    this.controls.addEventListener('end', () => { this.lastInteract = this.time.value })
    const q = new URLSearchParams(location.search)
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { samples: q.has('nomsaa') || isMobile ? 0 : 4, type: THREE.HalfFloatType }))
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); c.rgb = clamp(c.rgb, 0.0, 24.0); if (any(isnan(c.rgb))) c.rgb = vec3(0.); gl_FragColor = c; }',
    }))
    // sun shafts: bright sky around the sun smeared toward it, so trees and the house cut beams through
    // the haze; a few faint lens ghosts along the line through the centre
    this.rays = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uI: { value: 0 }, uAspect: { value: 1 }, uCol: { value: new THREE.Vector3(1, 0.8, 0.6) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uI; uniform float uAspect; uniform vec3 uCol; varying vec2 vUv;
        void main(){
          vec4 base = texture2D(tDiffuse, vUv);
          if (uI < 0.002) { gl_FragColor = base; return; }
          const int N = ${isMobile ? 22 : 48};
          vec2 d = (vUv - uSun) * (0.92 / float(N));
          // per-pixel jitter of the march start: no banding, just fine grain the bloom smooths out
          float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          vec2 uv = vUv + d * jit; float decay = 1.0; vec3 acc = vec3(0.0);
          for (int i = 0; i < N; i++) {
            uv -= d;
            vec3 s = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
            float l = dot(s, vec3(0.2126, 0.7152, 0.0722));
            float w = exp(-length((uv - uSun) * vec2(uAspect, 1.0)) * 3.2);
            acc += s * clamp(l - 0.85, 0.0, 3.0) * w * decay;
            decay *= 0.965;
          }
          vec3 col = base.rgb + acc / float(N) * uI * 1.8 * uCol;
          // lens ghosts, only when the sun itself is visible
          float vis = smoothstep(0.9, 3.0, dot(texture2D(tDiffuse, uSun).rgb, vec3(0.333)));
          vec2 axis = vec2(0.5) - uSun;
          for (int k = 0; k < 4; k++) {
            float f = k == 0 ? 0.55 : k == 1 ? 0.9 : k == 2 ? 1.35 : 1.8;
            float r = k == 0 ? 0.035 : k == 1 ? 0.07 : k == 2 ? 0.025 : 0.11;
            vec2 g = uSun + axis * f * 2.0;
            float dg = length((vUv - g) * vec2(uAspect, 1.0));
            float ring = smoothstep(r, r * 0.6, dg) * 0.6 + smoothstep(r * 1.05, r, dg) * smoothstep(r * 0.85, r, dg);
            col += uCol * vec3(0.7, 0.85, 1.0) * ring * 0.05 * vis * uI;
          }
          gl_FragColor = vec4(col, base.a);
        }`,
    })
    this.composer.addPass(this.rays)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.5, 1.25)
    this.composer.addPass(this.bloom)
    if (new URLSearchParams(location.search).has('nobloom')) this.bloom.enabled = false
    this.composer.addPass(new OutputPass())
    // camera look: cold shadows, crushed blacks, warm lamplight kept, grain, vignette, lens fringing
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uTime: this.time, uRes: { value: new THREE.Vector2(1, 1) }, uDay: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; uniform float uDay; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        void main(){
          vec2 c = vUv - 0.5;
          float r2 = dot(c, c);
          // lens fringing toward the corners
          vec2 off = c * r2 * 0.012;
          vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
          float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
          // pull saturation down in the darks only
          col = mix(vec3(l), col, mix(mix(0.62, 0.95, uDay), 1.0, smoothstep(0.15, 0.6, l)));
          // split tone: shadows toward cold teal, highlights stay warm
          col += vec3(-0.012, 0.006, 0.02) * (1.0 - smoothstep(0.0, 0.45, l)) * (1.0 - uDay);
          col *= mix(vec3(0.9, 0.97, 1.04), vec3(1.03, 1.0, 0.95), smoothstep(0.35, 0.9, l));
          // crush the floor a touch, soft shoulder
          col = max(col - 0.012, 0.0) * 1.03;
          // vignette
          col *= 1.0 - smoothstep(0.12, 0.72, r2 * 1.7) * mix(0.55, 0.3, uDay);
          // film grain, finer and stronger in the shadows
          float g = h(vUv * uRes + fract(uTime * 13.7) * 91.3) - 0.5;
          col += g * mix(0.055, 0.02, smoothstep(0.0, 0.5, l)) * mix(1.0, 0.5, uDay);
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }`,
    })
    this.composer.addPass(this.grade)
    this.loadCharacter()
    this.resize()
  }

  /* ---------------------------------------------------------------- outdoors */

  /* ---------------------------------------------------------------- interior */

  private buildRoom() {
    const plaster = new THREE.MeshStandardMaterial({ color: '#f2f2f0', roughness: 0.95, envMapIntensity: 0.15 })
    const paint = new THREE.MeshStandardMaterial({ color: '#f6f5f1', roughness: 0.5, envMapIntensity: 0.2 })

    // window wall with the opening cut out
    const W = 7, H = 3.2
    const shape = new THREE.Shape()
    shape.moveTo(-W / 2, 0); shape.lineTo(W / 2, 0); shape.lineTo(W / 2, H); shape.lineTo(-W / 2, H); shape.lineTo(-W / 2, 0)
    const hole = new THREE.Path()
    hole.moveTo(-WIN_W, SILL_Y); hole.lineTo(-WIN_W, WIN_TOP); hole.lineTo(WIN_W, WIN_TOP); hole.lineTo(WIN_W, SILL_Y); hole.lineTo(-WIN_W, SILL_Y)
    shape.holes.push(hole)
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: WALL_D, bevelEnabled: false }), plaster)
    wall.position.z = WALL_Z
    wall.receiveShadow = true
    wall.castShadow = true
    this.scene.add(wall)

    // side walls, floor and ceiling of the room (only their near edges ever show)
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
      b.position.set(x, y, z); b.receiveShadow = true; b.castShadow = true
      this.scene.add(b); return b
    }
    const floor = new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.7 })
    box(W, 0.05, 6, floor, 0, -0.025, WALL_Z + WALL_D + 3)
    box(W, 0.05, 6, plaster, 0, H, WALL_Z + WALL_D + 3)
    box(0.05, H, 6, plaster, -W / 2, H / 2, WALL_Z + WALL_D + 3)
    box(0.05, H, 6, plaster, W / 2, H / 2, WALL_Z + WALL_D + 3)
    // skirting
    box(W, 0.12, 0.02, paint, 0, 0.06, WALL_Z + WALL_D + 0.01)

    // casing around the opening, inside face
    const zi = WALL_Z + WALL_D
    const cw = 0.075
    box(cw, WIN_TOP - SILL_Y + cw, 0.03, paint, -WIN_W - cw / 2, (SILL_Y + WIN_TOP + cw) / 2, zi + 0.015)
    box(cw, WIN_TOP - SILL_Y + cw, 0.03, paint, WIN_W + cw / 2, (SILL_Y + WIN_TOP + cw) / 2, zi + 0.015)
    box(2 * WIN_W + 2 * cw, cw, 0.03, paint, 0, WIN_TOP + cw / 2, zi + 0.015)
    // the sill she leans on: one board through the wall, lip outside and in
    const sillMat = paint.clone()
    wetSill(sillMat, this.time, WALL_Z)
    const sill = box(2 * WIN_W + 0.2, 0.045, WALL_D + 0.16, sillMat, 0, SILL_Y - 0.0225 + 0.006, WALL_Z + WALL_D / 2 + 0.02)
    sill.castShadow = true
    box(2 * WIN_W + 0.1, 0.06, 0.02, paint, 0, SILL_Y - 0.075, zi + 0.09)

    // reveal lining (inside faces of the opening)
    box(0.02, WIN_TOP - SILL_Y, WALL_D, paint, -WIN_W + 0.01, (SILL_Y + WIN_TOP) / 2, WALL_Z + WALL_D / 2)
    box(0.02, WIN_TOP - SILL_Y, WALL_D, paint, WIN_W - 0.01, (SILL_Y + WIN_TOP) / 2, WALL_Z + WALL_D / 2)
    box(2 * WIN_W, 0.02, WALL_D, paint, 0, WIN_TOP - 0.01, WALL_Z + WALL_D / 2)

    // two casements swung open outward
    const frameMat = paint
    const glass = rainGlass(this.time)
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group()
      hinge.position.set(s * WIN_W, SILL_Y, WALL_Z)
      const leaf = new THREE.Group()
      const lw = WIN_W, lh = WIN_TOP - SILL_Y, t = 0.05
      const bar = (w: number, h: number, x: number, y: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), frameMat); m.position.set(x, y, 0); m.castShadow = true; leaf.add(m)
      }
      bar(t, lh, -s * t / 2, lh / 2); bar(t, lh, -s * (lw - t / 2), lh / 2)
      bar(lw, t, -s * lw / 2, t / 2); bar(lw, t, -s * lw / 2, lh - t / 2); bar(lw, t * 0.7, -s * lw / 2, lh * 0.62)
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(lw - t, lh - t), glass)
      pane.position.set(-s * lw / 2, lh / 2, 0)
      leaf.add(pane)
      hinge.add(leaf)
      hinge.rotation.y = s * -1.95
      this.scene.add(hinge)
    }

    // curtain rail and two sheer curtains that breathe with the wind
    box(2 * WIN_W + 0.9, 0.025, 0.025, new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.4, metalness: 0.6 }), 0, WIN_TOP + 0.16, zi + 0.12)
    const cm = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: { uTime: this.time, uSide: { value: 1 }, uWindS: windS },
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uSide; uniform float uWindS;
        varying vec2 vUv; varying float vShade;
        void main(){
          vUv = uv;
          vec3 p = position;
          float hang = 1. - uv.y;                       // 0 at the rail, 1 at the hem
          float folds = sin(uv.x * 26.) * 0.025;
          float gust = clamp(uWindS * 0.85, 0.0, 1.4);
          float wave = sin(uTime * 1.7 + uv.y * 5. + uv.x * 3.) * 0.5 + 0.5;
          float push = hang * hang * (0.10 + 0.16 * gust * wave);
          p.z += folds + push * (0.9 + uSide * 0.25);
          p.x += -push * 0.55 - hang * 0.03 * sin(uTime * 2.3 + uv.x * 9.);
          vShade = 0.75 + 0.25 * cos(uv.x * 26.);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying float vShade;
        void main(){
          vec3 c = vec3(0.97, 0.97, 0.98) * vShade;
          float a = (0.22 + 0.1 * (1. - vShade)) * smoothstep(0.0, 0.02, vUv.y);
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    })
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(0.42, WIN_TOP + 0.14, 48, 48)
      g.translate(0, -(WIN_TOP + 0.14) / 2, 0)
      const m = cm.clone()
      m.uniforms.uTime = this.time
      m.uniforms.uSide = { value: s }
      const c = new THREE.Mesh(g, m)
      c.position.set(s * (WIN_W + 0.16), WIN_TOP + 0.15, zi + 0.12)
      c.renderOrder = 5
      this.curtains.push(c)
      this.scene.add(c)
    }

    // things on the inner sill, quietly lived in
    const books = [
      { w: 0.16, h: 0.03, d: 0.22, c: '#2c3a4a' },
      { w: 0.15, h: 0.025, d: 0.2, c: '#7a2a24' },
      { w: 0.14, h: 0.028, d: 0.19, c: '#d6cdbd' },
    ]
    let y = SILL_Y + 0.006
    books.forEach((b, i) => {
      const m = box(b.w, b.h, b.d, new THREE.MeshStandardMaterial({ color: b.c, roughness: 0.8 }), -WIN_W + 0.2 + i * 0.006, y + b.h / 2, zi + 0.02)
      m.rotation.y = 0.08 * (i - 1)
      y += b.h
    })
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.085, 24), new THREE.MeshStandardMaterial({ color: '#efe9df', roughness: 0.35 }))
    cup.position.set(WIN_W - 0.2, SILL_Y + 0.0485, zi + 0.0)
    cup.castShadow = true
    this.scene.add(cup)
  }

  private buildLights() {
    this.hemi = new THREE.HemisphereLight('#7f8699', '#16171a', 0.28)
    this.scene.add(this.hemi)
    // moonlight from behind-right: cool rim on her hair and shoulders, long shadows outside
    // the nearest street lamp, behind and to her left: a warm key that throws her shadow
    // forward over the sill and into the room
    const key = new THREE.SpotLight('#ffcf9a', 26, 9, 0.42, 0.7, 1.3)
    key.position.set(-1.3, 3.5, -2.7)
    key.target.position.set(0, 1.0, 0.35)
    key.castShadow = true
    key.shadow.mapSize.set(isMobile ? 1024 : 4096, isMobile ? 1024 : 4096)
    key.shadow.camera.near = 1.5
    key.shadow.camera.far = 8
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 0.012
    key.shadow.radius = isMobile ? 2 : 4
    this.scene.add(key, key.target)
    this.keyLamp = key
    this.moonLight = undefined as unknown as THREE.DirectionalLight
    const moon = new THREE.DirectionalLight('#9fb4e0', 1.15)
    moon.position.set(14, 20, -40)
    moon.target.position.set(0, 0, -12)
    moon.castShadow = true
    moon.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048)
    moon.shadow.camera.left = -22; moon.shadow.camera.right = 22; moon.shadow.camera.top = 22; moon.shadow.camera.bottom = -22
    moon.shadow.camera.far = 120
    moon.shadow.bias = -0.0003
    moon.shadow.normalBias = 0.03
    this.scene.add(moon, moon.target)
    this.moonLight = moon
    // warm light from the room falling through the window onto her face
    const room = new THREE.DirectionalLight('#fff0e2', 0.72)
    room.position.set(-2.0, 2.5, 2.2)
    room.target.position.set(0, 1.2, 0)
    this.scene.add(room, room.target)
    // the lamp inside, lighting the white walls
    const lamp = new THREE.PointLight('#ffeedd', 7, 9, 1.4)
    lamp.position.set(-1.7, 2.45, 2.4)
    this.scene.add(lamp)
    const fill = new THREE.PointLight('#ffc98a', 2.2, 3.5, 1.6)
    fill.position.set(-2.95, 1.12, 1.8)
    this.scene.add(fill)
  }

  /* ---------------------------------------------------------------- her */

  private loadCharacter() {
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const onLoad = (gltf: { scene: THREE.Group }) => {
        if (this.disposed) return
        const root = gltf.scene
        root.rotation.y = Math.PI // face the room
        this.character.add(root)
        this.character.position.set(0, 0, 0)
        this.scene.add(this.character)
        this.character.updateMatrixWorld(true)

        root.traverse((o) => {
          if ((o as THREE.Bone).isBone) this.bones[o.name] = o as THREE.Bone
          const m = o as THREE.Mesh
          if (!m.isMesh) return
          m.castShadow = true
          m.receiveShadow = true
          m.frustumCulled = false
          const src = m.material as THREE.MeshStandardMaterial
          const name = src.name
          // cel shading: two soft bands of light, no specular, no grain
          const mat = new THREE.MeshToonMaterial({ name, color: src.color, map: src.map, gradientMap: this.toonRamp, side: src.side })
          m.material = mat
          src.dispose()
          if (name === 'Body') mat.color.setRGB(0.98, 0.93, 0.93)
          // the face keeps clean anime shading; everything else takes the night's shadows
          m.receiveShadow = true
          if (mat.map) {
            mat.map.anisotropy = this.renderer.capabilities.getMaxAnisotropy()
            mat.emissiveMap = mat.map
            mat.emissive = new THREE.Color(1, 1, 1)
            // less self-light than before, so the room, the moon and the lamps can actually be seen on her
            mat.emissiveIntensity = name === 'Face' ? 0.14 : name === 'Body' ? 0.09 : name === '黑衣袖' ? 0.02 : name === 'Skirt' ? 0.03 : 0.035
          } else {
            mat.emissive = mat.color.clone()
            mat.emissiveIntensity = name === 'Shirt' ? 0.35 : 0.04
          }
          if (name === 'Shirt' || name === 'Tie') {
            mat.polygonOffset = true; mat.polygonOffsetFactor = -6; mat.polygonOffsetUnits = -6
            m.renderOrder = name === 'Tie' ? 3 : 2
          }
          if (name === 'Tears') {
            m.visible = false
          } else {
            mat.transparent = false; mat.alphaTest = 0.5; mat.depthWrite = true
          }
          if (name === 'Hair' || name === '头发') { this.windHair(mat); this.hairMesh = m; this.hairMeshes.push(m as THREE.SkinnedMesh) }
          if (name === '黑衣袖') { this.costume = m as THREE.SkinnedMesh; this.sleeveCut(mat) }
          if (name === 'Body') this.coatBody(mat)
          if (name === '黑衣袖') this.lookCloth(mat, 0)
          if (name === 'Skirt') this.lookCloth(mat, 1)
          if (name === 'Body') this.lookCloth(mat, 2)
          if (name === 'Face') {
            this.face = m
            this.blinkIdx = m.morphTargetDictionary?.blink ?? -1
            this.blinkFace(mat)
          }
          this.litChar(mat, name)
          mat.needsUpdate = true
        })
        this.addOutlines(root)
        this.outfit = new Outfit(this.scene, this.bones, this.face as THREE.SkinnedMesh | undefined, this.toonRamp, (m, n) => this.litChar(m, n), this.costume, this.hairMeshes)
        this.sleeveU.uCoat = this.outfit.coatU
        {
          const q = new URLSearchParams(location.search).get('look')
          if (q !== null && LOOKS[+q]) { this.lookAuto = false; this.applyLook(LOOKS[+q]) } else this.applyLook(lookFor(atmos.mood))
        }
        for (const b of Object.values(this.bones)) this.rest.set(b, b.quaternion.clone())

        // wind direction in the model's own (bind) space
        const inv = new THREE.Quaternion()
        root.getWorldQuaternion(inv).invert()
        this.rootInv.copy(inv)
        this.windU.value.copy(WIND).applyQuaternion(inv)

        this.setupArms()
        // build every shader and upload every texture before the curtain opens: nothing stalls later
        this.prewarm().finally(() => {
          this.opts.onProgress?.(1)
          this.opts.onReady?.()
          // the opening: start from the dark at the back of the room
          intro.start = this.time.value
          if (new URLSearchParams(location.search).has('skipintro')) { this.time.value += 20; intro.start = 0.001; this.greeted = true }
          this.st.nextGesture = 1e9
          this.st.nextGlance = this.time.value + 2.2
        })
    }
    // the model ships as a binary glTF; read it with real byte progress
    const EXPECTED = 5_150_000
    ;(async () => {
      const res = await fetch('./matina.glb')
      const total = Number(res.headers.get('content-length')) || EXPECTED
      const reader = res.body!.getReader()
      const chunks: Uint8Array[] = []
      let got = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value); got += value.length
        this.opts.onProgress?.(Math.min(0.97, got / total))
      }
      const buf = await new Blob(chunks as BlobPart[]).arrayBuffer()
      loader.parse(buf, './', onLoad, (err) => console.error(err))
    })().catch((err) => console.error(err))
  }

  /** Light on her: a cool moon rim and a warm lamp rim on the silhouette, a sheen band on the hair,
      a soft skin sheen, and colour bleeding into the shadow side. Chained after any earlier hook. */
  private MOON_W = new THREE.Vector3(14, 20, -40).normalize()
  private LAMP_W = new THREE.Vector3(-4.6, 2.5, -8).normalize()
  private ROOM_W = new THREE.Vector3(-2.0, 1.3, 2.2).normalize()
  private rimU = {
    uMoonV: { value: new THREE.Vector3() },
    uLampV: { value: new THREE.Vector3() },
    uRoomV: { value: new THREE.Vector3() },
    uLampI: { value: 1 },
    uWet: rainU,
    uMoonC: { value: new THREE.Vector3(0.55, 0.68, 0.95) },
    uDayC: { value: 0 },
  }
  private litChar(mat: THREE.Material, name: string) {
    const prev = mat.onBeforeCompile.bind(mat)
    const prevKey = mat.customProgramCacheKey.bind(mat)
    const kind = name === 'Hair' || name === '头发' ? 2 : name === 'Face' ? 3 : name === 'Body' ? 1 : 0
    mat.onBeforeCompile = (sh, r) => {
      prev(sh, r)
      Object.assign(sh.uniforms, this.rimU)
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uMoonV; uniform vec3 uLampV; uniform vec3 uRoomV; uniform float uLampI; uniform float uWet; uniform vec3 uMoonC; uniform float uDayC;')
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `{
            vec3 N = normalize(normal);
            vec3 V = normalize(vViewPosition);
            V = -V;
            float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);
            // backlight rims: only where the surface turns toward the light behind her
            float moonRim = fres * smoothstep(-0.25, 0.6, dot(N, uMoonV));
            float lampRim = fres * smoothstep(-0.2, 0.7, dot(N, uLampV));
            vec3 rim = uMoonC * moonRim * 0.9 + vec3(1.0, 0.66, 0.36) * lampRim * 0.7 * uLampI;
            outgoingLight += rim * (0.35 + 0.65 * diffuseColor.rgb);
            // room light: sheen band on hair, soft highlight on skin
            vec3 H = normalize(uRoomV + V);
            float nh = clamp(dot(N, H), 0.0, 1.0);
            ${kind === 2 ? 'outgoingLight += vec3(1.0, 0.97, 0.94) * smoothstep(0.88, 0.93, nh) * 0.34;' : ''}
            ${kind === 1 ? 'outgoingLight += vec3(1.0, 0.9, 0.85) * pow(nh, 28.0) * 0.12;' : ''}
            // form shading toward the room light: a soft anime terminator, cool blue night on the far side
            // anime cel: a crisp terminator with a narrow soft edge.
            // skin falls into warm peach, cloth and hair into cool lilac; the face is kept almost flat
            float ndl = dot(N, uRoomV);
            float lit = smoothstep(0.02, 0.12, ndl);
            ${kind === 3 ? 'lit = mix(1.0, lit, 0.35);' : ''}
            vec3 shade = mix(vec3(${kind === 1 || kind === 3 ? '0.95, 0.76, 0.74' : kind === 2 ? '0.72, 0.74, 0.88' : '0.64, 0.66, 0.82'}), vec3(1.03, 1.0, 0.97), lit);
            outgoingLight *= shade;
            // rain: cloth and hair darken a little and turn glossy; lamp and moon catch in sharp glints
            {
              vec3 Hl = normalize(uLampV + V);
              vec3 Hm = normalize(uMoonV + V);
              float gl = pow(clamp(dot(N, Hl), 0.0, 1.0), ${kind === 2 ? '70.0' : '45.0'});
              float gm = pow(clamp(dot(N, Hm), 0.0, 1.0), 90.0);
              outgoingLight *= 1.0 - uWet * ${kind === 1 || kind === 3 ? '0.03' : '0.12'};
              outgoingLight += uWet * (vec3(1.0, 0.8, 0.55) * gl * ${kind === 2 ? '0.75' : '0.45'} + vec3(0.7, 0.8, 1.0) * gm * 0.5);
              outgoingLight += uWet * fres * vec3(0.5, 0.6, 0.8) * 0.18;
            }
            // she stands outside at night: keep her below the brightness of the lit room
            outgoingLight *= ${kind === 3 ? '0.9' : kind === 1 ? '0.86' : '0.78'} * (1.0 + 0.12 * uDayC);
            // she never blooms: bloom is for lamps and windows only
            outgoingLight = min(outgoingLight, vec3(0.97));
          }
          #include <opaque_fragment>`,
        )
    }
    mat.customProgramCacheKey = () => prevKey() + '|lit' + kind
  }

  /** Anime outline: a second, slightly fattened copy of each skinned mesh drawn back-faced in a dark
      tint of its own texture. Thickness grows a little with distance so it reads the same on screen. */
  private outlineU = { uW: { value: 0.002 } }
  private addOutlines(root: THREE.Object3D) {
    const list: THREE.SkinnedMesh[] = []
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh
      if (m.isSkinnedMesh && m.visible && !['Face', 'Skirt'].includes((m.material as THREE.Material).name)) list.push(m)
    })
    for (const m of list) {
      const src = m.material as THREE.MeshToonMaterial
      const name = src.name
      const mat = new THREE.MeshBasicMaterial({ map: src.map, side: THREE.BackSide, alphaTest: 0.5 })
      mat.name = name + '_outline'
      if (name === 'Hair' || name === '头发') this.windHair(mat)
      if (name === '黑衣袖') this.sleeveCut(mat)
      const prev = mat.onBeforeCompile.bind(mat)
      const tint = name === 'Body' ? 'vec3(0.42, 0.24, 0.24)' : name === 'Hair' || name === '头发' ? 'vec3(0.38, 0.40, 0.52)' : 'vec3(0.30, 0.30, 0.38)'
      // one outline normal per position (averaged over the copies a seam makes), so the outline
      // pushes every copy the same way and never opens a crack along a seam or a hard edge
      if (!m.geometry.getAttribute('aSmoothN')) {
        const pos = m.geometry.getAttribute('position'), nor = m.geometry.getAttribute('normal')
        const acc = new Map<string, THREE.Vector3>(), keys: string[] = []
        const v = new THREE.Vector3(), nn = new THREE.Vector3()
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i)
          const k = `${Math.round(v.x * 4000)},${Math.round(v.y * 4000)},${Math.round(v.z * 4000)}`
          keys.push(k)
          nn.fromBufferAttribute(nor, i)
          const a = acc.get(k)
          if (a) a.add(nn); else acc.set(k, nn.clone())
        }
        const out = new Float32Array(pos.count * 3)
        for (let i = 0; i < pos.count; i++) { const a = acc.get(keys[i])!; const l = a.length() || 1; out[i * 3] = a.x / l; out[i * 3 + 1] = a.y / l; out[i * 3 + 2] = a.z / l }
        m.geometry.setAttribute('aSmoothN', new THREE.BufferAttribute(out, 3))
      }
      mat.onBeforeCompile = (sh, r) => {
        prev(sh, r)
        sh.uniforms.uW = this.outlineU.uW
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uW; attribute vec3 aSmoothN;')
          .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = aSmoothN;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3( tangent.xyz );\n#endif')
          .replace('#include <project_vertex>', 'transformed += normalize(objectNormal) * uW;\n#include <project_vertex>')
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <opaque_fragment>',
          `outgoingLight = diffuseColor.rgb * ${tint};\n#include <opaque_fragment>`,
        )
      }
      mat.customProgramCacheKey = () => 'outline2-' + name
      const o = new THREE.SkinnedMesh(m.geometry, mat)
      o.bind(m.skeleton, m.bindMatrix)
      o.bindMode = m.bindMode
      if (m.morphTargetInfluences) o.morphTargetInfluences = m.morphTargetInfluences
      o.frustumCulled = false
      o.castShadow = false
      o.receiveShadow = false
      m.parent!.add(o)
      o.position.copy(m.position); o.quaternion.copy(m.quaternion); o.scale.copy(m.scale)
    }
  }

  /** Winter: the blouse becomes a quilted navy jacket from the waist up, a touch puffier. Applied to the
      clothing and its outline, so the outline grows with it. */
  private sleeveU = { uCoat: { value: 0 } }
  private sleeveCut(mat: THREE.Material) {
    const prev = mat.onBeforeCompile.bind(mat)
    const prevKey = mat.customProgramCacheKey.bind(mat)
    const isToon = (mat as THREE.MeshToonMaterial).isMeshToonMaterial
    mat.onBeforeCompile = (sh, r) => {
      prev(sh, r)
      sh.uniforms.uCoat = this.sleeveU.uCoat
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uCoat; varying vec3 vClothW;')
        .replace('#include <project_vertex>', `vClothW = (modelMatrix * vec4(transformed, 1.0)).xyz;
          transformed += normalize(objectNormal) * 0.006 * uCoat * step(0.86, vClothW.y);
          #include <project_vertex>`)
      if (!isToon) return
      const coat = /* glsl */ `
          float coatK = uCoat * smoothstep(0.855, 0.875, vClothW.y);
          float band = fract(vClothW.y * 15.0);
          vec3 coatC = vec3(0.13, 0.16, 0.27) * (0.72 + 0.28 * sin(band * 3.14159));
          coatC = mix(coatC, vec3(0.62, 0.56, 0.47), (1.0 - smoothstep(0.0, 0.006, abs(vClothW.x))) * step(0.95, vClothW.y) * 0.5); // zip
          coatC = mix(coatC, vec3(0.86, 0.82, 0.75), step(0.86, vClothW.y) * (1.0 - step(0.88, vClothW.y))); // knit hem`
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uCoat; varying vec3 vClothW;')
        .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${coat}\n diffuseColor.rgb = mix(diffuseColor.rgb, coatC, coatK); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ ${coat}\n totalEmissiveRadiance = mix(totalEmissiveRadiance, coatC * 0.25, coatK); }`)
        // after all the lighting: no white glints off the frills under the jacket
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          { float coatK2 = uCoat * smoothstep(0.855, 0.875, vClothW.y);
            float lum = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * min(1.0, 0.42 / max(lum, 0.001)), coatK2); }`)
    }
    mat.customProgramCacheKey = () => prevKey() + '|coat'
  }

  /** Winter, on the body layer: white frills and cuffs of the blouse under the jacket would show as
      white streaks through it, so near-white cloth above the waist takes the jacket colour too (skin stays). */
  private coatBody(mat: THREE.Material) {
    const prev = mat.onBeforeCompile.bind(mat)
    const prevKey = mat.customProgramCacheKey.bind(mat)
    mat.onBeforeCompile = (sh, r) => {
      prev(sh, r)
      sh.uniforms.uCoat = this.sleeveU.uCoat
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uCoat; varying vec3 vBodyW;')
        .replace('#include <project_vertex>', 'vBodyW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>')
      const k = /* glsl */ `
          vec3 tc = diffuseColor.rgb;
          float sat = max(tc.r, max(tc.g, tc.b)) - min(tc.r, min(tc.g, tc.b));
          float white = (1.0 - smoothstep(0.06, 0.12, sat)) * smoothstep(0.45, 0.6, dot(tc, vec3(0.333)));
          float coatK = uCoat * smoothstep(0.855, 0.875, vBodyW.y) * white;
          vec3 coatC = vec3(0.13, 0.16, 0.27) * (0.72 + 0.28 * sin(fract(vBodyW.y * 15.0) * 3.14159));`
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uCoat; varying vec3 vBodyW;')
        .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${k}\n diffuseColor.rgb = mix(diffuseColor.rgb, coatC, coatK); }`)
    }
    mat.customProgramCacheKey = () => prevKey() + '|coatbody'
  }

  /** The look on her clothes: the blouse (white parts above the waist) and the skirt take the look's
      colours and pattern, keeping all the shading and folds of the original texture. The pattern is
      laid out in her rest pose, so stripes and checks stay put on the cloth while she moves.
      The skirt and the hanging frills also move in the wind, lower edges most. */
  private lookCloth(mat: THREE.Material, kind: 0 | 1 | 2) {
    const prev = mat.onBeforeCompile.bind(mat)
    const prevKey = mat.customProgramCacheKey.bind(mat)
    mat.onBeforeCompile = (sh, r) => {
      prev(sh, r)
      Object.assign(sh.uniforms, this.lookU)
      sh.uniforms.uTime = this.time
      sh.uniforms.uWind = this.windU
      sh.uniforms.uWindS = windS
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying float vWY; uniform float uTime; uniform vec3 uWind; uniform float uWindS;')
        .replace('#include <skinning_vertex>', `#include <skinning_vertex>
          #ifdef USE_SKINNING
            vRest = (bindMatrix * vec4(position, 1.0)).xyz;
          #else
            vRest = position;
          #endif
          ${kind === 2 ? '' : `{
            // cloth in the wind: the skirt and frills below the sill, hem most; travelling folds round the hem
            vec3 p = transformed;
            float wy = 1.0 - smoothstep(0.35, 0.9, p.y);
            vec3 wd = normalize(uWind + vec3(1e-4));
            vec3 sd = normalize(cross(wd, vec3(0., 1., 0.)) + 1e-4);
            float ph = uTime * (2.6 + 1.4 * uWindS) + p.y * 9.0 + atan(p.z, p.x) * 3.0;
            float amp = (0.004 + 0.02 * uWindS) * wy * wy;
            transformed += wd * amp * (0.75 + 0.35 * sin(ph));
            // (whole multiples of the angle only, so the cloth stays joined where the angle wraps round)
            transformed += sd * amp * 0.45 * sin(uTime * 3.4 + p.y * 7.0 + atan(p.z, p.x) * 2.0 + 1.0);
          }`}
          vWY = (modelMatrix * vec4(transformed, 1.0)).y;`)
      const fn = /* glsl */ `
        #define MAID_SIGN 1.0
        #define MAID_FRONT 0.06
        varying vec3 vRest; varying float vWY;
        uniform vec3 uTopCol; uniform vec3 uTopAcc; uniform float uTopPat;
        uniform vec3 uSkirtCol; uniform vec3 uSkirtAcc; uniform float uSkirtPat;
        float lookPat(float pat, vec3 q, float wy) {
          float m = 0.0;
          if (pat < 0.5) m = 0.0;
          else if (pat < 1.5) m = step(0.62, fract(q.y * 26.0));                                   // stripes
          else if (pat < 2.5) m = (step(0.5, fract(q.y * 22.0)) + step(0.5, fract((q.x + q.z) * 22.0))) * 0.5; // gingham
          else if (pat < 3.5) { vec2 c = fract(vec2((q.x + q.z) * 30.0, q.y * 30.0)) - 0.5; m = 1.0 - smoothstep(0.17, 0.22, length(c)); } // dots
          else if (pat < 4.5) { float a = step(0.85, fract(q.y * 12.0)) + step(0.85, fract((q.x + q.z) * 12.0)); float b = step(0.94, fract(q.y * 12.0 + 0.5)) + step(0.94, fract((q.x + q.z) * 12.0 + 0.5)); m = clamp(a * 0.75 + b * 0.5, 0.0, 1.0); } // plaid
          else if (pat < 5.5) m = step(1.165, wy) + step(wy, 0.9) * step(0.86, wy);               // collar and hem trim
          else if (pat < 6.5) m = step(1.165, wy) + (1.0 - step(MAID_FRONT, q.z * MAID_SIGN)) * step(abs(q.x), 0.115) * step(wy, 1.12) * step(0.95, wy); // maid: white bib and collar
          else m = (1.0 - step(MAID_FRONT, q.z * MAID_SIGN)) * step(abs(q.x), 0.13) + step(wy, 0.42);  // maid apron panel and frilled hem
          return clamp(m, 0.0, 1.0);
        }`
      const recolor = kind === 1 ? /* glsl */ `
          float lumL = dot(diffuseColor.rgb, vec3(0.333));
          float shadeL = clamp(lumL / 0.2, 0.35, 1.7);
          vec3 lookC = mix(uSkirtCol, uSkirtAcc, lookPat(uSkirtPat, vRest, vWY) * 0.9) * shadeL;
          float lookK = 1.0;` : /* glsl */ `
          vec3 tc0 = diffuseColor.rgb;
          float lumL = dot(tc0, vec3(0.333));
          float satL = max(tc0.r, max(tc0.g, tc0.b)) - min(tc0.r, min(tc0.g, tc0.b));
          float whiteL = (1.0 - smoothstep(0.06, 0.12, satL)) * smoothstep(0.42, 0.58, lumL);
          float lookK = whiteL * smoothstep(0.855, 0.875, vWY);
          vec3 lookC = mix(uTopCol, uTopAcc, lookPat(uTopPat, vRest, vWY) * 0.92) * clamp(lumL / 0.86, 0.45, 1.15);`
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + fn)
        .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${recolor}\n diffuseColor.rgb = mix(diffuseColor.rgb, lookC, lookK); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ vec3 eo = totalEmissiveRadiance; float el = max(dot(eo, vec3(0.333)), 1e-4);
            vec3 tcE = texture2D(map, vMapUv).rgb; vec4 dsave = diffuseColor; diffuseColor.rgb = tcE; ${recolor}
            totalEmissiveRadiance = mix(eo, lookC * el / max(lumL, 0.05), lookK); diffuseColor = dsave; }`)
    }
    mat.customProgramCacheKey = () => prevKey() + '|look' + kind
  }

  /** Hair: bend the strands away from the wind, more toward the tips. Done before skinning. */
  private windHair(mat: THREE.Material) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.time
      sh.uniforms.uWind = this.windU
      sh.uniforms.uWindS = windS
      Object.assign(sh.uniforms, this.hatU)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec3 uWind; uniform float uWindS; uniform vec3 uHatC; uniform vec3 uHatUp; uniform vec2 uHatR; uniform float uHatK; uniform float uHatA0; uniform vec3 uHatFwd; uniform vec3 uScarfC; uniform vec2 uScarfR; uniform float uScarfK; uniform vec3 uSkullC; uniform vec3 uSkullR;')
        .replace(
          '#include <skinning_vertex>',
          /* glsl */ `#include <skinning_vertex>
          {
            // after skinning: real model-space metres (positions are quantized before this)
            vec3 p = transformed;
            // distance below the crown, and how far out from the head the point sits
            float below = clamp((1.40 - p.y) / 0.78, 0., 1.);
            float out_ = clamp(length(p.xz) / 0.12, 0., 1.);
            float w = below * below * (0.35 + 0.65 * out_);
            // pieces that sit on the face (blush and fringe shadow) stay put
            vec2 tu = vMapUv;
            // decided by where a vertex is, never by its texture coordinates: copies of one vertex along a
            // texture seam must move together, or the hair tears open along the seam
            float facePiece = 0.0;
            float faceZone = smoothstep(0.035, 0.07, -p.z) * smoothstep(1.22, 1.27, p.y) * (1. - smoothstep(0.07, 0.11, abs(p.x)));
            w *= (1. - facePiece) * (1. - faceZone * 0.85);
            // everything hugging the head (fringe, side locks around the face) barely moves
            float nearHead = (1. - smoothstep(0.13, 0.21, length(p.xz - vec2(0., -0.03)))) * smoothstep(1.13, 1.27, p.y);
            w *= 1. - 0.94 * nearHead;
            float gust = uWindS;
            vec3 wd = normalize(uWind + vec3(1e-4));
            vec3 side = normalize(cross(wd, vec3(0., 1., 0.)) + 1e-4);
            // waves run down each lock from root to tip; locks move a little out of step with each other
            float lock = dot(position.xyz, vec3(9.1, 3.7, 7.3)) * 3.0;
            float ph = uTime * (2.4 + 1.6 * gust) - p.y * 7.5 + sin(lock) * 2.0;
            float wave = sin(ph) * 0.6 + sin(ph * 1.93 + 1.3) * 0.3 + sin(ph * 3.7 + lock) * 0.1;
            float push = 0.035 + 0.19 * gust;
            transformed += wd * w * push * (0.78 + 0.32 * wave);
            transformed += side * w * (0.022 + 0.06 * gust) * wave;
            transformed.y += w * (0.008 + 0.035 * gust * gust) * (0.55 + 0.45 * wave);
            // a scarf: locks that would pass through it are lifted out over it
            if (uScarfK > 0.001) {
              vec3 q = transformed - uScarfC;
              float band = 1.0 - smoothstep(0.03, 0.075, abs(q.y));
              float el = length(q.xz / uScarfR);
              if (el < 1.0 && el > 0.05) transformed.xz = uScarfC.xz + q.xz * mix(1.0, 1.0 / el, band * uScarfK);
            }
            // under a hat: hair inside the crown is pressed in so nothing pokes through it
            if (uHatK > 0.001) {
              vec3 before = transformed;
              vec3 d = transformed - uHatC;
              float a = dot(d, uHatUp);
              vec3 rad = d - a * uHatUp;
              float e = length(vec2(length(rad) / uHatR.x, max(a, 0.0) / uHatR.y));
              float region = smoothstep(uHatA0 - 0.01, uHatA0 + 0.014, a) * (1.0 - smoothstep(2.6, 3.4, e)); // only above the hat line
              // the fringe roots over the forehead stay where they are, so the fringe still falls from under the hat
              float frontness = dot(normalize(rad + vec3(1e-5)), uHatFwd);
              float fz = smoothstep(0.35, 0.75, frontness) * smoothstep(uHatA0 - 0.012, uHatA0 + 0.004, a) * (1.0 - smoothstep(1.8, 2.4, e)) * (1.0 - facePiece);
              region *= 1.0 - 0.0 * frontness;
              float ne = e > 0.94 ? 0.94 + 0.045 * (1.0 - exp(-(e - 0.94) / 0.045)) : e;
              float sc = e > 1e-4 ? ne / e : 1.0;
              vec3 dn = rad * sc + uHatUp * (a > 0.0 ? a * sc : a);
              transformed = mix(transformed, uHatC + dn, region * uHatK);
              // the fringe under the front of the hat is tucked down to just below its edge: it still falls over
              // her forehead, but nothing sticks out through the crown
              // (the fringe itself is left whole: the hat sits low enough at the front to cover its roots)
              fz *= 0.0;
              // never pressed into her head: hair stays on the outside of the skull
              vec3 so = (before - uSkullC) / uSkullR, sn = (transformed - uSkullC) / uSkullR;
              float eo = length(so), en = length(sn);
              float floorE = min(eo, 1.02);
              if (en < floorE && en > 1e-4) transformed = uSkullC + sn / en * floorE * uSkullR;
            }
          }`,
        )
    }
    mat.customProgramCacheKey = () => 'wind-hair-2'
  }

  /** Eyes: while the lids are down, paint the iris and white with skin. */
  private blinkFace(mat: THREE.Material) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uBlink = this.blinkU
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uBlink;')
        .replace(
          '#include <map_fragment>',
          /* glsl */ `#include <map_fragment>
          {
            vec2 u = vMapUv;
            float eye = step(0.73, u.y) * (step(u.x, 0.40) + step(0.60, u.x));
            eye = max(eye, step(0.63, u.y) * step(u.y, 0.73) * step(0.28, u.x) * step(u.x, 0.72));
            vec4 skin = texture2D(map, vec2(0.30, 0.16));
            diffuseColor.rgb = mix(diffuseColor.rgb, skin.rgb * 0.93, eye * uBlink);
          }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          /* glsl */ `#include <emissivemap_fragment>
          {
            vec2 u = vEmissiveMapUv;
            float eye = step(0.73, u.y) * (step(u.x, 0.40) + step(0.60, u.x));
            eye = max(eye, step(0.63, u.y) * step(u.y, 0.73) * step(0.28, u.x) * step(u.x, 0.72));
            vec3 sk = texture2D(emissiveMap, vec2(0.30, 0.16)).rgb * emissive;
            totalEmissiveRadiance = mix(totalEmissiveRadiance, sk * 0.93, eye * uBlink);
          }`,
        )
    }
    mat.customProgramCacheKey = () => 'blink-face'
  }
  private blinkU = { value: 0 }
  private toonRamp = (() => {
    const d = new Uint8Array([78, 78, 78, 255, 160, 160, 160, 255, 236, 236, 236, 255, 255, 255, 255, 255])
    const t = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat)
    t.minFilter = THREE.LinearFilter
    t.magFilter = THREE.LinearFilter
    t.generateMipmaps = false
    t.needsUpdate = true
    return t
  })()

  private setupArms() {
    const B = this.bones
    for (const [suf, side] of [['L', 1], ['R', -1]] as const) {
      const upper = B[`upperarm${suf}`] ?? B[`upperarm.${suf}`]
      const fore = B[`forearm${suf}`] ?? B[`forearm.${suf}`]
      const hand = B[`hand${suf}`] ?? B[`hand.${suf}`]
      if (!upper || !fore || !hand) continue
      const pu = upper.getWorldPosition(new THREE.Vector3())
      const pf = fore.getWorldPosition(new THREE.Vector3())
      const ph = hand.getWorldPosition(new THREE.Vector3())
      // hand tip: continue the forearm line by the hand length (0.16)
      const dir = ph.clone().sub(pf).normalize()
      const tipW = ph.clone().addScaledVector(dir, 0.16).add(new THREE.Vector3(0, -0.03, 0))
      const tip = new THREE.Object3D()
      hand.add(tip)
      tip.position.copy(hand.worldToLocal(tipW.clone()))
      // her left hand is on the viewer's right after she turns to face us
      const sx = Math.sign(pu.x) || side
      const restW = new THREE.Vector3(sx * 0.23, SILL_Y + 0.036, WALL_Z + 0.04)
      this.arms.push({ side, upper, fore, hand, tip, a: pu.distanceTo(pf), b: pf.distanceTo(ph), rest: restW, cur: restW.clone() })
      this.armSp.push({ x: new Spring(restW.x), y: new Spring(restW.y), z: new Spring(restW.z) })
    }
  }

  /* ---------------------------------------------------------------- motion */

  private q = new THREE.Quaternion()
  private v3 = new THREE.Vector3()

  /** rotate a bone about a world axis */
  private turn(b: THREE.Bone | undefined, axis: THREE.Vector3, ang: number) {
    if (!b || !ang) return
    const pw = new THREE.Quaternion()
    b.parent!.getWorldQuaternion(pw)
    const bw = pw.clone().multiply(b.quaternion)
    this.q.setFromAxisAngle(axis, ang)
    bw.premultiply(this.q)
    b.quaternion.copy(pw.invert().multiply(bw))
    b.updateMatrixWorld(true)
  }

  /** rotate bone so that `from` (a world point it carries) points toward `to` */
  private aim(b: THREE.Bone, from: THREE.Vector3, to: THREE.Vector3) {
    const o = b.getWorldPosition(this.v3)
    const a = from.clone().sub(o).normalize()
    const c = to.clone().sub(o).normalize()
    this.q.setFromUnitVectors(a, c)
    const pw = new THREE.Quaternion()
    b.parent!.getWorldQuaternion(pw)
    const bw = pw.clone().multiply(b.quaternion)
    bw.premultiply(this.q)
    b.quaternion.copy(pw.invert().multiply(bw))
    b.updateMatrixWorld(true)
  }

  private solveArm(arm: Arm, wrist: THREE.Vector3, tipTarget: THREE.Vector3, pole: THREE.Vector3) {
    const S = arm.upper.getWorldPosition(new THREE.Vector3())
    const d0 = wrist.clone().sub(S)
    let d = d0.length()
    const { a, b } = arm
    d = THREE.MathUtils.clamp(d, Math.abs(a - b) + 1e-3, a + b - 1e-3)
    const axis = d0.normalize()
    const x = (a * a - b * b + d * d) / (2 * d)
    const h = Math.sqrt(Math.max(a * a - x * x, 0))
    const p = pole.clone().addScaledVector(axis, -pole.dot(axis)).normalize()
    const E = S.clone().addScaledVector(axis, x).addScaledVector(p, h)
    const W = S.clone().addScaledVector(axis, d)
    this.aim(arm.upper, arm.fore.getWorldPosition(new THREE.Vector3()), E)
    this.aim(arm.fore, arm.hand.getWorldPosition(new THREE.Vector3()), W)
    this.aim(arm.hand, arm.tip.getWorldPosition(new THREE.Vector3()), tipTarget)
  }

  /* A living idle. Nothing is keyed: slow layered noise keeps every joint drifting,
     springs carry each change of pose with a little overshoot, and the head follows
     the chest a beat late. Every few seconds she picks something new to do. */

  private behave(t: number, dt: number) {
    const s = this.st
    // weight shift: lean, sway, twist and a small drop of the hips
    if (t > s.nextShift) {
      s.swayT = rnd(-1, 1) * 0.055
      // now and then she leans in toward you on her elbows
      s.leanT = Math.random() < 0.22 ? rnd(0.22, 0.28) : rnd(0.07, 0.16)
      s.twistT = rnd(-1, 1) * 0.07
      s.tiltT = rnd(-1, 1) * 0.08 - s.swayT * 0.6
      s.nextShift = t + rnd(4, 8)
    }
    // glances: mostly at us, sometimes out at the wind, down at the sill, or the other way
    if (t > s.nextGlance) {
      const r = Math.random()
      const md = atmos.mood
      if (md === 'sunset' && r < 0.3) { s.headYT = rnd(0.45, 0.6); s.headXT = rnd(-0.08, 0) } // over her shoulder at the setting sun
      else if ((md === 'snow' || md === 'rain' || md === 'storm') && r < 0.3) { s.headYT = rnd(-0.15, 0.15); s.headXT = rnd(-0.34, -0.24) } // up at the sky
      else if (r < 0.4) { s.headYT = rnd(0.16, 0.3); s.headXT = rnd(-0.06, 0.03) }
      else if (r < 0.65) { s.headYT = rnd(-0.1, 0.1); s.headXT = rnd(0.14, 0.22) }
      else { s.headYT = rnd(-0.22, -0.1); s.headXT = rnd(-0.04, 0.04) }
      s.glanceEnd = t + rnd(1.6, 3.4)
      s.nextGlance = t + rnd(5, 10)
      // people blink when their eyes travel
      if (s.blink < 0 && Math.random() < 0.7) s.nextBlink = t + 0.05
    }
    if (t > s.glanceEnd && s.glanceEnd > 0) { s.glanceEnd = 0 }
    if (s.glanceEnd === 0) {
      // between glances she keeps her eyes on you, wherever the camera goes, until you are behind her
      const head = this.bones.head
      if (head) {
        const hp = head.getWorldPosition(new THREE.Vector3())
        const d = this.camera.position.clone().sub(hp)
        const yaw = Math.atan2(d.x, d.z)
        const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z))
        const behind = Math.abs(yaw) > 1.75
        s.headYT = behind ? 0 : THREE.MathUtils.clamp(yaw * 0.75, -0.6, 0.6)
        s.headXT = behind ? 0 : THREE.MathUtils.clamp(-pitch * 0.55, -0.3, 0.25)
      }
    }
    // a sigh now and then: one deep breath, shoulders up, head drops and comes back
    if (t > s.nextSigh) { s.sighT0 = t; s.nextSigh = t + rnd(14, 26) }

    const sp = this.sp
    sp.sway.step(s.swayT, dt, 1.1, 0.75)
    sp.lean.step(s.leanT, dt, 0.9, 0.8)
    sp.twist.step(s.twistT, dt, 1.0, 0.7)
    sp.tilt.step(s.tiltT, dt, 1.4, 0.6)
    sp.headY.step(s.headYT, dt, 2.2, 0.62)
    sp.headX.step(s.headXT, dt, 2.2, 0.62)

    // blinking
    if (s.blink < 0 && t > s.nextBlink) { s.blink = 0; s.doubleBlink = Math.random() < 0.2 }
    let lid = 0
    if (s.blink >= 0) {
      s.blink += dt
      const T = 0.17
      const k = s.blink / T
      lid = k < 0.4 ? smooth(k / 0.4) : smooth(Math.max(0, 1 - (k - 0.4) / 0.6))
      if (s.blink > T) {
        if (s.doubleBlink) { s.doubleBlink = false; s.blink = -1; s.nextBlink = t + 0.1 }
        else { s.blink = -1; s.nextBlink = t + rnd(2.4, 5.8) }
      }
    }
    // little anime moments, one at a time, never during a hand gesture
    if (!s.cute && !s.gesture && t > s.nextCute && s.blink < 0) {
      const r = Math.random()
      const kind = r < 0.3 ? 'happy' : r < 0.55 ? 'hum' : r < 0.78 ? 'shy' : 'peek'
      const dur = kind === 'happy' ? 2.6 : kind === 'hum' ? 5.5 : kind === 'shy' ? 3.6 : 3.4
      s.cute = { kind, t: 0, dur, side: Math.random() < 0.5 ? -1 : 1 }
      if (kind === 'happy') this.marks.show('sparkle', dur)
      if (kind === 'hum') this.marks.show('note', dur)
      if (kind === 'shy') this.marks.show('heart', dur)
      s.glanceEnd = t + dur
      s.nextCute = t + dur + rnd(6, 12)
      s.nextGesture = Math.max(s.nextGesture, t + dur + 1)
    }
    if (s.cute) {
      s.cute.t += dt
      const c = s.cute
      const k = c.t / c.dur
      if (c.kind === 'happy') lid = Math.max(lid, 0.82 * smooth(Math.min(1, k / 0.15)) * smooth(Math.min(1, (1 - k) / 0.2)))
      if (c.kind === 'shy' && k > 0.62 && k < 0.7) lid = Math.max(lid, Math.sin(((k - 0.62) / 0.08) * Math.PI))
      if (c.t > c.dur) s.cute = null
    }
    // the season on her face: sleepy at sunrise, squinting in the sun, soft at sunset, rosy in the cold
    const L = atmos.look
    const since = t - Math.max(0, atmos.changedAt)
    let lidBase = 0
    if (atmos.mood === 'sunrise') lidBase = 0.18 + 0.3 * Math.max(0, 1 - since / 25)
    else lidBase = 0.2 * L.heat + 0.12 * (atmos.mood === 'sunset' ? 1 : 0) + 0.1 * L.cold
    let blush = 0.85 * L.cold + 0.35 * L.heat + (atmos.mood === 'sunset' ? 0.3 : 0)
    if (s.cute?.kind === 'shy') blush += 0.7 * Math.sin(Math.min(1, s.cute.t / s.cute.dur) * Math.PI)
    if (s.cute?.kind === 'happy') blush += 0.25
    const gg = s.gesture
    if (gg) {
      const k = gg.t / gg.dur
      const mid = smooth(Math.min(1, k / 0.25)) * smooth(Math.min(1, (1 - k) / 0.25))
      if (gg.kind === 'stretch' || gg.kind === 'yawn') lid = Math.max(lid, 0.95 * mid)
      if (gg.kind === 'blow') lid = Math.max(lid, 0.6 * mid)
      if (gg.kind === 'tired') lid = Math.max(lid, 0.58 * mid)
      if (gg.kind === 'pout') { lid = Math.max(lid, 0.42 * mid); blush += 0.35 * mid }
      if (gg.kind === 'fidget') { lid = Math.max(lid, 0.32 * mid); blush += 1.0 * mid }
      if (gg.kind === 'ribbon') lid = Math.max(lid, 0.25 * mid)
      if (gg.kind === 'startle') lid = Math.max(lid, k < 0.35 ? 1 : 0.2 * mid)
      if (gg.kind === 'catch' && k > 0.55) lid = Math.max(lid, 0.75 * smooth(Math.min(1, (k - 0.55) / 0.1)) * smooth(Math.min(1, (1 - k) / 0.15))) // happy squint
      if (gg.kind === 'startle') blush = 0
    }
    lid = Math.max(lid, lidBase)
    this.blinkU.value = lid
    if (this.face && this.blinkIdx >= 0) this.face.morphTargetInfluences![this.blinkIdx] = lid
    this.outfit?.update(dt, L.heat, L.cold, blush, windDir.value, Math.max(0, windS.value - 0.3), t)
    { const hb = this.bones.head; if (hb) this.marks.update(dt, t, hb.getWorldPosition(this.tmpH), this.camera) }
    // tell the hair where the hat is, in the hair's own space (after skinning)
    {
      const fit = this.outfit && this.hairMesh ? this.outfit.hatFit(this.tmpA, this.tmpB) : null
      const hu = this.hatU
      if (fit && this.hairMesh) {
        const inv = this.tmpM.copy(this.hairMesh.matrixWorld).invert()
        hu.uHatC.value.copy(this.tmpA).applyMatrix4(inv)
        hu.uHatUp.value.copy(this.tmpB).add(this.tmpA).applyMatrix4(inv).sub(hu.uHatC.value).normalize()
        const s = this.hairMesh.getWorldScale(this.tmpC)
        const si = 1 / Math.max(1e-4, Math.abs(s.y))
        hu.uHatR.value.set(fit.rh * si, fit.rv * si)
        hu.uHatK.value = fit.k
        hu.uHatA0.value = fit.a0 * si
        const o = this.outfit!
        if (o.skullLocal && this.bones.head) {
          hu.uSkullC.value.copy(o.skullLocal); this.bones.head.localToWorld(hu.uSkullC.value); hu.uSkullC.value.applyMatrix4(inv)
          hu.uSkullR.value.copy(o.skullR).multiplyScalar(si)
        }
        // the hat's front, in the hair's space
        this.tmpC.set(0, 0, 1).applyQuaternion(this.outfit!.cur!.headItem!.getWorldQuaternion(this.tmpQ)).add(this.tmpA).applyMatrix4(inv).sub(hu.uHatC.value)
        hu.uHatFwd.value.copy(this.tmpC).addScaledVector(hu.uHatUp.value, -this.tmpC.dot(hu.uHatUp.value)).normalize()
      } else hu.uHatK.value = 0
      // scarf: its ring in the hair's space
      const sc = this.outfit?.scarfFit(this.tmpA)
      if (sc && this.hairMesh) {
        const inv = this.tmpM.copy(this.hairMesh.matrixWorld).invert()
        hu.uScarfC.value.copy(this.tmpA).applyMatrix4(inv)
        hu.uScarfR.value.set(sc.rx, sc.rz)
        hu.uScarfK.value = sc.k
      } else hu.uScarfK.value = 0
    }

    // breath clouds in the cold: one on each exhale, a big one when she blows into her hands
    if (this.outfit && L.cold > 0.5) {
      const cyc = (t % 4.6) / 4.6
      if (s.prevCyc < 0.42 && cyc >= 0.42) this.outfit.puff(0.6)
      s.prevCyc = cyc
      if (gg?.kind === 'blow' && gg.t / gg.dur > 0.3 && gg.t / gg.dur < 0.75 && t - s.lastPuff > 0.22) { this.outfit.puff(1.2); s.lastPuff = t }
    }

    // lightning: she flinches, both hands up, eyes shut
    if (atmos.mood === 'storm' && flashBegan(t)) {
      s.gesture = { kind: 'startle', arm: 2, t: 0, dur: 1.9 }
      s.cute = null
      s.headXT = 0.12; s.headYT = -0.15; s.glanceEnd = t + 1.6
      s.nextGesture = t + 4
    }

    // hand gestures
    if (!s.gesture && t > s.nextGesture) {
      const r = Math.random()
      const pool = SEASON_GESTURES[atmos.mood] ?? []
      if (Math.random() < 0.38) {
        // one of her little scenes
        const [kind, arm, dur] = MOOD_GESTURES[Math.floor(Math.random() * MOOD_GESTURES.length)]
        const side = Math.random() < 0.5 ? -1 : 1
        s.gesture = { kind, arm: arm < 0 ? -1 : arm === 2 ? 2 : Math.random() < 0.5 ? 0 : 1, t: 0, dur }
        if (kind === 'ribbon') { s.headXT = 0.26; s.headYT = 0 }
        if (kind === 'tired') { s.headXT = 0.24; s.headYT = side * 0.08; this.marks.show('gloom', dur); this.outfit?.puff(0.7) }
        if (kind === 'pout') { s.headXT = -0.12; s.headYT = side * 0.5; s.tiltT = side * 0.12; this.marks.show('anger', dur * 0.9) }
        if (kind === 'fidget') { s.headXT = 0.2; s.headYT = side * 0.28; this.marks.show('heart', dur) }
        s.glanceEnd = t + dur - 0.2
        s.nextGesture = t + dur + rnd(3, 6)
        s.nextBlink = t + 0.1
      } else if (pool.length && Math.random() < 0.7) {
        // something that belongs to this weather
        const [kind, both, dur] = pool[Math.floor(Math.random() * pool.length)]
        const arm = both === 2 ? 2 : Math.random() < 0.5 ? 0 : 1
        s.gesture = { kind, arm, t: 0, dur }
        const sx = arm === 2 ? 1 : Math.sign(this.arms[arm]?.rest.x || 1)
        if (kind === 'catch') { s.headYT = sx * 0.42; s.headXT = -0.06 }
        if (kind === 'stretch') { s.headXT = -0.26; s.headYT = 0 }
        if (kind === 'yawn') { s.headXT = -0.16; s.headYT = 0 }
        if (kind === 'blow') { s.headXT = 0.1; s.headYT = 0 }
        if (kind === 'shade') { s.headXT = -0.06; s.headYT = 0.05 }
        if (kind === 'tuck') { s.tiltT = -sx * 0.12; s.headXT = 0.04 }
        if (kind !== 'fan' && kind !== 'rub') s.glanceEnd = t + dur - 0.3
        s.nextGesture = t + dur + rnd(3, 6)
        s.nextBlink = t + 0.1
      } else {
      const kind = (r < 0.4 ? 'tap' : r < 0.75 ? 'slide' : 'lift') as Gesture
      const arm = Math.random() < 0.5 ? 0 : 1
      s.gesture = { kind, arm, t: 0, dur: kind === 'tap' ? 1.5 : kind === 'slide' ? 3.0 : kind === 'lift' ? 3.6 : rnd(5, 7.5) }
      s.nextGesture = t + s.gesture.dur + rnd(3, 7)
      }
    }
  }

  private pose(t: number, dt: number) {
    const B = this.bones
    const get = (n: string) => B[n] ?? B[n.replace('.', '')]
    for (const [b, q] of this.rest) b.quaternion.copy(q)
    const hips = get('hips')
    if (hips) {
      if (!this.hipsRest) this.hipsRest = hips.position.clone()
      hips.position.copy(this.hipsRest)
    }
    this.character.updateMatrixWorld(true)

    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1)
    const s = this.st
    const sp = this.sp
    // slow organic drift: sums of sines at unrelated rates never line up into a loop
    const n = (a: number, b: number, c: number, o: number) => Math.sin(t * a + o) * 0.5 + Math.sin(t * b + o * 1.7) * 0.3 + Math.sin(t * c + o * 2.3) * 0.2
    // breath: quicker in, slower out; a sigh doubles it once
    const cyc = (t % 4.6) / 4.6
    let breath = cyc < 0.4 ? smooth(cyc / 0.4) : 1 - smooth((cyc - 0.4) / 0.6)
    const sighK = s.sighT0 > 0 ? Math.max(0, 1 - Math.abs(t - s.sighT0 - 1.6) / 1.6) : 0
    breath = breath * (1 + sighK * 1.6)

    // cute moments add on top of the idle, through their own springs so they ease in and out
    const cu = { hipZ: 0, hipY: 0, lean: 0, headZ: 0, headY: 0, headX: 0, shoulder: 0 }
    if (s.cute) {
      const c = s.cute
      const k = Math.min(1, c.t / c.dur)
      const env = smooth(Math.min(1, k / 0.18)) * smooth(Math.min(1, (1 - k) / 0.22))
      if (c.kind === 'happy') {
        // eyes squeezed into a smile, head tipped, shoulders up, two little hops
        cu.headZ = 0.2 * c.side * env
        cu.shoulder = 0.06 * env
        cu.hipY = Math.abs(Math.sin(k * Math.PI * 4)) * 0.016 * env * (k < 0.6 ? 1 : 0)
        cu.headX = -0.06 * env
      } else if (c.kind === 'hum') {
        // swaying to a song only she hears
        const beat = Math.sin(c.t * Math.PI * 1.5)
        cu.hipZ = beat * 0.05 * env
        cu.headZ = -beat * 0.14 * env
        cu.headX = Math.abs(Math.sin(c.t * Math.PI * 1.5)) * 0.04 * env
      } else if (c.kind === 'shy') {
        // looks away and down, then peeks back with her head tilted
        const away = k < 0.6 ? 1 : 0
        cu.headY = (away ? -0.38 * c.side : 0.08 * c.side) * env
        cu.headX = (away ? 0.2 : 0.02) * env
        cu.headZ = (away ? 0.05 : 0.16) * c.side * env
        cu.shoulder = 0.04 * env
      } else {
        // leans in to look closer, curious
        cu.lean = 0.12 * env
        cu.headZ = 0.17 * c.side * env
        cu.headX = -0.08 * env
      }
    }
    const cs = this.cuteSp
    cs.hipZ.step(cu.hipZ, dt, 2.2, 0.55); cs.lean.step(cu.lean, dt, 1.6, 0.6)
    cs.headZ.step(cu.headZ, dt, 2.4, 0.5); cs.headY.step(cu.headY, dt, 2.0, 0.6); cs.headX.step(cu.headX, dt, 2.2, 0.55)
    cs.shoulder.step(cu.shoulder, dt, 3, 0.5); cs.hipY.step(cu.hipY, dt, 6, 0.4)

    // cold: shoulders drawn up, bursts of shivering; heat: a looser, lazier sway
    const L = atmos.look
    const burst = smooth(THREE.MathUtils.clamp((Math.sin(t * 0.55) * 0.5 + Math.sin(t * 0.23 + 2) * 0.5 - 0.1) * 3, 0, 1))
    const shiver = L.cold * (0.35 + 0.65 * burst) * (Math.sin(t * 43) * 0.6 + Math.sin(t * 31 + 1.3) * 0.4)
    const g0 = s.gesture
    const gk = g0 ? g0.t / g0.dur : 0
    const gEnv = g0 ? smooth(Math.min(1, gk / 0.22)) * smooth(Math.min(1, (1 - gk) / 0.25)) : 0
    const stretchK = g0?.kind === 'stretch' ? gEnv : 0
    const startleK = g0?.kind === 'startle' ? Math.max(0, 1 - gk * 1.4) : 0
    const sway = sp.sway.x + n(0.31, 0.53, 0.97, 1) * 0.012 * (1 + L.heat * 0.6) + cs.hipZ.x + shiver * 0.006
    const lean = sp.lean.x + n(0.23, 0.41, 0.83, 4) * 0.012 + cs.lean.x
    const twist = sp.twist.x + n(0.27, 0.49, 0.71, 7) * 0.015

    // the whole upper body: hips drop and slide a little with the sway
    if (hips) {
      const sc = hips.parent?.getWorldScale(new THREE.Vector3()).x || 1
      hips.position.x += (sway * 0.02) / sc
      hips.position.y += cs.hipY.x / sc
      // a little jump when the lightning cracks; up on her toes in a stretch
      hips.position.y += (Math.sin(Math.min(1, gk / 0.3) * Math.PI) * 0.02 * (startleK > 0 ? 1 : 0) + stretchK * 0.012) / sc
    }
    this.turn(hips, X, lean)
    this.turn(hips, Z, sway)
    this.turn(get('spine'), Y, twist * 0.6)
    this.turn(get('spine'), X, 0.03 + breath * 0.012)
    this.turn(get('chest'), Y, twist * 0.4)
    this.turn(get('chest'), X, -0.05 + breath * 0.02 - sighK * 0.02 - stretchK * 0.12 + L.cold * 0.04)
    this.turn(get('chest'), Y, shiver * 0.012)
    this.turn(get('chest'), Z, -sway * 0.55)
    // head trails the body: use the lagged springs, plus its own small drift
    this.headLag.x = damp(this.headLag.x, sway, 3, dt)
    this.headLag.y = damp(this.headLag.y, twist, 3, dt)
    this.turn(get('neck'), X, -lean * 0.55 + sp.headX.x * 0.4 + sighK * 0.08)
    this.turn(get('neck'), Y, sp.headY.x * 0.45 - this.headLag.y * 0.5)
    this.turn(get('head'), Y, sp.headY.x * 0.55 + n(0.37, 0.61, 1.13, 11) * 0.035 + cs.headY.x)
    this.turn(get('head'), X, sp.headX.x * 0.6 + n(0.29, 0.67, 1.31, 13) * 0.02 - breath * 0.008 + cs.headX.x)
    this.turn(get('head'), Z, sp.tilt.x - this.headLag.x * 0.5 + n(0.19, 0.43, 0.77, 17) * 0.03 + cs.headZ.x + shiver * 0.008)
    for (const sd of ['L', 'R']) this.turn(get(`shoulder.${sd}`), Z, (sd === 'L' ? 1 : -1) * (breath * 0.012 + sighK * 0.03 + cs.shoulder.x + L.cold * 0.07 + startleK * 0.08 + shiver * 0.01))

    // arms: wrists on the sill, carried by springs so every move has follow-through
    const g = s.gesture
    if (g) g.t += dt
    if (g && g.arm === -1 && g.t > g.dur) s.gesture = null // face-and-body scenes end here (no hand to end them)
    this.arms.forEach((arm, i) => {
      const sx = Math.sign(arm.rest.x)
      const w = arm.rest.clone()
      // hands never sit perfectly still on the sill
      w.x += n(0.21, 0.37, 0.59, 20 + i * 5) * 0.012
      w.z += n(0.17, 0.33, 0.51, 30 + i * 5) * 0.015
      let tipLift = 0
      let waving = 0
      let cheek = 0
      // cold: hands drawn in toward her body on the sill
      w.x *= 1 - 0.22 * L.cold
      let custom: { w: THREE.Vector3; tip: THREE.Vector3; pole: THREE.Vector3; env: number } | null = null
      if (g && (g.arm === i || g.arm === 2) && !['tap', 'slide', 'lift', 'cheek'].includes(g.kind)) {
        const k = g.t / g.dur
        const env = g.kind === 'startle' ? smooth(Math.min(1, k / 0.08)) * smooth(Math.min(1, (1 - k) / 0.45)) : smooth(Math.min(1, k / 0.22)) * smooth(Math.min(1, (1 - k) / 0.25))
        const H = get('head')!.getWorldPosition(new THREE.Vector3())
        const mouth = this.outfit ? this.outfit.mouthWorld(new THREE.Vector3()) : H.clone().add(new THREE.Vector3(0.015, 0.015, 0.1))
        const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
        const down = V(sx * 0.7, -1, 0.25)
        switch (g.kind) {
          case 'blow': { // cupped hands in front of her mouth
            const ww = mouth.clone().add(V(sx * 0.035, -0.075, 0.05))
            custom = { w: ww, tip: ww.clone().add(V(-sx * 0.02, 0.1, 0.0)), pole: down, env }
            break
          }
          case 'rub': { // rubbing her hands together in front of her chest
            const ww = V(sx * 0.05 + Math.sin(t * 9 + i * Math.PI) * 0.014, 1.07, 0.27)
            custom = { w: ww, tip: ww.clone().add(V(-sx * 0.05, 0.08, 0.03)), pole: down, env }
            break
          }
          case 'catch': { // palm out to the side, catching a flake or a drop
            const ww = V(sx * 0.31, 1.1 + Math.sin(k * Math.PI * 3) * 0.01, 0.12)
            custom = { w: ww, tip: ww.clone().add(V(sx * 0.03, 0.005, 0.13)), pole: V(sx, -0.8, -0.3), env }
            break
          }
          case 'fan': { // fanning her face with her hand
            const ww = H.clone().add(V(sx * 0.15, 0.02, 0.13))
            custom = { w: ww, tip: ww.clone().add(V(-sx * 0.02 + Math.sin(t * 13) * 0.06, 0.12, 0.0)), pole: down, env }
            break
          }
          case 'shade': { // hand over her eyes against the sun
            const ww = H.clone().add(V(sx * 0.11, 0.135, 0.16))
            custom = { w: ww, tip: H.clone().add(V(-sx * 0.01, 0.175, 0.2)), pole: down, env }
            break
          }
          case 'stretch': { // both arms up over her head
            const ww = H.clone().add(V(sx * 0.17, 0.2, -0.01))
            custom = { w: ww, tip: ww.clone().add(V(-sx * 0.03, 0.14, -0.01)), pole: V(sx, 0.2, -0.6), env }
            break
          }
          case 'yawn': { // a hand over a yawn
            const ww = mouth.clone().add(V(sx * 0.045, -0.065, 0.06))
            custom = { w: ww, tip: mouth.clone().add(V(-sx * 0.025, 0.0, 0.035)), pole: down, env }
            break
          }
          case 'tuck': { // tucking hair behind her ear
            const ear = H.clone().add(V(sx * 0.075, 0.075, 0.04))
            const ww = ear.clone().add(V(sx * 0.03, -0.08, 0.05))
            custom = { w: ww, tip: ear.clone().add(V(0, 0.04 + Math.sin(k * Math.PI) * 0.02, -0.035)), pole: down, env }
            break
          }
          case 'ribbon': { // straightening the ribbon at her collar, fingers fussing with it
            const nk = get('neck')!.getWorldPosition(new THREE.Vector3())
            const bowP = nk.clone().add(V(0, -0.05, 0.1))
            const fuss = Math.sin(t * 7) * 0.006 * env
            const ww = bowP.clone().add(V(sx * 0.03 + fuss, -0.055, 0.035))
            custom = { w: ww, tip: bowP.clone().add(V(sx * 0.004 - fuss, 0.0, 0.012)), pole: down, env }
            break
          }
          case 'fidget': { // flustered: hands together at her chest, fingers fidgeting
            const ww = V(sx * 0.035 + Math.sin(t * 6 + i * 2) * 0.006, 1.05, 0.26)
            custom = { w: ww, tip: ww.clone().add(V(-sx * 0.04, 0.07 + Math.sin(t * 8 + i) * 0.008, 0.02)), pole: down, env }
            break
          }
          case 'startle': { // both hands up to her chest
            const ww = V(sx * 0.065, 1.17, 0.23)
            custom = { w: ww, tip: ww.clone().add(V(-sx * 0.02, 0.1, 0.02)), pole: down, env }
            break
          }
        }
        if (custom) w.lerp(custom.w, custom.env)
        if (g.t > g.dur) s.gesture = null
      } else if (g && g.arm === i) {
        const k = g.t / g.dur
        if (g.kind === 'tap') {
          const env = Math.sin(Math.min(k, 1) * Math.PI)
          tipLift = Math.max(0, Math.sin(k * Math.PI * 4)) * 0.03 * env
        } else if (g.kind === 'slide') {
          const env = smooth(Math.min(1, k / 0.35)) * smooth(Math.min(1, (1 - k) / 0.35))
          w.x += -sx * 0.08 * env
          w.z += 0.035 * env
        } else if (g.kind === 'cheek') {
          // chin in the hand: the wrist rises under the jaw, the elbow stays down toward the sill
          const env = smooth(Math.min(1, k / 0.18)) * smooth(Math.min(1, (1 - k) / 0.18))
          const head = get('head')!.getWorldPosition(new THREE.Vector3())
          w.lerp(head.add(new THREE.Vector3(sx * 0.03, -0.035, 0.095)), env)
          cheek = env
        } else {
          // a small wave: lift off the sill, wave a few times, settle back
          const env = smooth(Math.min(1, k / 0.25)) * smooth(Math.min(1, (1 - k) / 0.25))
          w.lerp(new THREE.Vector3(sx * 0.2, 1.1, 0.24), env)
          waving = env
        }
        if (g.t > g.dur) s.gesture = null
      }
      const spg = this.armSp[i]
      spg.x.step(w.x, dt, 3.2, 0.72); spg.y.step(w.y, dt, 3.2, 0.72); spg.z.step(w.z, dt, 3.2, 0.72)
      arm.cur.set(spg.x.x, spg.y.x, spg.z.x)
      const lifted = arm.cur.y - arm.rest.y
      const tip = arm.cur.clone().add(new THREE.Vector3(-sx * 0.1, -0.012 + tipLift, 0.11))
      if (lifted > 0.05) {
        const wv = waving * Math.sin(t * 8.5) * 0.06
        tip.copy(arm.cur).add(new THREE.Vector3(-sx * (0.02 + cheek * 0.03) + wv, 0.15, 0.03 - cheek * 0.09))
      }
      // elbows drift out and back with the sway, so the arms never lock
      // elbows drift out and back with the sway; when the chin rests on the hand the elbow points down to the sill
      const pole = new THREE.Vector3(sx * (1 + sway * 4 * sx) * (1 - cheek * 0.6), -0.6 - cheek * 0.8, -0.8 + n(0.25, 0.45, 0.7, 40 + i) * 0.15 + cheek * 0.5)
      if (custom) {
        // the hand points where the gesture needs it; the elbow swings to suit
        const off = custom.tip.clone().sub(custom.w)
        tip.lerp(arm.cur.clone().add(off), custom.env)
        pole.lerp(custom.pole, custom.env)
      }
      this.solveArm(arm, arm.cur, tip, pole)
    })
  }

  /* ---------------------------------------------------------------- frame */

  /** frame-rate governor: aims for 60 fps. When frames run long for a couple of seconds it steps quality
      down one notch (render resolution, mirror size and refresh, bloom, shadows); on fast, high-refresh
      screens it steps back up. Each step is small, so it never visibly jumps. */
  private perf = { acc: 0, n: 0, level: 0, fast: 0, floor: 0 }
  private shadowEvery = isMobile ? 2 : 1
  private frameNo = 0
  private applyLevel(l: number) {
    // order of sacrifice: the mirror first, then glow, then shadows; her sharpness (render resolution) last,
    // and never below a crisp floor, so she always stays HD
    const dpr = window.devicePixelRatio
    const top = Math.min(dpr, isMobile ? 1.75 : 2)
    const floor = Math.min(dpr, isMobile ? 1.35 : 1.5)
    const ratio = [top, top, top, top, top, (top + floor) / 2, floor][l]
    this.renderer.setPixelRatio(ratio)
    const r = this.refl
    if (r) {
      const tiers: [number, number][] = isMobile
        ? [[0.5, 2], [0.38, 2], [0.3, 3], [0.25, 3], [0.22, 4], [0.2, 4], [0.18, 4]]
        : [[1, 1], [0.7, 1], [0.5, 2], [0.4, 2], [0.33, 3], [0.3, 3], [0.25, 3]]
      r.setQuality(...tiers[l])
    }
    this.bloom.enabled = l < 3 && !new URLSearchParams(location.search).has('nobloom')
    // shadows are never switched off (that would rebuild every shader and freeze the page): instead
    // the shadow maps are refreshed less often
    this.shadowEvery = l >= 4 ? 3 : isMobile ? 2 : 1
    this.resize()
  }
  private adapt(raw: number) {
    const p = this.perf
    if (p.level >= 9 || this.time.value < 4 || raw > 0.25) return // ignore the loading hitch and tab switches
    p.acc += raw; p.n++
    if (p.acc < 1.5) return
    const avg = p.acc / p.n
    p.acc = 0; p.n = 0
    if (avg > 1 / 54 && p.level < 6) {
      p.level++; p.fast = 0
      this.applyLevel(p.level)
    } else if (avg < 1 / 80 && p.level > 0) {
      // only on screens fast enough to show there is room to spare
      if (++p.fast >= 3) { p.fast = 0; p.level--; this.applyLevel(p.level) }
    } else p.fast = 0
  }

  setPointer(x: number, y: number) {
    this.pointer.set(x, y)
  }
  setDolly(v: number) {
    this.dolly = v
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    this.renderer.setSize(w, h, false)
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio())
      this.composer.setSize(w, h)
      this.bloom.resolution.set(w / 2, h / 2)
      this.grade.uniforms.uRes.value.set(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio())
    }
    this.camera.aspect = w / h
    if (this.closet) {
      if (this.closetSide === 'bottom') this.camera.setViewOffset(w, h, 0, h * 0.28, w, h)
      else this.camera.setViewOffset(w, h, w * 0.17, 0, w, h)
    }
    // keep her and the window in frame on narrow screens
    const portrait = w / h < 0.9
    this.camera.fov = portrait ? 40 : 32
    this.camera.updateProjectionMatrix()
  }

  private frame = () => {
    if (!this.running) return
    this.raf = requestAnimationFrame(this.frame)
    const raw = this.clock.getDelta()
    const dt = Math.min(raw, 0.05)
    this.adapt(raw)
    const t = this.reduced ? this.time.value : this.time.value + dt
    if (new URLSearchParams(location.search).has('noadapt')) this.perf.level = 9
    this.time.value = t

    const nm = autoStep(t)
    if (nm) this.setMood(nm)
    stepAtmos(t, dt)
    const L = atmos.look
    windBase.value = L.wind
    stepWeather(t, dt)
    stepWind(t)
    // the wind turns: her hair and clothes get it in their own space
    this.windU.value.copy(windDir.value).applyQuaternion(this.rootInv)
    // sky changed: rebuild the reflections of it (a few times while it eases over)
    if (this.envAt.length && t >= this.envAt[0]) {
      this.envAt.shift()
      this.envGlow.color.setRGB(1.0, 0.7, 0.42).multiplyScalar(6 * L.lamps + 0.001)
      const old = this.scene.environment
      this.scene.environment = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 400).texture
      old?.dispose()
    }
    // snow cover needs a hook on every outdoor material; add it once snow is on its way
    if (L.snow > 0.01 && (t - this.snowAt > 2 || !this.snowReady)) { snowify(this.scene); this.snowReady = true; this.snowAt = t }
    if ((this.clockTick += dt) > 1) { this.clockTick = 0; this.interior?.update() }
    rainU.value = weather.rain
    // dry ground mirrors nothing: skip the whole mirror pass until it is wet again
    if (this.refl) this.refl.mirror.visible = wetU.value > 0.015
    {
      const r = weather.rain
      const fog = this.scene.fog as THREE.FogExp2
      fog.density = L.fog + 0.03 * r * (1 - L.day * 0.6)
      fog.color.setRGB(L.fogCol[0] + 0.02 * r, L.fogCol[1] + 0.02 * r, L.fogCol[2] + 0.02 * r)
      const fl = atmos.flash
      if (this.moonLight) {
        const ml = this.moonLight
        ml.intensity = L.lightI * (1 - 0.6 * r) + fl * 5
        ml.color.setRGB(L.lightCol[0], L.lightCol[1], L.lightCol[2]).lerp(new THREE.Color(0.8, 0.85, 1), Math.min(1, fl))
        const d = L.lightDir
        ml.target.position.set(0, 0, -6)
        ml.position.set(d[0] * 60, Math.max(d[1], 0.06) * 60, -6 + d[2] * 60)
        this.MOON_W.set(d[0], d[1], d[2])
      }
      this.hemi.color.setRGB(L.hemiSky[0], L.hemiSky[1], L.hemiSky[2])
      this.hemi.groundColor.setRGB(L.hemiGround[0], L.hemiGround[1], L.hemiGround[2])
      this.hemi.intensity = L.hemiI + fl * 2.2
      this.keyLamp.intensity = 26 * L.lamps
      this.rimU.uLampI.value = L.lamps
      this.rimU.uMoonC.value.set(L.lightCol[0], L.lightCol[1], L.lightCol[2]).multiplyScalar(0.62 / Math.max(0.3, Math.max(L.lightCol[0], L.lightCol[1], L.lightCol[2]))).addScalar(fl * 0.6)
      this.rimU.uDayC.value = L.day
      this.grade.uniforms.uDay.value = L.day
      this.scene.environmentIntensity = L.env
      // sunlit white siding must not glow like a lamp
      this.bloom.threshold = 1.25 + L.day * 2.2
      this.bloom.strength = 0.6 - L.day * 0.25
      if (!this.wasRaining && weather.target > 0.5 && r > 0.15) {
        // the first drops: she looks up at the sky for a moment
        this.wasRaining = true
        this.st.headXT = -0.32; this.st.headYT = 0.12; this.st.glanceEnd = t + 2.6; this.st.nextGlance = t + 7
        this.st.nextBlink = t + 0.4
      }
      if (weather.target < 0.5 && r < 0.1) this.wasRaining = false
    }
    if (this.bones.hips) {
      this.behave(t, dt)
      this.pose(t, dt)
    }

    // camera: standing in the room, a little parallax with the pointer, a slow dolly toward the window on scroll
    this.pointerS.x = damp(this.pointerS.x, this.pointer.x, 2.5, dt)
    this.pointerS.y = damp(this.pointerS.y, this.pointer.y, 2.5, dt)
    const portrait = this.camera.aspect < 0.9
    // opening: lights come up from black while the camera glides from the back of the room to the window
    const ik = intro.start < 0 ? 0 : Math.min(1, (t - intro.start) / 3.6)
    const glide = 1 - Math.pow(1 - ik, 3)
    const lightUp = intro.start < 0 ? 0 : Math.min(1, (t - intro.start) / 1.8)
    this.renderer.toneMappingExposure = (0.06 + 0.94 * smooth(lightUp)) * L.exposure
    if (ik > 0.8 && !this.greeted) {
      // she notices you: looks straight over, then a small wave
      this.greeted = true
      this.st.headYT = 0; this.st.headXT = -0.03; this.st.glanceEnd = 0
      this.st.nextGlance = t + 4
      this.st.gesture = { kind: 'lift', arm: 1, t: 0, dur: 3.2 }
      this.st.nextGesture = t + 9
      this.st.nextBlink = t + 0.2
    }
    if (this.mode === 'window') {
      const dist = (portrait ? 2.15 : 2.7) - this.dolly * (portrait ? 0.5 : 0.8) + (1 - glide) * (portrait ? 1.8 : 2.2)
      this.camera.position.set(this.pointerS.x * 0.14, 1.34 + this.pointerS.y * 0.05 + (1 - glide) * 0.22, dist)
      this.camera.lookAt(this.pointerS.x * 0.04, portrait ? 1.13 : 1.17, 0)
    } else {
      if (this.mode === 'orbit' && !this.closet && !this.controls.autoRotate && this.time.value - this.lastInteract > 4) this.controls.autoRotate = true
      if (this.mode === 'free' && (this.keys.size || this.move.lengthSq() > 0)) {
        // WASD / arrows fly the camera and its target together; Q/E go down/up
        const fwd = new THREE.Vector3()
        this.camera.getWorldDirection(fwd)
        const right = new THREE.Vector3().crossVectors(fwd, this.camera.up).normalize()
        const mv = new THREE.Vector3()
        const k = this.keys
        if (k.has('w') || k.has('arrowup')) mv.add(fwd)
        if (k.has('s') || k.has('arrowdown')) mv.sub(fwd)
        if (k.has('d') || k.has('arrowright')) mv.add(right)
        if (k.has('a') || k.has('arrowleft')) mv.sub(right)
        if (k.has('e')) mv.y += 1
        if (k.has('q')) mv.y -= 1
        // on-screen pad: x = right, y = up, z = forward
        mv.addScaledVector(fwd, this.move.z).addScaledVector(right, this.move.x)
        mv.y += this.move.y
        mv.multiplyScalar(dt * 2.4)
        this.camera.position.add(mv)
        this.controls.target.add(mv)
      }
      this.controls.update()
      // don't let the camera sit inside the window wall: pass only through the opening
      const cp = this.camera.position
      const z0 = WALL_Z - 0.06, z1 = WALL_Z + WALL_D + 0.06
      if (this.mode === 'orbit' && !this.closet && cp.z > z0 && cp.z < z1) {
        const inOpening = Math.abs(cp.x) < WIN_W - 0.05 && cp.y > SILL_Y + 0.05 && cp.y < WIN_TOP - 0.05
        if (!inOpening && Math.abs(cp.x) < 3.5) {
          const toRoom = this.lastCamZ > (z0 + z1) / 2
          const nz = toRoom ? z1 : z0
          this.controls.target.z += nz - cp.z
          cp.z = nz
        }
      }
      // dressing her: the view can slide, but stays on her
      if (this.closet) {
        const tg = this.controls.target, lim = new THREE.Vector3(0, 1.0, 0.05)
        const d = tg.clone().sub(lim)
        d.x = THREE.MathUtils.clamp(d.x, -0.45, 0.45); d.y = THREE.MathUtils.clamp(d.y, -0.7, 0.6); d.z = THREE.MathUtils.clamp(d.z, -0.45, 0.45)
        tg.copy(lim).add(d)
      }
      this.collideCamera(cp)
      this.lastCamZ = cp.z
    }
    this.camera.updateMatrixWorld()
    this.outlineU.uW.value = Math.min(0.0024, 0.0011 + 0.00045 * this.camera.position.distanceTo(this.character.position.clone().setY(1.2)))
    {
      const vm = this.camera.matrixWorldInverse
      const toV = (v: THREE.Vector3, out: THREE.Vector3) => out.copy(v).transformDirection(vm)
      toV(this.MOON_W, this.rimU.uMoonV.value)
      toV(this.LAMP_W, this.rimU.uLampV.value)
      toV(this.ROOM_W, this.rimU.uRoomV.value)
    }
    {
      // where the sun is on screen, for the light shafts
      const d = L.lightDir
      const sp3 = this.camera.position.clone().add(new THREE.Vector3(d[0], d[1], d[2]).multiplyScalar(200)).project(this.camera)
      const front = sp3.z < 1
      const edge = 1 - smooth(THREE.MathUtils.clamp((Math.max(Math.abs(sp3.x), Math.abs(sp3.y)) - 0.9) / 0.6, 0, 1))
      this.rays.uniforms.uSun.value.set(sp3.x * 0.5 + 0.5, sp3.y * 0.5 + 0.5)
      this.rays.uniforms.uI.value = front ? L.rays * edge : 0
      this.rays.uniforms.uAspect.value = this.camera.aspect
      this.rays.uniforms.uCol.value.set(L.lightCol[0], L.lightCol[1], L.lightCol[2])
    }
    this.frameNo++
    this.renderer.shadowMap.needsUpdate = this.frameNo % this.shadowEvery === 0
    this.composer.render()
    // catalogue pictures, one per frame, after the frame itself (never more than ~2 ms of work)
    // catalogue pictures: every frame while there is time to spare, otherwise every few frames
    if (this.thumbQ.length && (raw < (isMobile ? 0.03 : 0.025) || this.frameNo % 6 === 0)) this.renderThumb()
  }

  start() {
    if (this.running || this.disposed) return
    this.running = true
    this.clock.getDelta()
    this.frame()
  }
  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
  }
  dispose() {
    this.stop()
    this.controls.dispose()
    window.removeEventListener('keydown', this.onKey)
    window.removeEventListener('keyup', this.onKey)
    this.disposed = true
    this.renderer.dispose()
  }
}

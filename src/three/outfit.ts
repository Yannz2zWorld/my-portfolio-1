import * as THREE from 'three'
import { LookSet, LOOKS, mannequin, type BodyFit, type Look } from './wardrobe'

/*
  Her outfit: dresses her in a look from the wardrobe (see wardrobe.ts), measuring her once so every
  piece fits; swaps looks with a small pop; keeps the winter jacket, rosy cheeks and cold breath.
*/

type Lit = (mat: THREE.Material, name: string) => void

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}

export class Outfit {
  /** 0..1: the blouse turns into a quilted winter jacket (done in her clothing shader) */
  coatU = { value: 0 }
  blushU = { value: 0 }
  private puffs: { s: THREE.Sprite; t: number; life: number; v: THREE.Vector3 }[] = []
  private puffTex: THREE.Texture
  private mouth = new THREE.Object3D()
  private cheeks: THREE.Mesh[] = []

  private fit: BodyFit
  skullLocal?: THREE.Vector3
  skullR = new THREE.Vector3(0.1, 0.1, 0.1)
  cur?: LookSet
  private old?: LookSet
  private curK = 0; private curV = 0; private oldK = 0
  private ramp: THREE.Texture
  private lit: Lit

  constructor(
    private scene: THREE.Scene,
    readonly bones: Record<string, THREE.Bone>,
    private face: THREE.SkinnedMesh | undefined,
    ramp: THREE.Texture,
    lit: Lit,
    private costume?: THREE.SkinnedMesh,
    private hair: THREE.SkinnedMesh[] = [],
  ) {
    this.ramp = ramp; this.lit = lit
    const head = bones.head
    // where her face is: cheeks and mouth from the face mesh itself
    const fp = this.facePoints()

    this.fit = this.measure(fp)

    /* ---- cheeks: a soft rosy blush that comes with the cold, the heat, and shyness ---- */
    {
      const tex = canvasTex(64, 64, (g) => {
        const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
        grd.addColorStop(0, 'rgba(255,120,130,0.85)')
        grd.addColorStop(0.55, 'rgba(255,130,140,0.35)')
        grd.addColorStop(1, 'rgba(255,140,150,0)')
        g.fillStyle = grd; g.fillRect(0, 0, 64, 64)
        // anime hatching on the blush
        g.strokeStyle = 'rgba(230,80,100,0.5)'; g.lineWidth = 2.5
        for (const x of [22, 32, 42]) { g.beginPath(); g.moveTo(x + 4, 24); g.lineTo(x - 4, 40); g.stroke() }
      })
      const bm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, toneMapped: false })
      for (const c of fp.cheeks) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.026), bm)
        m.position.copy(c.p)
        m.lookAt(c.p.clone().add(c.n))
        m.renderOrder = 9
        this.scene.add(m)
        if (head) head.attach(m)
        this.cheeks.push(m)
      }
    }

    /* ---- breath ---- */
    this.mouth.position.copy(fp.mouth)
    this.scene.add(this.mouth)
    if (head) head.attach(this.mouth)
    this.puffTex = canvasTex(64, 64, (g) => {
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      grd.addColorStop(0, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64)
    })
  }

  /** cheek points (with their surface normals) and mouth, from the skinned face at rest */
  private facePoints() {
    const f = this.face
    const out = { cheeks: [] as { p: THREE.Vector3; n: THREE.Vector3 }[], mouth: new THREE.Vector3(0.01, 1.3, 0.19), center: new THREE.Vector3(0.01, 1.37, 0.1), top: 1.47 }
    if (!f) return out
    f.updateMatrixWorld(true)
    const pos = f.geometry.getAttribute('position')
    const v = new THREE.Vector3()
    const pts: THREE.Vector3[] = []
    const box = new THREE.Box3()
    for (let i = 0; i < pos.count; i++) {
      f.getVertexPosition(i, v)
      v.applyMatrix4(f.matrixWorld)
      pts.push(v.clone()); box.expandByPoint(v)
    }
    const h = box.max.y - box.min.y
    const cx = (box.min.x + box.max.x) / 2
    out.center.set(cx, box.min.y + h * 0.55, (box.min.z + box.max.z) / 2)
    out.top = box.max.y
    // cheeks: about a third up from the chin, out to either side, on the front of the face
    const cy = box.min.y + h * 0.33
    for (const sd of [-1, 1]) {
      let best: THREE.Vector3 | null = null
      for (const p of pts) {
        if (Math.abs(p.y - cy) > h * 0.04) continue
        if ((p.x - cx) * sd < h * 0.17 || (p.x - cx) * sd > h * 0.3) continue
        if (!best || p.z > best.z) best = p
      }
      if (best) {
        const n = new THREE.Vector3(sd * 0.45, 0.1, 1).normalize()
        out.cheeks.push({ p: best.clone().addScaledVector(n, 0.003), n })
      }
    }
    // mouth: low on the centre line, the front-most point
    const my = box.min.y + h * 0.2
    let m: THREE.Vector3 | null = null
    for (const p of pts) {
      if (Math.abs(p.y - my) > h * 0.04 || Math.abs(p.x - cx) > h * 0.06) continue
      if (!m || p.z > m.z) m = p
    }
    if (m) out.mouth.copy(m).add(new THREE.Vector3(0, 0, 0.01))
    return out
  }

  mouthWorld(out: THREE.Vector3) {
    return this.mouth.getWorldPosition(out)
  }

  /** a breath cloud from her mouth */
  puff(strength = 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puffTex, transparent: true, depthWrite: false, opacity: 0, color: '#eef3ff' }))
    this.mouthWorld(s.position)
    s.scale.setScalar(0.03)
    s.renderOrder = 8
    this.scene.add(s)
    this.puffs.push({ s, t: 0, life: 1.6 + strength * 0.6, v: new THREE.Vector3((Math.random() - 0.5) * 0.04, 0.05, 0.16 * strength) })
  }

  /** measure her once: hair shell, eyes, ears, collar, the front of the blouse */
  private measure(fp: { center: THREE.Vector3; top: number }): BodyFit {
    const C = fp.center
    const pts: THREE.Vector3[] = []
    const f = this.face
    if (f) {
      const pos = f.geometry.getAttribute('position'); const v = new THREE.Vector3()
      for (let i = 0; i < pos.count; i++) { f.getVertexPosition(i, v); v.applyMatrix4(f.matrixWorld); pts.push(v.clone()) }
    }
    let minY = Infinity
    for (const p of pts) minY = Math.min(minY, p.y)
    const h = fp.top - (isFinite(minY) ? minY : fp.top - 0.22)
    const eyeY = fp.top - h * 0.53
    // front of the eyes: the front-most point a little to the side of the centre line at eye level
    let eyeZ = C.z + 0.09
    for (const p of pts) if (Math.abs(p.y - eyeY) < 0.008 && Math.abs(p.x - C.x) > 0.028 && Math.abs(p.x - C.x) < 0.06) eyeZ = Math.max(eyeZ, p.z)
    // bridge of the nose sits further forward: keep the glasses clear of it
    for (const p of pts) if (Math.abs(p.y - eyeY) < 0.01 && Math.abs(p.x - C.x) < 0.012) eyeZ = Math.max(eyeZ, p.z - 0.006)
    let earX = 0.095
    for (const p of pts) if (Math.abs(p.y - (eyeY - 0.02)) < 0.01) earX = Math.max(earX, Math.abs(p.x - C.x))
    // the collar and the chest from the blouse itself
    const cpts: THREE.Vector3[] = []
    const c = this.costume
    if (c) {
      c.updateMatrixWorld(true)
      const pos = c.geometry.getAttribute('position'); const v = new THREE.Vector3()
      for (let i = 0; i < pos.count; i += 2) { c.getVertexPosition(i, v); v.applyMatrix4(c.matrixWorld); if (v.y > 0.95 && v.y < 1.3) cpts.push(v.clone()) }
    }
    const collarY = Math.min(eyeY - 0.118, fp.top - 0.235)
    // the collar only: keep clear of the shoulders out to the side
    const sec = cpts.filter((p) => Math.abs(p.y - collarY) < 0.01 && Math.abs(p.x - C.x) < 0.115)
    const box = new THREE.Box3(); for (const p of sec) box.expandByPoint(p)
    const collarC = sec.length ? new THREE.Vector3(C.x, collarY, (box.min.z + box.max.z) / 2) : new THREE.Vector3(C.x, collarY, C.z)
    // outer radius of the collar all the way round (36 directions, smoothed), for scarves and necklaces
    const NB = 36
    const prof = new Array(NB).fill(0)
    for (const p of sec) {
      const a = Math.atan2(p.x - collarC.x, p.z - collarC.z)
      const k = ((Math.round((a / (Math.PI * 2)) * NB) % NB) + NB) % NB
      prof[k] = Math.max(prof[k], Math.hypot(p.x - collarC.x, p.z - collarC.z))
    }
    for (let i = 0; i < NB; i++) if (!prof[i]) prof[i] = Math.max(prof[(i + NB - 1) % NB], prof[(i + 1) % NB], 0.09)
    const sm = prof.map((_, i) => (prof[(i + NB - 1) % NB] + prof[i] * 2 + prof[(i + 1) % NB]) / 4)
    const collarAt = (a: number) => {
      const f = ((a / (Math.PI * 2)) * NB % NB + NB) % NB
      const i = Math.floor(f), j = (i + 1) % NB, u = f - i
      return sm[i] * (1 - u) + sm[j] * u
    }
    const collarR = new THREE.Vector2(collarAt(Math.PI / 2), collarAt(0))
    const chestZ = (y: number) => {
      let z = collarC.z + collarR.y
      let found = false
      for (const p of cpts) if (Math.abs(p.y - y) < 0.01 && Math.abs(p.x - C.x) < 0.025) { z = found ? Math.max(z, p.z) : p.z; found = true }
      return z
    }
    const backZ = (y: number) => {
      let z = collarC.z - collarR.y
      let found = false
      for (const p of cpts) if (Math.abs(p.y - y) < 0.012 && Math.abs(p.x - C.x) < 0.03) { z = found ? Math.min(z, p.z) : p.z; found = true }
      return z
    }
    // the outside of the hair round the top of her head, so bands and flowers sit on it, not in it
    const shellC = new THREE.Vector3(C.x, fp.top - 0.072, C.z)
    const AZ = 24, EL = 8
    const bins: number[][] = Array.from({ length: AZ * EL }, () => [])
    for (const hm of this.hair) {
      hm.updateMatrixWorld(true)
      const pos = hm.geometry.getAttribute('position'); const v = new THREE.Vector3()
      for (let i = 0; i < pos.count; i += 2) {
        hm.getVertexPosition(i, v); v.applyMatrix4(hm.matrixWorld).sub(shellC)
        const r = v.length()
        if (r > 0.26 || r < 0.02) continue
        const el = Math.asin(v.y / r)
        if (el < -0.35) continue
        const az = Math.atan2(v.x, v.z)
        const a = ((Math.floor(((az + Math.PI) / (Math.PI * 2)) * AZ) % AZ) + AZ) % AZ
        const e = Math.min(EL - 1, Math.floor(((el + 0.35) / (Math.PI / 2 + 0.35)) * EL))
        bins[e * AZ + a].push(r)
      }
    }
    // 97th percentile per direction: the outer surface, not the odd stray strand
    const hr = bins.map((b) => { if (!b.length) return 0; b.sort((x, y) => x - y); return b[Math.floor(b.length * 0.97)] })
    for (let pass = 0; pass < 3; pass++)
      for (let e = 0; e < EL; e++) for (let a = 0; a < AZ; a++) {
        const k = e * AZ + a
        if (!hr[k]) hr[k] = Math.max(hr[e * AZ + (a + 1) % AZ], hr[e * AZ + (a + AZ - 1) % AZ], e > 0 ? hr[k - AZ] : 0, e < EL - 1 ? hr[k + AZ] : 0)
      }
    const hairR = (d: THREE.Vector3) => {
      const n = d.clone().normalize()
      const el = Math.asin(THREE.MathUtils.clamp(n.y, -1, 1)), az = Math.atan2(n.x, n.z)
      const fa = ((az + Math.PI) / (Math.PI * 2)) * AZ - 0.5, fe = THREE.MathUtils.clamp(((el + 0.35) / (Math.PI / 2 + 0.35)) * EL - 0.5, 0, EL - 1)
      const a0 = Math.floor(fa), e0 = Math.floor(fe), ua = fa - a0, ue = fe - e0
      const g = (a: number, e: number) => hr[Math.min(EL - 1, e) * AZ + (((a % AZ) + AZ) % AZ)] || 0.12
      return (g(a0, e0) * (1 - ua) + g(a0 + 1, e0) * ua) * (1 - ue) + (g(a0, e0 + 1) * (1 - ua) + g(a0 + 1, e0 + 1) * ua) * ue
    }
    // the skull (upper face mesh as an ellipsoid): hair pressed under a hat never goes inside it
    // centred on the head, as wide as the temples, as tall as the crown, as far forward as the forehead
    // (taken above the brows, so the nose does not count)
    const skullC = shellC.clone()
    let rx = 0.08, ry = 0.06, rz = 0.08
    for (const p of pts) {
      if (p.y > eyeY) rx = Math.max(rx, Math.abs(p.x - skullC.x))
      if (p.y > eyeY + 0.02) rz = Math.max(rz, p.z - skullC.z)
      ry = Math.max(ry, p.y - skullC.y)
    }
    const skullR = new THREE.Vector3(rx, ry, rz)
    if (this.bones.head) this.skullLocal = this.bones.head.worldToLocal(skullC.clone())
    this.skullR = skullR
    const bindInv = new Map<THREE.Object3D, THREE.Matrix4>()
    for (const b of Object.values(this.bones)) { b.updateMatrixWorld(true); bindInv.set(b, b.matrixWorld.clone().invert()) }
    return {
      shellC, rh: 0.122, rv: 0.14, hairR, collarAt, bindInv, backZ,
      eyeY, eyeZ, eyeX: 0.036,
      earY: eyeY - 0.025, earX: earX + 0.004, earZ: C.z - 0.005,
      collarC, collarR, chestZ, cx: C.x,
    }
  }

  /** a look's pieces on a dress form, in another scene, for a catalogue picture */
  showcase(look: Look, scene: THREE.Scene, parts: { head: boolean; top: boolean; skirt: boolean }) {
    const set = new LookSet(look, this.fit, this.ramp, this.lit, this.bones, scene, true)
    const form = mannequin(this.fit, look, this.ramp, parts)
    scene.add(form)
    return { set, form, fit: this.fit }
  }

  /** build a look's pieces without wearing them (tiny, for compiling their shaders) */
  preview(look: Look) {
    const set = new LookSet(look, this.fit, this.ramp, this.lit, this.bones, this.scene)
    set.setScale(0.001)
    set.group.traverse((o) => { o.visible = true })
    for (const o of set.rootsListPublic) { o.visible = true; o.traverse((c) => { c.visible = true }) }
    return set
  }

  /** dress her in a look; the old pieces pop off as the new ones pop on */
  wear(look: Look) {
    if (this.cur?.look.id === look.id) return
    if (this.old) this.old.dispose()
    this.old = this.cur; this.oldK = this.curK
    this.cur = new LookSet(look, this.fit, this.ramp, this.lit, this.bones, this.scene)
    this.cur.setScale(0.0001)
    this.curK = 0; this.curV = 0
  }
  get look() { return this.cur?.look ?? LOOKS[0] }

  /** where the hat is (world centre and up), how big inside, how far it has popped on */
  hatFit(c: THREE.Vector3, up: THREE.Vector3) {
    const set = this.cur
    if (!set || !set.fit || !set.headItem || this.curK < 0.02) return null
    const o = set.headItem
    o.getWorldPosition(c)
    up.set(0, 1, 0).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()))
    const ws = o.getWorldScale(new THREE.Vector3()).x
    return { rh: set.fit.rh * ws, rv: set.fit.rv * ws, a0: set.fit.a0 * ws, k: THREE.MathUtils.clamp(this.curK, 0, 1) }
  }

  /** the scarf ring (world centre, radii out to its outer edge), so hair can be lifted over it */
  scarfFit(c: THREE.Vector3) {
    const set = this.cur
    if (!set || set.look.neck !== 'scarf' || !set.neckItem || this.curK < 0.02) return null
    set.neckItem.getWorldPosition(c)
    const F = this.fit
    const side = Math.max(F.collarAt(Math.PI / 2), F.collarAt(-Math.PI / 2))
    return { rx: side + 0.055, rz: F.collarAt(0) * 0.5 + F.collarAt(Math.PI) * 0.5 + 0.055, k: THREE.MathUtils.clamp(this.curK, 0, 1) }
  }

  update(dt: number, heat: number, cold: number, blush: number, wind?: THREE.Vector3, gust = 0, t = 0) {
    void heat
    // new pieces pop on with a little overshoot; old ones shrink away
    const a = (1 - this.curK) * 160 - this.curV * 16
    this.curV += a * dt; this.curK += this.curV * dt
    this.cur?.setScale(this.curK)
    if (this.old) {
      this.oldK -= dt * 5
      if (this.oldK <= 0) { this.old.dispose(); this.old = undefined } else this.old.setScale(this.oldK)
    }
    if (wind) { this.cur?.update(dt, wind, gust, t); this.old?.update(dt, wind, gust, t) }
    this.coatU.value = THREE.MathUtils.clamp(cold, 0, 1)
    ;(this.cheeks[0]?.material as THREE.MeshBasicMaterial | undefined)?.setValues({ opacity: Math.min(1, blush) * 0.85 })
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const q = this.puffs[i]
      q.t += dt
      const k = q.t / q.life
      q.s.position.addScaledVector(q.v, dt)
      q.v.multiplyScalar(1 - dt * 0.8)
      q.s.scale.setScalar(0.03 + k * 0.22)
      q.s.material.opacity = Math.sin(Math.min(1, k * 4) * Math.PI * 0.5) * (1 - k) * 0.55
      if (k >= 1) { this.scene.remove(q.s); q.s.material.dispose(); this.puffs.splice(i, 1) }
    }
  }

}

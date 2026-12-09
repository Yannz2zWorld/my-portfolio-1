import * as THREE from 'three'

/*
  What she wears with the season, and the small things on her face:
  summer: a straw sun hat with a ribbon, short sleeves (the sleeve below the elbow is cut away);
  winter: a knitted beanie with a pompom, a striped scarf, a quilted jacket over the blouse,
  rosy cheeks and breath that clouds in the cold air.
  Each piece pops on with a little spring when the season changes.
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

const strawTex = () => canvasTex(256, 256, (g) => {
  g.fillStyle = '#dcc38c'; g.fillRect(0, 0, 256, 256)
  // woven straw: alternating short bands, light and shade
  for (let y = 0; y < 256; y += 8)
    for (let x = 0; x < 256; x += 16) {
      const o = (y / 8) % 2 ? 8 : 0
      g.fillStyle = `rgba(255,240,200,${0.25 + Math.random() * 0.2})`
      g.fillRect(x + o, y, 12, 5)
      g.fillStyle = 'rgba(120,90,40,0.25)'
      g.fillRect(x + o + 12, y, 2, 8)
    }
}, [6, 2])

const knitTex = (base: string, rib: string) => canvasTex(128, 128, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128)
  // ribbed knit: vertical columns of little v stitches
  for (let x = 0; x < 128; x += 8)
    for (let y = 0; y < 128; y += 6) {
      g.strokeStyle = rib; g.lineWidth = 1.6
      g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + 4, y + 5); g.lineTo(x + 7, y); g.stroke()
    }
}, [10, 3])

const scarfTex = () => canvasTex(128, 256, (g) => {
  const cols = ['#c8473f', '#efe6d6', '#c8473f', '#2f3b5c']
  for (let i = 0; i < 16; i++) { g.fillStyle = cols[i % 4]; g.fillRect(0, i * 16, 128, 16) }
  for (let x = 0; x < 128; x += 6)
    for (let y = 0; y < 256; y += 5) {
      g.strokeStyle = 'rgba(0,0,0,0.14)'; g.lineWidth = 1
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 4); g.lineTo(x + 6, y); g.stroke()
    }
}, [1, 1])

function toon(ramp: THREE.Texture, opts: THREE.MeshToonMaterialParameters) {
  const m = new THREE.MeshToonMaterial({ gradientMap: ramp, ...opts })
  return m
}

/** a back-faced hull, the same anime outline the rest of her has */
function outline(mesh: THREE.Mesh, w = 0.004, tint = '#2a2a33') {
  const m = new THREE.MeshBasicMaterial({ color: tint, side: THREE.BackSide })
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `transformed += normalize(normal) * ${w.toFixed(4)};\n#include <project_vertex>`)
  }
  m.customProgramCacheKey = () => 'acc-outline-' + w
  const o = new THREE.Mesh(mesh.geometry, m)
  o.castShadow = false
  mesh.add(o)
}

export class Outfit {
  summer = new THREE.Group()
  winter = new THREE.Group()
  private summerItems: THREE.Object3D[] = []
  private winterItems: THREE.Object3D[] = []
  /** 0..1: the blouse turns into a quilted winter jacket (done in her clothing shader) */
  coatU = { value: 0 }
  blushU = { value: 0 }
  private pop = { summer: 0, winter: 0, sv: 0, wv: 0 }
  private puffs: { s: THREE.Sprite; t: number; life: number; v: THREE.Vector3 }[] = []
  private puffTex: THREE.Texture
  private mouth = new THREE.Object3D()
  private cheeks: THREE.Mesh[] = []
  /** the inside of each hat as an ellipsoid (local units), so the hair under it can be pressed in */
  hatShape = { summer: { rh: 0.13, rv: 0.11 }, winter: { rh: 0.13, rv: 0.15 } }

  constructor(
    private scene: THREE.Scene,
    readonly bones: Record<string, THREE.Bone>,
    private face: THREE.SkinnedMesh | undefined,
    ramp: THREE.Texture,
    lit: Lit,
  ) {
    const head = bones.head, neck = bones.neck
    // where her face is: cheeks and mouth from the face mesh itself
    const fp = this.facePoints()
    const C = fp.center

    /* ---- summer: straw sun hat ---- */
    {
      const straw = toon(ramp, { map: strawTex(), color: '#ffffff' })
      lit(straw, 'Hat')
      straw.side = THREE.DoubleSide
      const CR = 0.118, CH = 0.098 // crown radius and height: just over her head with the hair pressed in
      const crown = new THREE.Mesh(new THREE.LatheGeometry([
        new THREE.Vector2(CR, 0), new THREE.Vector2(CR * 0.988, CH * 0.25), new THREE.Vector2(CR * 0.93, CH * 0.57), new THREE.Vector2(CR * 0.8, CH * 0.81),
        new THREE.Vector2(CR * 0.54, CH * 0.96), new THREE.Vector2(0.0, CH),
      ], 48), straw)
      this.hatShape.summer = { rh: CR, rv: CH }
      const brimPts: THREE.Vector2[] = []
      for (let i = 0; i <= 8; i++) { const r = CR - 0.002 + (i / 8) * 0.072; brimPts.push(new THREE.Vector2(r, -Math.pow(i / 8, 1.6) * 0.022)) }
      const brim = new THREE.Mesh(new THREE.LatheGeometry(brimPts, 64), straw)
      const ribbonM = toon(ramp, { color: '#36477a' })
      lit(ribbonM, 'Ribbon')
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(CR + 0.0015, CR + 0.0015, 0.026, 48, 1, true), ribbonM)
      ribbon.position.y = 0.015
      // a bow at the side
      const bow = new THREE.Group()
      for (const sd of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 8), ribbonM)
        loop.scale.set(1.5, 0.8, 0.5); loop.position.set(sd * 0.02, 0, 0); bow.add(loop)
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.045, 0.004), ribbonM)
        tail.position.set(sd * 0.01, -0.027, 0); tail.rotation.z = sd * 0.35; bow.add(tail)
      }
      bow.position.set(CR + 0.002, 0.016, -0.02); bow.rotation.y = Math.PI / 2
      for (const m of [crown, brim]) { m.castShadow = true; outline(m, 0.003) }
      const hat = new THREE.Group()
      hat.add(crown, brim, ribbon, bow)
      hat.position.set(C.x, fp.top - 0.048, C.z - 0.012)
      hat.rotation.set(-0.13, 0, 0.05)
      this.summer.add(hat)
    }

    /* ---- winter: beanie, scarf ---- */
    {
      const knit = toon(ramp, { map: knitTex('#8c2f3d', 'rgba(60,10,20,0.55)') })
      lit(knit, 'Beanie')
      const BR = 0.115
      const cap = new THREE.Mesh(new THREE.SphereGeometry(BR, 48, 24, 0, Math.PI * 2, 0, 1.7), knit)
      cap.scale.set(1.03, 1.2, 1.07)
      this.hatShape.winter = { rh: BR * 1.03, rv: BR * 1.2 }
      const cuffM = toon(ramp, { map: knitTex('#efe7da', 'rgba(150,130,110,0.5)') })
      lit(cuffM, 'Beanie')
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(BR * Math.sin(1.7) * 1.045, 0.0105, 12, 64), cuffM)
      cuff.rotation.x = Math.PI / 2
      cuff.position.y = BR * Math.cos(1.7) * 1.2 + 0.005
      const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.024, 3), cuffM)
      pom.position.y = BR * 1.2 + 0.013
      for (const m of [cap, cuff, pom]) { m.castShadow = true; outline(m, 0.003) }
      const beanie = new THREE.Group()
      beanie.add(cap, cuff, pom)
      beanie.position.set(C.x, fp.top - 0.072, C.z - 0.012)
      beanie.rotation.set(-0.3, 0, -0.04)
            this.winter.add(beanie)

      const sm = toon(ramp, { map: scarfTex() })
      lit(sm, 'Scarf')
      const np = neck ? neck.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.2, 0.08)
      const ring: THREE.Vector3[] = []
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2
        ring.push(new THREE.Vector3(Math.sin(a) * 0.098, -Math.max(0, Math.cos(a)) * 0.04 - 0.01, Math.cos(a) * 0.1))
      }
      const loop = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 64, 0.034, 12, true), sm)
      const tailPath = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.05, -0.04, 0.1), new THREE.Vector3(-0.065, -0.11, 0.13), new THREE.Vector3(-0.075, -0.21, 0.14),
      ])
      const tail = new THREE.Mesh(new THREE.TubeGeometry(tailPath, 16, 0.026, 10, false), sm)
      tail.scale.set(1, 1, 0.55)
      tail.position.z = 0.04
      for (const m of [loop, tail]) { m.castShadow = true; outline(m, 0.0025) }
      const scarf = new THREE.Group()
      scarf.add(loop, tail)
      scarf.position.copy(np).add(new THREE.Vector3(0.004, -0.02, -0.006))
      this.winter.add(scarf)
      this.scene.add(this.winter)
      if (neck) neck.attach(scarf)
      if (head) head.attach(beanie)
      this.winterItems.push(beanie, scarf)
    }
    this.scene.add(this.summer)
    const hat = this.summer.children[0]
    if (head) head.attach(hat)
    this.summerItems.push(hat)
    for (const o of [...this.summerItems, ...this.winterItems]) { o.userData.base = o.scale.clone(); o.visible = false }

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

  /** which hat is on, where (world centre and up), how big, and how far it has popped on */
  hatFit(c: THREE.Vector3, up: THREE.Vector3) {
    const p = this.pop
    const w = p.winter >= p.summer
    const k = THREE.MathUtils.clamp(w ? p.winter : p.summer, 0, 1)
    const o = (w ? this.winterItems[0] : this.summerItems[0])
    if (!o || k < 0.02) return null
    o.getWorldPosition(c)
    up.set(0, 1, 0).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()))
    const ws = o.getWorldScale(new THREE.Vector3()).x
    const sh = w ? this.hatShape.winter : this.hatShape.summer
    return { rh: sh.rh * ws, rv: sh.rv * ws, k }
  }

  update(dt: number, heat: number, cold: number, blush: number) {
    // pieces pop on and off with a small overshoot
    const p = this.pop
    const tgS = heat > 0.5 ? 1 : 0, tgW = cold > 0.5 ? 1 : 0
    const spring = (x: number, v: number, tg: number) => { const a = (tg - x) * 160 - v * 16; v += a * dt; x += v * dt; return [x, v] }
    ;[p.summer, p.sv] = spring(p.summer, p.sv, tgS)
    ;[p.winter, p.wv] = spring(p.winter, p.wv, tgW)
    const show = (items: THREE.Object3D[], k: number) => {
      for (const o of items) { o.visible = k > 0.02; o.scale.copy(o.userData.base as THREE.Vector3).multiplyScalar(Math.max(0.0001, k)) }
    }
    show(this.summerItems, p.summer)
    show(this.winterItems, p.winter)
    this.coatU.value = THREE.MathUtils.clamp(p.winter, 0, 1)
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

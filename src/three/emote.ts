import * as THREE from 'three'

/*
  Anime mood marks, built as small 3D shapes that float by her head and always face the camera:
  anger: the popping cross-shaped vein; sweat: a big drop sliding down; sparkle: twinkling stars;
  heart: little hearts rising when she is flustered; note: music notes while she hums;
  gloom: three dark lines hanging over her when she is tired.
  Flat, outlined, bright: the way an anime draws them.
*/

export type Mark = 'anger' | 'sweat' | 'sparkle' | 'heart' | 'note' | 'gloom'

function outlined(geo: THREE.BufferGeometry, color: string, w = 0.0018) {
  const g = new THREE.Group()
  const m = new THREE.MeshBasicMaterial({ color, toneMapped: false })
  const o = new THREE.MeshBasicMaterial({ color: '#1e1a22', side: THREE.BackSide, toneMapped: false })
  o.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(4)};`)
  }
  o.customProgramCacheKey = () => 'mark-ol-' + w
  const a = new THREE.Mesh(geo, m), b = new THREE.Mesh(geo, o)
  a.renderOrder = 12; b.renderOrder = 11
  g.add(b, a)
  return g
}

function heartShape(s: number) {
  const h = new THREE.Shape()
  h.moveTo(0, -s); h.bezierCurveTo(s * 1.2, -s * 0.2, s * 1.1, s * 0.9, 0, s * 0.45)
  h.bezierCurveTo(-s * 1.1, s * 0.9, -s * 1.2, -s * 0.2, 0, -s)
  return h
}
function starShape(s: number) {
  const st = new THREE.Shape()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? s * 0.28 : s
    if (i === 0) st.moveTo(Math.cos(a) * r, Math.sin(a) * r); else st.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  return st
}
const ext = (sh: THREE.Shape, d = 0.004) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2, curveSegments: 12 })

export class Marks {
  root = new THREE.Group()
  private kinds = new Map<Mark, THREE.Group>()
  private active: { kind: Mark; t: number; dur: number } | null = null

  constructor(scene: THREE.Scene) {
    scene.add(this.root)
    // anger: four little arcs facing each other in a cross
    {
      const g = new THREE.Group()
      for (let i = 0; i < 4; i++) {
        const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.013, 0.007, 0), new THREE.Vector3(0, -0.004, 0), new THREE.Vector3(0.013, 0.007, 0))
        const arc = outlined(new THREE.TubeGeometry(c, 12, 0.0032, 6, false), '#e8323e')
        const holder = new THREE.Group(); holder.add(arc)
        arc.position.y = 0.012
        holder.rotation.z = (i / 4) * Math.PI * 2 + Math.PI / 4
        g.add(holder)
      }
      this.kinds.set('anger', g)
    }
    // sweat: a fat drop with a white glint
    {
      const g = new THREE.Group()
      const prof: THREE.Vector2[] = []
      for (let i = 0; i <= 14; i++) { const u = i / 14; const a = u * Math.PI; prof.push(new THREE.Vector2(Math.sin(a) * 0.012 * Math.pow(u, 0.6), 0.03 - u * 0.03 - Math.sin(a) * 0.002)) }
      const drop = outlined(new THREE.LatheGeometry(prof, 16), '#8fd3ff')
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }))
      glint.position.set(-0.004, 0.008, 0.009); glint.renderOrder = 13
      g.add(drop, glint)
      this.kinds.set('sweat', g)
    }
    // sparkles
    {
      const g = new THREE.Group()
      const geo = ext(starShape(0.012), 0.002)
      for (const [x, y, s] of [[0, 0, 1], [0.03, 0.022, 0.6], [-0.026, 0.028, 0.5]]) {
        const st = outlined(geo, '#fff3a8', 0.0012); st.position.set(x, y, 0); st.scale.setScalar(s)
        g.add(st)
      }
      this.kinds.set('sparkle', g)
    }
    // hearts
    {
      const g = new THREE.Group()
      const geo = ext(heartShape(0.011))
      for (const [x, y, s] of [[0, 0, 1], [0.024, 0.026, 0.7], [-0.02, 0.04, 0.55]]) {
        const h = outlined(geo, '#ff7aa2'); h.position.set(x, y, 0); h.scale.setScalar(s)
        g.add(h)
      }
      this.kinds.set('heart', g)
    }
    // music notes
    {
      const g = new THREE.Group()
      const mk = () => {
        const n = new THREE.Group()
        const head = outlined(new THREE.SphereGeometry(0.0075, 12, 8), '#3a3550'); head.scale.set(1.25, 0.85, 0.5)
        const stem = outlined(new THREE.BoxGeometry(0.0022, 0.03, 0.002), '#3a3550'); stem.position.set(0.0075, 0.015, 0)
        const flag = outlined(new THREE.BoxGeometry(0.012, 0.0035, 0.002), '#3a3550'); flag.position.set(0.012, 0.028, 0); flag.rotation.z = -0.5
        n.add(head, stem, flag)
        return n
      }
      const a = mk(), b = mk(); b.position.set(0.028, 0.02, 0); b.scale.setScalar(0.8)
      g.add(a, b)
      this.kinds.set('note', g)
    }
    // gloom lines
    {
      const g = new THREE.Group()
      for (let i = 0; i < 3; i++) {
        const l = outlined(new THREE.BoxGeometry(0.0035, 0.045 - i * 0.006, 0.002), '#5b5f7a', 0.001)
        l.position.set((i - 1) * 0.014, -i * 0.003, 0)
        g.add(l)
      }
      this.kinds.set('gloom', g)
    }
    for (const g of this.kinds.values()) { g.visible = false; this.root.add(g) }
  }

  /** show every mark at once (tiny), so their shaders get built during loading */
  prewarm(on: boolean) { for (const g of this.kinds.values()) { g.visible = on; g.scale.setScalar(on ? 0.001 : 1) } }

  show(kind: Mark, dur: number) {
    this.active = { kind, t: 0, dur }
  }

  update(dt: number, t: number, head: THREE.Vector3, cam: THREE.Camera) {
    for (const g of this.kinds.values()) g.visible = false
    const a = this.active
    if (!a) return
    a.t += dt
    const k = a.t / a.dur
    if (k >= 1) { this.active = null; return }
    const g = this.kinds.get(a.kind)!
    g.visible = true
    // pop in with an overshoot, out with a shrink
    const pop = k < 0.12 ? Math.sin((k / 0.12) * Math.PI * 0.5) * 1.18 : k > 0.85 ? Math.max(0, 1 - (k - 0.85) / 0.15) : 1 + (k < 0.2 ? (0.2 - k) * 0.9 : 0)
    // placed beside the head, toward the camera's right and up
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion)
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion)
    const pos = head.clone()
    let s = pop
    switch (a.kind) {
      case 'anger': pos.addScaledVector(right, 0.085).addScaledVector(up, 0.11); s *= 1 + 0.12 * Math.max(0, Math.sin(t * 14)); break
      case 'sweat': pos.addScaledVector(right, 0.09).addScaledVector(up, 0.07 - k * 0.04); break
      case 'sparkle': pos.addScaledVector(right, 0.1).addScaledVector(up, 0.1); g.children.forEach((c, i) => { c.rotation.z = t * (1.5 + i); c.scale.setScalar((i ? 0.6 : 1) * (0.75 + 0.25 * Math.sin(t * 9 + i * 2))) }); break
      case 'heart': pos.addScaledVector(right, 0.09).addScaledVector(up, 0.06 + k * 0.08); g.children.forEach((c, i) => { c.position.x = [0, 0.024, -0.02][i] + Math.sin(t * 4 + i) * 0.005 }); break
      case 'note': pos.addScaledVector(right, 0.11).addScaledVector(up, 0.06 + k * 0.06); g.rotation.z = Math.sin(t * 5) * 0.25; break
      case 'gloom': pos.addScaledVector(right, -0.02).addScaledVector(up, 0.16); break
    }
    g.position.copy(pos)
    g.quaternion.copy(cam.quaternion)
    g.scale.setScalar(Math.max(0.0001, s))
  }
}

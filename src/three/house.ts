import * as THREE from 'three'

/*
  The outside of our own house, so it reads as a home from the street:
  white lap siding over the walls, a stone foundation band, corner boards, a gabled
  shingle roof with fascia and gutters, a brick-less chimney in siding, the window
  cased outside with a head, a lip and two shutters.
  Room interior: x -3.5..3.5, z 0.58..6.58, y 0..3.2. The window wall runs z 0.32..0.58.
*/

const X = 3.5
const ZF = 0.32 // outer face of the window wall
const ZB = 6.62 // inner face of the back wall
const H = 3.2

const tl = new THREE.TextureLoader()
function tex(f: string, srgb: boolean) {
  const t = tl.load(f)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** box whose UVs are in metres / tile, so textures keep their real size on every face */
function worldBox(w: number, h: number, d: number, tile: number) {
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  // face order: +x, -x, +y, -y, +z, -z, four vertices each
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile)
    }
  return g
}

export function buildHomeExterior(scene: THREE.Scene, winW: number, sillY: number, winTop: number) {
  const siding = new THREE.MeshStandardMaterial({ map: tex('./siding.jpg', true), normalMap: tex('./siding_n.jpg', false), roughness: 0.75, envMapIntensity: 0.35 })
  const shingles = new THREE.MeshStandardMaterial({ map: tex('./shingles.jpg', true), normalMap: tex('./shingles_n.jpg', false), roughness: 0.8, envMapIntensity: 0.4 })
  const stone = new THREE.MeshStandardMaterial({ map: tex('./stone.jpg', true), normalMap: tex('./stone_n.jpg', false), roughness: 0.9, envMapIntensity: 0.2 })
  const trim = new THREE.MeshStandardMaterial({ color: '#e6e5e1', roughness: 0.55, envMapIntensity: 0.3 })
  const gutter = new THREE.MeshStandardMaterial({ color: '#d4d4d2', roughness: 0.35, metalness: 0.2, envMapIntensity: 0.6 })
  const shutterM = new THREE.MeshStandardMaterial({ map: tex('./shutter.jpg', true), roughness: 0.6 })
  shutterM.map!.wrapS = shutterM.map!.wrapT = THREE.ClampToEdgeWrapping
  const g = new THREE.Group()
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const o = new THREE.Mesh(geo, m)
    o.position.set(x, y, z)
    o.rotation.set(rx, ry, 0)
    o.castShadow = true
    o.receiveShadow = true
    g.add(o)
    return o
  }

  // siding skin on the window wall, with the window hole cut out
  const shape = new THREE.Shape()
  shape.moveTo(-X - 0.16, 0); shape.lineTo(X + 0.16, 0); shape.lineTo(X + 0.16, H); shape.lineTo(-X - 0.16, H); shape.lineTo(-X - 0.16, 0)
  const hole = new THREE.Path()
  hole.moveTo(-winW, sillY); hole.lineTo(-winW, winTop); hole.lineTo(winW, winTop); hole.lineTo(winW, sillY); hole.lineTo(-winW, sillY)
  shape.holes.push(hole)
  const front = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false })
  front.scale(1, 1, 1)
  const fuv = front.getAttribute('uv') as THREE.BufferAttribute
  for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) / 2, fuv.getY(i) / 2)
  add(front, siding, 0, 0, ZF - 0.03)

  // side and back walls, outside the room's own thin walls
  add(worldBox(0.14, H, ZB - ZF + 0.3, 2), siding, -X - 0.09, H / 2, (ZF + ZB) / 2 + 0.12)
  add(worldBox(0.14, H, ZB - ZF + 0.3, 2), siding, X + 0.09, H / 2, (ZF + ZB) / 2 + 0.12)
  add(worldBox(2 * X + 0.32, H, 0.14, 2), siding, 0, H / 2, ZB + 0.18)

  // stone foundation band all round
  const fb = 0.42
  add(worldBox(2 * X + 0.42, fb, 0.08, 1.6), stone, 0, fb / 2, ZF - 0.07)
  add(worldBox(2 * X + 0.42, fb, 0.08, 1.6), stone, 0, fb / 2, ZB + 0.27)
  add(worldBox(0.08, fb, ZB - ZF + 0.42, 1.6), stone, -X - 0.2, fb / 2, (ZF + ZB) / 2 + 0.1)
  add(worldBox(0.08, fb, ZB - ZF + 0.42, 1.6), stone, X + 0.2, fb / 2, (ZF + ZB) / 2 + 0.1)

  // corner boards and the band under the eaves
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.18, H - fb, 0.18), trim, sx * (X + 0.12), fb + (H - fb) / 2, ZF - 0.04)
    add(new THREE.BoxGeometry(0.18, H - fb, 0.18), trim, sx * (X + 0.12), fb + (H - fb) / 2, ZB + 0.22)
  }
  add(new THREE.BoxGeometry(2 * X + 0.36, 0.16, 0.06), trim, 0, H - 0.08, ZF - 0.06)

  // window casing outside, a little sill lip, two shutters
  const cw = 0.12
  add(new THREE.BoxGeometry(cw, winTop - sillY + cw, 0.05), trim, -winW - cw / 2, (sillY + winTop + cw) / 2, ZF - 0.05)
  add(new THREE.BoxGeometry(cw, winTop - sillY + cw, 0.05), trim, winW + cw / 2, (sillY + winTop + cw) / 2, ZF - 0.05)
  add(new THREE.BoxGeometry(2 * winW + 2 * cw + 0.12, 0.14, 0.08), trim, 0, winTop + 0.09, ZF - 0.06)
  add(new THREE.BoxGeometry(2 * winW + 2 * cw + 0.06, 0.05, 0.12), trim, 0, winTop + 0.18, ZF - 0.08)
  for (const sx of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, winTop - sillY + 0.1), shutterM)
    sh.position.set(sx * (winW + cw + 0.42), (sillY + winTop) / 2, ZF - 0.075)
    sh.rotation.y = Math.PI
    sh.castShadow = true; sh.receiveShadow = true
    g.add(sh)
  }

  // gabled roof: ridge along x, slopes to the street and to the back
  const depth = ZB - ZF + 0.32
  const zc = (ZF + ZB) / 2 + 0.12
  const over = 0.5
  const rise = 2.1
  const half = depth / 2 + over
  const slope = Math.hypot(half, rise + (rise * over) / (depth / 2))
  const ang = Math.atan2(rise, depth / 2)
  for (const sz of [-1, 1]) {
    const roof = add(worldBox(2 * X + 1.0, 0.12, slope, 2.2), shingles, 0, 0, 0)
    roof.rotation.x = sz * ang
    // place so the eave sits just above the wall top, ridge meets in the middle
    const mid = new THREE.Vector3(0, H + rise / 2 - ((rise * over) / (depth / 2)) / 2 + 0.06, zc + sz * (half / 2))
    roof.position.copy(mid)
    // fascia and gutter along this eave
    const ez = zc + sz * half
    const ey = H - (rise * over) / (depth / 2) + 0.02
    add(new THREE.BoxGeometry(2 * X + 1.0, 0.2, 0.05), trim, 0, ey, ez)
    add(new THREE.BoxGeometry(2 * X + 1.0, 0.1, 0.12), gutter, 0, ey - 0.05, ez + sz * 0.08)
    // downspouts at the corners
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.08, ey, 0.08), gutter, sx * (X + 0.32), ey / 2, ez + sz * 0.1)
  }
  // gable ends filled with siding
  for (const sx of [-1, 1]) {
    const tri = new THREE.Shape()
    tri.moveTo(-depth / 2, 0); tri.lineTo(depth / 2, 0); tri.lineTo(0, rise); tri.lineTo(-depth / 2, 0)
    const tg = new THREE.ShapeGeometry(tri)
    const tuv = tg.getAttribute('uv') as THREE.BufferAttribute
    for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tuv.getX(i) / 2, tuv.getY(i) / 2)
    const m = new THREE.Mesh(tg, siding.clone())
    ;(m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
    m.position.set(sx * (X + 0.16), H, zc)
    m.rotation.y = Math.PI / 2
    m.castShadow = true
    g.add(m)
    // little round vent in the gable
    const vent = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), trim)
    vent.position.set(sx * (X + 0.18), H + rise * 0.45, zc)
    vent.rotation.y = sx * Math.PI / 2
    g.add(vent)
  }
  // chimney through the back slope
  add(worldBox(0.7, 2.6, 0.7, 2), siding, -2.0, H + 1.5, zc + 1.4)
  add(new THREE.BoxGeometry(0.82, 0.1, 0.82), trim, -2.0, H + 2.84, zc + 1.4)
  // a warm lamp by the window outside, the kind every house has
  const lampBox = add(new THREE.BoxGeometry(0.16, 0.24, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.55).multiplyScalar(2.2), toneMapped: false }), winW + 0.95, 2.05, ZF - 0.14)
  lampBox.castShadow = false
  add(new THREE.BoxGeometry(0.22, 0.04, 0.22), new THREE.MeshStandardMaterial({ color: '#1d1e22', metalness: 0.6, roughness: 0.4 }), winW + 0.95, 2.19, ZF - 0.14)

  scene.add(g)
  return g
}

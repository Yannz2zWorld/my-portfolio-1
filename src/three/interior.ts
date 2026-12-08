import * as THREE from 'three'

/*
  The room behind the camera: a lived-in bedroom-study in a white house.
  Coordinates: the window wall's inner face is at z = 0.58, the room runs back to z = 6.58,
  x from -3.5 to 3.5, ceiling at 3.2. Everything is plain geometry with a few canvas textures.
*/

const Z0 = 0.58
const BACK = 6.55
const W = 3.5

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const woodTex = () =>
  canvasTex(512, 512, (g) => {
    g.fillStyle = '#7a5a40'; g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 180; i++) {
      const y = Math.random() * 512
      g.strokeStyle = `rgba(${40 + Math.random() * 40},${25 + Math.random() * 25},${15 + Math.random() * 15},${0.15 + Math.random() * 0.25})`
      g.lineWidth = 1 + Math.random() * 3
      g.beginPath(); g.moveTo(0, y)
      for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 4)
      g.stroke()
    }
  })

const floorTex = () => {
  const t = canvasTex(1024, 1024, (g) => {
    const plank = 128
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 3; c++) {
        const off = (r % 2) * 170
        const x = c * 512 - off
        const tone = 0.8 + Math.random() * 0.3
        g.fillStyle = `rgb(${Math.round(86 * tone)},${Math.round(64 * tone)},${Math.round(48 * tone)})`
        g.fillRect(x, r * plank, 512, plank)
        for (let k = 0; k < 14; k++) {
          g.strokeStyle = `rgba(30,20,14,${0.08 + Math.random() * 0.12})`
          g.lineWidth = 1 + Math.random() * 2
          const yy = r * plank + Math.random() * plank
          g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + 170, yy + 6, x + 340, yy - 6, x + 512, yy); g.stroke()
        }
        g.fillStyle = 'rgba(20,14,10,0.6)'; g.fillRect(x, r * plank, 2, plank)
      }
      g.fillStyle = 'rgba(20,14,10,0.7)'; g.fillRect(0, r * plank, 1024, 2)
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3, 3)
  return t
}

const screenTex = () =>
  canvasTex(512, 320, (g) => {
    g.fillStyle = '#0d1117'; g.fillRect(0, 0, 512, 320)
    g.fillStyle = '#161b22'; g.fillRect(0, 0, 120, 320)
    const cols = ['#c9d1d9', '#7ee787', '#79c0ff', '#ffa657', '#d2a8ff', '#8b949e']
    for (let i = 0; i < 18; i++) {
      let x = 136 + (i % 5 === 0 ? 0 : 16 * (1 + (i % 3)))
      for (let k = 0; k < 1 + Math.floor(Math.random() * 4); k++) {
        const w = 20 + Math.random() * 90
        g.fillStyle = cols[Math.floor(Math.random() * cols.length)]
        g.globalAlpha = 0.85
        g.fillRect(x, 14 + i * 16, w, 7)
        x += w + 8
      }
    }
    g.globalAlpha = 1
    for (let i = 0; i < 12; i++) { g.fillStyle = '#30363d'; g.fillRect(12, 16 + i * 22, 70 + Math.random() * 30, 8) }
  })

const posterTex = (seed: number) =>
  canvasTex(300, 400, (g) => {
    const pal = [['#1e2430', '#c4c4c8', '#6c7a8c'], ['#efeae2', '#2a2a2e', '#9a8f80']][seed % 2]
    g.fillStyle = pal[0]; g.fillRect(0, 0, 300, 400)
    g.strokeStyle = pal[2]; g.lineWidth = 2
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(150, 170, 20 + i * 12, 0, Math.PI * 2); g.stroke() }
    g.fillStyle = pal[1]; g.font = '600 34px sans-serif'; g.fillText(seed % 2 ? 'NIGHT' : 'YANN', 28, 360)
  })

export function buildInterior(scene: THREE.Scene) {
  const mats = {
    floor: new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.55, envMapIntensity: 0.25 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.6, envMapIntensity: 0.2 }),
    white: new THREE.MeshStandardMaterial({ color: '#f1f0ec', roughness: 0.6, envMapIntensity: 0.15 }),
    fabric: new THREE.MeshStandardMaterial({ color: '#d9d8d4', roughness: 0.95, envMapIntensity: 0.1 }),
    grey: new THREE.MeshStandardMaterial({ color: '#4a4c52', roughness: 0.9, envMapIntensity: 0.1 }),
    dark: new THREE.MeshStandardMaterial({ color: '#1c1d21', roughness: 0.4, metalness: 0.3, envMapIntensity: 0.3 }),
    metal: new THREE.MeshStandardMaterial({ color: '#2a2b2f', roughness: 0.35, metalness: 0.8, envMapIntensity: 0.5 }),
    rug: new THREE.MeshStandardMaterial({ color: '#5b5f68', roughness: 1, envMapIntensity: 0.05 }),
    green: new THREE.MeshStandardMaterial({ color: '#2f4a34', roughness: 0.8, side: THREE.DoubleSide }),
  }
  const g = new THREE.Group()
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
    b.position.set(x, y, z); b.rotation.y = ry
    b.castShadow = true; b.receiveShadow = true
    g.add(b)
    return b
  }

  // floorboards over the plain floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, BACK - Z0), mats.floor)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0.002, (Z0 + BACK) / 2)
  floor.receiveShadow = true
  g.add(floor)
  // back wall with a door
  box(2 * W, 3.2, 0.05, mats.white, 0, 1.6, BACK + 0.03)
  box(0.95, 2.1, 0.05, mats.wood, 1.9, 1.05, BACK - 0.01)
  box(1.1, 0.08, 0.06, mats.white, 1.9, 2.14, BACK - 0.02)
  box(0.08, 2.14, 0.06, mats.white, 1.39, 1.07, BACK - 0.02)
  box(0.08, 2.14, 0.06, mats.white, 2.41, 1.07, BACK - 0.02)
  box(0.12, 0.03, 0.05, mats.metal, 1.55, 1.0, BACK - 0.05)

  // rug
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.012, 48), mats.rug)
  rug.position.set(-0.2, 0.008, 3.2); rug.receiveShadow = true
  g.add(rug)

  // desk on the left wall, with a laptop showing code, a lamp, a mug, a chair
  const dx = -W + 0.38, dz = 2.3
  box(0.7, 0.04, 1.5, mats.wood, dx, 0.75, dz)
  for (const [ox, oz] of [[-0.3, -0.68], [0.3, -0.68], [-0.3, 0.68], [0.3, 0.68]]) box(0.04, 0.73, 0.04, mats.metal, dx + ox, 0.365, dz + oz)
  box(0.33, 0.012, 0.24, mats.dark, dx + 0.05, 0.777, dz + 0.1, 0.2)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.2), new THREE.MeshBasicMaterial({ map: screenTex(), toneMapped: true }))
  const lid = new THREE.Group()
  const lidBack = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.21, 0.008), mats.dark)
  lid.add(lidBack); screen.position.z = 0.005; lid.add(screen)
  lid.position.set(dx - 0.07, 0.88, dz + 0.06)
  lid.rotation.set(0, Math.PI / 2 + 0.2, 0)
  lid.rotateX(-0.25)
  g.add(lid)
  // desk lamp
  box(0.12, 0.02, 0.12, mats.metal, dx - 0.2, 0.78, dz - 0.5)
  const arm = box(0.02, 0.42, 0.02, mats.metal, dx - 0.2, 0.99, dz - 0.5)
  arm.rotation.z = 0.3
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.12, 20, 1, true), mats.metal)
  shade.position.set(dx - 0.12, 1.2, dz - 0.5); shade.rotation.z = -0.9
  g.add(shade)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.85, 0.6).multiplyScalar(3), toneMapped: false }))
  bulb.position.set(dx - 0.09, 1.17, dz - 0.5)
  g.add(bulb)
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.09, 20), mats.white)
  mug.position.set(dx + 0.15, 0.815, dz + 0.5); mug.castShadow = true
  g.add(mug)
  // chair
  const cx = dx + 0.6
  box(0.46, 0.05, 0.46, mats.grey, cx, 0.46, dz)
  box(0.05, 0.5, 0.46, mats.grey, cx + 0.22, 0.73, dz)
  for (const [ox, oz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) box(0.03, 0.45, 0.03, mats.metal, cx + ox, 0.225, dz + oz)

  // bed on the right wall
  const bx = W - 1.05, bz = 3.9
  box(2.0, 0.32, 2.1, mats.wood, bx, 0.16, bz)
  box(1.9, 0.22, 2.0, mats.white, bx, 0.43, bz)
  box(1.92, 0.06, 1.3, mats.grey, bx, 0.56, bz + 0.3)
  box(0.12, 0.9, 2.1, mats.wood, W - 0.06, 0.45, bz)
  for (const oz of [-0.45, 0.45]) {
    const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.42, 6, 12), mats.fabric)
    p.rotation.x = Math.PI / 2; p.rotation.z = Math.PI / 2
    p.scale.set(1, 1, 0.55)
    p.position.set(W - 0.35, 0.62, bz + oz)
    p.castShadow = true
    g.add(p)
  }

  // bookshelf on the back wall, books of different heights
  const sx = -1.6
  // open frame: back, sides, top
  box(1.4, 2.0, 0.02, mats.white, sx, 1.0, BACK - 0.02)
  box(0.03, 2.0, 0.32, mats.white, sx - 0.685, 1.0, BACK - 0.17)
  box(0.03, 2.0, 0.32, mats.white, sx + 0.685, 1.0, BACK - 0.17)
  box(1.4, 0.03, 0.32, mats.white, sx, 1.985, BACK - 0.17)
  for (let r = 0; r < 4; r++) {
    const y = 0.12 + r * 0.48
    box(1.32, 0.025, 0.3, mats.wood, sx, y, BACK - 0.17)
    let x = sx - 0.6
    while (x < sx + 0.55) {
      const w = 0.03 + Math.random() * 0.04
      const h = 0.22 + Math.random() * 0.14
      const c = ['#2c3a4a', '#7a2a24', '#d6cdbd', '#3e3e44', '#546b5a', '#b9b2a5'][Math.floor(Math.random() * 6)]
      box(w, h, 0.2, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }), x + w / 2, y + 0.013 + h / 2, BACK - 0.2)
      x += w + 0.004
      if (Math.random() < 0.08) x += 0.12
    }
  }

  // posters on the left wall
  ;[0, 1].forEach((i) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.6), new THREE.MeshStandardMaterial({ map: posterTex(i), roughness: 0.7 }))
    p.position.set(-W + 0.03, 1.75, 1.6 + i * 1.6)
    p.rotation.y = Math.PI / 2
    g.add(p)
    box(0.02, 0.64, 0.49, mats.dark, -W + 0.02, 1.75, 1.6 + i * 1.6)
  })

  // a plant by the window
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.32, 24), mats.white)
  pot.position.set(-1.3, 0.16, 0.95); pot.castShadow = true
  g.add(pot)
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.5), mats.green)
    leaf.position.set(-1.3, 0.55, 0.95)
    leaf.rotation.set(0.3 + Math.random() * 0.4, (i / 9) * Math.PI * 2, 0)
    leaf.translateY(0.1)
    g.add(leaf)
  }

  // pendant light over the room (the room's point light sits in its shade)
  const cord = box(0.01, 0.55, 0.01, mats.dark, -1.7, 2.92, 2.4)
  cord.castShadow = false
  const pend = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 0.2, 28, 1, true), mats.white)
  pend.material = mats.white.clone(); (pend.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
  pend.position.set(-1.7, 2.6, 2.4)
  g.add(pend)
  const pb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.92, 0.8).multiplyScalar(2.5), toneMapped: false }))
  pb.position.set(-1.7, 2.53, 2.4)
  g.add(pb)

  scene.add(g)
  return g
}

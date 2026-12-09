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
  // honey oak boards: warm yellow-brown, each board its own shade, long grain, soft knots
  const t = canvasTex(1024, 1024, (g) => {
    const plank = 128
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 3; c++) {
        const off = (r % 2) * 170 + (r % 3) * 60
        const x = c * 512 - off
        const tone = 0.86 + Math.random() * 0.22
        g.fillStyle = `rgb(${Math.round(198 * tone)},${Math.round(146 * tone)},${Math.round(84 * tone)})`
        g.fillRect(x, r * plank, 512, plank)
        // a gentle light-to-dark sweep along the board
        const sweep = g.createLinearGradient(x, 0, x + 512, 0)
        sweep.addColorStop(0, 'rgba(255,225,170,0.10)'); sweep.addColorStop(0.5, 'rgba(120,70,30,0.08)'); sweep.addColorStop(1, 'rgba(255,225,170,0.06)')
        g.fillStyle = sweep; g.fillRect(x, r * plank, 512, plank)
        for (let k = 0; k < 22; k++) {
          g.strokeStyle = `rgba(${110 + Math.random() * 30},${62 + Math.random() * 20},${26},${0.1 + Math.random() * 0.16})`
          g.lineWidth = 0.8 + Math.random() * 1.8
          const yy = r * plank + 6 + Math.random() * (plank - 12)
          const w = (Math.random() - 0.5) * 10
          g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + 170, yy + w, x + 340, yy - w, x + 512, yy + w * 0.3); g.stroke()
        }
        if (Math.random() < 0.35) {
          const kx = x + 60 + Math.random() * 390, ky = r * plank + 30 + Math.random() * 68
          const kg = g.createRadialGradient(kx, ky, 0, kx, ky, 12)
          kg.addColorStop(0, 'rgba(90,50,20,0.55)'); kg.addColorStop(1, 'rgba(90,50,20,0)')
          g.fillStyle = kg; g.beginPath(); g.ellipse(kx, ky, 16, 7, 0, 0, Math.PI * 2); g.fill()
        }
        g.fillStyle = 'rgba(70,40,18,0.55)'; g.fillRect(x, r * plank, 2, plank)
      }
      g.fillStyle = 'rgba(70,40,18,0.6)'; g.fillRect(0, r * plank, 1024, 2)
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

const wallpaperTex = (repX: number, repY: number) => {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#eeebe4'; g.fillRect(0, 0, 256, 256)
    // fine vertical stripes with a small repeating sprig, printed slightly off-register
    for (let x = 0; x < 256; x += 32) { g.fillStyle = 'rgba(160,150,135,0.10)'; g.fillRect(x, 0, 3, 256) }
    g.strokeStyle = 'rgba(140,132,118,0.22)'; g.lineWidth = 1.4
    for (let y = 16; y < 256; y += 64)
      for (let x = 16; x < 256; x += 64) {
        const ox = (y / 64) % 2 ? 32 : 0
        g.beginPath(); g.moveTo(x + ox, y + 14); g.quadraticCurveTo(x + ox + 6, y + 4, x + ox, y - 8); g.stroke()
        g.beginPath(); g.ellipse(x + ox - 5, y + 2, 4, 2, -0.6, 0, Math.PI * 2); g.stroke()
        g.beginPath(); g.ellipse(x + ox + 5, y - 3, 4, 2, 0.6, 0, Math.PI * 2); g.stroke()
      }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repX, repY)
  return t
}

const rugTex = () =>
  canvasTex(512, 512, (g) => {
    g.fillStyle = '#4b4f57'; g.fillRect(0, 0, 512, 512)
    g.save(); g.translate(256, 256)
    for (let r = 240; r > 20; r -= 26) {
      g.strokeStyle = r % 52 ? 'rgba(200,196,186,0.35)' : 'rgba(120,64,58,0.55)'
      g.lineWidth = 8; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke()
    }
    for (let i = 0; i < 16; i++) {
      g.rotate(Math.PI / 8); g.fillStyle = 'rgba(210,204,190,0.25)'
      g.beginPath(); g.ellipse(150, 0, 30, 10, 0, 0, Math.PI * 2); g.fill()
    }
    g.restore()
    const im = g.getImageData(0, 0, 512, 512)
    for (let i = 0; i < im.data.length; i += 4) { const n = (Math.random() - 0.5) * 18; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n }
    g.putImageData(im, 0, 0)
  })

const clockFace = () =>
  canvasTex(256, 256, (g) => {
    g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#26272b'; g.lineWidth = 8; g.stroke()
    g.fillStyle = '#26272b'
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      g.save(); g.translate(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); g.rotate(a)
      g.fillRect(-3, -10, 6, i % 3 ? 12 : 22); g.restore()
    }
  })

const photoTex = (seed: number) =>
  canvasTex(200, 260, (g) => {
    const skies = [['#2a3550', '#c98f6a'], ['#3e5a4a', '#e3dccd'], ['#1f2430', '#8a93a6']][seed % 3]
    const gr = g.createLinearGradient(0, 0, 0, 260); gr.addColorStop(0, skies[0]); gr.addColorStop(1, skies[1])
    g.fillStyle = gr; g.fillRect(0, 0, 200, 260)
    g.fillStyle = 'rgba(20,24,30,0.75)'
    g.beginPath(); g.moveTo(0, 200); for (let x = 0; x <= 200; x += 20) g.lineTo(x, 170 + Math.sin(x * 0.05 + seed) * 18); g.lineTo(200, 260); g.lineTo(0, 260); g.fill()
  })

export function buildInterior(scene: THREE.Scene, winW = 0.78, sillY = 0.9, winTop = 2.28) {
  const mats = {
    floor: new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.48, envMapIntensity: 0.3 }),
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
  floor.position.set(0, 0.012, (Z0 + BACK) / 2)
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
  rug.position.set(-0.2, 0.019, 3.2); rug.receiveShadow = true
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

  /* ---- walls: wallpaper above, painted wainscot below, mouldings at floor and ceiling ---- */
  const H = 3.2
  const paper = (w: number, h: number) => new THREE.MeshStandardMaterial({ map: wallpaperTex(w / 0.7, h / 0.7), roughness: 0.9, envMapIntensity: 0.1 })
  const wpL = new THREE.Mesh(new THREE.PlaneGeometry(BACK - Z0, H), paper(BACK - Z0, H))
  wpL.position.set(-W + 0.03, H / 2, (Z0 + BACK) / 2); wpL.rotation.y = Math.PI / 2; wpL.receiveShadow = true; g.add(wpL)
  const wpR = wpL.clone(); wpR.position.x = W - 0.03; wpR.rotation.y = -Math.PI / 2; g.add(wpR)
  const wpB = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, H), paper(2 * W, H))
  wpB.position.set(0, H / 2, BACK - 0.005); wpB.rotation.y = Math.PI; wpB.receiveShadow = true; g.add(wpB)
  // front wall inner face, with the window cut out
  {
    const sh = new THREE.Shape()
    sh.moveTo(-W, 0); sh.lineTo(W, 0); sh.lineTo(W, H); sh.lineTo(-W, H); sh.lineTo(-W, 0)
    const hl = new THREE.Path()
    hl.moveTo(-winW - 0.08, sillY - 0.12); hl.lineTo(-winW - 0.08, winTop + 0.08); hl.lineTo(winW + 0.08, winTop + 0.08); hl.lineTo(winW + 0.08, sillY - 0.12); hl.lineTo(-winW - 0.08, sillY - 0.12)
    sh.holes.push(hl)
    const fg = new THREE.ShapeGeometry(sh)
    const fuv = fg.getAttribute('uv') as THREE.BufferAttribute
    for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) / 0.7, fuv.getY(i) / 0.7)
    const fm = new THREE.MeshStandardMaterial({ map: wallpaperTex(1, 1), roughness: 0.9, envMapIntensity: 0.1 })
    const fw = new THREE.Mesh(fg, fm)
    fw.position.z = Z0 + 0.004
    fw.receiveShadow = true
    g.add(fw)
  }
  const wain = new THREE.MeshStandardMaterial({ color: '#e9e7e1', roughness: 0.5, envMapIntensity: 0.15 })
  const wainH = 0.95
  const wainscot = (len: number, x: number, z: number, ry: number) => {
    const grp = new THREE.Group()
    const back = new THREE.Mesh(new THREE.BoxGeometry(len, wainH, 0.02), wain)
    back.position.y = wainH / 2; back.receiveShadow = true; grp.add(back)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.05), wain); rail.position.set(0, wainH, 0.02); grp.add(rail)
    const base = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.035), wain); base.position.set(0, 0.07, 0.015); grp.add(base)
    const n = Math.max(1, Math.round(len / 0.75))
    for (let i = 0; i < n; i++) {
      const cx = -len / 2 + (i + 0.5) * (len / n)
      const pw = len / n - 0.16
      for (const [w2, h2, px, py] of [[pw, 0.025, cx, 0.3], [pw, 0.025, cx, 0.78], [0.025, 0.5, cx - pw / 2, 0.54], [0.025, 0.5, cx + pw / 2, 0.54]] as number[][]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.018), wain)
        m.position.set(px, py, 0.018); grp.add(m)
      }
    }
    grp.position.set(x, 0, z); grp.rotation.y = ry
    g.add(grp)
  }
  wainscot(BACK - Z0, -W + 0.045, (Z0 + BACK) / 2, Math.PI / 2)
  wainscot(BACK - Z0, W - 0.045, (Z0 + BACK) / 2, -Math.PI / 2)
  wainscot(2 * W, 0, BACK - 0.02, Math.PI)
  // crown moulding along the ceiling
  for (const [len, x, z, ry] of [[BACK - Z0, -W + 0.05, (Z0 + BACK) / 2, Math.PI / 2], [BACK - Z0, W - 0.05, (Z0 + BACK) / 2, -Math.PI / 2], [2 * W, 0, BACK - 0.04, Math.PI], [2 * W, 0, Z0 + 0.05, 0]] as number[][]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.08), wain)
    m.position.set(x, H - 0.06, z); m.rotation.y = ry; g.add(m)
  }

  /* ---- more of a home ---- */
  // patterned rug over the plain one
  const rugTop = new THREE.Mesh(new THREE.CircleGeometry(1.24, 48), new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 1, envMapIntensity: 0.05 }))
  rugTop.rotation.x = -Math.PI / 2; rugTop.position.set(-0.2, 0.026, 3.2); rugTop.receiveShadow = true; g.add(rugTop)
  // blanket folded over the end of the bed, and a throw
  box(1.94, 0.05, 0.9, new THREE.MeshStandardMaterial({ color: '#6e7f95', roughness: 0.95 }), bx, 0.585, bz + 0.62)
  box(1.96, 0.06, 0.2, new THREE.MeshStandardMaterial({ color: '#5c6b80', roughness: 0.95 }), bx, 0.62, bz + 1.0)
  // nightstand with a lamp by the bed head
  const nx = W - 0.3, nz = bz - 1.35
  box(0.46, 0.55, 0.42, mats.wood, nx, 0.275, nz)
  box(0.42, 0.012, 0.02, mats.metal, nx, 0.42, nz - 0.215)
  box(0.12, 0.2, 0.12, mats.white, nx, 0.65, nz)
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.2, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#f3e9d8', roughness: 0.8, side: THREE.DoubleSide, emissive: new THREE.Color('#ffcf94'), emissiveIntensity: 0.9 }))
  lampShade.position.set(nx, 0.85, nz); g.add(lampShade)
  // wardrobe on the right wall near the door
  const wx = W - 0.34, wz = 5.75
  box(0.6, 2.1, 1.2, mats.wood, wx, 1.05, wz)
  box(0.02, 1.9, 0.56, mats.wood, wx - 0.31, 1.05, wz - 0.29)
  box(0.02, 1.9, 0.56, mats.wood, wx - 0.31, 1.05, wz + 0.29)
  for (const oz of [-0.04, 0.04]) box(0.03, 0.22, 0.02, mats.metal, wx - 0.33, 1.1, wz + oz)
  // wall clock above the desk, hands keep real time
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), new THREE.MeshStandardMaterial({ map: clockFace(), roughness: 0.4 }))
  clock.position.set(-W + 0.06, 2.15, 2.3); clock.rotation.y = Math.PI / 2; g.add(clock)
  const handM = new THREE.MeshBasicMaterial({ color: '#202126' })
  const hourH = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.004), handM); hourH.geometry.translate(0, 0.045, 0)
  const minH = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.15, 0.004), handM); minH.geometry.translate(0, 0.07, 0)
  for (const h of [hourH, minH]) { h.position.set(-W + 0.065, 2.15, 2.3); h.rotation.y = Math.PI / 2; g.add(h) }
  // framed photos above the bed
  ;[0, 1, 2].forEach((i) => {
    const fr = box(0.02, 0.36, 0.28, mats.dark, W - 0.03, 1.55 + (i % 2) * 0.12, bz - 0.5 + i * 0.4)
    fr.castShadow = false
    const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.29), new THREE.MeshStandardMaterial({ map: photoTex(i), roughness: 0.5 }))
    ph.position.set(W - 0.045, 1.55 + (i % 2) * 0.12, bz - 0.5 + i * 0.4); ph.rotation.y = -Math.PI / 2; g.add(ph)
  })
  // desk things: a stack of notebooks, headphones block, a pen pot
  box(0.22, 0.03, 0.3, new THREE.MeshStandardMaterial({ color: '#3b4a5c', roughness: 0.8 }), dx + 0.12, 0.785, dz - 0.15)
  box(0.2, 0.025, 0.28, new THREE.MeshStandardMaterial({ color: '#c9c2b4', roughness: 0.8 }), dx + 0.12, 0.81, dz - 0.15)
  const pot2 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 16), mats.dark); pot2.position.set(dx - 0.2, 0.82, dz + 0.45); g.add(pot2)
  // ceiling: a light plaster with the pendant rose
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.03, 32), wain); rose.position.set(-1.7, H - 0.015, 2.4); g.add(rose)

  scene.add(g)
  const update = () => {
    const d = new Date()
    const m = d.getMinutes() + d.getSeconds() / 60
    const h = (d.getHours() % 12) + m / 60
    minH.rotation.x = -(m / 60) * Math.PI * 2
    hourH.rotation.x = -(h / 12) * Math.PI * 2
  }
  update()
  return { group: g, update }
}

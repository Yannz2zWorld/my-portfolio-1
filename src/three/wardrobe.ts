import * as THREE from 'three'

/*
  Her wardrobe: 100 looks. Each look is a top colour and pattern, a skirt colour and pattern, and a
  set of pieces: something on the head, something at the collar, maybe glasses, maybe earrings.

  Everything is measured off her own body when it is built, so it fits:
  - head pieces sit on a "hair shell", an ellipsoid round her head; the hair under a hat is pressed
    inside that shell in the hair shader, so a hat never has hair poking through it;
  - collar pieces wrap the blouse collar at the size it really is;
  - glasses sit just in front of the eyes, the arms disappear into the hair.
  Loose parts (ribbon tails, pompoms, pendants, earrings, flower stems, scarf ends) hang from springs:
  they swing when she moves and stream in the wind.
*/

type Lit = (mat: THREE.Material, name: string) => void

export type Head = 'none' | 'beanie' | 'sunhat' | 'beret' | 'cap' | 'bucket' | 'boater' | 'headband' | 'catband' | 'flowers' | 'bow' | 'clips' | 'tiara' | 'earmuffs'
export type Neck = 'none' | 'scarf' | 'ribbon' | 'pendant' | 'pearls' | 'brooch'
export type Face = 'none' | 'round' | 'sun'
export type Pat = 0 | 1 | 2 | 3 | 4 | 5 // solid, stripes, gingham, dots, plaid, trim
export interface Look {
  id: number
  name: string
  season: 'any' | 'summer' | 'winter'
  top: string; topAcc: string; topPat: Pat
  skirt: string; skirtAcc: string; skirtPat: Pat
  head: Head; headCol: string; headAcc: string
  neck: Neck; neckCol: string
  face: Face
  faceCol?: string // frame colour (glasses) or lens tint (sunglasses)
  ears: boolean
  earStyle?: 'drop' | 'hoop' | 'stud'
  earCol?: string
  metal: string
}

/* ------------------------------------------------------------------ the catalogue */

const THEMES: { name: string; top: string; topAcc: string; skirt: string; skirtAcc: string; a: string; b: string; metal: string }[] = [
  { name: 'Mawar', top: '#f4ece6', topAcc: '#c9566a', skirt: '#7c2638', skirtAcc: '#e8c8cf', a: '#c9566a', b: '#f7e2e6', metal: '#d8b26a' },
  { name: 'Laut', top: '#eef3f7', topAcc: '#2f5f8f', skirt: '#24395c', skirtAcc: '#d6e2ee', a: '#2f5f8f', b: '#f2f6fa', metal: '#cfd6de' },
  { name: 'Lumut', top: '#f1f0e4', topAcc: '#5c7a4a', skirt: '#3e5236', skirtAcc: '#dfe5cf', a: '#5c7a4a', b: '#efe9d2', metal: '#c9a75f' },
  { name: 'Senja', top: '#fbeee2', topAcc: '#d9773f', skirt: '#8a3d22', skirtAcc: '#f3d4b8', a: '#d9773f', b: '#fff2e2', metal: '#e0b56a' },
  { name: 'Lavender', top: '#f3eff8', topAcc: '#8a74b8', skirt: '#4e3f73', skirtAcc: '#e3dcf0', a: '#8a74b8', b: '#f6f1fb', metal: '#d4d0e2' },
  { name: 'Arang', top: '#f2f2f2', topAcc: '#2b2b30', skirt: '#2a2a2f', skirtAcc: '#9a9aa2', a: '#2b2b30', b: '#e9e9ee', metal: '#c8ccd2' },
  { name: 'Matcha', top: '#f4f4ea', topAcc: '#7ea36a', skirt: '#55704a', skirtAcc: '#e6eed9', a: '#7ea36a', b: '#f3f6e9', metal: '#d1b06b' },
  { name: 'Ceri', top: '#fff2f2', topAcc: '#d23c4a', skirt: '#a72a38', skirtAcc: '#ffd9dc', a: '#d23c4a', b: '#fff0f0', metal: '#e3c07a' },
  { name: 'Kopi', top: '#f3ebe1', topAcc: '#6b4a33', skirt: '#4e3526', skirtAcc: '#dccab6', a: '#6b4a33', b: '#efe2d1', metal: '#c99d5a' },
  { name: 'Langit', top: '#f2f8fc', topAcc: '#5aa1d6', skirt: '#3f78a8', skirtAcc: '#dcecf7', a: '#5aa1d6', b: '#f4faff', metal: '#d8dee6' },
  { name: 'Madu', top: '#fdf6e6', topAcc: '#d9a23c', skirt: '#9a6a1f', skirtAcc: '#f6e2b0', a: '#d9a23c', b: '#fff6df', metal: '#e6c06e' },
  { name: 'Salju', top: '#f7f9fc', topAcc: '#9fb2c9', skirt: '#6f8199', skirtAcc: '#e9eef5', a: '#b9c8da', b: '#ffffff', metal: '#dfe4ea' },
  { name: 'Plum', top: '#f6eef3', topAcc: '#8b3a6b', skirt: '#5a2346', skirtAcc: '#ecd2e2', a: '#8b3a6b', b: '#f8e9f2', metal: '#d6b073' },
  { name: 'Tosca', top: '#eef8f6', topAcc: '#2f9a8e', skirt: '#23675f', skirtAcc: '#d3eeea', a: '#2f9a8e', b: '#effaf8', metal: '#cfd8d6' },
  { name: 'Krem', top: '#fbf5ea', topAcc: '#c9b08a', skirt: '#a88f6a', skirtAcc: '#efe3cc', a: '#c9b08a', b: '#fffaf0', metal: '#d8b878' },
  { name: 'Malam', top: '#eceef4', topAcc: '#1f2a44', skirt: '#1a2238', skirtAcc: '#8d97b3', a: '#1f2a44', b: '#dfe4f0', metal: '#c7ccd6' },
  { name: 'Persik', top: '#fff3ec', topAcc: '#ef9a7a', skirt: '#c96d55', skirtAcc: '#ffe0d3', a: '#ef9a7a', b: '#fff4ee', metal: '#e4bd84' },
  { name: 'Hutan', top: '#f0f1ea', topAcc: '#2e4a34', skirt: '#263d2b', skirtAcc: '#c9d3c4', a: '#2e4a34', b: '#e7ebe1', metal: '#bf9d5a' },
  { name: 'Bata', top: '#f7efe9', topAcc: '#a2483a', skirt: '#7a3328', skirtAcc: '#ebcfc6', a: '#a2483a', b: '#f6e8e2', metal: '#cfa267' },
  { name: 'Mint', top: '#f1fbf6', topAcc: '#7fcfac', skirt: '#4f9f7f', skirtAcc: '#dcf4e9', a: '#7fcfac', b: '#f4fffa', metal: '#d9e0dc' },
  { name: 'Biru Tua', top: '#f1f3f8', topAcc: '#2c3e7a', skirt: '#22306a', skirtAcc: '#cfd6ee', a: '#2c3e7a', b: '#eef1fa', metal: '#d1b16e' },
  { name: 'Anggur', top: '#f5edf1', topAcc: '#6b2140', skirt: '#4b1830', skirtAcc: '#e6c9d5', a: '#6b2140', b: '#f5e6ec', metal: '#d4ad6c' },
  { name: 'Pasir', top: '#faf6ee', topAcc: '#bfa77e', skirt: '#8e7a58', skirtAcc: '#ece2cd', a: '#bfa77e', b: '#fbf6ea', metal: '#d6b77c' },
  { name: 'Kabut', top: '#f2f3f5', topAcc: '#8a9099', skirt: '#5d636c', skirtAcc: '#dadde2', a: '#8a9099', b: '#f3f4f6', metal: '#cdd1d6' },
  { name: 'Delima', top: '#fff1f0', topAcc: '#b8243a', skirt: '#7e1a2b', skirtAcc: '#f4c8cd', a: '#b8243a', b: '#ffeef0', metal: '#e0b870' },
]
const VARIANT = ['Pagi', 'Kota', 'Taman', 'Malam']
const HEADS: Head[] = ['none', 'beret', 'headband', 'sunhat', 'bow', 'beanie', 'flowers', 'cap', 'clips', 'catband', 'boater', 'tiara', 'bucket', 'earmuffs']
const NECKS: Neck[] = ['ribbon', 'none', 'pendant', 'brooch', 'pearls', 'scarf']
const SUMMER: Head[] = ['sunhat', 'boater', 'cap', 'bucket']
const WINTER: Head[] = ['beanie', 'earmuffs']

export const LOOKS: Look[] = []
for (let i = 0; i < 100; i++) {
  const th = THEMES[i % THEMES.length]
  const v = Math.floor(i / THEMES.length)
  let head = HEADS[(i * 5 + v * 3) % HEADS.length]
  let neck = NECKS[(i * 7 + v) % NECKS.length]
  const season: Look['season'] = SUMMER.includes(head) ? 'summer' : WINTER.includes(head) ? 'winter' : 'any'
  if (season === 'summer' && neck === 'scarf') neck = 'ribbon'
  if (season === 'winter' && neck !== 'scarf' && i % 2 === 0) neck = 'scarf'
  let face: Face = i % 9 === 4 ? 'round' : i % 11 === 7 ? 'sun' : 'none'
  if (face === 'sun' && season === 'winter') face = 'round'
  if (head === 'none' && i % 3 === 0) head = 'clips'
  const top = v === 3 && i % 2 ? th.topAcc : th.top
  LOOKS.push({
    id: i,
    name: `${th.name} ${VARIANT[v]}`,
    season,
    top, topAcc: top === th.top ? th.topAcc : th.b, topPat: ((i * 3 + v) % 6) as Pat,
    skirt: th.skirt, skirtAcc: th.skirtAcc, skirtPat: ((i + v * 2) % 5) as Pat,
    head, headCol: v % 2 ? th.b : th.a, headAcc: v % 2 ? th.a : th.b,
    neck, neckCol: th.a,
    face,
    ears: (i + v) % 3 === 1,
    metal: th.metal,
  })
}

/** a look that suits the weather */
export function lookFor(mood: string, avoid = -1) {
  const pool = LOOKS.filter((l) => {
    if (l.id === avoid) return false
    if (mood === 'snow') return l.season === 'winter'
    if (mood === 'day' || mood === 'sunrise') return l.season !== 'winter'
    if (mood === 'night' || mood === 'rain' || mood === 'storm') return l.season !== 'summer'
    return true
  })
  return pool[Math.floor(Math.random() * pool.length)] ?? LOOKS[0]
}

/* ------------------------------------------------------------------ the item catalogue (avatar editor) */

export type Cat = 'set' | 'head' | 'top' | 'skirt' | 'neck' | 'face' | 'ears'
export interface Item { key: string; cat: Cat; name: string; patch: Partial<Look> }

const HEAD_NAME: Record<Head, string> = {
  none: 'Tanpa', beanie: 'Kupluk Rajut', sunhat: 'Topi Jerami', boater: 'Topi Boater', beret: 'Beret', cap: 'Topi Bisbol',
  bucket: 'Bucket Hat', headband: 'Bando', catband: 'Bando Telinga Kucing', flowers: 'Mahkota Bunga', bow: 'Pita Besar',
  clips: 'Jepit Rambut', tiara: 'Tiara', earmuffs: 'Penutup Telinga',
}
const NECK_NAME: Record<Neck, string> = { none: 'Tanpa', scarf: 'Syal Rajut', ribbon: 'Pita Kerah', pendant: 'Kalung Liontin', pearls: 'Kalung Mutiara', brooch: 'Bros Permata' }
export const PAT_NAME = ['Polos', 'Garis', 'Gingham', 'Polkadot', 'Kotak', 'Aksen Kerah']

export const ITEMS: Item[] = []
{
  const pick = (n: number) => THEMES.filter((_, i) => i % Math.ceil(THEMES.length / n) === 0).slice(0, n)
  ITEMS.push({ key: 'head-none', cat: 'head', name: 'Tanpa aksesoris', patch: { head: 'none' } })
  for (const h of HEADS.filter((x) => x !== 'none'))
    for (const th of pick(4)) ITEMS.push({ key: `head-${h}-${th.name}`, cat: 'head', name: `${HEAD_NAME[h]} ${th.name}`, patch: { head: h, headCol: th.a, headAcc: th.b, neckCol: th.a, metal: th.metal } })
  for (let pat = 0; pat < 6; pat++)
    for (const th of pick(10)) ITEMS.push({ key: `top-${pat}-${th.name}`, cat: 'top', name: `Blus ${PAT_NAME[pat]} ${th.name}`, patch: { top: pat === 0 ? th.b : th.top, topAcc: th.topAcc, topPat: pat as Pat } })
  for (const th of pick(8)) ITEMS.push({ key: `top-full-${th.name}`, cat: 'top', name: `Blus Warna ${th.name}`, patch: { top: th.a, topAcc: th.b, topPat: 5 } })
  for (let pat = 0; pat < 5; pat++)
    for (const th of pick(10)) ITEMS.push({ key: `skirt-${pat}-${th.name}`, cat: 'skirt', name: `Rok ${PAT_NAME[pat]} ${th.name}`, patch: { skirt: th.skirt, skirtAcc: th.skirtAcc, skirtPat: pat as Pat } })
  ITEMS.push({ key: 'neck-none', cat: 'neck', name: 'Tanpa aksesoris', patch: { neck: 'none' } })
  for (const n of NECKS.filter((x) => x !== 'none'))
    for (const th of pick(5)) ITEMS.push({ key: `neck-${n}-${th.name}`, cat: 'neck', name: `${NECK_NAME[n]} ${th.name}`, patch: { neck: n, neckCol: th.a, metal: th.metal } })
  ITEMS.push({ key: 'face-none', cat: 'face', name: 'Tanpa kacamata', patch: { face: 'none' } })
  for (const [c, nm] of [['#d8b26a', 'Emas'], ['#cfd6de', 'Perak'], ['#2b2b30', 'Hitam'], ['#9a5b3a', 'Tembaga'], ['#c9566a', 'Mawar']] as const)
    ITEMS.push({ key: `face-round-${nm}`, cat: 'face', name: `Kacamata Bulat ${nm}`, patch: { face: 'round', faceCol: c } })
  for (const [c, nm] of [['#1b1f28', 'Gelap'], ['#3a2618', 'Cokelat'], ['#1f3550', 'Biru'], ['#4a1f2c', 'Merah Anggur']] as const)
    ITEMS.push({ key: `face-sun-${nm}`, cat: 'face', name: `Kacamata Hitam ${nm}`, patch: { face: 'sun', faceCol: c } })
  ITEMS.push({ key: 'ears-none', cat: 'ears', name: 'Tanpa anting', patch: { ears: false } })
  for (const st of ['drop', 'hoop', 'stud'] as const)
    for (const [m, g, nm] of [['#d8b26a', '#c9566a', 'Emas Mawar'], ['#cfd6de', '#5aa1d6', 'Perak Biru'], ['#d8b26a', '#2f9a8e', 'Emas Tosca'], ['#cfd6de', '#f4efe6', 'Perak Mutiara']] as const)
      ITEMS.push({ key: `ears-${st}-${nm}`, cat: 'ears', name: `Anting ${st === 'drop' ? 'Tetes' : st === 'hoop' ? 'Lingkar' : 'Tusuk'} ${nm}`, patch: { ears: true, earStyle: st, metal: m, earCol: g } })
}
export const SETS: Item[] = LOOKS.map((l) => ({ key: `set-${l.id}`, cat: 'set' as Cat, name: l.name, patch: {} }))
/** is this item part of the look she is wearing? */
export function wearing(look: Look, it: Item) {
  return Object.entries(it.patch).every(([k, v]) => (look as unknown as Record<string, unknown>)[k] === v)
}

/** a flat swatch of a cloth pattern, the same patterns her clothes use */
export function patternTex(base: string, acc: string, pat: number) {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256)
    g.fillStyle = acc; g.strokeStyle = acc
    if (pat === 1) for (let y = 0; y < 256; y += 32) g.fillRect(0, y + 20, 256, 12)
    if (pat === 2) { g.globalAlpha = 0.5; for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 256, 16); for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 16, 256); g.globalAlpha = 1 }
    if (pat === 3) for (let y = 0; y < 256; y += 26) for (let x = 0; x < 256; x += 26) { g.beginPath(); g.arc(x + 13, y + 13, 5, 0, Math.PI * 2); g.fill() }
    if (pat === 4) { g.globalAlpha = 0.75; for (let y = 0; y < 256; y += 64) g.fillRect(0, y + 50, 256, 10); for (let x = 0; x < 256; x += 64) g.fillRect(x + 50, 0, 10, 256); g.globalAlpha = 0.5; for (let y = 0; y < 256; y += 64) g.fillRect(0, y + 20, 256, 3); for (let x = 0; x < 256; x += 64) g.fillRect(x + 20, 0, 3, 256); g.globalAlpha = 1 }
    if (pat === 5) { g.fillRect(0, 0, 256, 34) }
  }, [3, 3])
}

/** a soft grey dress form with her proportions, for showing items in the catalogue */
export function mannequin(F: BodyFit, look: Look, ramp: THREE.Texture, parts: { head: boolean; top: boolean; skirt: boolean }) {
  const g = new THREE.Group()
  const skin = new THREE.MeshToonMaterial({ gradientMap: ramp, color: '#d9d6d2' })
  const C = F.collarC
  if (parts.head) {
    // a wig-head: as big as her head with her hair on it, so hats and bands sit as they do on her
    const hairM = new THREE.MeshToonMaterial({ gradientMap: ramp, color: '#c9c7cc' })
    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), skin)
    head.scale.set(F.rh * 0.8, F.rv * 0.8, F.rh * 0.86)
    head.position.copy(F.shellC).add(new THREE.Vector3(0, -0.03, 0.004))
    const wig = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), hairM)
    const hs = (x: number, y: number, z: number) => F.hairR(new THREE.Vector3(x, y, z))
    wig.scale.set(Math.min(hs(1, 0.2, 0), 0.16) - 0.004, Math.min(hs(0, 1, -0.25), 0.17) - 0.006, Math.min(hs(0, 0.25, 1), 0.16) - 0.006)
    wig.position.copy(F.shellC)
    g.add(wig)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, F.shellC.y - C.y, 16), skin)
    neck.position.set(C.x, (F.shellC.y + C.y) / 2 - 0.03, C.z)
    g.add(head, neck)
  }
  if (parts.top || parts.head) {
    const tex = patternTex(look.top, look.topAcc, look.topPat)
    const m = new THREE.MeshToonMaterial({ gradientMap: ramp, map: parts.top ? tex : null, color: parts.top ? '#ffffff' : '#cfccc8' })
    const prof = [new THREE.Vector2(0.001, 0.02), new THREE.Vector2(0.06, 0.018), new THREE.Vector2(0.15, -0.02), new THREE.Vector2(0.165, -0.1), new THREE.Vector2(0.14, -0.22), new THREE.Vector2(0.12, -0.33), new THREE.Vector2(0.001, -0.33)]
    const torso = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), m)
    torso.scale.set(1, 1, 0.72)
    torso.position.set(C.x, C.y - 0.02, C.z)
    g.add(torso)
  }
  if (parts.skirt) {
    const tex = patternTex(look.skirt, look.skirtAcc, look.skirtPat)
    const m = new THREE.MeshToonMaterial({ gradientMap: ramp, map: tex })
    const prof: THREE.Vector2[] = []
    for (let i = 0; i <= 10; i++) prof.push(new THREE.Vector2(0.12 + Math.pow(i / 10, 1.3) * 0.13, -i * 0.032))
    const geo = new THREE.LatheGeometry(prof, 96)
    // pleats
    const pos = geo.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i)
      const a = Math.atan2(z, x), r = Math.hypot(x, z)
      const k = 1 + 0.05 * Math.sin(a * 24) * (-y / 0.32)
      pos.setXYZ(i, Math.cos(a) * r * k, y, Math.sin(a) * r * k)
    }
    geo.computeVertexNormals()
    const sk = new THREE.Mesh(geo, m)
    sk.scale.set(1, 1, 0.8)
    sk.position.set(C.x, C.y - 0.35, C.z)
    g.add(sk)
  }
  return g
}

/* ------------------------------------------------------------------ materials */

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
const knitTex = (base: string) => canvasTex(128, 128, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128)
  for (let x = 0; x < 128; x += 8)
    for (let y = 0; y < 128; y += 6) {
      g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1.6
      g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + 4, y + 5); g.lineTo(x + 7, y); g.stroke()
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1
      g.beginPath(); g.moveTo(x + 1, y + 1); g.lineTo(x + 4, y + 6); g.stroke()
    }
}, [10, 3])
const strawTex = (base: string) => canvasTex(256, 256, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 256; y += 8)
    for (let x = 0; x < 256; x += 16) {
      const o = (y / 8) % 2 ? 8 : 0
      g.fillStyle = `rgba(255,245,215,${0.22 + Math.random() * 0.2})`; g.fillRect(x + o, y, 12, 5)
      g.fillStyle = 'rgba(110,80,35,0.25)'; g.fillRect(x + o + 12, y, 2, 8)
    }
}, [6, 2])
const feltTex = (base: string) => canvasTex(128, 128, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 900; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'
    g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5)
  }
}, [4, 4])
const stripeTex = (a: string, b: string) => canvasTex(128, 256, (g) => {
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 4 === 3 ? b : a; g.fillRect(0, i * 16, 128, 16) }
  for (let x = 0; x < 128; x += 6)
    for (let y = 0; y < 256; y += 5) {
      g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 1
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 4); g.lineTo(x + 6, y); g.stroke()
    }
})

/* ------------------------------------------------------------------ springs for loose parts */

/** a part hanging from a pivot: it swings back when she moves and streams out in the wind */
const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion()
class Dangle {
  private prev = new THREE.Vector3()
  private vel = new THREE.Vector3()
  private ang = new THREE.Vector2()
  private angV = new THREE.Vector2()
  private started = false
  constructor(readonly pivot: THREE.Object3D, private stiff = 1, private windK = 1) {}
  update(dt: number, wind: THREE.Vector3, gust: number, t: number) {
    if (dt <= 0) return
    const p = this.pivot.getWorldPosition(_p)
    if (!this.started) { this.prev.copy(p); this.started = true }
    const v = _v.copy(p).sub(this.prev).divideScalar(dt)
    const acc = _a.copy(v).sub(this.vel).divideScalar(dt).clampLength(0, 30)
    this.vel.copy(v); this.prev.copy(p)
    // what pulls on it: gravity, its own inertia, the wind (with a little flutter)
    const flutter = 0.6 + 0.4 * Math.sin(t * 7.3 + p.x * 9) * Math.sin(t * 3.1 + p.z * 5)
    const f = _f.set(0, -9.8, 0).addScaledVector(acc, -0.6).addScaledVector(wind, (1.2 + 5.5 * gust) * flutter * this.windK)
    // into the pivot parent's space
    this.pivot.parent!.getWorldQuaternion(_q).invert()
    f.applyQuaternion(_q).normalize()
    const tx = Math.atan2(-f.z, -f.y), tz = Math.atan2(f.x, -f.y)
    const k = 90 * this.stiff, c = 9 * Math.sqrt(this.stiff)
    this.angV.x += ((tx - this.ang.x) * k - this.angV.x * c) * dt
    this.angV.y += ((tz - this.ang.y) * k - this.angV.y * c) * dt
    this.ang.x = THREE.MathUtils.clamp(this.ang.x + this.angV.x * dt, -1.3, 1.3)
    this.ang.y = THREE.MathUtils.clamp(this.ang.y + this.angV.y * dt, -1.3, 1.3)
    this.pivot.rotation.set(this.ang.x, 0, this.ang.y)
  }
}

/* ------------------------------------------------------------------ fitting data */

export interface BodyFit {
  shellC: THREE.Vector3 // centre of the hair shell (world, at build time)
  rh: number; rv: number // shell radii
  eyeY: number; eyeZ: number; eyeX: number // eye level, front of the eyes, eye spacing (half)
  earY: number; earX: number; earZ: number
  collarC: THREE.Vector3; collarR: THREE.Vector2 // collar centre and radii (x, z) at collar height
  collarAt: (a: number) => number // outer radius of the collar at angle a (0 = front, +pi/2 = her left)
  hairR: (d: THREE.Vector3) => number // distance from the shell centre to the outside of the hair, direction d
  chestZ: (y: number) => number // front of the blouse on the centre line at height y
  cx: number
}

/* ------------------------------------------------------------------ the set of pieces for one look */

export class LookSet {
  group = new THREE.Group()
  headItem?: THREE.Object3D
  neckItem?: THREE.Object3D
  /** the inside of the hat for the hair shader (local to the head item) */
  fit?: { rh: number; rv: number; a0: number }
  dangles: Dangle[] = []
  private mats: THREE.Material[] = []
  private geos: THREE.BufferGeometry[] = []

  constructor(
    readonly look: Look,
    private F: BodyFit,
    private ramp: THREE.Texture,
    private lit: Lit,
    private bones: Record<string, THREE.Bone>,
    scene: THREE.Scene,
    private previewOnly = false,
  ) {
    scene.add(this.group)
    this.buildHead()
    this.buildNeck()
    this.buildFace()
    this.buildEars()
  }

  /* -- helpers -- */
  private toon(name: string, opts: THREE.MeshToonMaterialParameters) {
    const m = new THREE.MeshToonMaterial({ gradientMap: this.ramp, ...opts })
    this.lit(m, name)
    this.mats.push(m)
    return m
  }
  private shiny(color: string, rough = 0.25, metal = 0.9) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 1.2 })
    ;(m as unknown as { __snow: boolean }).__snow = true // never snow-covered: it is on her
    this.mats.push(m)
    return m
  }
  private mesh(g: THREE.BufferGeometry, m: THREE.Material, outlineW = 0.0022) {
    this.geos.push(g)
    const o = new THREE.Mesh(g, m)
    o.castShadow = true
    if (outlineW > 0) {
      const om = new THREE.MeshBasicMaterial({ color: '#2a2a33', side: THREE.BackSide })
      // the width is a uniform, so every outline shares one shader program (no compile on a new look)
      const uOW = { value: outlineW }
      om.onBeforeCompile = (sh) => {
        sh.uniforms.uOW = uOW
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uOW;')
          .replace('#include <project_vertex>', 'transformed += normalize(normal) * uOW;\n#include <project_vertex>')
      }
      om.customProgramCacheKey = () => 'acc-ol'
      this.mats.push(om)
      const ol = new THREE.Mesh(g, om)
      ol.castShadow = false
      o.add(ol)
    }
    return o
  }
  /** a bow: two loops, a knot and two tails that hang from springs */
  private bow(col: THREE.Material, size: number, tails = true) {
    const b = new THREE.Group()
    for (const sd of [-1, 1]) {
      const loop = this.mesh(new THREE.TorusGeometry(size * 0.55, size * 0.22, 10, 20), col, 0.0015)
      loop.scale.set(1.25, 0.75, 0.45); loop.position.set(sd * size * 0.72, 0, 0); loop.rotation.z = sd * 0.25
      b.add(loop)
      if (tails) {
        const piv = new THREE.Group()
        piv.position.set(sd * size * 0.25, -size * 0.1, 0)
        const tail = this.mesh(new THREE.BoxGeometry(size * 0.38, size * 1.6, size * 0.08), col, 0.0012)
        tail.position.y = -size * 0.8; tail.rotation.z = sd * 0.18
        piv.add(tail); b.add(piv)
        this.dangles.push(new Dangle(piv, 0.7, 1.4))
      }
    }
    const knot = this.mesh(new THREE.SphereGeometry(size * 0.3, 12, 10), col, 0.0015)
    knot.scale.set(1, 1, 0.6)
    b.add(knot)
    return b
  }
  private rootsList: THREE.Object3D[] = []
  get rootsListPublic() { return this.rootsList }
  /** put a piece on her: parented to a bone, keeping where it was built */
  private place(o: THREE.Object3D, bone?: THREE.Bone) {
    this.group.add(o)
    o.updateMatrixWorld(true)
    if (!this.previewOnly) bone?.attach(o)
    o.userData.base = o.scale.clone()
    this.rootsList.push(o)
  }
  /** a point on the outside of her hair in direction d (relative to the shell centre), with a frame
      whose y points out of the hair and whose z leans toward her front */
  private onHair(d: THREE.Vector3, lift: number) {
    const n = d.clone().normalize()
    const p = n.clone().multiplyScalar(this.F.hairR(n) + lift)
    const z = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z)
    if (z.lengthSq() < 1e-4) z.set(0, 1, 0).addScaledVector(n, -n.y)
    z.normalize()
    const x = new THREE.Vector3().crossVectors(n, z).normalize()
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, z))
    return { p, q, n }
  }
  private attachHead(o: THREE.Object3D) {
    this.place(o, this.bones.head)
    this.headItem = o
  }

  /* -- head -- */
  private buildHead() {
    const L = this.look, F = this.F
    const { rh, rv } = F
    const g = new THREE.Group()
    g.position.copy(F.shellC)
    const main = L.headCol, acc = L.headAcc
    let fit: { rh: number; rv: number; a0: number } | undefined = { rh, rv, a0: 0 }
    switch (L.head) {
      case 'none': fit = undefined; break
      case 'beanie': {
        const knit = this.toon('Hat', { map: knitTex(main) })
        const cap = this.mesh(new THREE.SphereGeometry(rh, 48, 24, 0, Math.PI * 2, 0, 1.7), knit, 0.0028)
        cap.scale.set(1.03, rv / rh * 1.02, 1.07)
        const cuffM = this.toon('Hat', { map: knitTex(acc) })
        const cuff = this.mesh(new THREE.TorusGeometry(rh * Math.sin(1.7) * 1.045, 0.0105, 12, 64), cuffM, 0.002)
        cuff.rotation.x = Math.PI / 2; cuff.position.y = Math.cos(1.7) * rv * 1.02 + 0.005
        const piv = new THREE.Group(); piv.position.y = rv * 1.02 + 0.004
        const pom = this.mesh(new THREE.IcosahedronGeometry(0.024, 3), cuffM, 0.0018)
        pom.position.y = 0.014; piv.add(pom)
        this.dangles.push(new Dangle(piv, 2.2, 0.5))
        g.add(cap, cuff, piv)
        g.rotation.set(-0.3, 0, -0.04)
        fit = { rh: rh * 1.03, rv: rv * 1.02, a0: Math.cos(1.7) * rv }
        break
      }
      case 'sunhat':
      case 'boater': {
        const straw = this.toon('Hat', { map: strawTex(main === '#ffffff' ? '#e2cc96' : '#dcc38c'), side: THREE.DoubleSide })
        const CR = rh * 1.0, CH = rv * (L.head === 'boater' ? 0.62 : 0.72)
        const base = rv * 0.28 // crown starts this far up the shell
        const prof = L.head === 'boater'
          ? [new THREE.Vector2(CR, 0), new THREE.Vector2(CR, CH * 0.95), new THREE.Vector2(CR * 0.96, CH), new THREE.Vector2(0, CH)]
          : [new THREE.Vector2(CR, 0), new THREE.Vector2(CR * 0.985, CH * 0.3), new THREE.Vector2(CR * 0.92, CH * 0.62), new THREE.Vector2(CR * 0.74, CH * 0.88), new THREE.Vector2(CR * 0.4, CH), new THREE.Vector2(0, CH * 1.01)]
        const crown = this.mesh(new THREE.LatheGeometry(prof, 48), straw, 0.0026)
        crown.position.y = base
        const W = L.head === 'boater' ? 0.055 : 0.075
        const brimPts: THREE.Vector2[] = []
        for (let i = 0; i <= 8; i++) { const r = CR - 0.002 + (i / 8) * W; brimPts.push(new THREE.Vector2(r, -Math.pow(i / 8, 1.6) * (L.head === 'boater' ? 0.004 : 0.02))) }
        const brim = this.mesh(new THREE.LatheGeometry(brimPts, 64), straw, 0.0026)
        brim.position.y = base
        const ribM = this.toon('Ribbon', { color: acc === '#ffffff' ? main : L.neckCol })
        const rib = this.mesh(new THREE.CylinderGeometry(CR + 0.0015, CR + 0.0015, 0.022, 48, 1, true), ribM, 0)
        rib.position.y = base + 0.013
        const bw = this.bow(ribM, 0.014)
        bw.position.set(-CR - 0.003, base + 0.013, -0.03); bw.rotation.y = -Math.PI / 2
        g.add(crown, brim, rib, bw)
        g.rotation.set(-0.12, 0, 0.05)
        // the hair is pressed below the crown: a shell whose top sits inside it
        fit = { rh: CR, rv: base + CH * 0.95, a0: base }
        break
      }
      case 'beret': {
        const felt = this.toon('Hat', { map: feltTex(main) })
        const top = this.mesh(new THREE.SphereGeometry(1, 40, 20), felt, 0.0026)
        top.scale.set(rh * 1.3, rv * 0.48, rh * 1.3)
        top.position.set(0.012, rv * 0.56, -0.01)
        top.rotation.z = -0.22
        const band = this.mesh(new THREE.TorusGeometry(rh * 0.95, 0.008, 10, 48), felt, 0.0018)
        band.rotation.x = Math.PI / 2; band.position.y = rv * 0.14
        const stalk = this.mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.014, 8), felt, 0.001)
        stalk.position.set(0.03, rv * 0.98, -0.012)
        g.add(top, band, stalk)
        g.rotation.set(-0.18, 0, 0.12)
        fit = { rh: rh * 0.98, rv: rv * 0.98, a0: rv * 0.14 }
        break
      }
      case 'cap': {
        const cloth = this.toon('Hat', { map: feltTex(main) })
        const crown = this.mesh(new THREE.SphereGeometry(rh, 40, 20, 0, Math.PI * 2, 0, 1.52), cloth, 0.0026)
        crown.scale.set(1.04, rv / rh * 1.0, 1.08)
        const visorShape = new THREE.Shape()
        visorShape.absarc(0, 0, rh * 0.98, Math.PI * 0.08, Math.PI * 0.92, false)
        visorShape.absarc(0, -rh * 0.25, rh * 0.82, Math.PI * 0.86, Math.PI * 0.14, true)
        const visor = this.mesh(new THREE.ExtrudeGeometry(visorShape, { depth: 0.004, bevelEnabled: false, curveSegments: 24 }), this.toon('Hat', { color: acc }), 0.002)
        visor.rotation.x = Math.PI / 2 + 0.22
        visor.position.set(0, rv * 0.08, rh * 0.42)
        const btn = this.mesh(new THREE.SphereGeometry(0.008, 10, 8), cloth, 0.001)
        btn.position.y = rv * 1.0
        g.add(crown, visor, btn)
        g.rotation.set(-0.14, 0, 0)
        fit = { rh: rh * 1.04, rv, a0: Math.cos(1.52) * rv }
        break
      }
      case 'bucket': {
        const cloth = this.toon('Hat', { map: feltTex(main), side: THREE.DoubleSide })
        const prof = [new THREE.Vector2(rh * 1.02, 0), new THREE.Vector2(rh * 0.99, rv * 0.55), new THREE.Vector2(rh * 0.9, rv * 0.9), new THREE.Vector2(rh * 0.6, rv * 1.0), new THREE.Vector2(0, rv * 1.01)]
        const crown = this.mesh(new THREE.LatheGeometry(prof, 48), cloth, 0.0026)
        crown.position.y = rv * 0.12
        const brimPts: THREE.Vector2[] = []
        for (let i = 0; i <= 6; i++) brimPts.push(new THREE.Vector2(rh * 1.02 + (i / 6) * 0.05, -(i / 6) * 0.03))
        const brim = this.mesh(new THREE.LatheGeometry(brimPts, 48), cloth, 0.0024)
        brim.position.y = rv * 0.12
        g.add(crown, brim)
        g.rotation.set(-0.18, 0, 0)
        fit = { rh: rh * 1.0, rv: rv * 1.1, a0: rv * 0.12 }
        break
      }
      case 'headband':
      case 'catband':
      case 'tiara': {
        // an arc over the crown that follows the real outside of her hair, plane tipped back a little
        fit = undefined
        const tb = 0.32
        const dirAt = (th: number) => new THREE.Vector3(Math.cos(th), Math.sin(th) * Math.cos(tb), -Math.sin(th) * Math.sin(tb))
        const pts: THREE.Vector3[] = []
        for (let i = 0; i <= 28; i++) pts.push(this.onHair(dirAt(0.1 * Math.PI + (i / 28) * 0.8 * Math.PI), L.head === 'tiara' ? 0.01 : 0.012).p)
        const curve = new THREE.CatmullRomCurve3(pts)
        const m = L.head === 'tiara' ? this.shiny(L.metal) : this.toon('Hat', { color: main })
        const band = this.mesh(new THREE.TubeGeometry(curve, 64, L.head === 'tiara' ? 0.0036 : 0.0068, 10, false), m, L.head === 'tiara' ? 0 : 0.0016)
        g.add(band)
        if (L.head === 'catband') {
          for (const sd of [-1, 1]) {
            const h = this.onHair(dirAt(Math.PI / 2 + sd * 0.55), 0.01)
            const ear = new THREE.Group(); ear.position.copy(h.p); ear.quaternion.copy(h.q)
            const outer = this.mesh(new THREE.ConeGeometry(0.03, 0.055, 3, 1), this.toon('Hat', { color: main }), 0.0018)
            outer.scale.set(1, 1, 0.42); outer.position.y = 0.024
            const inner = this.mesh(new THREE.ConeGeometry(0.019, 0.036, 3, 1), this.toon('Hat', { color: acc }), 0)
            inner.scale.set(1, 1, 0.3); inner.position.set(0, 0.02, 0.008)
            ear.add(outer, inner)
            g.add(ear)
          }
        }
        if (L.head === 'tiara') {
          for (let i = -3; i <= 3; i++) {
            const h = this.onHair(dirAt(Math.PI / 2 + i * 0.15), 0.011)
            const sp = new THREE.Group(); sp.position.copy(h.p); sp.quaternion.copy(h.q); sp.rotateX(0.35)
            const spike = this.mesh(new THREE.ConeGeometry(0.007, 0.03 - Math.abs(i) * 0.004, 4), this.shiny(L.metal), 0)
            spike.position.y = 0.014
            sp.add(spike)
            if (i % 2 === 0) {
              const gem = this.mesh(new THREE.OctahedronGeometry(0.0065, 0), this.shiny(L.neckCol, 0.05, 0.2), 0)
              gem.position.set(0, 0.006, 0.005); sp.add(gem)
            }
            g.add(sp)
          }
        }
        break
      }
      case 'flowers': {
        // a ring of small flowers resting on her hair, a ribbon hanging at the back
        fit = undefined
        const petalM = this.toon('Hat', { color: main })
        const accM = this.toon('Hat', { color: acc })
        const midM = this.toon('Hat', { color: '#f2cf5b' })
        const leafM = this.toon('Hat', { color: '#5f8a4a' })
        const N = 12, el = 0.5
        const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.22)
        for (let i = 0; i < N; i++) {
          const az = (i / N) * Math.PI * 2
          const d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyQuaternion(tilt)
          const h = this.onHair(d, 0.016)
          const fl = new THREE.Group(); fl.position.copy(h.p); fl.quaternion.copy(h.q); fl.rotateX(-Math.PI / 2); fl.scale.setScalar(1.45)
          const pm = i % 3 === 1 ? accM : petalM
          for (let k = 0; k < 5; k++) {
            const pt = this.mesh(new THREE.SphereGeometry(0.0075, 8, 6), pm, 0.0009)
            const b2 = (k / 5) * Math.PI * 2
            pt.scale.set(1, 0.6, 0.35); pt.position.set(Math.cos(b2) * 0.008, Math.sin(b2) * 0.008, 0); pt.rotation.z = b2
            fl.add(pt)
          }
          const c = this.mesh(new THREE.SphereGeometry(0.0045, 8, 6), midM, 0)
          c.position.z = 0.002; fl.add(c)
          if (i % 2 === 0) {
            const leaf = this.mesh(new THREE.SphereGeometry(0.009, 8, 6), leafM, 0.0008)
            leaf.scale.set(0.45, 1, 0.2); leaf.position.set(0.012, -0.004, -0.002); leaf.rotation.z = -0.9
            fl.add(leaf)
          }
          g.add(fl)
        }
        const back = this.onHair(new THREE.Vector3(0, Math.sin(el), -Math.cos(el)).applyQuaternion(tilt), 0.004)
        const piv = new THREE.Group(); piv.position.copy(back.p)
        const ribbon = this.mesh(new THREE.BoxGeometry(0.008, 0.07, 0.002), this.toon('Ribbon', { color: acc }), 0.001)
        ribbon.position.y = -0.035; piv.add(ribbon)
        g.add(piv)
        this.dangles.push(new Dangle(piv, 0.6, 1.6))
        break
      }
      case 'bow': {
        fit = undefined
        const m = this.toon('Ribbon', { color: main })
        const h = this.onHair(new THREE.Vector3(0.55, 0.72, -0.42), 0.02)
        const holder = new THREE.Group(); holder.position.copy(h.p); holder.quaternion.copy(h.q); holder.rotateX(-Math.PI / 2); holder.rotateZ(0.3)
        holder.add(this.bow(m, 0.028))
        g.add(holder)
        break
      }
      case 'clips': {
        fit = undefined
        for (const sd of [-1, 1]) {
          const h = this.onHair(new THREE.Vector3(sd * 0.6, 0.22, 0.78), 0.008)
          const holder = new THREE.Group(); holder.position.copy(h.p); holder.quaternion.copy(h.q)
          const clip = this.mesh(new THREE.CapsuleGeometry(0.0042, 0.03, 4, 8), this.shiny(sd < 0 ? L.metal : main, 0.3, sd < 0 ? 0.9 : 0.1), 0.0012)
          clip.rotation.set(Math.PI / 2, 0, sd * 0.5)
          holder.add(clip)
          g.add(holder)
        }
        break
      }
      case 'earmuffs': {
        fit = undefined
        const bandM = this.toon('Hat', { color: '#3b3b44' })
        const pts: THREE.Vector3[] = []
        for (let i = 0; i <= 24; i++) {
          const th = 0.02 * Math.PI + (i / 24) * 0.96 * Math.PI
          pts.push(this.onHair(new THREE.Vector3(Math.cos(th), Math.sin(th), -0.08 * Math.sin(th)), 0.012).p)
        }
        const band = this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0055, 8, false), bandM, 0.0015)
        g.add(band)
        const fuzz = this.toon('Hat', { map: feltTex(main) })
        for (const sd of [-1, 1]) {
          const h = this.onHair(new THREE.Vector3(sd, -0.05, -0.08), 0.016)
          const muff = this.mesh(new THREE.SphereGeometry(0.036, 18, 14), fuzz, 0.0022)
          muff.scale.set(0.62, 1, 1)
          muff.position.copy(h.p)
          g.add(muff)
        }
        break
      }
    }
    if (L.head !== 'none') this.attachHead(g)
    this.fit = fit
  }

  /* -- collar -- */
  private buildNeck() {
    const L = this.look, F = this.F
    const C = F.collarC
    const g = new THREE.Group()
    const neck = this.bones.neck ?? this.bones.chest
    switch (L.neck) {
      case 'none': return
      case 'scarf': {
        const sm = this.toon('Scarf', { map: stripeTex(L.neckCol, '#efe7da') })
        const ring: THREE.Vector3[] = []
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * Math.PI * 2
          const rr = F.collarAt(a) + 0.019
          ring.push(new THREE.Vector3(Math.sin(a) * rr, -Math.max(0, Math.cos(a)) * 0.03, Math.cos(a) * rr))
        }
        const loop = this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 80, 0.022, 12, true), sm, 0.002)
        loop.scale.y = 1.15
        g.add(loop)
        // the hanging end swings
        const piv = new THREE.Group(); piv.position.set(-Math.sin(0.45) * (F.collarAt(-0.45) + 0.03), -0.03, Math.cos(0.45) * (F.collarAt(-0.45) + 0.03))
        const end = this.mesh(new THREE.BoxGeometry(0.048, 0.16, 0.014), sm, 0.0018)
        end.position.y = -0.08; piv.add(end)
        g.add(piv)
        this.dangles.push(new Dangle(piv, 1.0, 0.9))
        break
      }
      case 'ribbon': {
        const m = this.toon('Ribbon', { color: L.neckCol })
        const b = this.bow(m, 0.016)
        b.position.set(0, 0.0, F.collarAt(0) + 0.008)
        g.add(b)
        break
      }
      case 'brooch': {
        const gem = this.mesh(new THREE.OctahedronGeometry(0.009, 1), this.shiny(L.neckCol, 0.05, 0.25), 0)
        gem.scale.set(1, 1.2, 0.6)
        const frame = this.mesh(new THREE.TorusGeometry(0.011, 0.0022, 8, 24), this.shiny(L.metal), 0)
        const b = new THREE.Group(); b.add(gem, frame)
        b.position.set(0, -0.004, F.collarAt(0) + 0.005)
        g.add(b)
        break
      }
      case 'pearls':
      case 'pendant': {
        // a string resting on the collar and down onto the chest, made from the real front surface
        const pts: THREE.Vector3[] = []
        const drop = L.neck === 'pendant' ? 0.075 : 0.035
        for (let i = 0; i <= 24; i++) {
          const a = -Math.PI + (i / 24) * Math.PI * 2
          const front = Math.max(0, Math.cos(a))
          const y = -front * front * drop
          const rr = F.collarAt(a) + 0.006
          let z = Math.cos(a) * rr
          if (front > 0.3) z = Math.max(z, F.chestZ(C.y + y) - C.z + 0.005)
          pts.push(new THREE.Vector3(Math.sin(a) * rr, y, z))
        }
        const curve = new THREE.CatmullRomCurve3(pts, false)
        if (L.neck === 'pearls') {
          const pm = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.25, metalness: 0.1, envMapIntensity: 1.3 })
          ;(pm as unknown as { __snow: boolean }).__snow = true
          this.mats.push(pm)
          const geo = new THREE.SphereGeometry(0.0042, 10, 8); this.geos.push(geo)
          const N = 70
          const inst = new THREE.InstancedMesh(geo, pm, N)
          const M = new THREE.Matrix4()
          for (let i = 0; i < N; i++) { M.makeTranslation(curve.getPoint(i / (N - 1))); inst.setMatrixAt(i, M) }
          g.add(inst)
        } else {
          const chain = this.mesh(new THREE.TubeGeometry(curve, 96, 0.0011, 5, false), this.shiny(L.metal), 0)
          g.add(chain)
          const piv = new THREE.Group(); piv.position.copy(curve.getPoint(0.5))
          const gem = this.mesh(new THREE.OctahedronGeometry(0.008, 0), this.shiny(L.neckCol, 0.04, 0.2), 0)
          gem.scale.set(0.8, 1.25, 0.6); gem.position.y = -0.011
          const ring = this.mesh(new THREE.TorusGeometry(0.003, 0.001, 6, 12), this.shiny(L.metal), 0)
          ring.position.y = -0.002
          piv.add(gem, ring); g.add(piv)
          this.dangles.push(new Dangle(piv, 1.6, 0.25))
        }
        break
      }
    }
    g.position.copy(C)
    this.place(g, neck)
    this.neckItem = g
  }

  /* -- glasses -- */
  private buildFace() {
    const L = this.look, F = this.F
    if (L.face === 'none') return
    const g = new THREE.Group()
    const frameM = this.shiny(L.face === 'sun' ? '#1d1d22' : L.faceCol ?? L.metal, 0.3, L.face === 'sun' ? 0.2 : 0.85)
    const lensM = new THREE.MeshPhysicalMaterial({
      color: L.face === 'sun' ? L.faceCol ?? '#1b1f28' : '#ffffff', transparent: true, opacity: L.face === 'sun' ? 0.82 : 0.12,
      roughness: 0.05, metalness: 0, envMapIntensity: 1.5, depthWrite: false,
    })
    ;(lensM as unknown as { __snow: boolean }).__snow = true
    this.mats.push(lensM)
    const r = L.face === 'sun' ? 0.023 : 0.02
    for (const sd of [-1, 1]) {
      const rim = this.mesh(new THREE.TorusGeometry(r, 0.0016, 8, 32), frameM, 0)
      rim.position.set(sd * F.eyeX, 0, 0)
      if (L.face === 'sun') rim.scale.set(1.1, 0.85, 1)
      const lens = this.mesh(new THREE.CircleGeometry(r, 32), lensM, 0)
      lens.position.set(sd * F.eyeX, 0, -0.0005)
      if (L.face === 'sun') lens.scale.set(1.1, 0.85, 1)
      lens.renderOrder = 10
      // the arm runs back along the side of the head, into the hair
      const arm = this.mesh(new THREE.BoxGeometry(0.0022, 0.0024, 0.12), frameM, 0)
      arm.position.set(sd * (F.eyeX + r * 1.05), 0.002, -0.06)
      arm.rotation.y = -sd * 0.12
      g.add(rim, lens, arm)
    }
    const bridge = this.mesh(new THREE.TorusGeometry(F.eyeX - r, 0.0014, 6, 12, Math.PI), frameM, 0)
    bridge.position.y = 0.002
    g.add(bridge)
    g.position.set(F.cx, F.eyeY, F.eyeZ + 0.026) // in front of the fringe, as anime glasses sit
    this.place(g, this.bones.head)
  }

  /* -- earrings -- */
  private buildEars() {
    const L = this.look, F = this.F
    if (!L.ears) return
    for (const sd of [-1, 1]) {
      const piv = new THREE.Group()
      piv.position.set(F.cx + sd * F.earX, F.earY - 0.012, F.earZ)
      const style = L.earStyle ?? 'drop'
      const gemC = L.earCol ?? L.neckCol
      if (style === 'hoop') {
        const hoop = this.mesh(new THREE.TorusGeometry(0.009, 0.0011, 8, 28), this.shiny(L.metal), 0)
        hoop.position.y = -0.009; hoop.rotation.y = Math.PI / 2
        piv.add(hoop)
      } else if (style === 'stud') {
        const st = this.mesh(new THREE.OctahedronGeometry(0.0042, 1), this.shiny(gemC, 0.05, 0.3), 0)
        piv.add(st)
      } else {
        const hook = this.mesh(new THREE.TorusGeometry(0.003, 0.0008, 6, 12), this.shiny(L.metal), 0)
        const drop = this.mesh(new THREE.SphereGeometry(0.0045, 10, 8), this.shiny(gemC, 0.06, 0.3), 0)
        drop.scale.set(0.8, 1.3, 0.8); drop.position.y = -0.01
        piv.add(hook, drop)
      }
      this.place(piv, this.bones.head)
      this.dangles.push(new Dangle(piv, 2.0, 0.35))
    }
  }

  update(dt: number, wind: THREE.Vector3, gust: number, t: number) {
    for (const d of this.dangles) d.update(dt, wind, gust, t)
  }

  /** pop on and off with a spring from the outside */
  setScale(k: number) {
    const v = Math.max(0.0001, k)
    for (const o of this.rootsList) { o.scale.copy(o.userData.base as THREE.Vector3).multiplyScalar(v); o.visible = k > 0.02 }
  }

  dispose() {
    for (const o of this.rootsList) o.removeFromParent()
    this.group.removeFromParent()
    for (const m of this.mats) { (m as THREE.MeshStandardMaterial).map?.dispose(); m.dispose() }
    for (const g of this.geos) g.dispose()
  }
}

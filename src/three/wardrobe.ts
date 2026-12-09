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
  | 'horns' | 'halo' | 'crown' | 'witch' | 'maid' | 'bunny' | 'fox' | 'tophat' | 'headphones' | 'sideflower' | 'twinbows' | 'starclips'
export type Back = 'none' | 'angel' | 'devil' | 'fairy' | 'devilTail' | 'foxTail' | 'catTail' | 'bigbow'
export type Neck = 'none' | 'scarf' | 'ribbon' | 'pendant' | 'pearls' | 'brooch' | 'choker' | 'locket' | 'bowtie' | 'jabot' | 'bell'
export type Face = 'none' | 'round' | 'sun' | 'heart'
export type Pat = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 // solid, stripes, gingham, dots, plaid, trim, maid dress (top), maid apron (skirt)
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
  back?: Back
  backCol?: string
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

// themed sets: maid, devil, angel, fairy, queen, witch, bunny, fox
{
  const T = (name: string, l: Partial<Look>) => LOOKS.push({
    id: LOOKS.length, name, season: 'any', top: '#f4f4f4', topAcc: '#222228', topPat: 0, skirt: '#2a2a2f', skirtAcc: '#9a9aa2', skirtPat: 0,
    head: 'none', headCol: '#222', headAcc: '#fff', neck: 'none', neckCol: '#c9566a', face: 'none', ears: false, metal: '#d8b26a', back: 'none', ...l,
  })
  T('Maid Klasik', { top: '#1d1d22', topAcc: '#f7f5f0', topPat: 6, skirt: '#1d1d22', skirtAcc: '#f7f5f0', skirtPat: 7, head: 'maid', headCol: '#f7f5f0', headAcc: '#1d1d22', neck: 'ribbon', neckCol: '#1d1d22', back: 'bigbow', backCol: '#f7f5f0' })
  T('Maid Mawar', { top: '#7c2638', topAcc: '#fbeff2', topPat: 6, skirt: '#7c2638', skirtAcc: '#fbeff2', skirtPat: 7, head: 'maid', headCol: '#fbeff2', headAcc: '#7c2638', neck: 'ribbon', neckCol: '#c9566a', back: 'bigbow', backCol: '#fbeff2' })
  T('Maid Langit', { top: '#2f4f7a', topAcc: '#f2f6fa', topPat: 6, skirt: '#2f4f7a', skirtAcc: '#f2f6fa', skirtPat: 7, head: 'maid', headCol: '#f2f6fa', headAcc: '#2f4f7a', neck: 'brooch', neckCol: '#5aa1d6', back: 'bigbow', backCol: '#f2f6fa', ears: true, earStyle: 'stud', earCol: '#5aa1d6' })
  T('Iblis Kecil', { top: '#26161f', topAcc: '#b8243a', topPat: 5, skirt: '#1a1016', skirtAcc: '#b8243a', skirtPat: 4, head: 'horns', headCol: '#2a1a22', headAcc: '#b8243a', neck: 'pendant', neckCol: '#b8243a', back: 'devil', backCol: '#2a1420', ears: true, earStyle: 'hoop', metal: '#c0c4cc' })
  T('Iblis Senja', { top: '#3a1d2e', topAcc: '#ef6a3a', topPat: 1, skirt: '#24121c', skirtAcc: '#ef6a3a', skirtPat: 1, head: 'horns', headCol: '#4a1f2c', headAcc: '#ef6a3a', neck: 'brooch', neckCol: '#ef6a3a', back: 'devilTail', backCol: '#3a1424' })
  T('Iblis Bulan', { top: '#efeaf2', topAcc: '#5a2346', topPat: 5, skirt: '#2a1430', skirtAcc: '#8b3a6b', skirtPat: 0, head: 'horns', headCol: '#1d1420', headAcc: '#8b3a6b', neck: 'pearls', back: 'devil', backCol: '#1d1420', face: 'round', faceCol: '#8b3a6b' })
  T('Malaikat', { top: '#ffffff', topAcc: '#e8d8a8', topPat: 5, skirt: '#f4f1ea', skirtAcc: '#e8d8a8', skirtPat: 0, head: 'halo', headCol: '#ffe9a8', neck: 'pearls', back: 'angel', backCol: '#ffffff', ears: true, earStyle: 'drop', earCol: '#f4efe6' })
  T('Malaikat Fajar', { top: '#fff3ec', topAcc: '#ef9a7a', topPat: 3, skirt: '#f6e2d6', skirtAcc: '#ef9a7a', skirtPat: 0, head: 'halo', headCol: '#ffd9a0', neck: 'pendant', neckCol: '#ef9a7a', back: 'angel', backCol: '#fff8f2' })
  T('Malaikat Biru', { top: '#f2f8fc', topAcc: '#5aa1d6', topPat: 5, skirt: '#dcecf7', skirtAcc: '#5aa1d6', skirtPat: 1, head: 'halo', headCol: '#cfe8ff', neck: 'ribbon', neckCol: '#5aa1d6', back: 'angel', backCol: '#ffffff' })
  T('Peri Taman', { top: '#f1fbf6', topAcc: '#7fcfac', topPat: 3, skirt: '#4f9f7f', skirtAcc: '#dcf4e9', skirtPat: 0, head: 'flowers', headCol: '#f2a7c0', headAcc: '#fff3a8', neck: 'pendant', neckCol: '#7fcfac', back: 'fairy', backCol: '#a8ffe0' })
  T('Peri Lavender', { top: '#f3eff8', topAcc: '#8a74b8', topPat: 2, skirt: '#6e5a9e', skirtAcc: '#e3dcf0', skirtPat: 0, head: 'flowers', headCol: '#b9a3e8', headAcc: '#ffffff', neck: 'pearls', back: 'fairy', backCol: '#d8c8ff' })
  T('Peri Senja', { top: '#fbeee2', topAcc: '#d9773f', topPat: 3, skirt: '#c96d55', skirtAcc: '#ffe0d3', skirtPat: 3, head: 'tiara', neck: 'pendant', neckCol: '#d9773f', back: 'fairy', backCol: '#ffd0a0', ears: true, earStyle: 'drop', earCol: '#d9773f' })
  T('Ratu Merah', { top: '#7e1a2b', topAcc: '#e3c07a', topPat: 5, skirt: '#5a1220', skirtAcc: '#e3c07a', skirtPat: 0, head: 'crown', headCol: '#e3c07a', headAcc: '#b8243a', neck: 'pendant', neckCol: '#b8243a', ears: true, earStyle: 'drop', earCol: '#b8243a', metal: '#e3c07a' })
  T('Ratu Malam', { top: '#1a2238', topAcc: '#c7ccd6', topPat: 5, skirt: '#121a2e', skirtAcc: '#c7ccd6', skirtPat: 0, head: 'crown', headCol: '#c7ccd6', headAcc: '#5aa1d6', neck: 'pearls', metal: '#c7ccd6', ears: true, earStyle: 'stud', earCol: '#5aa1d6' })
  T('Ratu Salju', { top: '#f7f9fc', topAcc: '#9fb2c9', topPat: 5, skirt: '#e9eef5', skirtAcc: '#9fb2c9', skirtPat: 2, head: 'crown', headCol: '#dfe4ea', headAcc: '#9fb2c9', neck: 'pendant', neckCol: '#9fb2c9', metal: '#dfe4ea', back: 'angel', backCol: '#f4f8ff' })
  T('Penyihir', { top: '#2b2b30', topAcc: '#8a74b8', topPat: 5, skirt: '#1e1b26', skirtAcc: '#8a74b8', skirtPat: 1, head: 'witch', headCol: '#26222e', headAcc: '#8a74b8', neck: 'brooch', neckCol: '#8a74b8', back: 'catTail', backCol: '#26222e' })
  T('Penyihir Labu', { top: '#2b2b30', topAcc: '#d9773f', topPat: 1, skirt: '#d9773f', skirtAcc: '#2b2b30', skirtPat: 1, head: 'witch', headCol: '#2a2320', headAcc: '#d9773f', neck: 'ribbon', neckCol: '#d9773f', face: 'round', faceCol: '#d8b26a' })
  T('Kelinci Putih', { top: '#fff6f8', topAcc: '#f2a7c0', topPat: 3, skirt: '#f2a7c0', skirtAcc: '#ffffff', skirtPat: 0, head: 'bunny', headCol: '#ffffff', headAcc: '#f6b8c8', neck: 'ribbon', neckCol: '#f2a7c0' })
  T('Kelinci Hitam', { top: '#26262b', topAcc: '#e8e8ee', topPat: 5, skirt: '#1d1d22', skirtAcc: '#e8e8ee', skirtPat: 0, head: 'bunny', headCol: '#26262b', headAcc: '#f2a7c0', neck: 'brooch', neckCol: '#c9566a' })
  T('Rubah Musim Gugur', { top: '#fbeee2', topAcc: '#c96d35', topPat: 4, skirt: '#8a3d22', skirtAcc: '#f3d4b8', skirtPat: 4, head: 'fox', headCol: '#e0823f', headAcc: '#fff3e6', neck: 'scarf', neckCol: '#c96d35', back: 'foxTail', backCol: '#e0823f' })
  T('Rubah Salju', { top: '#f7f9fc', topAcc: '#9fb2c9', topPat: 4, skirt: '#6f8199', skirtAcc: '#e9eef5', skirtPat: 4, head: 'fox', headCol: '#f4f6fa', headAcc: '#c9d4e2', neck: 'scarf', neckCol: '#9fb2c9', back: 'foxTail', backCol: '#f4f6fa' })
  T('Kucing Hitam', { top: '#2b2b30', topAcc: '#c9566a', topPat: 5, skirt: '#1d1d22', skirtAcc: '#c9566a', skirtPat: 3, head: 'catband', headCol: '#26262b', headAcc: '#f2a7c0', neck: 'bell', neckCol: '#c8473f', back: 'catTail', backCol: '#26262b' })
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

export type Cat = 'set' | 'head' | 'top' | 'skirt' | 'neck' | 'face' | 'ears' | 'back'
export interface Item { key: string; cat: Cat; name: string; patch: Partial<Look> }

export const PAT_NAME = ['Polos', 'Garis', 'Gingham', 'Polkadot', 'Kotak', 'Aksen Kerah']

export const ITEMS: Item[] = []
{
  const P = (cat: Cat, key: string, name: string, patch: Partial<Look>) => ITEMS.push({ key: `${cat}-${key}`, cat, name, patch })
  // ---- on the head: every piece has its own name
  P('head', 'none', 'Tanpa aksesoris kepala', { head: 'none' })
  const H = (head: Head, list: [string, string, string, string?][]) => list.forEach(([name, a, b, metal]) => P('head', `${head}-${name}`, name, { head, headCol: a, headAcc: b, metal: metal ?? a, neckCol: a }))
  H('beanie', [['Topi Salju', '#8c2f3d', '#efe7da'], ['Kupluk Pompom Biru', '#2f5f8f', '#f2f6fa'], ['Kupluk Gunung', '#3e5236', '#dfe5cf'], ['Kupluk Perapian', '#6b4a33', '#efe2d1']])
  H('sunhat', [['Topi Musim Panas', '#dcc38c', '#2f5f8f'], ['Topi Pantai', '#dcc38c', '#d9773f'], ['Topi Piknik', '#dcc38c', '#c9566a'], ['Topi Liburan', '#dcc38c', '#2f9a8e']])
  H('boater', [['Topi Boater Kota', '#dcc38c', '#1f2a44'], ['Topi Boater Festival', '#dcc38c', '#b8243a'], ['Topi Boater Taman', '#dcc38c', '#5c7a4a']])
  H('beret', [['Beret Paris', '#b8243a', '#b8243a'], ['Beret Pelukis', '#2b2b30', '#2b2b30'], ['Beret Musim Gugur', '#c96d35', '#c96d35'], ['Beret Lembut', '#e8c8cf', '#e8c8cf']])
  H('cap', [['Topi Bisbol Merah', '#d23c4a', '#ffffff'], ['Topi Olahraga', '#2c3e7a', '#f1f3f8'], ['Topi Jalan-jalan', '#f3ebe1', '#6b4a33'], ['Topi Pagi', '#7fcfac', '#ffffff']])
  H('bucket', [['Bucket Hat Kemah', '#5c7a4a', '#5c7a4a'], ['Bucket Hat Krem', '#e9dcc4', '#e9dcc4'], ['Bucket Hat Denim', '#3f5f88', '#3f5f88'], ['Bucket Hat Senja', '#d9773f', '#d9773f']])
  H('headband', [['Bando Polos Hitam', '#26262b', '#26262b'], ['Bando Merah Muda', '#f2a7c0', '#f2a7c0'], ['Bando Beludru Anggur', '#6b2140', '#6b2140'], ['Bando Sekolah Biru', '#2c3e7a', '#2c3e7a']])
  H('catband', [['Telinga Kucing Hitam', '#26262b', '#f2a7c0'], ['Telinga Kucing Putih', '#f7f7f7', '#f6b8c8'], ['Telinga Kucing Oren', '#e0904f', '#fff1e0']])
  H('flowers', [['Mahkota Bunga Sakura', '#f6b8c8', '#ffffff'], ['Mahkota Bunga Lavender', '#b9a3e8', '#f3eff8'], ['Mahkota Bunga Matahari', '#f2cf5b', '#ffffff'], ['Mahkota Bunga Liar', '#ef9a7a', '#7fcfac']])
  H('bow', [['Pita Rambut Merah', '#d23c4a', '#d23c4a'], ['Pita Rambut Hitam', '#26262b', '#26262b'], ['Pita Rambut Biru Langit', '#5aa1d6', '#5aa1d6'], ['Pita Rambut Krem', '#e9dcc4', '#e9dcc4']])
  H('clips', [['Jepit Rambut Emas', '#d8b26a', '#c9566a', '#d8b26a'], ['Jepit Rambut Perak', '#cfd6de', '#5aa1d6', '#cfd6de'], ['Jepit Warna-warni', '#f2a7c0', '#7fcfac', '#d8b26a']])
  H('tiara', [['Tiara Putri', '#f6b8c8', '#f6b8c8', '#e3c07a'], ['Tiara Es', '#a8d8ff', '#a8d8ff', '#dfe4ea'], ['Tiara Pesta', '#c9566a', '#c9566a', '#d8b26a']])
  H('earmuffs', [['Penghangat Telinga Putih', '#f4f1ea', '#f4f1ea'], ['Penghangat Telinga Merah', '#c8473f', '#c8473f'], ['Penghangat Telinga Cokelat', '#8a6a4a', '#8a6a4a']])
  H('horns', [['Tanduk Iblis Hitam', '#2a1a22', '#b8243a'], ['Tanduk Iblis Putih', '#f4f0f2', '#c9566a'], ['Tanduk Naga Merah', '#7e1a2b', '#e3c07a']])
  H('halo', [['Lingkaran Malaikat Emas', '#ffe9a8', '#ffe9a8'], ['Lingkaran Cahaya Biru', '#cfe8ff', '#cfe8ff'], ['Lingkaran Cahaya Merah Muda', '#ffd0e0', '#ffd0e0']])
  H('crown', [['Mahkota Ratu Delima', '#e3c07a', '#b8243a'], ['Mahkota Ratu Safir', '#c7ccd6', '#5aa1d6'], ['Mahkota Ratu Zamrud', '#e3c07a', '#2f9a8e']])
  H('witch', [['Topi Penyihir Ungu', '#26222e', '#8a74b8'], ['Topi Penyihir Labu', '#2a2320', '#d9773f'], ['Topi Penyihir Malam', '#1f2a44', '#e3c07a']])
  H('maid', [['Bando Maid Hitam', '#f7f5f0', '#1d1d22'], ['Bando Maid Mawar', '#fbeff2', '#7c2638'], ['Bando Maid Biru', '#f2f6fa', '#2f4f7a']])
  H('bunny', [['Telinga Kelinci Putih', '#ffffff', '#f6b8c8'], ['Telinga Kelinci Hitam', '#26262b', '#f2a7c0'], ['Telinga Kelinci Krem', '#dcc6a8', '#fff1e0']])
  H('fox', [['Telinga Rubah Oranye', '#e0823f', '#fff3e6'], ['Telinga Rubah Salju', '#f4f6fa', '#c9d4e2'], ['Telinga Rubah Hutan', '#4a3a32', '#e8d6c4']])
  H('tophat', [['Topi Tinggi Mini Hitam', '#1d1d22', '#b8243a'], ['Topi Tinggi Mini Mawar', '#7c2638', '#fbeff2'], ['Topi Tinggi Mini Teh', '#f3ebe1', '#6b4a33']])
  H('headphones', [['Headphone Putih', '#f4f4f6', '#7fcfac'], ['Headphone Hitam', '#26262b', '#5aa1d6'], ['Headphone Merah Muda', '#f2a7c0', '#ffffff']])
  H('sideflower', [['Bunga Sepatu', '#e8323e', '#f2cf5b'], ['Bunga Kamelia', '#f6b8c8', '#f2cf5b'], ['Bunga Lili Putih', '#f7f5f0', '#f2cf5b']])
  H('twinbows', [['Pita Kembar Merah', '#d23c4a', '#d23c4a'], ['Pita Kembar Hitam', '#26262b', '#26262b'], ['Pita Kembar Biru', '#2f5f8f', '#2f5f8f'], ['Pita Kembar Putih', '#f7f5f0', '#f7f5f0']])
  H('starclips', [['Jepit Bintang Emas', '#f2cf5b', '#f2cf5b', '#d8b26a'], ['Jepit Bintang Perak', '#dfe4ea', '#dfe4ea', '#cfd6de'], ['Jepit Bintang Pelangi', '#a8d8ff', '#f2a7c0', '#d8b26a']])

  // ---- tops and skirts: a style name and a plain colour name
  const COL: Record<string, string> = {
    Mawar: 'Merah Muda', Laut: 'Biru Laut', Lumut: 'Hijau Lumut', Senja: 'Jingga', Lavender: 'Ungu Muda', Arang: 'Hitam',
    Matcha: 'Hijau Teh', Ceri: 'Merah Ceri', Kopi: 'Cokelat Kopi', Langit: 'Biru Langit', Madu: 'Kuning Madu', Salju: 'Putih Salju',
    Plum: 'Ungu Plum', Tosca: 'Tosca', Krem: 'Krem', Malam: 'Biru Malam', Persik: 'Persik', Hutan: 'Hijau Hutan', Bata: 'Merah Bata',
    Mint: 'Hijau Mint', 'Biru Tua': 'Biru Tua', Anggur: 'Merah Anggur', Pasir: 'Cokelat Pasir', Kabut: 'Abu-abu', Delima: 'Merah Delima',
  }
  const pick = (n: number) => THEMES.filter((_, i) => i % Math.ceil(THEMES.length / n) === 0).slice(0, n)
  const TOP_STYLE = ['Blus Polos', 'Blus Pelaut', 'Blus Piknik', 'Blus Polkadot', 'Blus Kotak Sekolah', 'Blus Kerah Warna']
  for (let pat = 0; pat < 6; pat++)
    for (const th of pick(10)) P('top', `${pat}-${th.name}`, `${TOP_STYLE[pat]} ${COL[th.name]}`, { top: pat === 0 ? th.b : th.top, topAcc: th.topAcc, topPat: pat as Pat })
  for (const th of pick(8)) P('top', `full-${th.name}`, `Blus Musim Dingin ${COL[th.name]}`, { top: th.a, topAcc: th.b, topPat: 5 })
  const SKIRT_STYLE = ['Rok Lipit', 'Rok Pelaut', 'Rok Piknik', 'Rok Polkadot', 'Rok Kotak Sekolah']
  for (let pat = 0; pat < 5; pat++)
    for (const th of pick(10)) P('skirt', `${pat}-${th.name}`, `${SKIRT_STYLE[pat]} ${COL[th.name]}`, { skirt: th.skirt, skirtAcc: th.skirtAcc, skirtPat: pat as Pat })
  for (const [c, a, nm] of [['#1d1d22', '#f7f5f0', 'Hitam'], ['#7c2638', '#fbeff2', 'Merah Anggur'], ['#2f4f7a', '#f2f6fa', 'Biru'], ['#3e5236', '#f1f0e4', 'Hijau']] as const) {
    P('top', `maid-${nm}`, `Seragam Maid ${nm}`, { top: c, topAcc: a, topPat: 6 })
    P('skirt', `maid-${nm}`, `Rok Celemek ${nm}`, { skirt: c, skirtAcc: a, skirtPat: 7 })
  }

  // ---- at the neck
  P('neck', 'none', 'Tanpa aksesoris leher', { neck: 'none' })
  const N = (neck: Neck, list: [string, string, string?][]) => list.forEach(([name, c, metal]) => P('neck', `${neck}-${name}`, name, { neck, neckCol: c, metal: metal ?? '#d8b26a' }))
  N('scarf', [['Syal Salju', '#c8473f'], ['Syal Musim Dingin', '#2f3b5c'], ['Syal Garis Hangat', '#5c7a4a'], ['Syal Nenek', '#8a6a4a'], ['Syal Perapian', '#d9773f']])
  N('ribbon', [['Pita Kerah Sekolah', '#2c3e7a'], ['Pita Kerah Manis', '#f2a7c0'], ['Pita Kerah Pesta', '#b8243a'], ['Pita Kerah Hitam', '#26262b'], ['Pita Kerah Hijau', '#3e5236']])
  N('pendant', [['Kalung Permata Delima', '#b8243a'], ['Kalung Permata Safir', '#2f5f8f', '#cfd6de'], ['Kalung Permata Zamrud', '#2f9a8e'], ['Kalung Permata Ametis', '#8a74b8', '#cfd6de'], ['Kalung Permata Topaz', '#e8a33c']])
  N('pearls', [['Kalung Mutiara Laut', '#f4efe6'], ['Kalung Mutiara Ratu', '#f4efe6', '#e3c07a']])
  N('brooch', [['Bros Bunga Mawar', '#c9566a'], ['Bros Bulan Biru', '#5aa1d6', '#cfd6de'], ['Bros Daun Emas', '#5c7a4a'], ['Bros Kristal Ungu', '#8a74b8', '#cfd6de']])
  N('choker', [['Choker Hati', '#c9566a'], ['Choker Bulan Sabit', '#e3c07a', '#cfd6de'], ['Choker Beludru Hitam', '#26262b']])
  N('locket', [['Kalung Loket Hati Emas', '#d8b26a'], ['Kalung Loket Hati Perak', '#cfd6de', '#cfd6de'], ['Kalung Loket Mawar', '#c9566a']])
  N('bowtie', [['Dasi Kupu-kupu Hitam', '#26262b'], ['Dasi Kupu-kupu Merah', '#b8243a'], ['Dasi Kupu-kupu Kotak', '#2c3e7a']])
  N('jabot', [['Renda Kerah Ratu', '#f7f5f0', '#e3c07a'], ['Renda Kerah Krem', '#efe2d1']])
  N('bell', [['Kalung Lonceng Kucing', '#c8473f'], ['Kalung Lonceng Biru', '#2f5f8f']])

  // ---- glasses
  P('face', 'none', 'Tanpa kacamata', { face: 'none' })
  for (const [c, nm] of [['#d8b26a', 'Kacamata Baca Emas'], ['#cfd6de', 'Kacamata Bulat Perak'], ['#2b2b30', 'Kacamata Kutu Buku'], ['#9a5b3a', 'Kacamata Kayu'], ['#c9566a', 'Kacamata Manis']] as const)
    P('face', nm, nm, { face: 'round', faceCol: c })
  for (const [c, nm] of [['#1b1f28', 'Kacamata Hitam Pantai'], ['#3a2618', 'Kacamata Hitam Gurun'], ['#1f3550', 'Kacamata Hitam Laut'], ['#4a1f2c', 'Kacamata Hitam Malam']] as const)
    P('face', nm, nm, { face: 'sun', faceCol: c })
  for (const [c, nm] of [['#ff7aa2', 'Kacamata Hati Merah Muda'], ['#e8323e', 'Kacamata Hati Merah']] as const)
    P('face', nm, nm, { face: 'heart', faceCol: c })

  // ---- earrings
  P('ears', 'none', 'Tanpa anting', { ears: false })
  const E = (st: 'drop' | 'hoop' | 'stud', list: [string, string, string][]) => list.forEach(([name, m, g]) => P('ears', name, name, { ears: true, earStyle: st, metal: m, earCol: g }))
  E('drop', [['Anting Tetes Delima', '#d8b26a', '#c9566a'], ['Anting Tetes Embun', '#cfd6de', '#5aa1d6'], ['Anting Tetes Zamrud', '#d8b26a', '#2f9a8e'], ['Anting Tetes Mutiara', '#cfd6de', '#f4efe6']])
  E('hoop', [['Anting Lingkar Emas', '#d8b26a', '#d8b26a'], ['Anting Lingkar Perak', '#cfd6de', '#cfd6de']])
  E('stud', [['Anting Tusuk Berlian', '#cfd6de', '#eef6ff'], ['Anting Tusuk Mawar', '#d8b26a', '#c9566a'], ['Anting Tusuk Safir', '#cfd6de', '#2f5f8f']])

  // ---- on her back
  P('back', 'none', 'Tanpa aksesoris punggung', { back: 'none' })
  const B = (back: Back, list: [string, string][]) => list.forEach(([name, c]) => P('back', `${back}-${name}`, name, { back, backCol: c }))
  B('angel', [['Sayap Malaikat', '#ffffff'], ['Sayap Fajar', '#fff3dc'], ['Sayap Awan', '#e8f1ff']])
  B('devil', [['Sayap Kelelawar', '#2a1420'], ['Sayap Iblis Merah', '#5a1220'], ['Sayap Bayangan', '#2c1f44']])
  B('fairy', [['Sayap Peri Embun', '#a8ffe0'], ['Sayap Peri Lavender', '#d8c8ff'], ['Sayap Peri Senja', '#ffd0a0'], ['Sayap Kupu-kupu Langit', '#a8d8ff']])
  B('devilTail', [['Ekor Iblis Hitam', '#2a1420'], ['Ekor Iblis Merah', '#7e1a2b']])
  B('foxTail', [['Ekor Rubah Oranye', '#e0823f'], ['Ekor Rubah Salju', '#f4f6fa']])
  B('catTail', [['Ekor Kucing Hitam', '#26262b'], ['Ekor Kucing Krem', '#dcc6a8'], ['Ekor Kucing Abu', '#9a9aa2']])
  B('bigbow', [['Pita Punggung Putih', '#f7f5f0'], ['Pita Punggung Mawar', '#c9566a'], ['Pita Punggung Biru', '#2f5f8f'], ['Pita Punggung Hitam', '#1d1d22']])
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
    wig.userData.wig = true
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
  constructor(readonly pivot: THREE.Object3D, private stiff = 1, private windK = 1, private upright = false) {}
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
    // upright parts (ears) only lean by the sideways pull, a little
    let tx = Math.atan2(-f.z, -f.y), tz = Math.atan2(f.x, -f.y)
    if (this.upright) { tx = THREE.MathUtils.clamp(-f.z * 0.6, -0.5, 0.5); tz = THREE.MathUtils.clamp(f.x * 0.6, -0.5, 0.5) }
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
  backZ: (y: number) => number // the back of her blouse on the centre line at height y
  bindInv: Map<THREE.Object3D, THREE.Matrix4> // each bone's world matrix at measuring time, inverted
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
  bobbers: THREE.Object3D[] = []
  flappers: { o: THREE.Object3D; sd: number; speed: number; amp: number }[] = []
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
    this.buildBack()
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
    if (!this.previewOnly && bone) {
      // everything was built where she stood when she was measured: fix it to the bone as it was then,
      // so it sits right whatever pose she is in now
      const inv = this.F.bindInv.get(bone)
      if (inv) {
        const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrix)
        bone.add(o)
        m.decompose(o.position, o.quaternion, o.scale)
      } else bone.attach(o)
    }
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
        g.rotation.set(-0.25, 0, -0.04)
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
        g.rotation.set(-0.1, 0, 0.05)
        // the hair is pressed below the crown: a shell whose top sits inside it
        fit = { rh: CR, rv: base + CH * 0.95, a0: base }
        break
      }
      case 'beret': {
        const felt = this.toon('Hat', { map: feltTex(main) })
        const top = this.mesh(new THREE.SphereGeometry(1, 40, 20), felt, 0.0026)
        top.scale.set(rh * 1.3, rv * 0.48, rh * 1.3)
        top.position.set(0.012, rv * 0.58, -0.01)
        top.rotation.z = -0.22
        const band = this.mesh(new THREE.TorusGeometry(rh * 0.95, 0.008, 10, 48), felt, 0.0018)
        band.rotation.x = Math.PI / 2; band.position.y = rv * 0.12
        const stalk = this.mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.014, 8), felt, 0.001)
        stalk.position.set(0.03, rv * 0.98, -0.012)
        g.add(top, band, stalk)
        g.rotation.set(-0.12, 0, 0.12)
        fit = { rh: rh * 0.98, rv: rv * 1.0, a0: rv * 0.12 }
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
        g.rotation.set(-0.1, 0, 0)
        fit = { rh: rh * 1.04, rv, a0: Math.cos(1.52) * rv }
        break
      }
      case 'bucket': {
        const cloth = this.toon('Hat', { map: feltTex(main), side: THREE.DoubleSide })
        const prof = [new THREE.Vector2(rh * 1.02, 0), new THREE.Vector2(rh * 0.99, rv * 0.55), new THREE.Vector2(rh * 0.9, rv * 0.9), new THREE.Vector2(rh * 0.6, rv * 1.0), new THREE.Vector2(0, rv * 1.01)]
        const crown = this.mesh(new THREE.LatheGeometry(prof, 48), cloth, 0.0026)
        crown.position.y = rv * 0.06
        const brimPts: THREE.Vector2[] = []
        for (let i = 0; i <= 6; i++) brimPts.push(new THREE.Vector2(rh * 1.02 + (i / 6) * 0.05, -(i / 6) * 0.03))
        const brim = this.mesh(new THREE.LatheGeometry(brimPts, 48), cloth, 0.0024)
        brim.position.y = rv * 0.06
        g.add(crown, brim)
        g.rotation.set(-0.1, 0, 0)
        fit = { rh: rh * 1.0, rv: rv * 1.06, a0: rv * 0.06 }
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
        const R0 = L.head === 'tiara' ? 0.0036 : 0.0068
        const band = this.mesh(new THREE.TubeGeometry(curve, 64, R0, 10, false), m, L.head === 'tiara' ? 0 : 0.0016)
        g.add(band)
        // round ends: no open tube showing
        for (const u of [0, 1]) { const cap = this.mesh(new THREE.SphereGeometry(R0, 10, 8), m, 0); cap.position.copy(curve.getPoint(u)); g.add(cap) }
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
      case 'horns': {
        // two small curved horns rising out of the hair, a little back from the fringe
        fit = undefined
        const m = this.toon('Hat', { color: main })
        const tipM = this.toon('Hat', { color: acc })
        for (const sd of [-1, 1]) {
          const h = this.onHair(new THREE.Vector3(sd * 0.48, 0.82, 0.3), -0.006)
          const pts: THREE.Vector3[] = []
          for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector3(sd * u * 0.018, u * 0.06, -u * u * 0.03)) }
          const curve = new THREE.CatmullRomCurve3(pts)
          const geo = new THREE.TubeGeometry(curve, 20, 0.011, 10, false)
          // taper the tube to a point
          const pos = geo.getAttribute('position'), cen = new THREE.Vector3()
          for (let i = 0; i < pos.count; i++) {
            const seg = Math.floor(i / 11) / 20
            curve.getPoint(Math.min(1, seg), cen)
            const v = new THREE.Vector3().fromBufferAttribute(pos, i).sub(cen).multiplyScalar(Math.max(0.05, 1 - seg * 0.95)).add(cen)
            pos.setXYZ(i, v.x, v.y, v.z)
          }
          geo.computeVertexNormals()
          const horn = this.mesh(geo, seg2(m), 0.0016)
          const tip = this.mesh(new THREE.ConeGeometry(0.004, 0.012, 8), tipM, 0)
          tip.position.copy(curve.getPoint(1)); tip.lookAt(curve.getPoint(1).add(curve.getTangent(1)))
          tip.rotateX(Math.PI / 2)
          const holder = new THREE.Group(); holder.position.copy(h.p); holder.quaternion.copy(h.q); holder.rotateX(-0.3)
          holder.add(horn, tip)
          g.add(holder)
        }
        function seg2(x: THREE.Material) { return x }
        break
      }
      case 'halo': {
        // a ring of light floating above her head, bobbing gently
        fit = undefined
        const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(main).multiplyScalar(2.2), toneMapped: true })
        this.mats.push(lm)
        const ring = this.mesh(new THREE.TorusGeometry(0.07, 0.0055, 12, 64), lm, 0)
        ring.rotation.x = Math.PI / 2 - 0.25
        const top = this.onHair(new THREE.Vector3(0, 1, -0.2), 0.05)
        const piv = new THREE.Group(); piv.position.copy(top.p)
        piv.add(ring)
        piv.userData.bob = true
        g.add(piv)
        this.bobbers.push(piv)
        break
      }
      case 'crown': {
        // a queen's crown: a band with points, a jewel on each, sitting on the hair
        fit = undefined
        const gold = this.shiny(main, 0.22, 0.95)
        const gemM = this.shiny(acc, 0.05, 0.2)
        const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.28)
        const N = 40, ring: THREE.Vector3[] = []
        const el = 0.62
        for (let i = 0; i < N; i++) {
          const az = (i / N) * Math.PI * 2
          ring.push(this.onHair(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyQuaternion(tilt), 0.006).p)
        }
        const band = this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 80, 0.006, 8, true), gold, 0)
        band.scale.set(1, 1.6, 1)
        g.add(band)
        for (let i = 0; i < 8; i++) {
          const az = (i / 8) * Math.PI * 2
          const d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyQuaternion(tilt)
          const h = this.onHair(d, 0.006)
          const pt = new THREE.Group(); pt.position.copy(h.p)
          pt.lookAt(h.p.clone().add(new THREE.Vector3(0, 1, 0).applyQuaternion(tilt)))
          pt.rotateX(Math.PI / 2)
          const spike = this.mesh(new THREE.ConeGeometry(0.009, i % 2 === 0 ? 0.04 : 0.026, 4), gold, 0)
          spike.position.y = i % 2 === 0 ? 0.02 : 0.013
          const ball = this.mesh(new THREE.SphereGeometry(0.0045, 10, 8), gold, 0)
          ball.position.y = i % 2 === 0 ? 0.042 : 0.028
          pt.add(spike, ball)
          const gem = this.mesh(new THREE.OctahedronGeometry(0.0065, 0), gemM, 0)
          gem.position.set(0, 0.004, 0); gem.scale.set(1, 1.3, 0.6)
          pt.add(gem)
          g.add(pt)
        }
        break
      }
      case 'witch': {
        // a tall pointed hat with a bent tip and a wide brim; its tip swings
        const felt = this.toon('Hat', { map: feltTex(main), side: THREE.DoubleSide })
        const CR = rh * 1.02
        const crownPts: THREE.Vector2[] = []
        for (let i = 0; i <= 12; i++) { const u = i / 12; crownPts.push(new THREE.Vector2(CR * (1 - u) * (1 - 0.15 * Math.sin(u * Math.PI)) + 0.002, u * 0.17)) }
        const crown = this.mesh(new THREE.LatheGeometry(crownPts, 40), felt, 0.0026)
        crown.position.y = rv * 0.1
        const piv = new THREE.Group(); piv.position.y = rv * 0.1 + 0.165
        const tipPts: THREE.Vector2[] = []
        for (let i = 0; i <= 6; i++) { const u = i / 6; tipPts.push(new THREE.Vector2(0.012 * (1 - u) + 0.001, u * 0.07)) }
        const tip = this.mesh(new THREE.LatheGeometry(tipPts, 16), felt, 0.002)
        tip.rotation.x = -0.9
        piv.add(tip)
        this.dangles.push(new Dangle(piv, 1.2, 0.5))
        const brimPts: THREE.Vector2[] = []
        for (let i = 0; i <= 8; i++) brimPts.push(new THREE.Vector2(CR - 0.002 + (i / 8) * 0.11, -Math.pow(i / 8, 2) * 0.012 + Math.sin((i / 8) * Math.PI) * 0.004))
        const brim = this.mesh(new THREE.LatheGeometry(brimPts, 64), felt, 0.0026)
        brim.position.y = rv * 0.1
        const ribM = this.toon('Ribbon', { color: acc })
        const rib = this.mesh(new THREE.CylinderGeometry(CR * 0.97, CR * 1.0, 0.024, 40, 1, true), ribM, 0)
        rib.position.y = rv * 0.1 + 0.014
        const buckle = this.mesh(new THREE.TorusGeometry(0.01, 0.0025, 6, 4), this.shiny(L.metal), 0)
        buckle.position.set(0, rv * 0.1 + 0.014, CR * 0.99); buckle.rotation.z = Math.PI / 4
        g.add(crown, piv, brim, rib, buckle)
        g.rotation.set(-0.1, 0, 0.08)
        fit = { rh: CR * 0.97, rv: rv * 0.1 + 0.075, a0: rv * 0.1 } // the cone narrows fast: hair is pressed low, into its base
        break
      }
      case 'maid': {
        // a maid's headdress: a frilled white band across the top of the head with a ribbon at each side
        fit = undefined
        const lace = this.toon('Hat', { color: main })
        const ribM = this.toon('Ribbon', { color: acc })
        const tb = 0.5
        const dirAt = (th: number) => new THREE.Vector3(Math.cos(th), Math.sin(th) * Math.cos(tb), -Math.sin(th) * Math.sin(tb) + 0.12)
        const pts: THREE.Vector3[] = []
        for (let i = 0; i <= 24; i++) pts.push(this.onHair(dirAt(0.18 * Math.PI + (i / 24) * 0.64 * Math.PI), 0.01).p)
        const curve = new THREE.CatmullRomCurve3(pts)
        g.add(this.mesh(new THREE.TubeGeometry(curve, 48, 0.006, 8, false), ribM, 0.0014))
        for (const u of [0, 1]) { const cap = this.mesh(new THREE.SphereGeometry(0.006, 8, 6), ribM, 0); cap.position.copy(curve.getPoint(u)); g.add(cap) }
        // the frill: small pleats standing up along the band
        for (let i = 0; i < 22; i++) {
          const u = (i + 0.5) / 22
          const p = curve.getPoint(u), tan = curve.getTangent(u)
          const out = p.clone().normalize()
          const pl = this.mesh(new THREE.CylinderGeometry(0.0001, 0.011, 0.028, 6, 1), lace, 0.001)
          pl.position.copy(p).addScaledVector(out, 0.012)
          pl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out.clone().addScaledVector(new THREE.Vector3(0, 0, 1), 0.25).normalize())
          pl.scale.set(1, 1, 0.35)
          pl.rotateY(Math.atan2(tan.x, tan.z))
          g.add(pl)
        }
        for (const sd of [-1, 1]) {
          const h = this.onHair(dirAt(sd < 0 ? 0.82 * Math.PI : 0.18 * Math.PI), 0.012)
          const holder = new THREE.Group(); holder.position.copy(h.p); holder.quaternion.copy(h.q); holder.rotateX(-Math.PI / 2)
          holder.add(this.bow(ribM, 0.013))
          g.add(holder)
        }
        break
      }
      case 'bunny':
      case 'fox': {
        // a headband with long ears (bunny ears flop and swing; fox ears stand up)
        fit = undefined
        const tb = 0.3
        const dirAt = (th: number) => new THREE.Vector3(Math.cos(th), Math.sin(th) * Math.cos(tb), -Math.sin(th) * Math.sin(tb))
        const pts: THREE.Vector3[] = []
        for (let i = 0; i <= 28; i++) pts.push(this.onHair(dirAt(0.1 * Math.PI + (i / 28) * 0.8 * Math.PI), 0.012).p)
        const bcv = new THREE.CatmullRomCurve3(pts), bm = this.toon('Hat', { color: main })
        g.add(this.mesh(new THREE.TubeGeometry(bcv, 64, 0.0062, 10, false), bm, 0.0016))
        for (const u of [0, 1]) { const cap = this.mesh(new THREE.SphereGeometry(0.0062, 8, 6), bm, 0); cap.position.copy(bcv.getPoint(u)); g.add(cap) }
        const outer = this.toon('Hat', { color: main }), inner = this.toon('Hat', { color: acc })
        for (const sd of [-1, 1]) {
          const h = this.onHair(dirAt(Math.PI / 2 + sd * (L.head === 'bunny' ? 0.3 : 0.55)), 0.01)
          const ear = new THREE.Group(); ear.position.copy(h.p); ear.quaternion.copy(h.q)
          if (L.head === 'bunny') {
            const piv = new THREE.Group()
            const e = this.mesh(new THREE.CapsuleGeometry(0.017, 0.1, 6, 14), outer, 0.0018)
            e.scale.set(1, 1, 0.38); e.position.y = 0.065
            const ein = this.mesh(new THREE.CapsuleGeometry(0.01, 0.08, 6, 12), inner, 0)
            ein.scale.set(1, 1, 0.3); ein.position.set(0, 0.065, 0.005)
            piv.add(e, ein)
            piv.rotation.set(-0.15, 0, -sd * 0.18)
            const spring = new THREE.Group(); spring.add(piv)
            ear.add(spring)
            // the upper part flops back and swings
            this.dangles.push(new Dangle(spring, 0.5, 0.6, true))
          } else {
            const e = this.mesh(new THREE.ConeGeometry(0.03, 0.06, 4, 1), outer, 0.0018)
            e.scale.set(1, 1, 0.45); e.position.y = 0.028
            const ein = this.mesh(new THREE.ConeGeometry(0.019, 0.04, 4, 1), inner, 0)
            ein.scale.set(1, 1, 0.3); ein.position.set(0, 0.024, 0.008)
            ear.add(e, ein)
          }
          g.add(ear)
        }
        break
      }
      case 'tophat': {
        // a little top hat sitting at a jaunty angle on one side of her head
        fit = undefined
        const felt = this.toon('Hat', { map: feltTex(main) })
        const h = this.onHair(new THREE.Vector3(0.42, 0.88, 0.12), 0.002)
        const hat = new THREE.Group(); hat.position.copy(h.p); hat.quaternion.copy(h.q)
        const crown = this.mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.055, 28), felt, 0.0018)
        crown.position.y = 0.03
        const brim = this.mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.004, 32), felt, 0.0018)
        brim.position.y = 0.003
        const rib = this.mesh(new THREE.CylinderGeometry(0.0405, 0.0405, 0.012, 28, 1, true), this.toon('Ribbon', { color: acc }), 0)
        rib.position.y = 0.012
        const fl = this.bow(this.toon('Ribbon', { color: acc }), 0.009, false)
        fl.position.set(0.038, 0.014, 0.01); fl.rotation.y = Math.PI / 2
        hat.add(crown, brim, rib, fl)
        g.add(hat)
        break
      }
      case 'headphones': {
        // a band over the top of her hair and a cup over each ear
        fit = undefined
        const shell = this.toon('Hat', { color: main })
        const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(acc).multiplyScalar(1.6) })
        ;(glow as unknown as { __snow: boolean }).__snow = true
        this.mats.push(glow)
        const pts: THREE.Vector3[] = []
        for (let i = 0; i <= 24; i++) { const th = 0.04 * Math.PI + (i / 24) * 0.92 * Math.PI; pts.push(this.onHair(new THREE.Vector3(Math.cos(th), Math.sin(th), -0.05 * Math.sin(th)), 0.012).p) }
        const bc = new THREE.CatmullRomCurve3(pts)
        g.add(this.mesh(new THREE.TubeGeometry(bc, 48, 0.0065, 8, false), shell, 0.0016))
        for (const sd of [-1, 1]) {
          const h = this.onHair(new THREE.Vector3(sd, -0.12, -0.04), 0.016)
          const cup = new THREE.Group(); cup.position.copy(h.p)
          cup.lookAt(h.p.clone().add(new THREE.Vector3(sd, 0, 0)))
          const body = this.mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.022, 28), shell, 0.0018)
          body.rotation.x = Math.PI / 2
          const ring = this.mesh(new THREE.TorusGeometry(0.022, 0.0028, 8, 28), glow, 0)
          ring.position.z = 0.0115
          cup.add(body, ring)
          g.add(cup)
        }
        break
      }
      case 'sideflower': {
        // one big flower above her left ear
        fit = undefined
        const h = this.onHair(new THREE.Vector3(-0.82, 0.42, 0.32), 0.012)
        const fl = new THREE.Group(); fl.position.copy(h.p); fl.quaternion.copy(h.q); fl.rotateX(-Math.PI / 2)
        const pm = this.toon('Hat', { color: main, side: THREE.DoubleSide })
        for (let ring = 0; ring < 2; ring++)
          for (let k = 0; k < 6; k++) {
            const b2 = (k / 6) * Math.PI * 2 + ring * 0.5
            const pt = this.mesh(new THREE.SphereGeometry(0.016 - ring * 0.004, 12, 8), pm, 0.0012)
            pt.scale.set(1, 0.55, 0.22); pt.position.set(Math.cos(b2) * (0.016 - ring * 0.006), Math.sin(b2) * (0.016 - ring * 0.006), ring * 0.004); pt.rotation.z = b2
            fl.add(pt)
          }
        const c = this.mesh(new THREE.SphereGeometry(0.006, 10, 8), this.toon('Hat', { color: acc }), 0)
        c.position.z = 0.009; fl.add(c)
        const leaf = this.mesh(new THREE.SphereGeometry(0.014, 10, 8), this.toon('Hat', { color: '#5f8a4a' }), 0.001)
        leaf.scale.set(0.45, 1, 0.18); leaf.position.set(0.02, -0.012, -0.003); leaf.rotation.z = -1
        fl.add(leaf)
        g.add(fl)
        break
      }
      case 'twinbows': {
        // a bow on each side where her twin tails start, tails swinging
        fit = undefined
        const m = this.toon('Ribbon', { color: main })
        for (const sd of [-1, 1]) {
          const h = this.onHair(new THREE.Vector3(sd * 0.78, 0.18, -0.52), 0.012)
          const holder = new THREE.Group(); holder.position.copy(h.p); holder.quaternion.copy(h.q); holder.rotateX(-Math.PI / 2)
          holder.add(this.bow(m, 0.022))
          g.add(holder)
        }
        break
      }
      case 'starclips': {
        fit = undefined
        const sh = new THREE.Shape()
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.0045 : 0.011; if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1 })
        const cols = [main, acc, main]
        ;[[0.55, 0.3, 0.75], [0.66, 0.1, 0.7], [0.45, 0.5, 0.72]].forEach(([x, y, z], i) => {
          const h = this.onHair(new THREE.Vector3(x, y, z), 0.006)
          const st = this.mesh(geo, this.shiny(cols[i], 0.2, 0.6), 0.001)
          st.position.copy(h.p); st.quaternion.copy(h.q); st.rotateX(-Math.PI / 2); st.rotateZ(i * 0.4)
          st.scale.setScalar(i === 1 ? 0.8 : 1)
          g.add(st)
        })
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
        const bc = new THREE.CatmullRomCurve3(pts)
        const band = this.mesh(new THREE.TubeGeometry(bc, 48, 0.0055, 8, false), bandM, 0.0015)
        g.add(band)
        for (const u of [0, 1]) { const cap = this.mesh(new THREE.SphereGeometry(0.0055, 8, 6), bandM, 0); cap.position.copy(bc.getPoint(u)); g.add(cap) }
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
          const rr = F.collarAt(a) + 0.013
          ring.push(new THREE.Vector3(Math.sin(a) * rr, 0.006 - Math.max(0, Math.cos(a)) * 0.022, Math.cos(a) * rr))
        }
        const loop = this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 80, 0.016, 12, true), sm, 0.0018)
        loop.scale.y = 1.2
        g.add(loop)
        // the hanging end swings
        const piv = new THREE.Group(); piv.position.set(-Math.sin(0.45) * (F.collarAt(-0.45) + 0.03), -0.03, Math.cos(0.45) * (F.collarAt(-0.45) + 0.03))
        const end = this.mesh(new THREE.BoxGeometry(0.036, 0.12, 0.01), sm, 0.0016)
        end.position.y = -0.06; piv.add(end)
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
      case 'choker':
      case 'bell': {
        // a thin band snug round the top of her collar, a charm (or a bell) at the front
        const m = this.toon('Ribbon', { color: L.neckCol })
        const ring: THREE.Vector3[] = []
        for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; const rr = F.collarAt(a) + 0.004; ring.push(new THREE.Vector3(Math.sin(a) * rr, 0.014, Math.cos(a) * rr)) }
        const band = this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 72, L.neck === 'bell' ? 0.0045 : 0.0032, 8, true), m, 0.0012)
        band.scale.y = 1.6
        g.add(band)
        const piv = new THREE.Group(); piv.position.set(0, 0.008, F.collarAt(0) + 0.008)
        if (L.neck === 'bell') {
          const bell = this.mesh(new THREE.SphereGeometry(0.0085, 14, 10), this.shiny('#e3c07a', 0.2, 0.95), 0)
          bell.position.y = -0.008
          const slit = this.mesh(new THREE.BoxGeometry(0.0012, 0.006, 0.004), this.shiny('#3a2a10', 0.5, 0.3), 0)
          slit.position.set(0, -0.012, 0.007)
          piv.add(bell, slit)
        } else {
          const hs = new THREE.Shape(); hs.moveTo(0, -0.006); hs.bezierCurveTo(0.008, 0, 0.007, 0.007, 0, 0.003); hs.bezierCurveTo(-0.007, 0.007, -0.008, 0, 0, -0.006)
          const charm = this.mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.002, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 1 }), this.shiny(L.metal, 0.2, 0.9), 0)
          charm.position.y = -0.009
          piv.add(charm)
        }
        g.add(piv)
        this.dangles.push(new Dangle(piv, 2.0, 0.2))
        break
      }
      case 'bowtie': {
        const m = this.toon('Ribbon', { color: L.neckCol })
        const b = new THREE.Group()
        for (const sd of [-1, 1]) {
          const wing = this.mesh(new THREE.ConeGeometry(0.011, 0.024, 4, 1), m, 0.0012)
          wing.rotation.z = sd * Math.PI / 2; wing.scale.set(1, 1, 0.35); wing.position.x = sd * 0.012
          b.add(wing)
        }
        const knot = this.mesh(new THREE.BoxGeometry(0.008, 0.009, 0.005), m, 0.001)
        b.add(knot)
        b.position.set(0, 0.0, F.collarAt(0) + 0.005)
        g.add(b)
        break
      }
      case 'jabot': {
        // a cascade of lace frills down the front of her collar, held by a brooch
        const lace = this.toon('Ribbon', { color: L.neckCol, side: THREE.DoubleSide })
        for (let i = 0; i < 4; i++) {
          const fr = this.mesh(new THREE.ConeGeometry(0.018 + i * 0.004, 0.022, 16, 1, true), lace, 0.0010)
          fr.scale.set(1, 1, 0.4)
          fr.position.set(0, -0.012 - i * 0.015, F.chestZ(C.y - 0.012 - i * 0.015) - C.z + 0.007)
          g.add(fr)
        }
        const gem = this.mesh(new THREE.OctahedronGeometry(0.0065, 1), this.shiny(L.metal, 0.15, 0.6), 0)
        gem.position.set(0, -0.002, F.collarAt(0) + 0.008)
        g.add(gem)
        break
      }
      case 'pearls':
      case 'pendant':
      case 'locket': {
        // a string resting on the collar and down onto the chest, made from the real front surface
        const pts: THREE.Vector3[] = []
        const drop = L.neck === 'pearls' ? 0.035 : 0.07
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
          let gem: THREE.Object3D
          if (L.neck === 'locket') {
            const hs = new THREE.Shape(); hs.moveTo(0, -0.009); hs.bezierCurveTo(0.012, 0, 0.01, 0.01, 0, 0.0045); hs.bezierCurveTo(-0.01, 0.01, -0.012, 0, 0, -0.009)
            gem = this.mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.003, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2 }), this.shiny(L.neckCol, 0.18, 0.9), 0)
            gem.position.y = -0.012
          } else {
            gem = this.mesh(new THREE.OctahedronGeometry(0.008, 0), this.shiny(L.neckCol, 0.04, 0.2), 0)
            gem.scale.set(0.8, 1.25, 0.6); gem.position.y = -0.011
          }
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
    if (L.face === 'heart') {
      const hs = new THREE.Shape(); hs.moveTo(0, -0.019); hs.bezierCurveTo(0.026, 0, 0.022, 0.022, 0, 0.01); hs.bezierCurveTo(-0.022, 0.022, -0.026, 0, 0, -0.019)
      const lensH = new THREE.MeshPhysicalMaterial({ color: L.faceCol ?? '#ff7aa2', transparent: true, opacity: 0.72, roughness: 0.05, envMapIntensity: 1.4, depthWrite: false })
      ;(lensH as unknown as { __snow: boolean }).__snow = true
      this.mats.push(lensH)
      const fm = this.shiny('#f4f0f2', 0.3, 0.2)
      for (const sd of [-1, 1]) {
        const lens = this.mesh(new THREE.ShapeGeometry(hs, 16), lensH, 0)
        lens.position.set(sd * F.eyeX, 0, 0); lens.renderOrder = 10
        const rim = this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hs.getPoints(24).map((v) => new THREE.Vector3(v.x, v.y, 0)), true), 48, 0.0013, 6, true), fm, 0)
        rim.position.copy(lens.position)
        const arm = this.mesh(new THREE.BoxGeometry(0.0022, 0.0024, 0.12), fm, 0)
        arm.position.set(sd * (F.eyeX + 0.024), 0.004, -0.06)
        g.add(lens, rim, arm)
      }
      const bridge = this.mesh(new THREE.TorusGeometry(F.eyeX - 0.022, 0.0013, 6, 12, Math.PI), fm, 0)
      bridge.position.y = 0.006; g.add(bridge)
      g.position.set(F.cx, F.eyeY, F.eyeZ + 0.026)
      this.place(g, this.bones.head)
      return
    }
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

  /* -- on her back: wings, tails, a big bow -- */
  private buildBack() {
    const L = this.look, F = this.F
    const b = L.back ?? 'none'
    if (b === 'none') return
    const col = L.backCol ?? '#ffffff'
    const chest = this.bones.chest ?? this.bones.spine
    const y = F.collarC.y - 0.1
    const root = new THREE.Vector3(F.cx, y, F.backZ(y) - 0.012)
    const g = new THREE.Group()
    g.position.copy(root)
    if (b === 'angel' || b === 'devil' || b === 'fairy') {
      for (const sd of [-1, 1]) {
        const wing = new THREE.Group()
        wing.position.set(sd * 0.035, 0.02, 0)
        if (b === 'angel') {
          // layered feathers in a fan
          const fm = this.toon('Wing', { color: col, side: THREE.DoubleSide })
          for (let row = 0; row < 3; row++)
            for (let i = 0; i < 7; i++) {
              const len = 0.15 + row * 0.1 - i * 0.008
              const sh = new THREE.Shape()
              sh.moveTo(0, 0); sh.quadraticCurveTo(0.018, len * 0.5, 0, len); sh.quadraticCurveTo(-0.014, len * 0.5, 0, 0)
              const f = this.mesh(new THREE.ShapeGeometry(sh, 6), fm, 0.0012)
              const a = -0.2 - i * 0.22 + row * 0.05
              f.position.set(sd * (0.02 + i * 0.026 + row * 0.012), 0.03 + i * 0.006 - row * 0.03, -0.005 * row)
              f.rotation.set(0, sd * 0.4, sd * (Math.PI / 2 + a))
              wing.add(f)
            }
        } else if (b === 'devil') {
          // a bat wing: bony struts and scalloped membrane
          const sh = new THREE.Shape()
          sh.moveTo(0, 0); sh.lineTo(0.08, 0.12); sh.lineTo(0.2, 0.1)
          sh.quadraticCurveTo(0.17, 0.05, 0.19, 0.0); sh.quadraticCurveTo(0.14, 0.0, 0.14, -0.05); sh.quadraticCurveTo(0.09, -0.03, 0.07, -0.08)
          sh.quadraticCurveTo(0.04, -0.03, 0, 0)
          const mem = this.mesh(new THREE.ShapeGeometry(sh, 8), this.toon('Wing', { color: col, side: THREE.DoubleSide }), 0.0016)
          mem.scale.set(sd, 1, 1)
          wing.add(mem)
          wing.scale.setScalar(1.45)
          const boneM = this.toon('Wing', { color: new THREE.Color(col).multiplyScalar(0.6).getStyle() })
          for (const [x, yy] of [[0.2, 0.1], [0.19, 0.0], [0.14, -0.05], [0.07, -0.08]]) {
            const st = this.mesh(new THREE.CylinderGeometry(0.002, 0.004, Math.hypot(x, yy - 0.12) , 6), boneM, 0)
            const from = new THREE.Vector3(sd * 0.08, 0.12, 0), to = new THREE.Vector3(sd * x, yy, 0)
            st.position.copy(from).add(to).multiplyScalar(0.5)
            st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())
            wing.add(st)
          }
          const arm = this.mesh(new THREE.CylinderGeometry(0.003, 0.005, 0.145, 6), boneM, 0)
          arm.position.set(sd * 0.04, 0.06, 0); arm.rotation.z = -sd * 0.59
          wing.add(arm)
        } else {
          // fairy: thin glassy wings with a rainbow sheen, two lobes each side
          const tex = canvasTex(128, 128, (c) => {
            const gr = c.createLinearGradient(0, 0, 128, 128)
            gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.5, col); gr.addColorStop(1, 'rgba(255,200,255,0.75)')
            c.fillStyle = gr; c.fillRect(0, 0, 128, 128)
            c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2
            for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 128); c.quadraticCurveTo(40 + i * 10, 60, 128, i * 24); c.stroke() }
          })
          const wm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })
          ;(wm as unknown as { __snow: boolean }).__snow = true
          this.mats.push(wm)
          for (const [w, h, a, yy] of [[0.15, 0.1, 0.55, 0.03], [0.1, 0.07, -0.45, -0.02]] as const) {
            const lobe = this.mesh(new THREE.CircleGeometry(1, 32), wm, 0)
            lobe.scale.set(w, h, 1)
            lobe.position.set(sd * w * 0.92, yy, 0)
            lobe.rotation.z = sd * a
            lobe.renderOrder = 9
            wing.add(lobe)
          }
        }
        // the wing angles out behind her and beats slowly (the fairy's flutter)
        const hinge = new THREE.Group()
        hinge.add(wing)
        hinge.rotation.set(0.15, 0, 0)
        g.add(hinge)
        this.flappers.push({ o: hinge, sd: -sd, speed: b === 'fairy' ? 9 : 1.6, amp: b === 'fairy' ? 0.25 : 0.12 })
      }
    } else if (b === 'bigbow') {
      const m = this.toon('Ribbon', { color: col })
      const bw = this.bow(m, 0.05)
      bw.position.y = -0.13
      bw.rotation.y = Math.PI
      g.add(bw)
    } else {
      // tails hang from the small of her back and swing as she moves
      const m = this.toon('Tail', { color: col })
      const piv = new THREE.Group()
      piv.position.set(0, -0.26, -0.03)
      if (b === 'foxTail') {
        const prof: THREE.Vector2[] = []
        for (let i = 0; i <= 12; i++) { const u = i / 12; prof.push(new THREE.Vector2(Math.sin(u * Math.PI) * 0.05 * (1 - u * 0.3) + 0.004, -u * 0.26)) }
        const tail = this.mesh(new THREE.LatheGeometry(prof, 20), m, 0.0022)
        tail.rotation.x = -0.6
        const tipPr: THREE.Vector2[] = []
        for (let i = 0; i <= 6; i++) { const u = i / 6; tipPr.push(new THREE.Vector2(Math.sin((0.6 + u * 0.4) * Math.PI) * 0.045 + 0.002, -0.2 - u * 0.06)) }
        const tip = this.mesh(new THREE.LatheGeometry(tipPr, 20), this.toon('Tail', { color: '#fffaf2' }), 0)
        tail.add(tip)
        piv.add(tail)
      } else {
        const pts: THREE.Vector3[] = []
        for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(new THREE.Vector3(Math.sin(u * 3) * 0.04, -u * 0.3, -Math.sin(u * 2.2) * 0.1)) }
        const curve = new THREE.CatmullRomCurve3(pts)
        const tr = b === 'catTail' ? 0.011 : 0.006
        piv.add(this.mesh(new THREE.TubeGeometry(curve, 40, tr, 8, false), m, 0.0016))
        const rc = this.mesh(new THREE.SphereGeometry(tr, 8, 6), m, 0); piv.add(rc)
        if (b === 'devilTail') {
          const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.03, -0.01, 0, -0.045); sh.quadraticCurveTo(-0.03, -0.01, 0, 0)
          const spade = this.mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false }), m, 0.0014)
          spade.position.copy(curve.getPoint(1)); spade.rotation.y = Math.PI / 2
          piv.add(spade)
        } else {
          const tip = this.mesh(new THREE.SphereGeometry(0.012, 10, 8), m, 0)
          tip.position.copy(curve.getPoint(1)); piv.add(tip)
        }
      }
      g.add(piv)
      this.dangles.push(new Dangle(piv, 0.45, 0.8))
    }
    this.place(g, chest)
  }

  update(dt: number, wind: THREE.Vector3, gust: number, t: number) {
    for (const d of this.dangles) d.update(dt, wind, gust, t)
    for (const b of this.bobbers) { b.position.y += Math.sin(t * 1.8) * 0.00004; b.rotation.y = t * 0.6 }
    for (const f of this.flappers) f.o.rotation.y = f.sd * (0.35 + Math.sin(t * f.speed) * f.amp)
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

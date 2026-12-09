import * as THREE from 'three'

/*
  Time of day and season. One mode is chosen; every number here eases toward that mode's
  values, so switching from night to sunrise is a slow change of light, not a cut.
  The sky, the sun or moon light, fog, street lamps, snow cover, wind and her mood all read this.
*/

export type Mood = 'night' | 'rain' | 'storm' | 'sunrise' | 'day' | 'sunset' | 'snow'

export const MOODS: { id: Mood; label: string }[] = [
  { id: 'night', label: 'Malam' },
  { id: 'rain', label: 'Hujan' },
  { id: 'storm', label: 'Badai' },
  { id: 'sunrise', label: 'Terbit' },
  { id: 'day', label: 'Siang' },
  { id: 'sunset', label: 'Terbenam' },
  { id: 'snow', label: 'Salju' },
]

type V3 = [number, number, number]
interface Look {
  lightDir: V3; lightCol: V3; lightI: number
  hemiSky: V3; hemiGround: V3; hemiI: number
  skyTop: V3; skyHor: V3; sunDisc: number; sunGlow: number
  stars: number; moon: number
  cloud: number; cloudCol: V3
  fogCol: V3; fog: number
  lamps: number; exposure: number; rays: number; env: number
  day: number; snow: number; storm: number; cold: number; heat: number
  wind: number
}

const hex = (h: string): V3 => { const c = new THREE.Color(h); return [c.r, c.g, c.b] }
const n3 = (x: number, y: number, z: number): V3 => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l] }

export const MOON_DIR = new THREE.Vector3(0.3, 0.3, -1).normalize()
const moonV: V3 = [MOON_DIR.x, MOON_DIR.y, MOON_DIR.z]

const night: Look = {
  lightDir: moonV, lightCol: hex('#9fb4e0'), lightI: 1.15,
  hemiSky: hex('#7f8699'), hemiGround: hex('#16171a'), hemiI: 0.28,
  skyTop: [0.018, 0.025, 0.05], skyHor: [0.075, 0.11, 0.19], sunDisc: 0, sunGlow: 0,
  stars: 1, moon: 1, cloud: 0.45, cloudCol: [0.16, 0.19, 0.27],
  fogCol: [0.043, 0.067, 0.098], fog: 0.03,
  lamps: 1, exposure: 1, rays: 0, env: 0.7,
  day: 0, snow: 0, storm: 0, cold: 0, heat: 0, wind: 0.35,
}

export const LOOKS: Record<Mood, Look> = {
  night,
  rain: { ...night, stars: 0.1, moon: 0.25, cloud: 0.85, cloudCol: [0.12, 0.14, 0.19], lightI: 0.7, fog: 0.04 },
  storm: {
    ...night, stars: 0, moon: 0, cloud: 1, cloudCol: [0.07, 0.08, 0.11], lightI: 0.45, hemiI: 0.22,
    skyTop: [0.012, 0.015, 0.025], skyHor: [0.05, 0.06, 0.08], fog: 0.05, fogCol: [0.03, 0.04, 0.055], storm: 1, wind: 1.05,
  },
  sunrise: {
    lightDir: n3(-0.26, 0.09, -0.96), lightCol: hex('#ffb07a'), lightI: 3.0,
    hemiSky: hex('#c4a6ae'), hemiGround: hex('#3a3230'), hemiI: 0.4,
    skyTop: [0.2, 0.3, 0.55], skyHor: [1.0, 0.6, 0.42], sunDisc: 1, sunGlow: 1,
    stars: 0.08, moon: 0.15, cloud: 0.5, cloudCol: [1.0, 0.62, 0.58],
    fogCol: [0.5, 0.34, 0.33], fog: 0.012,
    lamps: 0.08, exposure: 0.95, rays: 1, env: 0.75,
    day: 0.7, snow: 0, storm: 0, cold: 0, heat: 0, wind: 0.3,
  },
  day: {
    lightDir: n3(0.4, 0.8, -0.45), lightCol: hex('#fff2dc'), lightI: 3.6,
    hemiSky: hex('#a9c8ff'), hemiGround: hex('#5d6650'), hemiI: 0.5,
    skyTop: [0.16, 0.38, 0.85], skyHor: [0.6, 0.76, 0.95], sunDisc: 1, sunGlow: 0.8,
    stars: 0, moon: 0, cloud: 0.35, cloudCol: [1.0, 1.0, 1.0],
    fogCol: [0.55, 0.68, 0.85], fog: 0.006,
    lamps: 0, exposure: 0.85, rays: 0.7, env: 0.8,
    day: 1, snow: 0, storm: 0, cold: 0, heat: 1, wind: 0.25,
  },
  sunset: {
    lightDir: n3(0.3, 0.07, -0.95), lightCol: hex('#ff8442'), lightI: 2.8,
    hemiSky: hex('#d9865e'), hemiGround: hex('#33231c'), hemiI: 0.4,
    skyTop: [0.14, 0.16, 0.4], skyHor: [1.0, 0.42, 0.2], sunDisc: 1, sunGlow: 1.25,
    stars: 0.15, moon: 0.2, cloud: 0.55, cloudCol: [1.0, 0.5, 0.38],
    fogCol: [0.5, 0.25, 0.17], fog: 0.012,
    lamps: 0.4, exposure: 0.95, rays: 1, env: 0.75,
    day: 0.65, snow: 0, storm: 0, cold: 0, heat: 0, wind: 0.3,
  },
  snow: {
    lightDir: n3(0.25, 0.55, -0.8), lightCol: hex('#dfe8f8'), lightI: 1.5,
    hemiSky: hex('#b4c3dc'), hemiGround: hex('#8f99aa'), hemiI: 0.5,
    skyTop: [0.36, 0.42, 0.53], skyHor: [0.68, 0.72, 0.79], sunDisc: 0, sunGlow: 0.15,
    stars: 0, moon: 0, cloud: 1, cloudCol: [0.72, 0.75, 0.8],
    fogCol: [0.5, 0.55, 0.63], fog: 0.022,
    lamps: 0.75, exposure: 0.9, rays: 0, env: 0.75,
    day: 0.6, snow: 1, storm: 0, cold: 1, heat: 0, wind: 0.3,
  },
}

/** the live, eased values: numbers are read every frame by shaders and lights */
const cur: Look = JSON.parse(JSON.stringify(night))
export const atmos = {
  mood: 'night' as Mood,
  look: cur,
  changedAt: -1,
  envDirty: true,
  flash: 0, // lightning, 0..1
  nextFlash: 4,
}

export const snowU = { value: 0 }
export const lampU = { value: 1 }
export const flashU = { value: 0 }
export const dayU = { value: 0 }

/** sky uniforms, shared by the sky shader and its copy in the reflection-probe scene */
export const skyU = {
  uTop: { value: new THREE.Vector3() },
  uHor: { value: new THREE.Vector3() },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Vector3(1, 1, 1) },
  uSunDisc: { value: 0 },
  uSunGlow: { value: 0 },
  uStars: { value: 1 },
  uMoonA: { value: 1 },
  uCloud: { value: 0.5 },
  uCloudCol: { value: new THREE.Vector3() },
  uFlash: flashU,
}

export function setMood(m: Mood, t: number) {
  if (m === atmos.mood) return
  atmos.mood = m
  atmos.changedAt = t
}

const mixA = (a: number[], b: number[], k: number) => { for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * k }

export function stepAtmos(t: number, dt: number) {
  const tg = LOOKS[atmos.mood]
  const k = 1 - Math.exp(-dt / 1.1)
  for (const key of Object.keys(tg) as (keyof Look)[]) {
    const a = cur[key] as number | number[]
    const b = tg[key] as number | number[]
    if (Array.isArray(a)) mixA(a, b as number[], k)
    else (cur as unknown as Record<string, number>)[key] = a + ((b as number) - a) * k
  }
  // keep the light direction a unit vector while it swings across the sky
  const d = cur.lightDir; const l = Math.hypot(d[0], d[1], d[2]) || 1
  d[0] /= l; d[1] /= l; d[2] /= l

  // lightning: a bright double flicker every several seconds in a storm
  if (cur.storm > 0.5 && t > atmos.nextFlash) {
    atmos.nextFlash = t + 5 + Math.random() * 9
    flashStart = t
  }
  let f = 0
  if (flashStart > 0) {
    const e = t - flashStart
    f = e < 0.08 ? 1 : e < 0.16 ? 0.2 : e < 0.26 ? 0.85 : Math.max(0, 0.85 - (e - 0.26) * 2.2)
    if (e > 1) flashStart = -1
  }
  atmos.flash = f * cur.storm
  flashU.value = atmos.flash

  snowU.value = cur.snow
  lampU.value = cur.lamps
  dayU.value = cur.day
  const s = skyU
  s.uTop.value.fromArray(cur.skyTop)
  s.uHor.value.fromArray(cur.skyHor)
  s.uSun.value.fromArray(cur.lightDir)
  s.uSunCol.value.fromArray(cur.lightCol)
  s.uSunDisc.value = cur.sunDisc
  s.uSunGlow.value = cur.sunGlow
  s.uStars.value = cur.stars
  s.uMoonA.value = cur.moon
  s.uCloud.value = cur.cloud
  s.uCloudCol.value.fromArray(cur.cloudCol)
}
let flashStart = -1

/** the moment a lightning flash starts (for her to flinch) */
export function flashBegan(t: number) {
  return flashStart > 0 && t - flashStart < 0.05
}

/** jump straight to the current mode's look (first load with ?mode=, and tests) */
export function snapAtmos() {
  const tg = LOOKS[atmos.mood]
  for (const key of Object.keys(tg) as (keyof Look)[]) {
    const b = tg[key] as number | number[]
    ;(cur as unknown as Record<string, number | number[]>)[key] = Array.isArray(b) ? [...b] : b
  }
}

/* ---- automatic day and weather: the sky runs on its own ----
   Starts at the visitor's own time of day, then moves through the day faster than real time
   (a few minutes per full day). Night may turn to rain or a storm, a day may bring snow. */
const SLOTS: Mood[] = ['night', 'sunrise', 'day', 'sunset']
const STAY: Record<Mood, [number, number]> = {
  night: [70, 100], rain: [60, 85], storm: [45, 60], sunrise: [38, 50], day: [70, 100], sunset: [38, 50], snow: [70, 95],
}
export const auto = { on: true, slot: 0, next: 0 }

function pickFor(slot: Mood): Mood {
  const r = Math.random()
  if (slot === 'night') return r < 0.22 ? 'rain' : r < 0.36 ? 'storm' : 'night'
  if (slot === 'day') return r < 0.25 ? 'snow' : 'day'
  return slot
}

/** the mood to open with: what the sky looks like where the visitor is, right now */
export function startMood(t: number): Mood {
  const h = new Date().getHours() + new Date().getMinutes() / 60
  const slot = h >= 5 && h < 7 ? 1 : h >= 7 && h < 16.5 ? 2 : h >= 16.5 && h < 18.75 ? 3 : 0
  auto.slot = slot
  const m = SLOTS[slot]
  const [a, b] = STAY[m]
  auto.next = t + a + Math.random() * (b - a)
  return m
}

/** when it is time, the next mood in the day; otherwise null */
export function autoStep(t: number): Mood | null {
  if (!auto.on || t < auto.next) return null
  auto.slot = (auto.slot + 1) % SLOTS.length
  const m = pickFor(SLOTS[auto.slot])
  const [a, b] = STAY[m]
  auto.next = t + a + Math.random() * (b - a)
  return m
}

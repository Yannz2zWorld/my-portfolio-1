import { useEffect, useMemo, useRef, useState } from 'react'
import type { RoomStage } from '../three/Room'
import { ITEMS, SETS, wearing, type Cat, type Item, type Look } from '../three/wardrobe'

/*
  The avatar editor: she stays live in 3D above (drag to turn her round), the catalogue sits below on
  phones and to the right on wide screens. Every item is shown as a 3D picture on a dress form,
  rendered on the spot as it scrolls into view. Tapping an item puts it on her straight away.
*/

const TABS: { id: Cat; label: string }[] = [
  { id: 'set', label: 'Gaya' },
  { id: 'head', label: 'Kepala' },
  { id: 'top', label: 'Atasan' },
  { id: 'skirt', label: 'Rok' },
  { id: 'neck', label: 'Leher' },
  { id: 'face', label: 'Kacamata' },
  { id: 'ears', label: 'Anting' },
  { id: 'back', label: 'Punggung' },
]

/* pictures baked at build time into a few sprite sheets (scripts/thumbs.py): they show at once.
   Anything not in them (a new item) is drawn live as before. */
type Baked = { sheets: number; size: number; perRow: number; v: string; index: Record<string, [number, number, number]> }
let baked: Promise<Baked | null> | null = null
export function loadBaked() {
  if (!baked) {
    baked = fetch('./thumbs/index.json').then((r) => (r.ok ? (r.json() as Promise<Baked>) : null)).then((b) => {
      // fetch the sheets now, so they are decoded and ready before anyone opens the editor
      if (b) for (let i = 0; i < b.sheets; i++) { const im = new Image(); im.decoding = 'async'; im.src = `./thumbs/sheet-${i}.webp?v=${b.v}` }
      return b
    }).catch(() => null)
  }
  return baked
}

function Thumb({ stage, it }: { stage: RoomStage; it: Item }) {
  const ref = useRef<HTMLDivElement>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [sprite, setSprite] = useState<{ url: string; pos: string; size: string } | null>(null)
  useEffect(() => {
    let alive = true
    loadBaked().then((b) => {
      const at = b?.index[it.key]
      if (!alive || !b || !at) return
      const [sh, c, r] = at, n = b.perRow
      setSprite({ url: `./thumbs/sheet-${sh}.webp?v=${b.v}`, pos: `${(c / (n - 1)) * 100}% ${(r / (n - 1)) * 100}%`, size: `${n * 100}% ${n * 100}%` })
    })
    return () => { alive = false }
  }, [it])
  useEffect(() => {
    const el = ref.current
    if (!el || sprite) return
    let alive = true
    const io = new IntersectionObserver((en) => {
      if (en.some((e) => e.isIntersecting)) {
        io.disconnect()
        stage.thumb(it).then((u) => alive && setSrc(u))
      }
    }, { rootMargin: '120px' })
    const late = setTimeout(() => io.observe(el), 250) // give the baked sheet a moment first
    return () => { alive = false; clearTimeout(late); io.disconnect() }
  }, [stage, it, sprite])
  return (
    <div ref={ref} className="relative aspect-square overflow-hidden rounded-xl bg-[radial-gradient(circle_at_50%_38%,#3a3b41,#1b1c20_72%)]">
      {sprite ? (
        <div className="h-full w-full" style={{ backgroundImage: `url(${sprite.url})`, backgroundPosition: sprite.pos, backgroundSize: sprite.size }} />
      ) : src ? (
        <img src={src} alt="" draggable={false} className="h-full w-full object-contain" />
      ) : (
        <div className="absolute inset-0 animate-pulse bg-white/[0.04]" />
      )}
    </div>
  )
}

export function Closet({ stage, onClose }: { stage: RoomStage; onClose: () => void }) {
  const [tab, setTab] = useState<Cat>('set')
  const [look, setLook] = useState<Look>(stage.currentLook)
  const [auto, setAuto] = useState(stage.lookIsAuto)
  const wide = typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches

  useEffect(() => {
    stage.setCloset(true, wide ? 'right' : 'bottom')
    const prev = stage.onLook
    stage.onLook = (id) => { prev?.(id); setLook(stage.currentLook) }
    return () => { stage.onLook = prev; stage.setCloset(false) }
  }, [stage, wide])

  const items = useMemo(() => (tab === 'set' ? SETS : ITEMS.filter((i) => i.cat === tab)), [tab])
  const isOn = (it: Item) => (it.cat === 'set' ? look.id === +it.key.slice(4) : wearing(look, it))

  const put = (it: Item) => { stage.wearItem(it); setAuto(false); setLook(stage.currentLook) }
  const shuffle = () => {
    const pick = (c: Cat) => { const l = ITEMS.filter((i) => i.cat === c); return l[Math.floor(Math.random() * l.length)] }
    for (const c of ['top', 'skirt', 'head', 'neck', 'face', 'ears', 'back'] as Cat[]) stage.wearItem(pick(c))
    setAuto(false); setLook(stage.currentLook)
  }
  const follow = () => { stage.setLook(null); setAuto(true); setLook(stage.currentLook) }

  return (
    <div className="pointer-events-none absolute inset-0 z-40 select-none">
      {/* the top bar over the 3D view */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-[max(16px,4vw)] pt-[max(14px,env(safe-area-inset-top))]">
        <p className="rounded-full bg-black/55 px-4 py-2 text-[13px] font-medium text-paper backdrop-blur-md">Avatar · geser untuk memutar, cubit untuk zoom</p>
        <button onClick={onClose} className="pointer-events-auto min-h-[40px] rounded-full bg-paper px-5 text-[13px] font-semibold text-ink-950">
          Selesai
        </button>
      </div>

      <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex h-[56%] flex-col rounded-t-3xl bg-[#121316]/95 text-paper shadow-[0_-20px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl md:inset-y-0 md:left-auto md:right-0 md:h-auto md:w-[440px] md:rounded-none md:rounded-l-3xl">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/15 md:hidden" />
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-2 pt-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={`min-h-[38px] shrink-0 rounded-full px-4 text-[13px] font-medium transition-colors ${tab === t.id ? 'bg-paper text-ink-950' : 'bg-white/[0.06] text-paper/80 hover:bg-white/10'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between px-4 pb-2 text-[12px]">
          <span className="text-paper/55">{items.length} item</span>
          <div className="flex gap-1.5">
            <button onClick={shuffle} className="min-h-[32px] rounded-full bg-white/[0.06] px-3 font-medium hover:bg-white/10">Acak</button>
            <button onClick={follow} aria-pressed={auto} className={`min-h-[32px] rounded-full px-3 font-medium ${auto ? 'bg-paper text-ink-950' : 'bg-white/[0.06] hover:bg-white/10'}`}>Ikut cuaca</button>
          </div>
        </div>
        <div className="no-scrollbar grid flex-1 grid-cols-3 content-start gap-2.5 overflow-y-auto px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          {items.map((it) => {
            const on = isOn(it)
            return (
              <button key={it.key} onClick={() => put(it)} aria-pressed={on} className="group text-left">
                <div className={`relative rounded-xl ring-2 transition ${on ? 'ring-paper' : 'ring-transparent group-hover:ring-white/20'}`}>
                  <Thumb stage={stage} it={it} />
                  {on && <span className="absolute right-1.5 top-1.5 rounded-full bg-paper px-1.5 py-0.5 text-[10px] font-semibold text-ink-950">Dipakai</span>}
                </div>
                <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-snug text-paper/85">{it.name}</p>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

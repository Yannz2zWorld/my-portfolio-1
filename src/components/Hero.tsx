import { useEffect, useRef, useState } from 'react'
import { RoomStage, type CamMode } from '../three/Room'
import { LOOKS } from '../three/wardrobe'
import { site, sections } from '../site'
import { go, gsap, ScrollTrigger, reduced } from '../ui'

export function Hero() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLElement>(null)
  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)
  const [lost, setLost] = useState(false)
  const [mode, setModeState] = useState<CamMode>('window')
  const stageRef = useRef<RoomStage | null>(null)
  const [lookId, setLookId] = useState(-1)
  const [lookAuto, setLookAuto] = useState(true)
  const [closet, setCloset] = useState(false)
  const pickLook = (id: number | null) => {
    stageRef.current?.setLook(id)
    setLookAuto(id === null)
    if (id !== null) setLookId(id)
  }
  const setMode = (m: CamMode) => {
    setModeState(m)
    stageRef.current?.setMode(m)
  }

  useEffect(() => {
    const c = canvas.current
    const w = wrap.current
    if (!c || !w) return
    let stage: RoomStage
    try {
      stage = new RoomStage(c, { onProgress: setProgress, onReady: () => setReady(true), onLost: () => setLost(true) })
    } catch {
      setLost(true)
      return
    }
    ;(window as unknown as { __stage: RoomStage }).__stage = stage
    stageRef.current = stage
    stage.onLook = (id) => setLookId(id)
    stage.start()

    const onResize = () => stage.resize()
    const onMove = (e: PointerEvent) => stage.setPointer((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1))
    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onMove, { passive: true })

    const st = ScrollTrigger.create({
      trigger: w,
      start: 'top top',
      end: 'bottom top',
      onUpdate: (s) => stage.setDolly(s.progress),
      onToggle: (s) => (s.isActive ? stage.start() : stage.stop()),
    })
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? stage.start() : stage.stop()))
    io.observe(w)
    const vis = () => (document.hidden ? stage.stop() : stage.start())
    document.addEventListener('visibilitychange', vis)

    return () => {
      st.kill()
      io.disconnect()
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      stage.dispose()
    }
  }, [])

  // the type comes in after the lights: menu first, then the name letter by letter, then the line beside it
  useEffect(() => {
    if (!ready && !lost) return
    const w = wrap.current
    if (!w) return
    if (reduced()) {
      gsap.set(w.querySelectorAll('[data-in]'), { autoAlpha: 1, y: 0 })
      return
    }
    const tl = gsap.timeline({ delay: lost ? 0 : 1.4 })
    tl.fromTo(w.querySelectorAll('[data-in="nav"]'), { autoAlpha: 0, y: -14 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06 })
      .fromTo(w.querySelectorAll('[data-in="role"]'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out' }, '-=0.4')
      .fromTo(w.querySelectorAll('[data-in="char"]'), { yPercent: 110 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08 }, '-=0.5')
      .fromTo(w.querySelectorAll('[data-in="lead"]'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out' }, '-=0.7')
    return () => { tl.kill() }
  }, [ready, lost])

  return (
    <section ref={wrap} id="awal" className="relative h-svh min-h-[560px] overflow-hidden bg-ink-950">
      {/* a still of the room: shown while loading, and kept if the GPU gives up */}
      <img src="./room-cover.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover transition-opacity duration-1000" style={{ opacity: lost ? 1 : ready ? 0 : 0.35 }} />
      <canvas ref={canvas} style={{ visibility: lost ? 'hidden' : 'visible', touchAction: mode === 'window' ? 'pan-y' : 'none', cursor: mode === 'window' ? 'default' : 'grab' }} className="absolute inset-0 block h-full w-full" aria-label="Ruangan dengan jendela terbuka. Seorang gadis berambut perak menunggu di luar jendela, kedua tangannya bertumpu di ambang, rambutnya tertiup angin." role="img" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_45%,transparent_60%,rgba(8,8,10,0.4)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" />

      <header className="gutter absolute inset-x-0 top-0 z-10 flex items-start justify-between pt-5 text-[13px]">
        <button data-in="nav" onClick={() => go('awal')} className="invisible font-semibold tracking-tight text-paper">
          {site.name}
        </button>
        <nav className="flex gap-5 text-paper/80">
          {sections.map((s) => (
            <button data-in="nav" key={s.id} onClick={() => go(s.id)} className="invisible transition-colors hover:text-paper">
              {s.label}
            </button>
          ))}
        </nav>
      </header>

      <div
        className="gutter pointer-events-none absolute inset-x-0 bottom-0 z-10 pb-[max(22px,env(safe-area-inset-bottom))] transition-opacity duration-500"
        style={{ opacity: mode === 'window' ? 1 : 0 }}
      >
        <div className="flex items-end justify-between gap-6">
          <div>
            <p data-in="role" className="invisible mb-2 text-[13px] font-medium text-ink-850/80">{site.role}</p>
            <h1 className="display text-[clamp(56px,13vw,200px)] text-ink-950" aria-label={site.shortName}>
              {Array.from(site.shortName).map((ch, i) => (
                <span key={i} aria-hidden="true" className="inline-block overflow-hidden align-bottom">
                  <span data-in="char" className="inline-block">{ch}</span>
                </span>
              ))}
            </h1>
          </div>
          <p data-in="lead" className="invisible hidden max-w-[300px] pb-3 text-right text-[14px] font-medium leading-snug text-ink-850/80 md:block">{site.hero.lead}</p>
        </div>
      </div>

      {ready && !lost && (
        <div data-in="nav" className="invisible absolute right-[max(16px,4vw)] top-16 z-20 flex flex-col items-end gap-2 md:top-auto md:bottom-[max(140px,18vh)]">
          <div role="group" aria-label="Mode kamera" className="flex rounded-full bg-black/55 p-1 text-[13px] backdrop-blur-md">
            {([
              ['window', 'Jendela'],
              ['orbit', 'Putar'],
              ['free', 'Bebas'],
            ] as [CamMode, string][]).map(([m, label]) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`min-h-[36px] rounded-full px-3.5 font-medium transition-colors ${mode === m ? 'bg-paper text-ink-950' : 'text-paper/80 hover:text-paper'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setCloset((v) => !v)}
            aria-expanded={closet}
            className="min-h-[40px] rounded-full bg-black/55 px-4 text-[13px] font-medium text-paper backdrop-blur-md transition-colors hover:bg-black/70"
          >
            Lemari{lookId >= 0 ? ` · ${String(lookId + 1).padStart(3, '0')}` : ''}
          </button>
        </div>
      )}

      {ready && !lost && closet && (
        <div className="absolute inset-x-[max(12px,3vw)] bottom-[max(12px,env(safe-area-inset-bottom))] top-[132px] z-30 flex flex-col overflow-hidden rounded-2xl bg-black/80 text-paper backdrop-blur-xl md:inset-x-auto md:right-[max(16px,4vw)] md:top-24 md:w-[380px]">
          <div className="flex items-center justify-between px-4 pb-2 pt-3">
            <p className="text-[13px] font-medium">Lemari · {LOOKS.length} gaya</p>
            <button onClick={() => setCloset(false)} className="min-h-[36px] rounded-full px-3 text-[13px] text-paper/70 hover:text-paper">Tutup</button>
          </div>
          <div className="no-scrollbar grid flex-1 grid-cols-2 gap-1.5 overflow-y-auto px-3 pb-3">
            <button
              onClick={() => pickLook(null)}
              className={`col-span-2 min-h-[44px] rounded-xl px-3 text-left text-[13px] transition-colors ${lookAuto ? 'bg-paper text-ink-950' : 'bg-white/5 hover:bg-white/10'}`}
            >
              Otomatis, ikut cuaca dan musim
            </button>
            {LOOKS.map((l) => (
              <button
                key={l.id}
                onClick={() => pickLook(l.id)}
                aria-pressed={!lookAuto && lookId === l.id}
                className={`flex min-h-[52px] items-center gap-2.5 rounded-xl px-2.5 text-left transition-colors ${!lookAuto && lookId === l.id ? 'bg-paper text-ink-950' : 'bg-white/5 hover:bg-white/10'}`}
              >
                <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-white/15">
                  <span className="absolute inset-x-0 top-0 h-1/2" style={{ background: l.top }} />
                  <span className="absolute inset-x-0 bottom-0 h-1/2" style={{ background: l.skirt }} />
                  <span className="absolute right-0 top-0 h-3 w-3 rounded-full border border-black/20" style={{ background: l.head === 'none' ? l.neckCol : l.headCol }} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-medium">{l.name}</span>
                  <span className="block text-[11px] opacity-60">{String(l.id + 1).padStart(3, '0')}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'free' && (
        <div className="absolute bottom-[max(20px,env(safe-area-inset-bottom))] left-[max(16px,4vw)] z-20 grid select-none grid-cols-3 gap-1.5 text-[12px] font-medium text-paper">
          {([
            ['Naik', 0, 1, 0, 'col-start-1'],
            ['Maju', 0, 0, 1, 'col-start-2'],
            ['Turun', 0, -1, 0, 'col-start-3'],
            ['Kiri', -1, 0, 0, 'col-start-1'],
            ['Mundur', 0, 0, -1, 'col-start-2'],
            ['Kanan', 1, 0, 0, 'col-start-3'],
          ] as [string, number, number, number, string][]).map(([label, x, y, z, col]) => (
            <button
              key={label}
              className={`${col} h-12 w-16 touch-none rounded-xl bg-black/55 backdrop-blur-md active:bg-paper active:text-ink-950`}
              onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); stageRef.current?.setMove(x, y, z) }}
              onPointerUp={() => stageRef.current?.setMove(0, 0, 0)}
              onPointerCancel={() => stageRef.current?.setMove(0, 0, 0)}
              onContextMenu={(e) => e.preventDefault()}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div
        className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-ink-950 transition-opacity duration-1000"
        style={{ opacity: ready || lost ? 0 : 1 }}
        aria-hidden={ready || lost}
      >
        <div className="w-40">
          <div className="h-px w-full bg-line">
            <div className="h-px bg-paper transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p className="mt-3 text-center text-[12px] text-mute">Membuka jendela</p>
        </div>
      </div>
    </section>
  )
}

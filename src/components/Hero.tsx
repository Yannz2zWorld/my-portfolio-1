import { useEffect, useRef, useState } from 'react'
import { RoomStage } from '../three/Room'
import { site, sections } from '../site'
import { go, ScrollTrigger } from '../ui'

export function Hero() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLElement>(null)
  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const c = canvas.current
    const w = wrap.current
    if (!c || !w) return
    const stage = new RoomStage(c, { onProgress: setProgress, onReady: () => setReady(true) })
    ;(window as unknown as { __stage: RoomStage }).__stage = stage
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

  return (
    <section ref={wrap} id="awal" className="relative h-svh min-h-[560px] overflow-hidden bg-ink-950">
      <canvas ref={canvas} className="absolute inset-0 block h-full w-full" aria-label="Ruangan dengan jendela terbuka. Seorang gadis berambut perak menunggu di luar jendela, kedua tangannya bertumpu di ambang, rambutnya tertiup angin." role="img" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_45%,transparent_60%,rgba(8,8,10,0.4)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" />

      <header className="gutter absolute inset-x-0 top-0 z-10 flex items-start justify-between pt-5 text-[13px]">
        <button onClick={() => go('awal')} className="font-semibold tracking-tight text-paper">
          {site.name}
        </button>
        <nav className="flex gap-5 text-paper/80">
          {sections.map((s) => (
            <button key={s.id} onClick={() => go(s.id)} className="transition-colors hover:text-paper">
              {s.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="gutter pointer-events-none absolute inset-x-0 bottom-0 z-10 pb-[max(22px,env(safe-area-inset-bottom))]">
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="mb-2 text-[13px] font-medium text-ink-850/80">{site.role}</p>
            <h1 className="display text-[clamp(56px,13vw,200px)] text-ink-950">{site.shortName}</h1>
          </div>
          <p className="hidden max-w-[300px] pb-3 text-right text-[14px] font-medium leading-snug text-ink-850/80 md:block">{site.hero.lead}</p>
        </div>
      </div>

      <div
        className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-ink-950 transition-opacity duration-1000"
        style={{ opacity: ready ? 0 : 1 }}
        aria-hidden={ready}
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

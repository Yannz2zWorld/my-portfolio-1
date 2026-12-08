import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { site, type Project } from '../site'
import { gsap, reduced, useReveal } from '../ui'
import { ProjectVisual } from './ProjectVisual'

/** Index list. Hover shows a floating cover (fine pointers), click opens the entry in place. */
export function Works() {
  const ref = useReveal<HTMLElement>()
  const [open, setOpen] = useState<string | null>(null)
  const [hover, setHover] = useState<Project | null>(null)
  const float = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = float.current
    if (!el || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const x = gsap.quickTo(el, 'x', { duration: 0.55, ease: 'power3' })
    const y = gsap.quickTo(el, 'y', { duration: 0.55, ease: 'power3' })
    const move = (e: PointerEvent) => {
      x(e.clientX + 28)
      y(e.clientY - el.offsetHeight / 2)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  return (
    <section ref={ref} id="karya" aria-labelledby="karya-h" className="gutter relative py-[clamp(96px,12vw,180px)]">
      <div className="flex items-end justify-between gap-6 border-b border-line-strong pb-6" data-r>
        <h2 id="karya-h" className="display text-[clamp(56px,11vw,176px)]">
          Karya
        </h2>
        <p className="pb-2 text-right">
          <span className="small num block">{String(site.projects.length).padStart(2, '0')} proyek</span>
        </p>
      </div>

      <ul onMouseLeave={() => setHover(null)}>
        {site.projects.map((p) => (
          <Row key={p.id} p={p} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} onHover={() => setHover(open === p.id ? null : p)} />
        ))}
      </ul>

      <div
        ref={float}
        aria-hidden="true"
        className={`pointer-events-none fixed left-0 top-0 z-30 hidden overflow-hidden border border-line-strong bg-ink-900 transition-[opacity,scale] duration-300 lg:block ${hover && !open ? 'scale-100 opacity-100' : 'scale-90 opacity-0'}`}
        style={{ width: hover?.format === 'tall' ? 200 : 340, aspectRatio: hover?.format === 'tall' ? '9 / 16' : '16 / 10' }}
      >
        {hover && <ProjectVisual project={hover} />}
      </div>
    </section>
  )
}

function Row({ p, open, onToggle, onHover }: { p: Project; open: boolean; onToggle: () => void; onHover: () => void }) {
  const body = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  useLayoutEffect(() => {
    const el = body.current
    if (!el) return
    if (first.current) {
      first.current = false
      gsap.set(el, { height: 0 })
      return
    }
    if (reduced()) {
      gsap.set(el, { height: open ? 'auto' : 0 })
      return
    }
    gsap.to(el, { height: open ? 'auto' : 0, duration: open ? 0.9 : 0.6, ease: open ? 'expo.out' : 'expo.inOut' })
    if (open) gsap.from(el.querySelectorAll('[data-in]'), { y: 24, opacity: 0, duration: 0.9, ease: 'power4.out', stagger: 0.05, delay: 0.1 })
  }, [open])

  return (
    <li className="border-b border-line" data-r>
      <h3>
        <button
          type="button"
          onClick={onToggle}
          onMouseEnter={onHover}
          onFocus={onHover}
          aria-expanded={open}
          aria-controls={`w-${p.id}`}
          className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 py-6 text-left md:grid-cols-[minmax(0,1fr)_16rem_10rem_2rem] md:py-8"
        >
          <span className="display flex items-center text-[clamp(24px,3.8vw,58px)]">
            <span aria-hidden="true" className={`block h-[0.3em] shrink-0 bg-accent transition-all duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${open ? 'mr-[0.3em] w-[0.3em]' : 'mr-0 w-0 group-hover:mr-[0.3em] group-hover:w-[0.3em]'}`} />
            {p.title}
          </span>
          <span className="small col-span-2 text-paper/70 md:col-span-1 md:text-[14px]">{p.category}</span>
          <span className="small num hidden md:block">{p.details[0]?.value}</span>
          <span aria-hidden="true" className="relative row-start-1 hidden h-4 w-4 justify-self-end md:col-start-4 md:block">
            <span className="absolute left-0 top-1/2 h-px w-4 bg-paper" />
            <span className={`absolute left-1/2 top-0 h-4 w-px bg-paper transition-transform duration-500 ${open ? 'scale-y-0' : ''}`} />
          </span>
        </button>
      </h3>
      <div ref={body} id={`w-${p.id}`} className="overflow-hidden" role="region" aria-label={p.title} hidden={false}>
        <div className="grid grid-cols-12 gap-x-6 gap-y-8 pb-12 pt-2">
          <div className={`col-span-12 ${p.format === 'tall' ? 'sm:col-span-5 md:col-span-3' : 'md:col-span-6'}`} data-in>
            <div className={`relative overflow-hidden border border-line bg-ink-900 ${p.format === 'tall' ? 'aspect-[9/16] max-w-[300px]' : 'aspect-[16/10]'}`}>
              <ProjectVisual project={p} />
            </div>
            <p className="small mt-3">Ilustrasi dari detail proyek, bukan cuplikan asli.</p>
          </div>
          <div className={`col-span-12 ${p.format === 'tall' ? 'sm:col-span-7 md:col-span-8 md:col-start-5' : 'md:col-span-5 md:col-start-8'}`}>
            <p className="text-[19px] leading-[1.55] md:text-[21px]" data-in>
              {p.description}
            </p>
            <ul className="mt-8 space-y-3">
              {p.highlights.map((h) => (
                <li key={h} className="grid grid-cols-[22px_1fr] text-[15px] leading-relaxed text-mute" data-in>
                  <span aria-hidden="true" className="mt-[0.72em] block h-px w-3 bg-accent" />
                  {h}
                </li>
              ))}
            </ul>
            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-6 sm:grid-cols-4" data-in>
              {p.details.map((d) => (
                <div key={d.label}>
                  <dt className="small">{d.label}</dt>
                  <dd className="mt-1 text-[14px] leading-snug">{d.value}</dd>
                </div>
              ))}
              <div>
                <dt className="small">Teknologi</dt>
                <dd className="mt-1 text-[14px] leading-snug">{p.stack.join(', ')}</dd>
              </div>
            </dl>
            {p.url && (
              <a href={p.url} target="_blank" rel="noreferrer" className="mt-8 inline-flex min-h-12 items-center gap-3 bg-paper px-6 text-[15px] font-medium text-ink-950 hover:bg-accent" data-in>
                Buka proyek
              </a>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}

import { useState } from 'react'
import { site } from '../site'
import { go, useFit, useReveal } from '../ui'

export function Contact() {
  const ref = useReveal<HTMLElement>()
  const big = useFit<HTMLParagraphElement>(400)
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle')
  const links = site.contact.links.filter((l) => l.href)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.name)
      setState('ok')
    } catch {
      setState('fail')
    }
    window.setTimeout(() => setState('idle'), 2200)
  }
  return (
    <section ref={ref} id="kontak" aria-labelledby="kontak-h" className="gutter border-t border-line-strong pt-[clamp(96px,12vw,180px)]">
      <h2 id="kontak-h" className="flex items-center gap-3" data-r>
        <span aria-hidden="true" className="h-2 w-2 bg-accent" />
        <span className="wide text-[15px] font-semibold">Kontak</span>
      </h2>
      <div className="mt-10" data-r>
        <p ref={big} className="display inline-block whitespace-nowrap">
          Kerja bareng
        </p>
      </div>
      <div className="mt-10 grid grid-cols-12 gap-x-6 gap-y-8 border-t border-line pt-8">
        <p className="col-span-12 max-w-[40ch] text-[19px] leading-snug md:col-span-5" data-r>
          {site.contact.statement} {site.contact.note}
        </p>
        <div className="col-span-12 md:col-span-6 md:col-start-7" data-r>
          <button type="button" onClick={copy} className="group flex min-h-16 w-full items-center justify-between gap-6 border-y border-line py-4 text-left">
            <span className="wide text-[clamp(24px,2.6vw,36px)] font-bold tracking-[-0.02em]">{site.name}</span>
            <span className="small group-hover:text-paper" aria-live="polite">
              {state === 'ok' ? 'Tersalin' : state === 'fail' ? 'Salin manual' : 'Salin nama'}
            </span>
          </button>
          {links.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="group flex min-h-16 items-center justify-between gap-6 border-b border-line py-4">
              <span className="small">{l.label}</span>
              <span className="wide text-[clamp(20px,2vw,28px)] font-semibold transition-colors group-hover:text-accent">{l.value}</span>
            </a>
          ))}
        </div>
      </div>
      <footer className="mt-[clamp(80px,10vw,140px)] flex flex-wrap items-center justify-between gap-4 border-t border-line py-6">
        <p className="small">
          © {new Date().getFullYear()} {site.name}. Ruangan, gerak, dan halaman ditulis dengan kode. Model karakter dari kreator lain, diubah untuk halaman ini.
        </p>
        <button type="button" onClick={() => go('atas')} className="small min-h-11 hover:text-paper">
          Kembali ke atas
        </button>
      </footer>
    </section>
  )
}

import { useEffect, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
// the 3D scene can make frames uneven; keep text animations on real time instead of slowing them down
gsap.ticker.lagSmoothing(0)
export { gsap, ScrollTrigger }

export const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Scales a single line of text so it spans its parent's content box exactly. */
export function useFit<T extends HTMLElement>(max = 600) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    const parent = el?.parentElement
    if (!el || !parent) return
    const fit = () => {
      const cs = getComputedStyle(parent)
      const avail = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      el.style.fontSize = '100px'
      const w = el.getBoundingClientRect().width
      el.style.fontSize = `${Math.min(max, (100 * avail) / Math.max(1, w)) * 0.995}px`
    }
    fit()
    document.fonts?.ready.then(fit)
    const ro = new ResizeObserver(fit)
    ro.observe(parent)
    return () => ro.disconnect()
  }, [max])
  return ref
}

/** Letters that rise out of a mask. */
export function Letters({ text }: { text: string }) {
  return (
    <span aria-label={text} role="text">
      {Array.from(text).map((c, i) => (
        <span key={i} aria-hidden="true" className="inline-block overflow-hidden align-top" style={{ paddingBottom: '0.04em' }}>
          <span className="inline-block" data-l>
            {c}
          </span>
        </span>
      ))}
    </span>
  )
}

/** Children marked data-r rise in once their block enters the viewport. */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || reduced()) return
    const ctx = gsap.context(() => {
      gsap.from(el.querySelectorAll('[data-r]'), {
        y: 28,
        opacity: 0,
        duration: 1,
        ease: 'power4.out',
        stagger: 0.06,
        scrollTrigger: { trigger: el, start: 'top 82%', once: true },
      })
    }, el)
    return () => ctx.revert()
  }, [])
  return ref
}

export function go(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' })
}

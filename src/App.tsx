import { useEffect } from 'react'
import { About } from './components/About'
import { Contact } from './components/Contact'
import { Hero } from './components/Hero'
import { Works } from './components/Works'
import { ScrollTrigger } from './ui'

export default function App() {
  useEffect(() => {
    const r = () => ScrollTrigger.refresh()
    document.fonts?.ready.then(r)
    window.addEventListener('load', r)
    return () => window.removeEventListener('load', r)
  }, [])
  return (
    <main>
      <Hero />
      <Works />
      <About />
      <Contact />
    </main>
  )
}

import { useEffect, useRef } from 'react'

export function useInitialSectionLink(id: string) {
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (window.location.hash !== `#${id}`) return
    let active = true
    let frame = window.requestAnimationFrame(scrollToSection)
    const interactions = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
    function scrollToSection() {
      if (active && window.location.hash === `#${id}`) {
        sectionRef.current?.scrollIntoView({ behavior: 'instant' })
      }
    }
    function cancelCorrection() {
      active = false
    }
    function correctAfterLoad() {
      void (document.fonts?.ready ?? Promise.resolve()).then(() => {
        if (active) frame = window.requestAnimationFrame(scrollToSection)
      })
    }
    interactions.forEach((event) => window.addEventListener(event, cancelCorrection, { once: true }))
    if (document.readyState === 'complete') correctAfterLoad()
    else window.addEventListener('load', correctAfterLoad, { once: true })
    return () => {
      active = false
      window.cancelAnimationFrame(frame)
      window.removeEventListener('load', correctAfterLoad)
      interactions.forEach((event) => window.removeEventListener(event, cancelCorrection))
    }
  }, [id])

  return sectionRef
}

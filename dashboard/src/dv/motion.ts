import { useEffect } from 'react'

/** Shortest time the opening splash stays up, so its animation can finish (ms). */
const SPLASH_MIN_MS = 2200
/** How long the splash takes to fade away (matches the CSS transition, ms). */
const SPLASH_FADE_MS = 600
/** Page elements that slide in as they scroll into view. */
const REVEAL_SELECTOR = 'main .page-enter section, main .page-enter .glass-card'

/** Fade out the splash from index.html once the data is ready and the intro has played. */
export function useSplash(ready: boolean): void {
  useEffect(() => {
    if (!ready) return
    const el = document.getElementById('splash')
    if (!el) return
    const wait = Math.max(0, SPLASH_MIN_MS - performance.now())
    const t1 = window.setTimeout(() => el.classList.add('splash-done'), wait)
    const t2 = window.setTimeout(() => el.classList.add('splash-out'), wait + 350)
    const t3 = window.setTimeout(() => el.remove(), wait + 350 + SPLASH_FADE_MS)
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); window.clearTimeout(t3) }
  }, [ready])
}

/** Cards and sections below the fold slide up when they scroll into view. Re-runs on every page change. */
export function useScrollReveal(pageKey: string): void {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const obs = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); obs.unobserve(e.target) }
      }
    }, { rootMargin: '0px 0px -60px 0px' })
    // Wait a frame so the new page is in the DOM; panels that load data late are picked up by the retry.
    const scan = () => {
      document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach(el => {
        if (el.dataset.reveal) return
        el.dataset.reveal = '1'
        if (el.getBoundingClientRect().top < window.innerHeight) return // already on screen: page-enter animates it
        el.classList.add('reveal')
        obs.observe(el)
      })
    }
    const raf = requestAnimationFrame(scan)
    const retry = window.setTimeout(scan, 800)
    return () => { cancelAnimationFrame(raf); window.clearTimeout(retry); obs.disconnect() }
  }, [pageKey])
}

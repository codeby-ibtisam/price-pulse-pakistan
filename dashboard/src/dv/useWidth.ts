import { RefObject, useEffect, useRef, useState } from 'react'

/** Track an element's width so SVG charts can draw at real pixel size. */
export function useWidth<T extends HTMLElement>(initial = 800): [RefObject<T>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setWidth(el.clientWidth || initial)
    update()
    const obs = new ResizeObserver(update)
    obs.observe(el)
    return () => obs.disconnect()
  }, [initial])
  return [ref, width]
}

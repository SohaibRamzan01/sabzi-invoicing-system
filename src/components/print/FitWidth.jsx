import { useLayoutEffect, useRef, useState } from 'react'

/** Shows a fixed-width sheet scaled down to the screen. The sheet itself keeps its real size for export. */
export function FitWidth({ width, children }) {
  const outer = useRef(null)
  const inner = useRef(null)
  const [box, setBox] = useState({ scale: 1, height: undefined })

  useLayoutEffect(() => {
    const measure = () => {
      const scale = Math.min(1, outer.current.clientWidth / width)
      const height = inner.current.offsetHeight * scale
      setBox((old) => (old.scale === scale && old.height === height ? old : { scale, height }))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(outer.current)
    observer.observe(inner.current)
    measure()
    return () => observer.disconnect()
  }, [width])

  return (
    <div ref={outer} dir="ltr" className="w-full overflow-hidden" style={{ height: box.height }}>
      <div ref={inner} style={{ width, transform: `scale(${box.scale})`, transformOrigin: 'top left', marginInline: box.scale === 1 ? 'auto' : undefined }}>{children}</div>
    </div>
  )
}

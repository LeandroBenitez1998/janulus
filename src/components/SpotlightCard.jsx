import { useRef } from 'react'

/** React Bits–inspired subtle cursor-tracking warm spotlight card. */
export default function SpotlightCard({
  as: Tag = 'div',
  spotlightColor = 'rgba(20, 91, 122, 0.11)',
  className = '',
  children,
  ...rest
}) {
  const ref = useRef(null)

  const handleMove = (e) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`)
    el.style.setProperty('--my', `${e.clientY - rect.top}px`)
    el.style.setProperty('--spot', spotlightColor)
  }

  return (
    <Tag
      ref={ref}
      className={`spotlight-card ${className}`.trim()}
      onPointerMove={handleMove}
      {...rest}
    >
      {children}
    </Tag>
  )
}

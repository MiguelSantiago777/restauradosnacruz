import { useEffect, useRef } from 'react'

/** Aparece suavemente quando entra na tela. */
export default function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add('visivel'); io.disconnect() }
    }, { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <Tag ref={ref} className={`revelar ${className}`} style={{ '--atraso': `${delay}ms` }} {...rest}>{children}</Tag>
}

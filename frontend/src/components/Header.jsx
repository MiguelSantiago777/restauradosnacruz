import { useEffect, useState } from 'react'
import { urlDo } from '../lib/sites'
import { contatos } from '../content'

const SITES = [
  { id: 'home', rotulo: 'Comunidade' },
  { id: 'store', rotulo: 'Store' },
  { id: 'galeria', rotulo: 'Galeria' },
]

/** Cabeçalho comum aos três sites. `links` = âncoras internas do site atual. */
export default function Header({ atual, links = [], extra = null, claro = false }) {
  const [rolou, setRolou] = useState(false)
  const [aberto, setAberto] = useState(false)

  useEffect(() => {
    const f = () => setRolou(window.scrollY > 24)
    f()
    window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])

  useEffect(() => {
    document.documentElement.style.overflow = aberto ? 'hidden' : ''
    document.body.style.overflow = aberto ? 'hidden' : ''
    if (!aberto) return
    const esc = (e) => e.key === 'Escape' && setAberto(false)
    const largo = () => window.innerWidth > 960 && setAberto(false)
    window.addEventListener('keydown', esc)
    window.addEventListener('resize', largo)
    return () => { window.removeEventListener('keydown', esc); window.removeEventListener('resize', largo) }
  }, [aberto])

  return (
    <header className={`topo ${rolou ? 'topo--solido' : ''} ${aberto ? 'topo--aberto' : ''} ${claro ? 'topo--claro' : ''}`}>
      <div className="topo__inner">
        <a className="topo__logo" href={urlDo('home')} aria-label="Restaurados na Cruz — início">
          <img src="/brand/logo.png" alt="Restaurados na Cruz" />
        </a>

        <nav className={`topo__nav ${aberto ? 'aberto' : ''}`} aria-label="Principal">
          {links.length > 0 && (
            <ul className="topo__ancoras">
              {links.map((l) => (
                <li key={l.href}><a href={l.href} onClick={() => setAberto(false)}>{l.rotulo}</a></li>
              ))}
            </ul>
          )}
          <ul className="topo__sites">
            {SITES.map((s) => (
              <li key={s.id}>
                <a href={urlDo(s.id)} onClick={() => setAberto(false)} aria-current={s.id === atual ? 'page' : undefined}>{s.rotulo}</a>
              </li>
            ))}
            <li>
              <a className="topo__insta" href={contatos.instagram} target="_blank" rel="noreferrer" aria-label="Instagram">
                <IconeInsta />
              </a>
            </li>
          </ul>
        </nav>

        <div className="topo__acoes">
          {extra}
          <button className="topo__menu" aria-label={aberto ? 'Fechar menu' : 'Abrir menu'} aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
            <span /><span />
          </button>
        </div>
      </div>
    </header>
  )
}

export function IconeInsta(props) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" {...props}>
      <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

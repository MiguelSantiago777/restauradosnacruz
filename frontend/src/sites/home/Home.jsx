import { useEffect, useState } from 'react'
import Header, { IconeInsta } from '../../components/Header'
import Footer from '../../components/Footer'
import Reveal from '../../components/Reveal'
import { DOMINIO, urlDo } from '../../lib/sites'
import { contatos, fotoGrupo, fotoMissao, hero, momentos, palavra, participe, quemSomos, santos } from '../../content'
import './home.css'

const ancoras = [
  { href: '#quem-somos', rotulo: 'Quem somos' },
  { href: '#palavra', rotulo: 'Palavra fundante' },
  { href: '#baluartes', rotulo: 'Baluartes' },
]

export default function Home() {
  return (
    <>
      <Header atual="home" links={ancoras} />
      <main>
        <Hero />
        <QuemSomos />
        <Palavra />
        <Baluartes />
        <Momentos />
        <Portais />
        <Participe />
      </main>
      <Footer />
    </>
  )
}

/* ------------------------------------------------------------------ */
function Hero() {
  return (
    <section className="hero">
      <div className="hero__fotos" aria-hidden="true">
        {hero.fotos.map((f, i) => (
          <div key={f} className="hero__foto" style={{ '--i': i }}><img src={f} alt="" /></div>
        ))}
      </div>
      <div className="hero__conteudo container">
        <p className="selo">{hero.selo}</p>
        <h1 className="hero__titulo larga" aria-label={hero.linhas.join(' ')}>
          {hero.linhas.map((l, i) => (
            <span key={i} className="hero__linha" style={{ '--i': i }}><span>{l}</span></span>
          ))}
        </h1>
        <p className="hero__verso">
          {hero.verso} <span>{hero.referencia}</span>
        </p>
      </div>
      <a className="hero__rolar" href="#quem-somos" aria-label="Rolar para baixo"><span /></a>
    </section>
  )
}

/* ------------------------------------------------------------------ */
function QuemSomos() {
  return (
    <section id="quem-somos" className="secao quem">
      <div className="container">
        <Reveal className="quem__cabeca">
          <p className="rotulo rotulo--escuro">{quemSomos.rotulo}</p>
          <h2 className="titulo-secao">{quemSomos.titulo}</h2>
          <p className="quem__complemento">{quemSomos.complemento}</p>
        </Reveal>
        <div className="quem__colunas">
          {quemSomos.paragrafos.map((p, i) => <Reveal as="p" key={i} delay={i * 100}>{p}</Reveal>)}
          <Reveal as="ol" className="pilares" delay={200}>
            {quemSomos.pilares.map((p, i) => (
              <li key={p.titulo}>
                <span className="pilar__num">{String(i + 1).padStart(2, '0')}</span>
                <div><h3>{p.titulo}</h3><p>{p.texto}</p></div>
              </li>
            ))}
          </Reveal>
        </div>
      </div>
      <Reveal className="quem__foto">
        <img src={fotoMissao} alt="Membros da comunidade Restaurados na Cruz reunidos" loading="lazy" />
      </Reveal>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/** Converte [[palavra]] em círculo feito à mão e __trecho__ em sublinhado à mão. */
function TextoMarcado({ texto }) {
  const partes = texto.split(/(\[\[.+?\]\]|__.+?__)/g).filter(Boolean)
  return partes.map((p, i) => {
    if (p.startsWith('[[')) return <span key={i} className="marca marca--circulo">{p.slice(2, -2)}<Circulo /></span>
    if (p.startsWith('__')) return <span key={i} className="marca marca--sublinhado">{p.slice(2, -2)}<Sublinhado /></span>
    return <span key={i}>{p}</span>
  })
}

const Circulo = () => (
  <svg className="rabisco rabisco--circulo" viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true">
    <path d="M38 14 C90 2 178 6 192 34 C204 60 140 76 86 74 C30 72 2 58 8 38 C14 18 60 8 118 10" pathLength="1" />
  </svg>
)
const Sublinhado = () => (
  <svg className="rabisco rabisco--sublinhado" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
    <path d="M2 8 C40 3 70 10 104 6 C138 2 170 9 198 5" pathLength="1" />
  </svg>
)

function Palavra() {
  return (
    <section id="palavra" className="secao palavra">
      <div className="container">
        <Reveal className="divisor"><span>Nossa palavra fundante</span></Reveal>
        <Reveal className="palavra__bloco">
          <p className="palavra__ref" aria-label={palavra.referencia}>
            <span className="palavra__livro">{palavra.livro}</span>
            <span className="palavra__vers">{palavra.versiculos}</span>
          </p>
          <blockquote className="palavra__faixa">
            <p><TextoMarcado texto={palavra.texto} /></p>
          </blockquote>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
function Baluartes() {
  const [aberto, setAberto] = useState(null)
  return (
    <section id="baluartes" className="secao baluartes">
      <div className="container">
        <Reveal className="divisor"><span>Saiba mais sobre os baluartes do nosso carisma</span></Reveal>
        <div className="santos">
          {santos.map((s, i) => (
            <Reveal key={s.nome} delay={i * 120}>
              <button className="santo" style={{ '--cor': s.cor }} onClick={() => setAberto(s)}>
                <span className="santo__img"><img src={s.foto} alt={s.nome} loading="lazy" /></span>
                <span className="santo__nome">{s.nome}</span>
                <span className="santo__mais">{s.titulo}</span>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
      {aberto && <ModalSanto santo={aberto} onFechar={() => setAberto(null)} />}
    </section>
  )
}

function ModalSanto({ santo: s, onFechar }) {
  useEffect(() => {
    const f = (e) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', f)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', f); document.body.style.overflow = '' }
  }, [onFechar])

  return (
    <div className="santo-modal" onClick={onFechar}>
      <article className="santo-modal__caixa" style={{ '--cor': s.cor }} role="dialog" aria-modal="true" aria-label={s.nome} onClick={(e) => e.stopPropagation()}>
        <button className="santo-modal__fechar" onClick={onFechar} aria-label="Fechar">×</button>
        <div className="santo-modal__img"><img src={s.foto} alt={s.nome} /></div>
        <div className="santo-modal__corpo">
          <p className="rotulo rotulo--escuro">{s.datas} · festa em {s.festa}</p>
          <h3 className="larga">{s.nome}</h3>
          <p className="santo-modal__titulo">{s.titulo}</p>
          <p className="santo-modal__texto">{s.texto}</p>
          <p className="santo-modal__frase">{s.frase}</p>
        </div>
      </article>
    </div>
  )
}

/* ------------------------------------------------------------------ */
function Momentos() {
  return (
    <section className="momentos">
      <div className="momentos__faixa">
        {momentos.map((m, i) => (
          <Reveal as="figure" key={m.foto} className="momento" delay={i * 90}>
            <img src={m.foto} alt={m.legenda} loading="lazy" />
            <figcaption>{m.legenda}</figcaption>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function Portais() {
  return (
    <section className="secao portais">
      <div className="container portais__grade">
        <Reveal as="a" className="portal portal--store" href={urlDo('store')}>
          <span className="portal__dominio">store.{DOMINIO}</span>
          <h3 className="larga">Store</h3>
          <p>Camisas e itens da comunidade. Vista a Palavra e ajude a sustentar a missão.</p>
          <span className="portal__ir">Ver produtos →</span>
        </Reveal>
        <Reveal as="a" className="portal portal--galeria" href={urlDo('galeria')} delay={140} style={{ '--fundo': `url(${fotoGrupo})` }}>
          <span className="portal__dominio">galeria.{DOMINIO}</span>
          <h3 className="larga">Galeria</h3>
          <p>Fotos dos nossos eventos. Envie uma selfie e encontre todas as fotos em que você aparece.</p>
          <span className="portal__ir">Encontrar minhas fotos →</span>
        </Reveal>
      </div>
    </section>
  )
}

function Participe() {
  return (
    <section className="secao participe">
      <Reveal className="container participe__inner">
        <img className="participe__marca" src="/brand/marca.png" alt="" aria-hidden="true" />
        <h2 className="titulo-secao">{participe.titulo}</h2>
        <p>{participe.texto}</p>
        <a className="btn btn--claro" href={contatos.whatsapp || contatos.instagram} target="_blank" rel="noreferrer">
          {contatos.whatsapp ? 'Fale com a gente' : <><IconeInsta /> Siga {contatos.instagramUser}</>}
        </a>
      </Reveal>
    </section>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'
import Header from '../../components/Header'
import Footer from '../../components/Footer'
import { api } from '../../lib/api'
import './galeria.css'

export default function Galeria() {
  return (
    <>
      <Header atual="galeria" />
      <main className="galeria">
        <Routes>
          <Route path="/" element={<ListaEventos />} />
          <Route path="/evento/:slug" element={<Evento />} />
          <Route path="*" element={<div className="container vazio" style={{ paddingTop: 200 }}><h3>Página não encontrada</h3><Link to="/">Ver eventos</Link></div>} />
        </Routes>
      </main>
      <Footer />
    </>
  )
}

const dataLonga = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })

/* ------------------------------------------------------------------ */
function ListaEventos() {
  const [eventos, setEventos] = useState(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    document.title = 'Galeria — Restaurados na Cruz'
    api.eventos().then((d) => setEventos(d.eventos)).catch(() => setErro(true))
  }, [])

  return (
    <>
      <section className="pagina-topo grao">
        <img className="pagina-topo__marca" src="/brand/marca.png" alt="" aria-hidden="true" />
        <div className="container">
          <p className="rotulo rotulo--claro">Galeria de eventos</p>
          <h1>Memórias da<br /><em>caminhada</em></h1>
          <p className="sub">Escolha um evento e envie uma selfie: nosso reconhecimento facial encontra todas as fotos em que você aparece.</p>
          <ol className="passos">
            <li><span>1</span>Escolha o evento</li>
            <li><span>2</span>Envie uma selfie</li>
            <li><span>3</span>Baixe suas fotos</li>
          </ol>
        </div>
      </section>

      <section className="container eventos-sec">
        {erro && <div className="vazio"><h3>A galeria está fora do ar agora</h3><p>Tente de novo em alguns minutos.</p></div>}
        {!erro && !eventos && <div className="eventos">{[0, 1, 2].map((i) => <div key={i} className="evento-card evento-card--esqueleto" />)}</div>}
        {eventos?.length === 0 && <div className="vazio"><h3>Nenhum evento publicado ainda</h3><p>As fotos aparecem aqui logo depois de cada encontro.</p></div>}
        {eventos?.length > 0 && (
          <div className="eventos">
            {eventos.map((ev, i) => (
              <Link key={ev.slug} to={`/evento/${ev.slug}`} className={`evento-card ${i === 0 ? 'evento-card--grande' : ''}`}>
                {ev.capa ? <img src={ev.capa} alt="" loading="lazy" /> : <div className="evento-card__sem-capa"><img src="/brand/marca.png" alt="" /></div>}
                <div className="evento-card__info">
                  <p className="evento-card__meta">
                    <span>{dataLonga(ev.data)}</span>
                    {ev.total_fotos != null && <span>{ev.total_fotos} fotos</span>}
                  </p>
                  <h2>{ev.nome}</h2>
                  <span className="evento-card__ver">Ver fotos <b aria-hidden="true">→</b></span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

/* ------------------------------------------------------------------ */
function Evento() {
  const { slug } = useParams()
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState({ estado: 'ocioso' }) // ocioso | buscando | resultado | erro
  const [luz, setLuz] = useState(null) // { lista, indice }
  const resultadoRef = useRef(null)

  useEffect(() => {
    api.evento(slug).then((d) => { setDados(d); document.title = `${d.evento.nome} — Galeria` }).catch((e) => setErro(e.message))
  }, [slug])

  const buscar = async (arquivo) => {
    const preview = URL.createObjectURL(arquivo)
    setBusca({ estado: 'buscando', preview })
    try {
      const r = await api.buscarSelfie(slug, arquivo)
      setBusca({ estado: 'resultado', preview, fotos: r.fotos })
      setTimeout(() => resultadoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    } catch (e) {
      setBusca({ estado: 'erro', preview, mensagem: e.message })
    }
  }

  if (erro) return <div className="container vazio" style={{ paddingTop: 200 }}><h3>Evento não encontrado</h3><Link className="link-ouro" to="/">← Ver todos os eventos</Link></div>
  if (!dados) return <div className="pagina-topo"><div className="container"><div className="esqueleto-titulo" /></div></div>

  const { evento, fotos, busca_facial_disponivel: facialOk } = dados

  return (
    <>
      <section className="pagina-topo pagina-topo--evento grao">
        <div className="container">
          <Link to="/" className="voltar">← Todos os eventos</Link>
          <p className="rotulo rotulo--claro">{dataLonga(evento.data)}</p>
          <h1>{evento.nome}</h1>
          <p className="sub">{fotos.length} fotos neste evento</p>
        </div>
      </section>

      <section className="container">
        <BuscaSelfie busca={busca} onArquivo={buscar} disponivel={facialOk} onLimpar={() => setBusca({ estado: 'ocioso' })} />
      </section>

      {busca.estado === 'resultado' && (
        <section ref={resultadoRef} className="container resultado">
          {busca.fotos.length === 0 ? (
            <div className="resultado__vazio">
              <h3>Não encontramos você neste evento</h3>
              <p>Tente outra selfie, de frente e com boa iluminação, sem óculos escuros ou boné.</p>
            </div>
          ) : (
            <>
              <div className="resultado__cabeca">
                <h2>Encontramos você em <em>{busca.fotos.length} {busca.fotos.length === 1 ? 'foto' : 'fotos'}</em></h2>
              </div>
              <Grade fotos={busca.fotos} destaque onAbrir={(i) => setLuz({ lista: busca.fotos, indice: i })} />
            </>
          )}
        </section>
      )}

      <section className="container todas">
        <h2 className="todas__titulo">Todas as fotos</h2>
        {fotos.length === 0 ? <div className="vazio"><p>As fotos deste evento ainda estão sendo processadas.</p></div> : <Grade fotos={fotos} onAbrir={(i) => setLuz({ lista: fotos, indice: i })} />}
      </section>

      {luz && <Lightbox {...luz} nome={evento.nome} onFechar={() => setLuz(null)} onIr={(indice) => setLuz({ ...luz, indice })} />}
    </>
  )
}

function BuscaSelfie({ busca, onArquivo, disponivel, onLimpar }) {
  const inputRef = useRef(null)
  const [arrastando, setArrastando] = useState(false)

  const escolher = (arquivo) => {
    if (!arquivo || !arquivo.type.startsWith('image/')) return
    onArquivo(arquivo)
  }

  return (
    <div
      className={`busca ${arrastando ? 'busca--arrastando' : ''} busca--${busca.estado}`}
      onDragOver={(e) => { e.preventDefault(); setArrastando(true) }}
      onDragLeave={() => setArrastando(false)}
      onDrop={(e) => { e.preventDefault(); setArrastando(false); escolher(e.dataTransfer.files[0]) }}
    >
      <div className="busca__visual">
        {busca.preview ? (
          <div className="busca__selfie">
            <img src={busca.preview} alt="Sua selfie" />
            {busca.estado === 'buscando' && <span className="busca__scan" aria-hidden="true" />}
          </div>
        ) : (
          <div className="busca__moldura" aria-hidden="true">
            <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.2">
              <path d="M6 18V10a4 4 0 0 1 4-4h8M46 6h8a4 4 0 0 1 4 4v8M58 46v8a4 4 0 0 1-4 4h-8M18 58h-8a4 4 0 0 1-4-4v-8" />
              <circle cx="32" cy="27" r="9" /><path d="M17 49c2.5-7 8-10.5 15-10.5S44.5 42 47 49" />
            </svg>
          </div>
        )}
      </div>

      <div className="busca__texto">
        <h2>Encontre suas fotos</h2>
        {!disponivel ? (
          <p>A busca por rosto está temporariamente indisponível. Enquanto isso, você pode ver todas as fotos abaixo.</p>
        ) : busca.estado === 'buscando' ? (
          <p className="busca__status"><span className="ponto" /> Procurando você nas fotos… pode levar alguns segundos.</p>
        ) : busca.estado === 'erro' ? (
          <p className="erro-caixa">{busca.mensagem}</p>
        ) : (
          <p>Tire ou envie uma selfie de frente, com boa luz. Ela é usada só para a busca e não fica salva.</p>
        )}

        {disponivel && (
          <div className="busca__acoes">
            <button className="btn btn--claro" disabled={busca.estado === 'buscando'} onClick={() => inputRef.current?.click()}>
              {busca.preview ? 'Tentar outra selfie' : 'Enviar selfie'}
            </button>
            {busca.estado === 'resultado' && <button className="btn btn--linha" onClick={onLimpar}>Limpar busca</button>}
          </div>
        )}
        <input ref={inputRef} type="file" accept="image/*" capture="user" hidden onChange={(e) => { escolher(e.target.files[0]); e.target.value = '' }} />
      </div>
    </div>
  )
}

function Grade({ fotos, onAbrir, destaque = false }) {
  return (
    <div className={`fotos ${destaque ? 'fotos--destaque' : ''}`}>
      {fotos.map((f, i) => (
        <button key={f.id} className="foto" onClick={() => onAbrir(i)} aria-label={`Abrir foto ${i + 1}`}>
          <img src={f.thumbnail_url} alt="" loading="lazy" onLoad={(e) => e.currentTarget.classList.add('carregou')} />
        </button>
      ))}
    </div>
  )
}

function Lightbox({ lista, indice, nome, onFechar, onIr }) {
  const foto = lista[indice]
  const ant = useCallback(() => onIr((indice - 1 + lista.length) % lista.length), [indice, lista, onIr])
  const prox = useCallback(() => onIr((indice + 1) % lista.length), [indice, lista, onIr])
  const toque = useRef(null)

  useEffect(() => {
    const f = (e) => { if (e.key === 'Escape') onFechar(); if (e.key === 'ArrowLeft') ant(); if (e.key === 'ArrowRight') prox() }
    window.addEventListener('keydown', f)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', f); document.body.style.overflow = '' }
  }, [ant, prox, onFechar])

  const baixar = async () => {
    try {
      const blob = await fetch(foto.url).then((r) => r.blob())
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `${nome.replace(/\W+/g, '-').toLowerCase()}-${foto.id}.jpg`
      a.click()
      URL.revokeObjectURL(a.href)
    } catch {
      window.open(foto.url, '_blank', 'noopener')
    }
  }

  return (
    <div className="luz" role="dialog" aria-modal="true" aria-label="Foto ampliada"
      onTouchStart={(e) => { toque.current = e.touches[0].clientX }}
      onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (toque.current ?? 0); if (Math.abs(dx) > 50) (dx > 0 ? ant : prox)() }}
    >
      <div className="luz__topo">
        <span>{indice + 1} / {lista.length}</span>
        <div>
          <button className="btn btn--linha luz__baixar" onClick={baixar}>Baixar foto</button>
          <button className="fechar fechar--claro" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
      </div>
      <div className="luz__palco" onClick={onFechar}>
        <img key={foto.id} src={foto.url} alt="" onClick={(e) => e.stopPropagation()} />
      </div>
      {lista.length > 1 && (
        <>
          <button className="luz__nav luz__nav--ant" onClick={ant} aria-label="Anterior">‹</button>
          <button className="luz__nav luz__nav--prox" onClick={prox} aria-label="Próxima">›</button>
        </>
      )}
    </div>
  )
}

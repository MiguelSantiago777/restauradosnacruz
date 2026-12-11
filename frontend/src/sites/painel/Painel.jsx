import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { quandoExpirar, req, sessao } from './painelApi'
import { urlDo } from '../../lib/sites'
import Resumo from './Resumo'
import Pedidos from './Pedidos'
import Produtos from './Produtos'
import { EventoDetalhe, Eventos } from './Eventos'
import { FormacaoDetalhe, FormacoesLista } from './FormacoesPainel'
import Membros from './Membros'
import './painel.css'

/* ------------------------------------------------------------------ avisos */
const AvisoCtx = createContext(() => {})
export const useAviso = () => useContext(AvisoCtx)

function Avisos({ children }) {
  const [lista, setLista] = useState([])
  const avisar = useCallback((texto, tipo = 'ok') => {
    const id = Math.random()
    setLista((l) => [...l, { id, texto, tipo }])
    setTimeout(() => setLista((l) => l.filter((a) => a.id !== id)), 4200)
  }, [])
  return (
    <AvisoCtx.Provider value={avisar}>
      {children}
      <div className="avisos" aria-live="polite">
        {lista.map((a) => <div key={a.id} className={`aviso aviso--${a.tipo}`}>{a.texto}</div>)}
      </div>
    </AvisoCtx.Provider>
  )
}

/* ------------------------------------------------------------------ app */
export default function Painel() {
  const [usuario, setUsuario] = useState(undefined) // undefined = verificando

  useEffect(() => {
    document.title = 'Painel — Restaurados na Cruz'
    document.documentElement.dataset.tema = 'painel'
    quandoExpirar(() => setUsuario(null))
    if (!sessao.token()) return setUsuario(null)
    req('/eu/').then((d) => setUsuario(d.usuario)).catch(() => setUsuario(null))
  }, [])

  if (usuario === undefined) return <div className="p-carregando"><img src="/brand/marca.png" alt="" /></div>

  return (
    <Avisos>
      {usuario ? <Layout usuario={usuario} onSair={() => { sessao.sair(); setUsuario(null) }} /> : <Login onEntrar={setUsuario} />}
    </Avisos>
  )
}

function Login({ onEntrar }) {
  const [form, setForm] = useState({ usuario: '', senha: '' })
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const entrar = async (e) => {
    e.preventDefault()
    setEnviando(true); setErro('')
    try {
      const d = await req('/login/', { metodo: 'POST', json: form })
      sessao.salvar(d.token)
      onEntrar(d.usuario)
    } catch (err) {
      setErro(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="p-login">
      <form className="p-login__caixa" onSubmit={entrar}>
        <img src="/brand/logo.png" alt="Restaurados na Cruz" className="p-login__logo" />
        <h1 className="larga">Painel</h1>
        <p className="p-sub">Área da equipe: store, galeria e formações.</p>
        <label className="p-campo">Usuário
          <input autoFocus required autoComplete="username" value={form.usuario} onChange={(e) => setForm({ ...form, usuario: e.target.value })} />
        </label>
        <label className="p-campo">Senha
          <input required type="password" autoComplete="current-password" value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} />
        </label>
        {erro && <p className="p-erro">{erro}</p>}
        <button className="p-btn p-btn--claro p-btn--bloco" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <a className="p-login__voltar" href={urlDo('home')}>← Voltar ao site</a>
      </form>
    </main>
  )
}

const MENU = [
  { to: '/', rotulo: 'Resumo', icone: 'M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z' },
  { to: '/pedidos', rotulo: 'Pedidos', icone: 'M6 7h12l-1 13H7L6 7Zm3 0V5a3 3 0 0 1 6 0v2' },
  { to: '/produtos', rotulo: 'Produtos', icone: 'M8 4 4 7l2 3 2-1v11h8V9l2 1 2-3-4-3c-.5 1.7-2 3-4 3S8.5 5.7 8 4Z' },
  { to: '/eventos', rotulo: 'Eventos e fotos', icone: 'M4 7h3l2-2h6l2 2h3v12H4V7Zm8 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z' },
  { to: '/formacoes', rotulo: 'Formações', icone: 'M3 8l9-4 9 4-9 4-9-4Zm4 2v5c0 1.5 2.5 3 5 3s5-1.5 5-3v-5M21 8v6' },
  { to: '/membros', rotulo: 'Membros', icone: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3 2.8 3 5.5' },
]

function Layout({ usuario, onSair }) {
  const [menuAberto, setMenuAberto] = useState(false)
  return (
    <div className="p-app">
      <aside className={`p-lateral ${menuAberto ? 'aberto' : ''}`}>
        <div className="p-lateral__topo">
          <img src="/brand/logo.png" alt="Restaurados na Cruz" />
          <span className="p-tag">Painel</span>
        </div>
        <nav className="p-menu" onClick={() => setMenuAberto(false)}>
          {MENU.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === '/'}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d={m.icone} /></svg>
              {m.rotulo}
            </NavLink>
          ))}
        </nav>
        <div className="p-lateral__links">
          <a href={urlDo('home')} target="_blank" rel="noreferrer">Ver site ↗</a>
          <a href={urlDo('store')} target="_blank" rel="noreferrer">Ver store ↗</a>
          <a href={urlDo('galeria')} target="_blank" rel="noreferrer">Ver galeria ↗</a>
          <a href={urlDo('formacoes')} target="_blank" rel="noreferrer">Ver formações ↗</a>
        </div>
        <div className="p-usuario">
          <span className="p-usuario__avatar">{usuario.nome.slice(0, 1).toUpperCase()}</span>
          <div><strong>{usuario.nome}</strong><button onClick={onSair}>Sair</button></div>
        </div>
      </aside>
      <button className="p-menu-btn" onClick={() => setMenuAberto(!menuAberto)} aria-label="Menu" aria-expanded={menuAberto}><span /><span /></button>
      <main className="p-conteudo">
        <Routes>
          <Route path="/" element={<Resumo />} />
          <Route path="/pedidos" element={<Pedidos />} />
          <Route path="/produtos" element={<Produtos />} />
          <Route path="/eventos" element={<Eventos />} />
          <Route path="/eventos/:id" element={<EventoDetalhe />} />
          <Route path="/formacoes" element={<FormacoesLista />} />
          <Route path="/formacoes/:id" element={<FormacaoDetalhe />} />
          <Route path="/membros" element={<Membros />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}

/* ------------------------------------------------------------------ peças comuns */
export function Cabecalho({ titulo, sub, children }) {
  return (
    <header className="p-cabecalho">
      <div>
        <h1 className="larga">{titulo}</h1>
        {sub && <p className="p-sub">{sub}</p>}
      </div>
      {children && <div className="p-cabecalho__acoes">{children}</div>}
    </header>
  )
}

export function Gaveta({ titulo, onFechar, children, rodape }) {
  useEffect(() => {
    const f = (e) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [onFechar])
  return (
    <div className="p-gaveta-fundo" onMouseDown={onFechar}>
      <aside className="p-gaveta" role="dialog" aria-modal="true" aria-label={titulo} onMouseDown={(e) => e.stopPropagation()}>
        <header className="p-gaveta__topo"><h2>{titulo}</h2><button className="p-x" onClick={onFechar} aria-label="Fechar">×</button></header>
        <div className="p-gaveta__corpo">{children}</div>
        {rodape && <footer className="p-gaveta__rodape">{rodape}</footer>}
      </aside>
    </div>
  )
}

export function Confirmar({ texto, detalhe, botao = 'Excluir', onSim, onNao }) {
  const [ocupado, setOcupado] = useState(false)
  return (
    <div className="p-gaveta-fundo p-gaveta-fundo--centro" onMouseDown={onNao}>
      <div className="p-confirmar" role="alertdialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
        <h3>{texto}</h3>
        {detalhe && <p>{detalhe}</p>}
        <div className="p-confirmar__acoes">
          <button className="p-btn" onClick={onNao}>Cancelar</button>
          <button className="p-btn p-btn--perigo" disabled={ocupado} onClick={async () => { setOcupado(true); await onSim(); setOcupado(false) }}>{ocupado ? 'Aguarde…' : botao}</button>
        </div>
      </div>
    </div>
  )
}

export function Carregando() {
  return <div className="p-esqueleto"><span /><span /><span /></div>
}

export function CampoImagem({ rotulo, atual, onArquivo, onRemover }) {
  const [preview, setPreview] = useState(null)
  const src = preview || atual
  return (
    <div className="p-campo">
      {rotulo}
      <label className={`p-imagem ${src ? 'p-imagem--com' : ''}`}>
        {src ? <img src={src} alt="" /> : <span>Clique para escolher uma imagem</span>}
        <input type="file" accept="image/*" hidden onChange={(e) => {
          const f = e.target.files[0]
          if (!f) return
          setPreview(URL.createObjectURL(f)); onArquivo(f)
        }} />
      </label>
      {src && <button type="button" className="p-link" onClick={() => { setPreview(null); onRemover() }}>Remover imagem</button>}
    </div>
  )
}

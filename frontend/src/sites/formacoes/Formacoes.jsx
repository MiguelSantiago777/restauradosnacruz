import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes, useMatch, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { duracao, quandoExpirar, req, sessao, tamanho } from './membrosApi'
import { urlDo } from '../../lib/sites'
import { hero } from '../../content'
import './formacoes.css'

export default function Formacoes() {
  const [usuario, setUsuario] = useState(undefined)
  const linkSenha = useMatch('/redefinir/:uid/:token')
  const navegar = useNavigate()

  useEffect(() => {
    document.title = 'Formações — Restaurados na Cruz'
    quandoExpirar(() => setUsuario(null))
    if (!sessao.token()) return setUsuario(null)
    req('/eu/').then((d) => setUsuario(d.usuario)).catch(() => setUsuario(null))
  }, [])

  const sair = () => { sessao.sair(); setUsuario(null) }

  // link de nova senha gerado pela equipe: vale mesmo com alguém logado neste aparelho
  if (linkSenha) {
    return <Redefinir {...linkSenha.params} onPronto={(u) => { setUsuario(u); navegar('/', { replace: true }) }} />
  }
  if (usuario === undefined) return <div className="f-carregando"><img src="/brand/marca.png" alt="" /></div>
  if (!usuario) return <Login onEntrar={setUsuario} />
  if (usuario.trocar_senha) return <CriarSenha usuario={usuario} onPronto={setUsuario} onSair={sair} />

  return (
    <div className="f-app">
      <Topo usuario={usuario} onSair={sair} />
      <Routes>
        <Route path="/" element={<Catalogo usuario={usuario} />} />
        <Route path="/f/:slug" element={<Curso />} />
        <Route path="/conta" element={<Conta usuario={usuario} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

/* ------------------------------------------------------------------ login */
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
    <MolduraLogin onSubmit={entrar} rotulo="Área de membros" titulo="Formações"
      sub="Entre com o usuário (ou e-mail) e a senha que a equipe da comunidade te enviou.">
        <label className="f-campo">Usuário ou e-mail
          <input autoFocus required autoComplete="username" value={form.usuario} onChange={(e) => setForm({ ...form, usuario: e.target.value })} />
        </label>
        <label className="f-campo">Senha
          <input required type="password" autoComplete="current-password" value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} />
        </label>
        {erro && <p className="f-erro">{erro}</p>}
        <button className="btn btn--claro btn--bloco" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <p className="f-login__ajuda">Esqueceu a senha? Fale com a equipe: eles te mandam um link para criar uma nova.</p>
    </MolduraLogin>
  )
}

function MolduraLogin({ onSubmit, rotulo, titulo, sub, children }) {
  return (
    <main className="f-login">
      <div className="f-login__arte" aria-hidden="true">
        <img src="/fotos/adoracao-ostensorio.jpg" alt="" />
        <blockquote>
          “Já não sou eu que vivo, é Cristo que vive em mim.”
          <cite>{hero.referencia}</cite>
        </blockquote>
      </div>
      <form className="f-login__caixa" onSubmit={onSubmit}>
        <a href={urlDo('home')}><img src="/brand/logo.png" alt="Restaurados na Cruz" className="f-login__logo" /></a>
        <p className="f-rotulo">{rotulo}</p>
        <h1 className="f-larga">{titulo}</h1>
        {sub && <p className="f-sub">{sub}</p>}
        {children}
      </form>
    </main>
  )
}

/** Dois campos de senha nova + validação de igualdade. */
function CamposSenhaNova({ valor, onChange }) {
  return (
    <>
      <label className="f-campo">Nova senha <small>(mínimo 8 caracteres)</small>
        <input autoFocus required type="password" minLength={8} autoComplete="new-password" value={valor.nova} onChange={(e) => onChange({ ...valor, nova: e.target.value })} />
      </label>
      <label className="f-campo">Repita a nova senha
        <input required type="password" minLength={8} autoComplete="new-password" value={valor.repetir} onChange={(e) => onChange({ ...valor, repetir: e.target.value })} />
      </label>
    </>
  )
}

/* Primeiro acesso: quem entrou com a senha provisória cria a própria antes de continuar. */
function CriarSenha({ usuario, onPronto, onSair }) {
  const [form, setForm] = useState({ nova: '', repetir: '' })
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const salvar = async (e) => {
    e.preventDefault()
    if (form.nova !== form.repetir) return setErro('As duas senhas não são iguais.')
    setEnviando(true); setErro('')
    try {
      const d = await req('/senha/', { metodo: 'POST', json: { nova: form.nova } })
      sessao.salvar(d.token)
      onPronto(d.usuario)
    } catch (err) { setErro(err.message) } finally { setEnviando(false) }
  }

  return (
    <MolduraLogin onSubmit={salvar} rotulo={`Paz e bem, ${usuario.primeiro_nome}`} titulo="Crie sua senha"
      sub="Este é o seu primeiro acesso. Troque a senha provisória por uma só sua: é ela que você vai usar daqui pra frente.">
      <CamposSenhaNova valor={form} onChange={setForm} />
      {erro && <p className="f-erro">{erro}</p>}
      <button className="btn btn--claro btn--bloco" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar e entrar'}</button>
      <button type="button" className="f-login__ajuda f-link" onClick={onSair}>Não é você? Sair</button>
    </MolduraLogin>
  )
}

/* Link de nova senha (painel → Membros → Link de nova senha). */
function Redefinir({ uid, token, onPronto }) {
  const [estado, setEstado] = useState({ carregando: true })
  const [form, setForm] = useState({ nova: '', repetir: '' })
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    document.title = 'Nova senha — Restaurados na Cruz'
    req('/redefinir/', { metodo: 'POST', json: { uid, token } })
      .then((d) => setEstado(d))
      .catch((e) => setEstado({ invalido: e.message }))
  }, [uid, token])

  const salvar = async (e) => {
    e.preventDefault()
    if (form.nova !== form.repetir) return setErro('As duas senhas não são iguais.')
    setEnviando(true); setErro('')
    try {
      const d = await req('/redefinir/', { metodo: 'POST', json: { uid, token, senha: form.nova } })
      sessao.salvar(d.token)
      onPronto(d.usuario)
    } catch (err) { setErro(err.message) } finally { setEnviando(false) }
  }

  if (estado.carregando) return <div className="f-carregando"><img src="/brand/marca.png" alt="" /></div>
  if (estado.invalido) {
    return (
      <MolduraLogin onSubmit={(e) => e.preventDefault()} rotulo="Nova senha" titulo="Link expirado" sub={estado.invalido}>
        <p className="f-login__ajuda">O link vale por 3 dias e só pode ser usado uma vez.</p>
        <a className="btn btn--claro btn--bloco" href={urlDo('formacoes')}>Ir para o login</a>
      </MolduraLogin>
    )
  }
  return (
    <MolduraLogin onSubmit={salvar} rotulo={`Paz e bem, ${estado.nome}`} titulo="Nova senha"
      sub={`Crie uma nova senha para o usuário ${estado.usuario}. Depois de salvar você já entra direto.`}>
      <CamposSenhaNova valor={form} onChange={setForm} />
      {erro && <p className="f-erro">{erro}</p>}
      <button className="btn btn--claro btn--bloco" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar e entrar'}</button>
    </MolduraLogin>
  )
}

/* ------------------------------------------------------------------ topo */
function Topo({ usuario, onSair }) {
  const [aberto, setAberto] = useState(false)
  return (
    <header className="f-topo">
      <div className="f-topo__inner">
        <Link to="/" className="f-topo__marca">
          <img src="/brand/logo.png" alt="Restaurados na Cruz" />
          <span>Formações</span>
        </Link>
        <div className="f-topo__usuario">
          <button className="f-avatar" onClick={() => setAberto(!aberto)} aria-expanded={aberto} aria-label="Minha conta">
            {usuario.primeiro_nome.slice(0, 1).toUpperCase()}
          </button>
          {aberto && (
            <div className="f-menu" onMouseLeave={() => setAberto(false)}>
              <strong>{usuario.nome}</strong>
              <small>{usuario.email || usuario.usuario}</small>
              <Link to="/conta" onClick={() => setAberto(false)}>Trocar senha</Link>
              {usuario.equipe && <a href={urlDo('painel', '/formacoes')}>Gerenciar no painel ↗</a>}
              <a href={urlDo('home')}>Site da comunidade ↗</a>
              <button onClick={onSair}>Sair</button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

/* ------------------------------------------------------------------ catálogo */
function Catalogo({ usuario }) {
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  useEffect(() => { req('/').then((d) => setLista(d.formacoes)).catch((e) => setErro(e.message)) }, [])

  const continuar = lista?.find((f) => f.concluidas > 0 && f.concluidas < f.total_aulas)

  return (
    <main className="f-pagina">
      <section className="f-boasvindas">
        <p className="f-rotulo">Paz e bem, {usuario.primeiro_nome}</p>
        <h1 className="f-larga">Nossas <em>formações</em></h1>
        <p className="f-sub">Conteúdos da comunidade para crescer na fé, na vida de oração e no carisma da Restauração pela Cruz.</p>
        {continuar && (
          <Link className="f-continuar" to={`/f/${continuar.slug}`}>
            <span>Continuar de onde parou</span>
            <strong>{continuar.titulo}</strong>
            <Progresso feitas={continuar.concluidas} total={continuar.total_aulas} />
          </Link>
        )}
      </section>

      {erro && <p className="f-erro">{erro}</p>}
      {!lista && !erro && <div className="f-grade">{[0, 1, 2].map((i) => <div key={i} className="f-card f-card--esqueleto" />)}</div>}
      {lista?.length === 0 && (
        <div className="f-vazio">
          <img src="/brand/marca.png" alt="" />
          <p>Ainda não há formações publicadas. Assim que a equipe liberar, elas aparecem aqui.</p>
        </div>
      )}
      {lista?.length > 0 && (
        <div className="f-grade">
          {lista.map((f) => (
            <Link key={f.id} to={`/f/${f.slug}`} className="f-card">
              <div className="f-card__capa">
                {f.capa ? <img src={f.capa} alt="" loading="lazy" /> : <div className="f-card__sem-capa"><img src="/brand/marca.png" alt="" /></div>}
                {f.rascunho && <span className="f-selo">Rascunho · só a equipe vê</span>}
              </div>
              <div className="f-card__corpo">
                <h2>{f.titulo}</h2>
                {f.subtitulo && <p>{f.subtitulo}</p>}
                <ul className="f-meta">
                  <li>{f.total_aulas} {f.total_aulas === 1 ? 'aula' : 'aulas'}</li>
                  {f.duracao_min > 0 && <li>{duracao(f.duracao_min)}</li>}
                  {f.materiais > 0 && <li>{f.materiais} {f.materiais === 1 ? 'material' : 'materiais'}</li>}
                </ul>
                <Progresso feitas={f.concluidas} total={f.total_aulas} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  )
}

function Progresso({ feitas, total }) {
  const pct = total ? Math.round((feitas / total) * 100) : 0
  return (
    <div className="f-progresso" aria-label={`${pct}% concluído`}>
      <div className="f-progresso__barra"><span style={{ width: `${pct}%` }} /></div>
      <small>{pct === 100 ? 'Concluída ✓' : `${pct}%`}</small>
    </div>
  )
}

/* ------------------------------------------------------------------ curso */
function Curso() {
  const { slug } = useParams()
  const [params, setParams] = useSearchParams()
  const navegar = useNavigate()
  const [curso, setCurso] = useState(null)
  const [erro, setErro] = useState('')
  const [listaAberta, setListaAberta] = useState(false)

  useEffect(() => {
    req(`/f/${slug}/`).then((d) => setCurso(d.formacao)).catch((e) => setErro(e.message))
  }, [slug])

  const aulas = curso?.aulas || []
  const idAtual = Number(params.get('aula'))
  const indice = Math.max(0, aulas.findIndex((a) => a.id === idAtual))
  const aula = aulas[indice]

  // primeira aula não concluída ao abrir
  useEffect(() => {
    if (curso && !params.get('aula') && aulas.length) {
      const proxima = aulas.find((a) => !a.concluida) || aulas[0]
      setParams({ aula: proxima.id }, { replace: true })
    }
  }, [curso]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setListaAberta(false) }, [idAtual])

  const secoes = useMemo(() => {
    const grupos = []
    aulas.forEach((a, i) => {
      const nome = a.secao || ''
      const g = grupos[grupos.length - 1]
      if (g && g.nome === nome) g.aulas.push({ ...a, n: i + 1 })
      else grupos.push({ nome, aulas: [{ ...a, n: i + 1 }] })
    })
    return grupos
  }, [aulas])

  if (erro) return <main className="f-pagina"><p className="f-erro">{erro}</p><Link to="/">← Voltar</Link></main>
  if (!curso) return <main className="f-pagina"><div className="f-player f-card--esqueleto" /></main>

  const feitas = aulas.filter((a) => a.concluida).length
  const irPara = (a) => a && setParams({ aula: a.id })

  const alternar = async () => {
    const { concluida } = await req(`/aulas/${aula.id}/concluir/`, { metodo: 'POST' })
    setCurso((c) => ({ ...c, aulas: c.aulas.map((x) => (x.id === aula.id ? { ...x, concluida } : x)) }))
    if (concluida && aulas[indice + 1]) setTimeout(() => irPara(aulas[indice + 1]), 500)
  }

  return (
    <main className="f-curso">
      <div className="f-curso__principal">
        <button className="f-voltar" onClick={() => navegar('/')}>← Todas as formações</button>
        <p className="f-rotulo">{curso.titulo}{curso.rascunho && ' · rascunho'}</p>

        {aulas.length === 0 ? (
          <div className="f-vazio"><p>Esta formação ainda não tem aulas.</p></div>
        ) : (
          <>
            <Player aula={aula} />
            <div className="f-aula">
              <div className="f-aula__cabeca">
                <div>
                  {aula.secao && <span className="f-aula__secao">{aula.secao}</span>}
                  <h1>{aula.titulo}</h1>
                  <span className="f-aula__n">Aula {indice + 1} de {aulas.length}{aula.duracao_min ? ` · ${duracao(aula.duracao_min)}` : ''}</span>
                </div>
                <button className={`f-concluir ${aula.concluida ? 'feito' : ''}`} onClick={alternar}>
                  <span aria-hidden="true">{aula.concluida ? '✓' : '○'}</span>
                  {aula.concluida ? 'Concluída' : 'Marcar como concluída'}
                </button>
              </div>
              {aula.descricao && <div className="f-texto">{aula.descricao}</div>}
              {aula.materiais.length > 0 && <Materiais titulo="Materiais desta aula" lista={aula.materiais} />}
              <nav className="f-navaulas">
                <button className="btn btn--linha" disabled={indice === 0} onClick={() => irPara(aulas[indice - 1])}>← Anterior</button>
                <button className="btn btn--claro" disabled={indice === aulas.length - 1} onClick={() => irPara(aulas[indice + 1])}>Próxima aula →</button>
              </nav>
            </div>
          </>
        )}

        {(curso.descricao || curso.materiais.length > 0) && (
          <section className="f-sobre">
            {curso.descricao && <><h2>Sobre esta formação</h2><div className="f-texto">{curso.descricao}</div></>}
            {curso.materiais.length > 0 && <Materiais titulo="Materiais da formação" lista={curso.materiais} />}
          </section>
        )}
      </div>

      <aside className={`f-trilha ${listaAberta ? 'aberta' : ''}`}>
        <button className="f-trilha__alternar" onClick={() => setListaAberta(!listaAberta)} aria-expanded={listaAberta}>
          <span>Aulas · {feitas}/{aulas.length} concluídas</span><b aria-hidden="true">{listaAberta ? '−' : '+'}</b>
        </button>
        <div className="f-trilha__corpo">
          <h2 className="f-trilha__titulo">{curso.titulo}</h2>
          <Progresso feitas={feitas} total={aulas.length} />
          {secoes.map((s, i) => (
            <div key={i} className="f-secao">
              {s.nome && <h3>{s.nome}</h3>}
              <ol>
                {s.aulas.map((a) => (
                  <li key={a.id}>
                    <button className={`${a.id === aula?.id ? 'atual' : ''} ${a.concluida ? 'feita' : ''}`} onClick={() => irPara(a)}>
                      <span className="f-trilha__check" aria-hidden="true">{a.concluida ? '✓' : a.n}</span>
                      <span className="f-trilha__nome">{a.titulo}{a.rascunho && <em> (oculta)</em>}</span>
                      {a.duracao_min && <small>{duracao(a.duracao_min)}</small>}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </aside>
    </main>
  )
}

function Player({ aula }) {
  if (!aula.video_tipo) {
    return <div className="f-player f-player--vazio"><img src="/brand/marca.png" alt="" /><p>Esta aula não tem vídeo: o conteúdo está no texto e nos materiais abaixo.</p></div>
  }
  if (aula.video_tipo === 'arquivo') {
    return (
      <div className="f-player">
        <video key={aula.id} src={aula.video_src} controls playsInline preload="metadata" controlsList="nodownload" onContextMenu={(e) => e.preventDefault()} />
      </div>
    )
  }
  if (aula.video_tipo === 'link') {
    return (
      <div className="f-player f-player--vazio">
        <p>O vídeo desta aula está em outro site.</p>
        <a className="btn btn--claro" href={aula.video_src} target="_blank" rel="noreferrer">Abrir vídeo ↗</a>
      </div>
    )
  }
  return (
    <div className="f-player">
      <iframe key={aula.id} src={aula.video_src} title={aula.titulo} allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
    </div>
  )
}

function Materiais({ titulo, lista }) {
  const icone = (nome) => (nome.split('.').pop() || '').slice(0, 4).toUpperCase()
  return (
    <div className="f-materiais">
      <h3>{titulo}</h3>
      <ul>
        {lista.map((m) => (
          <li key={m.id}>
            <a href={m.url} target="_blank" rel="noreferrer">
              <span className="f-materiais__ext">{icone(m.nome)}</span>
              <span className="f-materiais__nome"><strong>{m.titulo}</strong><small>{m.nome} · {tamanho(m.tamanho)}</small></span>
              <span aria-hidden="true">↓</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ------------------------------------------------------------------ conta */
function Conta({ usuario }) {
  const [form, setForm] = useState({ atual: '', nova: '', repetir: '' })
  const [msg, setMsg] = useState(null)
  const [enviando, setEnviando] = useState(false)

  const salvar = async (e) => {
    e.preventDefault()
    if (form.nova !== form.repetir) return setMsg({ erro: 'As duas senhas novas não são iguais.' })
    setEnviando(true); setMsg(null)
    try {
      const d = await req('/senha/', { metodo: 'POST', json: { atual: form.atual, nova: form.nova } })
      sessao.salvar(d.token)
      setForm({ atual: '', nova: '', repetir: '' })
      setMsg({ ok: 'Senha trocada! Use a nova no próximo acesso.' })
    } catch (err) {
      setMsg({ erro: err.message })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="f-pagina f-pagina--estreita">
      <Link to="/" className="f-voltar">← Todas as formações</Link>
      <p className="f-rotulo">Minha conta</p>
      <h1 className="f-larga f-larga--menor">Trocar senha</h1>
      <p className="f-sub">Conectado como <strong>{usuario.usuario}</strong>{usuario.email && ` (${usuario.email})`}.</p>
      <form className="f-form" onSubmit={salvar}>
        <label className="f-campo">Senha atual<input type="password" required autoComplete="current-password" value={form.atual} onChange={(e) => setForm({ ...form, atual: e.target.value })} /></label>
        <label className="f-campo">Nova senha<input type="password" required minLength={8} autoComplete="new-password" value={form.nova} onChange={(e) => setForm({ ...form, nova: e.target.value })} /></label>
        <label className="f-campo">Repita a nova senha<input type="password" required minLength={8} autoComplete="new-password" value={form.repetir} onChange={(e) => setForm({ ...form, repetir: e.target.value })} /></label>
        {msg?.erro && <p className="f-erro">{msg.erro}</p>}
        {msg?.ok && <p className="f-ok">{msg.ok}</p>}
        <button className="btn btn--claro" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar nova senha'}</button>
      </form>
    </main>
  )
}

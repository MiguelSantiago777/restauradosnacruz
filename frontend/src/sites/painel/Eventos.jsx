import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { dataCurta, paraForm, req } from './painelApi'
import { CampoImagem, Cabecalho, Carregando, Confirmar, Gaveta, useAviso } from './Painel'
import { urlDo } from '../../lib/sites'

/* ------------------------------------------------------------------ lista */
export function Eventos() {
  const [dados, setDados] = useState(null)
  const [criando, setCriando] = useState(false)
  const avisar = useAviso()
  const navegar = useNavigate()

  useEffect(() => { req('/eventos/').then(setDados).catch((e) => avisar(e.message, 'erro')) }, [avisar])

  return (
    <>
      <Cabecalho titulo="Eventos e fotos" sub="Cada evento vira um álbum na galeria. As fotos são indexadas para a busca por selfie assim que sobem.">
        <button className="p-btn p-btn--claro" onClick={() => setCriando(true)}>+ Novo evento</button>
      </Cabecalho>
      {!dados ? <Carregando /> : dados.eventos.length === 0 ? (
        <div className="p-vazio p-vazio--grande">
          <p>Nenhum evento ainda.</p>
          <button className="p-btn p-btn--claro" onClick={() => setCriando(true)}>Criar o primeiro evento</button>
        </div>
      ) : (
        <div className="p-eventos">
          {dados.eventos.map((ev) => (
            <Link key={ev.id} to={`/eventos/${ev.id}`} className="p-evento">
              <div className="p-evento__capa">
                {ev.capa ? <img src={ev.capa} alt="" loading="lazy" /> : <img className="p-evento__marca" src="/brand/marca.png" alt="" />}
                {ev.fotos_erro > 0 && <span className="p-selo p-selo--alerta">{ev.fotos_erro} com erro</span>}
              </div>
              <div className="p-evento__info">
                <span className="p-mudo">{dataCurta(ev.data)}</span>
                <h3>{ev.nome}</h3>
                <p className="p-mudo">{ev.total_fotos} fotos · {ev.rostos} rostos</p>
              </div>
            </Link>
          ))}
        </div>
      )}
      {criando && (
        <FormEvento
          onFechar={() => setCriando(false)}
          onSalvo={(ev) => { avisar(`Evento “${ev.nome}” criado. Agora suba as fotos.`); navegar(`/eventos/${ev.id}`) }}
        />
      )}
    </>
  )
}

function FormEvento({ inicial, onFechar, onSalvo }) {
  const novo = !inicial
  const [f, setF] = useState({ nome: inicial?.nome || '', data: inicial?.data || new Date().toISOString().slice(0, 10) })
  const [logo, setLogo] = useState(null)
  const [remover, setRemover] = useState(false)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  const salvar = async (e) => {
    e.preventDefault()
    setSalvando(true); setErro('')
    try {
      const d = await req(novo ? '/eventos/' : `/eventos/${inicial.id}/`, { metodo: 'POST', form: paraForm({ ...f, logo, remover_logo: remover }) })
      onSalvo(d.evento)
    } catch (err) { setErro(err.message) } finally { setSalvando(false) }
  }

  return (
    <Gaveta titulo={novo ? 'Novo evento' : 'Editar evento'} onFechar={onFechar} rodape={<>
      <button className="p-btn" type="button" onClick={onFechar}>Cancelar</button>
      <button className="p-btn p-btn--claro" form="form-evento" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
    </>}>
      <form id="form-evento" className="p-form" onSubmit={salvar}>
        <label className="p-campo">Nome do evento<input required autoFocus maxLength={255} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} placeholder="Ex.: Retiro Restaurados 2026" /></label>
        <label className="p-campo">Data<input required type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></label>
        <CampoImagem rotulo="Arte do evento (opcional)" atual={remover ? null : inicial?.logo} onArquivo={(a) => { setLogo(a); setRemover(false) }} onRemover={() => { setLogo(null); setRemover(true) }} />
        {erro && <p className="p-erro">{erro}</p>}
      </form>
    </Gaveta>
  )
}

/* ------------------------------------------------------------------ detalhe + upload */
const ROTULO_STATUS = { CONCLUIDO: 'Indexada', ERRO: 'Erro', PENDENTE: 'Pendente', PROCESSANDO: 'Processando' }

export function EventoDetalhe() {
  const { id } = useParams()
  const [ev, setEv] = useState(null)
  const [fotos, setFotos] = useState(null)
  const [facialOk, setFacialOk] = useState(true)
  const [fila, setFila] = useState([]) // { chave, nome, preview, estado: 'aguardando'|'enviando'|'ok'|'erro', msg }
  const [editando, setEditando] = useState(false)
  const [apagando, setApagando] = useState(null) // 'evento' | foto
  const [arrastando, setArrastando] = useState(false)
  const [selecao, setSelecao] = useState(new Set())
  const inputRef = useRef(null)
  const processando = useRef(false)
  const avisar = useAviso()
  const navegar = useNavigate()

  useEffect(() => {
    req(`/eventos/${id}/`).then((d) => setEv(d.evento)).catch((e) => { avisar(e.message, 'erro'); navegar('/eventos') })
    req(`/eventos/${id}/fotos/`).then((d) => setFotos(d.fotos))
    req('/eventos/').then((d) => setFacialOk(d.busca_facial_disponivel)).catch(() => {})
  }, [id, avisar, navegar])

  // Envia uma foto por vez: o servidor indexa cada uma e devolve quantos rostos achou.
  useEffect(() => {
    if (processando.current) return
    const prox = fila.find((i) => i.estado === 'aguardando')
    if (!prox) return
    processando.current = true
    setFila((f) => f.map((i) => (i.chave === prox.chave ? { ...i, estado: 'enviando' } : i)))
    req(`/eventos/${id}/fotos/`, { metodo: 'POST', form: paraForm({ imagem: prox.arquivo }) })
      .then((d) => {
        setFotos((l) => [d.foto, ...(l || [])])
        setFila((f) => f.map((i) => (i.chave === prox.chave ? { ...i, estado: d.foto.status === 'ERRO' ? 'erro' : 'ok', msg: d.foto.status === 'ERRO' ? 'Subiu, mas não indexou' : `${d.foto.rostos} rosto(s)` } : i)))
      })
      .catch((e) => setFila((f) => f.map((i) => (i.chave === prox.chave ? { ...i, estado: 'erro', msg: e.message } : i))))
      .finally(() => { processando.current = false; setFila((f) => [...f]) })
  }, [fila, id])

  const adicionar = (arquivos) => {
    const imgs = [...arquivos].filter((a) => a.type.startsWith('image/'))
    if (!imgs.length) return avisar('Escolha arquivos de imagem (JPG, PNG ou WEBP).', 'erro')
    setFila((f) => [...f, ...imgs.map((a) => ({ chave: `${a.name}-${a.size}-${Math.random()}`, nome: a.name, arquivo: a, preview: URL.createObjectURL(a), estado: 'aguardando' }))])
  }

  const total = fila.length
  const feitos = fila.filter((i) => i.estado === 'ok' || i.estado === 'erro').length
  const enviando = feitos < total
  const comErro = fila.filter((i) => i.estado === 'erro').length

  const apagarFotos = async (lista) => {
    let ok = 0
    for (const f of lista) {
      try { await req(`/fotos/${f.id}/`, { metodo: 'DELETE' }); ok++ } catch { /* segue */ }
    }
    const ids = new Set(lista.map((f) => f.id))
    setFotos((l) => l.filter((f) => !ids.has(f.id)))
    setSelecao(new Set())
    avisar(`${ok} foto(s) excluída(s).`)
  }

  const reprocessar = async (lista) => {
    avisar(`Reprocessando ${lista.length} foto(s)…`, 'info')
    for (const f of lista) {
      try {
        const d = await req(`/fotos/${f.id}/reindexar/`, { metodo: 'POST' })
        setFotos((l) => l.map((x) => (x.id === f.id ? d.foto : x)))
      } catch (e) { avisar(e.message, 'erro'); break }
    }
  }

  const apagarEvento = async () => {
    try {
      await req(`/eventos/${id}/`, { metodo: 'DELETE' })
      avisar(`Evento “${ev.nome}” excluído.`)
      navegar('/eventos')
    } catch (e) { avisar(e.message, 'erro') }
  }

  if (!ev) return <Carregando />
  const fotosErro = (fotos || []).filter((f) => f.status === 'ERRO')
  const selecionadas = (fotos || []).filter((f) => selecao.has(f.id))

  return (
    <>
      <Link to="/eventos" className="p-voltar">← Eventos</Link>
      <Cabecalho titulo={ev.nome} sub={`${dataCurta(ev.data)} · ${fotos?.length ?? '…'} fotos`}>
        <a className="p-btn" href={urlDo('galeria', `/evento/${ev.slug}`)} target="_blank" rel="noreferrer">Ver na galeria ↗</a>
        <button className="p-btn" onClick={() => setEditando(true)}>Editar</button>
        <button className="p-btn p-btn--fantasma" onClick={() => setApagando('evento')}>Excluir</button>
      </Cabecalho>

      {!facialOk && <p className="p-alerta">O reconhecimento facial não está instalado neste servidor: as fotos sobem, mas ficam como “Erro” e não aparecem na galeria até serem reprocessadas com o DeepFace ativo.</p>}

      <section
        className={`p-upload ${arrastando ? 'p-upload--arrastando' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setArrastando(true) }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => { e.preventDefault(); setArrastando(false); adicionar(e.dataTransfer.files) }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M12 16V4m0 0L7 9m5-5 5 5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></svg>
        <div>
          <h3>Arraste as fotos do evento aqui</h3>
          <p className="p-mudo">Ou escolha no computador. Pode mandar várias de uma vez; elas sobem em fila e já são indexadas.</p>
        </div>
        <button className="p-btn p-btn--claro" onClick={() => inputRef.current?.click()}>Escolher fotos</button>
        <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(e) => { adicionar(e.target.files); e.target.value = '' }} />
      </section>

      {total > 0 && (
        <section className="p-fila">
          <header>
            <strong>{enviando ? `Enviando ${feitos + 1} de ${total}…` : `${total} foto(s) processada(s)${comErro ? ` · ${comErro} com erro` : ''}`}</strong>
            {!enviando && <button className="p-link" onClick={() => setFila([])}>Limpar lista</button>}
          </header>
          <div className="p-progresso"><span style={{ width: `${(feitos / total) * 100}%` }} /></div>
          <ul>
            {fila.slice(-12).reverse().map((i) => (
              <li key={i.chave} className={`p-fila__item p-fila__item--${i.estado}`}>
                <img src={i.preview} alt="" />
                <span className="p-fila__nome">{i.nome}</span>
                <span className="p-fila__estado">{i.estado === 'aguardando' ? 'Na fila' : i.estado === 'enviando' ? 'Indexando rostos…' : i.msg}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="p-bloco">
        <header className="p-bloco__topo">
          <h2>Fotos do evento</h2>
          <div className="p-bloco__acoes">
            {fotosErro.length > 0 && <button className="p-btn p-btn--peq" onClick={() => reprocessar(fotosErro)}>Reprocessar {fotosErro.length} com erro</button>}
            {selecao.size > 0 && (
              <>
                <span className="p-mudo">{selecao.size} selecionada(s)</span>
                <button className="p-btn p-btn--peq" onClick={() => setSelecao(new Set())}>Limpar seleção</button>
                <button className="p-btn p-btn--peq p-btn--perigo" onClick={() => setApagando(selecionadas)}>Excluir</button>
              </>
            )}
          </div>
        </header>
        {!fotos ? <Carregando /> : fotos.length === 0 ? <p className="p-vazio">Nenhuma foto ainda. Suba as primeiras acima.</p> : (
          <div className="p-fotos">
            {fotos.map((f) => {
              const marcada = selecao.has(f.id)
              return (
                <div key={f.id} className={`p-foto ${marcada ? 'p-foto--marcada' : ''}`}>
                  <button className="p-foto__img" onClick={() => setSelecao((s) => { const n = new Set(s); n.has(f.id) ? n.delete(f.id) : n.add(f.id); return n })} aria-pressed={marcada} aria-label={`Selecionar foto ${f.id}`}>
                    <img src={f.thumbnail_url} alt="" loading="lazy" />
                    <span className="p-foto__check" aria-hidden="true">✓</span>
                  </button>
                  <div className="p-foto__info">
                    <span className={`p-status p-status--${f.status.toLowerCase()}`}>{ROTULO_STATUS[f.status]}</span>
                    {f.status === 'CONCLUIDO' && <span className="p-mudo">{f.rostos} rosto(s)</span>}
                    {f.status === 'ERRO' && <button className="p-link" onClick={() => reprocessar([f])}>Reprocessar</button>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {editando && <FormEvento inicial={ev} onFechar={() => setEditando(false)} onSalvo={(e) => { setEv(e); setEditando(false); avisar('Evento atualizado.') }} />}
      {apagando === 'evento' && (
        <Confirmar texto={`Excluir o evento “${ev.nome}”?`} detalhe={`Todas as ${fotos?.length || 0} fotos e os rostos indexados serão apagados. Isso não pode ser desfeito.`} onSim={apagarEvento} onNao={() => setApagando(null)} />
      )}
      {Array.isArray(apagando) && (
        <Confirmar texto={`Excluir ${apagando.length} foto(s)?`} detalhe="Elas saem da galeria e da busca por selfie. Isso não pode ser desfeito." onSim={async () => { await apagarFotos(apagando); setApagando(null) }} onNao={() => setApagando(null)} />
      )}
    </>
  )
}

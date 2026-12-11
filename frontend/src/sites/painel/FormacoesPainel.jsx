import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { enviar, paraForm, req, tamanho } from './painelApi'
import { CampoImagem, Cabecalho, Carregando, Confirmar, Gaveta, useAviso } from './Painel'
import { Chave } from './Produtos'
import { urlDo } from '../../lib/sites'

/* ------------------------------------------------------------------ lista */
export function FormacoesLista() {
  const [lista, setLista] = useState(null)
  const [criando, setCriando] = useState(false)
  const avisar = useAviso()
  const navegar = useNavigate()

  const carregar = () => req('/formacoes/').then((d) => setLista(d.formacoes)).catch((e) => avisar(e.message, 'erro'))
  useEffect(() => { carregar() }, []) // eslint-disable-line

  return (
    <>
      <Cabecalho titulo="Formações" sub="Conteúdos da área de membros (formacoes.restauradosnacruz.com): aulas em vídeo, textos e materiais.">
        <a className="p-btn" href={urlDo('formacoes')} target="_blank" rel="noreferrer">Ver como membro ↗</a>
        <button className="p-btn p-btn--claro" onClick={() => setCriando(true)}>+ Nova formação</button>
      </Cabecalho>
      {!lista ? <Carregando /> : lista.length === 0 ? (
        <div className="p-vazio p-vazio--grande">
          <p>Nenhuma formação ainda.</p>
          <button className="p-btn p-btn--claro" onClick={() => setCriando(true)}>Criar a primeira</button>
        </div>
      ) : (
        <div className="p-eventos">
          {lista.map((f) => (
            <Link key={f.id} to={`/formacoes/${f.id}`} className="p-evento">
              <div className="p-evento__capa">
                {f.capa ? <img src={f.capa} alt="" /> : <img className="p-evento__marca" src="/brand/marca.png" alt="" />}
                <span className={`p-selo ${f.publicada ? 'p-selo--ouro' : ''}`}>{f.publicada ? 'Publicada' : 'Rascunho'}</span>
              </div>
              <div className="p-evento__info">
                <h3>{f.titulo}</h3>
                <span className="p-mudo">{f.total_aulas} aula(s) · {f.total_materiais} material(is)</span>
              </div>
            </Link>
          ))}
        </div>
      )}
      {criando && <GavetaFormacao onFechar={() => setCriando(false)} onSalvo={(f) => { setCriando(false); navegar(`/formacoes/${f.id}`) }} />}
    </>
  )
}

function GavetaFormacao({ inicial, onFechar, onSalvo }) {
  const [f, setF] = useState({
    titulo: inicial?.titulo || '', subtitulo: inicial?.subtitulo || '', descricao: inicial?.descricao || '',
    publicada: inicial?.publicada ?? false, ordem: inicial?.ordem ?? 0,
  })
  const [capa, setCapa] = useState(null)
  const [remover, setRemover] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const avisar = useAviso()

  const salvar = async (e) => {
    e.preventDefault()
    setSalvando(true); setErro('')
    try {
      const d = await req(inicial ? `/formacoes/${inicial.id}/` : '/formacoes/', { metodo: 'POST', form: paraForm({ ...f, capa, remover_capa: remover }) })
      avisar(inicial ? 'Formação atualizada.' : 'Formação criada. Agora adicione as aulas.')
      onSalvo(d.formacao)
    } catch (err) { setErro(err.message) } finally { setSalvando(false) }
  }

  return (
    <Gaveta titulo={inicial ? 'Editar formação' : 'Nova formação'} onFechar={onFechar} rodape={<>
      <button className="p-btn" type="button" onClick={onFechar}>Cancelar</button>
      <button className="p-btn p-btn--claro" form="form-formacao" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
    </>}>
      <form id="form-formacao" className="p-form" onSubmit={salvar}>
        <label className="p-campo">Título<input required autoFocus maxLength={200} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder="Ex.: Escola da Cruz — Módulo Básico" /></label>
        <label className="p-campo">Subtítulo <small>(aparece no card)</small><input maxLength={255} value={f.subtitulo} onChange={(e) => setF({ ...f, subtitulo: e.target.value })} placeholder="Uma frase sobre a formação" /></label>
        <label className="p-campo">Descrição<textarea rows={5} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="Para quem é, o que vão aprender, como aproveitar…" /></label>
        <CampoImagem rotulo="Capa (16:9, opcional)" atual={remover ? null : inicial?.capa} onArquivo={(a) => { setCapa(a); setRemover(false) }} onRemover={() => { setCapa(null); setRemover(true) }} />
        <label className="p-campo">Posição na lista <small>(menor aparece primeiro)</small><input type="number" min={0} value={f.ordem} onChange={(e) => setF({ ...f, ordem: e.target.value })} /></label>
        <div className="p-chaves">
          <Chave rotulo="Publicada (membros veem)" marcado={f.publicada} onChange={(e) => setF({ ...f, publicada: e.target.checked })} />
        </div>
        {erro && <p className="p-erro">{erro}</p>}
      </form>
    </Gaveta>
  )
}

/* ------------------------------------------------------------------ detalhe */
export function FormacaoDetalhe() {
  const { id } = useParams()
  const [f, setF] = useState(null)
  const [editando, setEditando] = useState(false)
  const [aulaAberta, setAulaAberta] = useState(null) // aula | 'nova'
  const [apagando, setApagando] = useState(null) // 'formacao' | material
  const avisar = useAviso()
  const navegar = useNavigate()

  const carregar = () => req(`/formacoes/${id}/`).then((d) => setF(d.formacao)).catch((e) => avisar(e.message, 'erro'))
  useEffect(() => { carregar() }, [id]) // eslint-disable-line

  const mover = async (i, dir) => {
    const aulas = [...f.aulas]
    const j = i + dir
    if (j < 0 || j >= aulas.length) return
    ;[aulas[i], aulas[j]] = [aulas[j], aulas[i]]
    setF({ ...f, aulas })
    try { await req(`/formacoes/${f.id}/reordenar/`, { metodo: 'POST', json: { aulas: aulas.map((a) => a.id) } }) }
    catch (e) { avisar(e.message, 'erro'); carregar() }
  }

  const apagar = async () => {
    try {
      if (apagando === 'formacao') {
        await req(`/formacoes/${f.id}/`, { metodo: 'DELETE' })
        avisar('Formação excluída.'); navegar('/formacoes')
      } else {
        await req(`/materiais/${apagando.id}/`, { metodo: 'DELETE' })
        avisar('Material excluído.'); setApagando(null); carregar()
      }
    } catch (e) { avisar(e.message, 'erro') }
  }

  if (!f) return <Carregando />
  const secoes = [...new Set(f.aulas.map((a) => a.secao).filter(Boolean))]

  return (
    <>
      <Link to="/formacoes" className="p-voltar">← Formações</Link>
      <Cabecalho titulo={f.titulo} sub={`${f.publicada ? 'Publicada' : 'Rascunho (só a equipe vê)'} · ${f.aulas.length} aula(s)`}>
        <a className="p-btn" href={urlDo('formacoes', `/f/${f.slug}`)} target="_blank" rel="noreferrer">Ver como membro ↗</a>
        <button className="p-btn" onClick={() => setEditando(true)}>Editar</button>
        <button className="p-btn p-btn--fantasma" onClick={() => setApagando('formacao')}>Excluir</button>
      </Cabecalho>

      <section className="p-bloco">
        <header className="p-bloco__topo">
          <h2>Aulas</h2>
          <div className="p-bloco__acoes"><button className="p-btn p-btn--claro p-btn--peq" onClick={() => setAulaAberta('nova')}>+ Nova aula</button></div>
        </header>
        {f.aulas.length === 0 ? <p className="p-vazio">Nenhuma aula ainda. Crie a primeira: pode ser um vídeo enviado daqui, um link do YouTube ou só texto e materiais.</p> : (
          <ol className="p-aulas">
            {f.aulas.map((a, i) => (
              <li key={a.id} className={!a.publicada ? 'p-aulas--oculta' : ''}>
                <span className="p-aulas__n">{i + 1}</span>
                <button className="p-aulas__info" onClick={() => setAulaAberta(a)}>
                  {a.secao && <small>{a.secao}</small>}
                  <strong>{a.titulo}</strong>
                  <span className="p-mudo">
                    {ROTULO_VIDEO[a.video_tipo] || 'Sem vídeo'}{a.video_tamanho ? ` · ${tamanho(a.video_tamanho)}` : ''}
                    {a.materiais.length > 0 && ` · ${a.materiais.length} material(is)`}
                    {a.concluidas > 0 && ` · ${a.concluidas} concluíram`}
                    {!a.publicada && ' · oculta'}
                  </span>
                </button>
                <span className="p-aulas__ordem">
                  <button onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir">↑</button>
                  <button onClick={() => mover(i, 1)} disabled={i === f.aulas.length - 1} aria-label="Descer">↓</button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="p-bloco">
        <header className="p-bloco__topo">
          <h2>Materiais gerais da formação</h2>
          <div className="p-bloco__acoes"><EnviarMateriais caminho={`/formacoes/${f.id}/materiais/`} onEnviado={carregar} /></div>
        </header>
        <ListaMateriais lista={f.materiais} onApagar={setApagando} vazio="PDFs, apostilas, slides, áudios… Materiais de uma aula específica são adicionados dentro da aula." />
      </section>

      {editando && <GavetaFormacao inicial={f} onFechar={() => setEditando(false)} onSalvo={() => { setEditando(false); carregar() }} />}
      {aulaAberta && <GavetaAula formacao={f} aula={aulaAberta === 'nova' ? null : aulaAberta} secoes={secoes} onFechar={() => setAulaAberta(null)} onMudou={carregar} />}
      {apagando && (
        <Confirmar
          texto={apagando === 'formacao' ? `Excluir “${f.titulo}”?` : `Excluir “${apagando.titulo}”?`}
          detalhe={apagando === 'formacao' ? 'Apaga todas as aulas, vídeos enviados, materiais e o progresso dos membros. Não dá para desfazer.' : 'O arquivo some para todos os membros.'}
          onSim={apagar} onNao={() => setApagando(null)} />
      )}
    </>
  )
}

const ROTULO_VIDEO = { arquivo: 'Vídeo enviado', youtube: 'YouTube', vimeo: 'Vimeo', drive: 'Google Drive', link: 'Link externo' }

function ListaMateriais({ lista, onApagar, vazio }) {
  if (!lista.length) return <p className="p-vazio">{vazio}</p>
  return (
    <ul className="p-materiais">
      {lista.map((m) => (
        <li key={m.id}>
          <span className="p-materiais__ext">{(m.nome.split('.').pop() || '').slice(0, 4).toUpperCase()}</span>
          <span className="p-materiais__nome"><strong>{m.titulo}</strong><small>{m.nome} · {tamanho(m.tamanho)}</small></span>
          <button className="p-link" type="button" onClick={() => onApagar(m)}>Excluir</button>
        </li>
      ))}
    </ul>
  )
}

function EnviarMateriais({ caminho, aula, onEnviado }) {
  const [progresso, setProgresso] = useState(null) // { atual, total, pct }
  const avisar = useAviso()
  const escolher = async (e) => {
    const arquivos = [...e.target.files]
    e.target.value = ''
    for (let i = 0; i < arquivos.length; i++) {
      setProgresso({ atual: i + 1, total: arquivos.length, pct: 0 })
      try {
        await enviar(caminho, paraForm({ arquivo: arquivos[i], aula }), (pct) => setProgresso({ atual: i + 1, total: arquivos.length, pct }))
      } catch (err) { avisar(`${arquivos[i].name}: ${err.message}`, 'erro') }
    }
    setProgresso(null)
    avisar(arquivos.length > 1 ? `${arquivos.length} materiais enviados.` : 'Material enviado.')
    onEnviado()
  }
  if (progresso) {
    return <span className="p-mudo">Enviando {progresso.atual}/{progresso.total} · {Math.round(progresso.pct * 100)}%</span>
  }
  return (
    <label className="p-btn p-btn--peq">
      + Adicionar arquivos
      <input type="file" multiple hidden onChange={escolher} />
    </label>
  )
}

/* ------------------------------------------------------------------ aula */
function GavetaAula({ formacao, aula, secoes, onFechar, onMudou }) {
  const tipoInicial = aula?.video_tipo === 'arquivo' ? 'arquivo' : aula?.video_url ? 'link' : aula ? 'nenhum' : 'arquivo'
  const [f, setF] = useState({
    titulo: aula?.titulo || '', secao: aula?.secao || secoes[secoes.length - 1] || '', descricao: aula?.descricao || '',
    video_url: aula?.video_url || '', duracao_min: aula?.duracao_min ?? '', publicada: aula?.publicada ?? true,
  })
  const [tipo, setTipo] = useState(tipoInicial)
  const [video, setVideo] = useState(null)
  const [pct, setPct] = useState(null)
  const [erro, setErro] = useState('')
  const [atual, setAtual] = useState(aula)
  const [apagando, setApagando] = useState(null) // 'aula' | material
  const avisar = useAviso()

  const salvar = async (e) => {
    e.preventDefault()
    setErro('')
    if (tipo === 'arquivo' && !video && !atual?.video_nome) return setErro('Escolha o arquivo do vídeo (ou mude para link / sem vídeo).')
    const dados = {
      ...f,
      video_url: tipo === 'link' ? f.video_url : '',
      video: tipo === 'arquivo' ? video : null,
      remover_video: tipo !== 'arquivo' && atual?.video_nome ? true : null,
    }
    setPct(0)
    try {
      const d = await enviar(atual ? `/aulas/${atual.id}/` : `/formacoes/${formacao.id}/aulas/`, paraForm(dados), setPct)
      avisar(atual ? 'Aula atualizada.' : 'Aula criada.')
      onMudou()
      if (atual) onFechar()
      else { setAtual(d.aula); setVideo(null) } // continua aberta para adicionar materiais
    } catch (err) { setErro(err.message) } finally { setPct(null) }
  }

  const apagar = async () => {
    try {
      if (apagando === 'aula') {
        await req(`/aulas/${atual.id}/`, { metodo: 'DELETE' })
        avisar('Aula excluída.'); onMudou(); onFechar()
      } else {
        await req(`/materiais/${apagando.id}/`, { metodo: 'DELETE' })
        setAtual({ ...atual, materiais: atual.materiais.filter((m) => m.id !== apagando.id) })
        setApagando(null); onMudou()
      }
    } catch (e) { avisar(e.message, 'erro') }
  }

  const recarregarAula = async () => {
    const d = await req(`/formacoes/${formacao.id}/`)
    setAtual(d.formacao.aulas.find((a) => a.id === atual.id))
    onMudou()
  }

  const enviando = pct !== null
  return (
    <Gaveta titulo={atual ? 'Editar aula' : 'Nova aula'} onFechar={enviando ? () => {} : onFechar} rodape={<>
      {atual && <button className="p-btn p-btn--fantasma" type="button" onClick={() => setApagando('aula')} disabled={enviando}>Excluir aula</button>}
      <button className="p-btn" type="button" onClick={onFechar} disabled={enviando}>{atual && !aula ? 'Concluir' : 'Cancelar'}</button>
      <button className="p-btn p-btn--claro" form="form-aula" disabled={enviando}>{enviando ? `Enviando ${Math.round(pct * 100)}%` : 'Salvar'}</button>
    </>}>
      <form id="form-aula" className="p-form" onSubmit={salvar}>
        <label className="p-campo">Título da aula<input required autoFocus maxLength={200} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder="Ex.: Aula 1 — O que é a Restauração" /></label>
        <label className="p-campo">Seção / módulo <small>(opcional: agrupa as aulas)</small>
          <input list="secoes-formacao" maxLength={120} value={f.secao} onChange={(e) => setF({ ...f, secao: e.target.value })} placeholder="Ex.: Módulo 1 — Fundamentos" />
          <datalist id="secoes-formacao">{secoes.map((s) => <option key={s} value={s} />)}</datalist>
        </label>

        <fieldset className="p-campo">
          Vídeo
          <div className="p-abas p-abas--form">
            {[['arquivo', 'Enviar arquivo'], ['link', 'Link (YouTube, Vimeo…)'], ['nenhum', 'Sem vídeo']].map(([v, r]) => (
              <button key={v} type="button" className={tipo === v ? 'ativo' : ''} onClick={() => setTipo(v)}>{r}</button>
            ))}
          </div>
        </fieldset>
        {tipo === 'arquivo' && (
          <label className={`p-arquivo ${video ? 'p-arquivo--com' : ''}`}>
            <input type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.m4v,.webm,.mov" hidden onChange={(e) => setVideo(e.target.files[0] || null)} />
            {video ? <><strong>{video.name}</strong><small>{tamanho(video.size)} · clique para trocar</small></>
              : atual?.video_nome ? <><strong>{atual.video_nome}</strong><small>{tamanho(atual.video_tamanho)} · clique para substituir</small></>
              : <><strong>Escolher vídeo</strong><small>MP4 (recomendado), WEBM ou MOV. Vídeos longos: até alguns GB.</small></>}
          </label>
        )}
        {tipo === 'link' && (
          <label className="p-campo">Link do vídeo<input type="url" required value={f.video_url} onChange={(e) => setF({ ...f, video_url: e.target.value })} placeholder="https://youtu.be/…  (pode ser vídeo não listado)" /></label>
        )}
        {enviando && <div className="p-progresso"><span style={{ width: `${pct * 100}%` }} /></div>}

        <label className="p-campo">Texto da aula <small>(opcional)</small><textarea rows={6} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="Resumo, perguntas para reflexão, leitura bíblica…" /></label>
        <label className="p-campo">Duração em minutos <small>(opcional)</small><input type="number" min={0} value={f.duracao_min} onChange={(e) => setF({ ...f, duracao_min: e.target.value })} /></label>
        <div className="p-chaves"><Chave rotulo="Visível para os membros" marcado={f.publicada} onChange={(e) => setF({ ...f, publicada: e.target.checked })} /></div>
        {erro && <p className="p-erro">{erro}</p>}
      </form>

      {atual && (
        <div className="p-aula-materiais">
          <div className="p-bloco__topo">
            <h2>Materiais desta aula</h2>
            <EnviarMateriais caminho={`/formacoes/${formacao.id}/materiais/`} aula={atual.id} onEnviado={recarregarAula} />
          </div>
          <ListaMateriais lista={atual.materiais} onApagar={setApagando} vazio="Nenhum material nesta aula." />
        </div>
      )}

      {apagando && (
        <Confirmar
          texto={apagando === 'aula' ? `Excluir a aula “${atual.titulo}”?` : `Excluir “${apagando.titulo}”?`}
          detalhe={apagando === 'aula' ? 'Apaga o vídeo enviado, os materiais da aula e o progresso dos membros nela.' : null}
          onSim={apagar} onNao={() => setApagando(null)} />
      )}
    </Gaveta>
  )
}

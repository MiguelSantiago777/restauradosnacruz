import { useEffect, useMemo, useState } from 'react'
import { brl, paraForm, req } from './painelApi'
import { CampoImagem, Cabecalho, Carregando, Confirmar, Gaveta, useAviso } from './Painel'
import ArteProduto from '../store/ArteProduto'

const VAZIO = {
  nome: '', categoria: 'camisas', preco: '', descricao: '', cor: '#111111', tamanhos: ['P', 'M', 'G', 'GG'],
  esgotado: false, destaque: false, ativo: true, ordem: 0, imagem: null, imagem_verso: null,
}
const TAMANHOS = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG']

export default function Produtos() {
  const [dados, setDados] = useState(null)
  const [editando, setEditando] = useState(null) // objeto do produto ou VAZIO
  const [apagando, setApagando] = useState(null)
  const [filtro, setFiltro] = useState('todos')
  const avisar = useAviso()

  const carregar = () => req('/produtos/').then(setDados).catch((e) => avisar(e.message, 'erro'))
  useEffect(() => { carregar() }, []) // eslint-disable-line

  const visiveis = useMemo(() => (dados?.produtos || []).filter((p) =>
    filtro === 'todos' ? true : filtro === 'inativos' ? !p.ativo : p.categoria === filtro), [dados, filtro])

  const apagar = async () => {
    try {
      const r = await req(`/produtos/${apagando.id}/`, { metodo: 'DELETE' })
      avisar(r.aviso || `“${apagando.nome}” excluído.`, r.aviso ? 'info' : 'ok')
      setApagando(null); carregar()
    } catch (e) { avisar(e.message, 'erro') }
  }

  return (
    <>
      <Cabecalho titulo="Produtos" sub="Tudo o que aparece na store. Clique num produto para editar foto, preço, tamanhos e posição.">
        <button className="p-btn p-btn--claro" onClick={() => setEditando(VAZIO)}>+ Novo produto</button>
      </Cabecalho>

      {!dados ? <Carregando /> : (
        <>
          <div className="p-filtros">
            <div className="p-abas">
              {[{ id: 'todos', nome: 'Todos' }, ...dados.categorias, { id: 'inativos', nome: 'Ocultos' }].map((c) => (
                <button key={c.id} className={filtro === c.id ? 'ativo' : ''} onClick={() => setFiltro(c.id)}>{c.nome}</button>
              ))}
            </div>
          </div>
          {visiveis.length === 0 ? <p className="p-vazio">Nenhum produto aqui.</p> : (
            <div className="p-produtos">
              {visiveis.map((p) => (
                <article key={p.id} className={`p-produto ${!p.ativo ? 'p-produto--oculto' : ''}`}>
                  <button className="p-produto__img" onClick={() => setEditando(p)} aria-label={`Editar ${p.nome}`}>
                    <ArteProduto produto={p} />
                    <span className="p-produto__selos">
                      {!p.ativo && <span className="p-selo">Oculto</span>}
                      {p.esgotado && <span className="p-selo p-selo--alerta">Esgotado</span>}
                      {p.destaque && <span className="p-selo p-selo--ouro">Destaque</span>}
                    </span>
                  </button>
                  <div className="p-produto__info">
                    <h3>{p.nome}</h3>
                    <p className="p-mudo">{dados.categorias.find((c) => c.id === p.categoria)?.nome}{p.tamanhos.length > 0 && ` · ${p.tamanhos.join(' ')}`}</p>
                    <div className="p-produto__linha">
                      <strong>{brl(p.preco)}</strong>
                      <span className="p-mudo">{p.vendidos} vendido(s)</span>
                    </div>
                    <div className="p-produto__acoes">
                      <button className="p-btn p-btn--peq" onClick={() => setEditando(p)}>Editar</button>
                      <button className="p-btn p-btn--peq p-btn--fantasma" onClick={() => setApagando(p)}>Excluir</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {editando && (
        <FormProduto
          inicial={editando}
          categorias={dados?.categorias || []}
          onFechar={() => setEditando(null)}
          onSalvo={(p, novo) => { setEditando(null); avisar(novo ? `“${p.nome}” criado.` : 'Alterações salvas.'); carregar() }}
        />
      )}
      {apagando && (
        <Confirmar
          texto={`Excluir “${apagando.nome}”?`}
          detalhe="Se o produto já tiver pedidos, ele só será ocultado da store para não perder o histórico."
          onSim={apagar}
          onNao={() => setApagando(null)}
        />
      )}
    </>
  )
}

function FormProduto({ inicial, categorias, onFechar, onSalvo }) {
  const novo = !inicial.id
  const [f, setF] = useState({ ...VAZIO, ...inicial, preco: inicial.preco ? String(inicial.preco).replace('.', ',') : '' })
  const [arquivos, setArquivos] = useState({})
  const [remover, setRemover] = useState({})
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const muda = (campo) => (e) => setF({ ...f, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const alternaTam = (t) => setF({ ...f, tamanhos: f.tamanhos.includes(t) ? f.tamanhos.filter((x) => x !== t) : TAMANHOS.filter((x) => [...f.tamanhos, t].includes(x)) })

  const salvar = async (e) => {
    e.preventDefault()
    setSalvando(true); setErro('')
    try {
      const form = paraForm({
        nome: f.nome, categoria: f.categoria, preco: f.preco, descricao: f.descricao, cor: f.cor,
        tamanhos: f.tamanhos.join(','), esgotado: f.esgotado, destaque: f.destaque, ativo: f.ativo, ordem: f.ordem,
        imagem: arquivos.imagem, imagem_verso: arquivos.imagem_verso,
        remover_imagem: remover.imagem, remover_imagem_verso: remover.imagem_verso,
      })
      const d = await req(novo ? '/produtos/' : `/produtos/${inicial.id}/`, { metodo: 'POST', form })
      onSalvo(d.produto, novo)
    } catch (err) { setErro(err.message) } finally { setSalvando(false) }
  }

  const urlNova = useMemo(() => (arquivos.imagem ? URL.createObjectURL(arquivos.imagem) : null), [arquivos.imagem])
  const previa = { ...f, id: inicial.id || 'novo', imagem: remover.imagem ? null : (urlNova || f.imagem) }

  return (
    <Gaveta
      titulo={novo ? 'Novo produto' : 'Editar produto'}
      onFechar={onFechar}
      rodape={<>
        <button className="p-btn" type="button" onClick={onFechar}>Cancelar</button>
        <button className="p-btn p-btn--claro" form="form-produto" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
      </>}
    >
      <form id="form-produto" className="p-form" onSubmit={salvar}>
        <div className="p-previa"><ArteProduto produto={previa} /></div>
        <label className="p-campo">Nome<input required maxLength={120} value={f.nome} onChange={muda('nome')} placeholder="Ex.: Camisa Restaurados — Preta" /></label>
        <div className="p-grade2">
          <label className="p-campo">Categoria
            <select value={f.categoria} onChange={muda('categoria')}>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
          </label>
          <label className="p-campo">Preço (R$)<input required inputMode="decimal" value={f.preco} onChange={muda('preco')} placeholder="89,90" /></label>
        </div>
        <label className="p-campo">Descrição<textarea rows={3} value={f.descricao} onChange={muda('descricao')} placeholder="Tecido, estampa, detalhes…" /></label>

        <fieldset className="p-campo p-tams">
          <legend>Tamanhos <small>(nenhum = item sem tamanho)</small></legend>
          <div>{TAMANHOS.map((t) => <button type="button" key={t} className={f.tamanhos.includes(t) ? 'ativo' : ''} onClick={() => alternaTam(t)}>{t}</button>)}</div>
        </fieldset>

        <div className="p-grade2">
          <CampoImagem rotulo="Foto principal" atual={remover.imagem ? null : f.imagem} onArquivo={(a) => { setArquivos({ ...arquivos, imagem: a }); setRemover({ ...remover, imagem: false }) }} onRemover={() => { setArquivos({ ...arquivos, imagem: null }); setRemover({ ...remover, imagem: true }) }} />
          <CampoImagem rotulo="Foto do verso (opcional)" atual={remover.imagem_verso ? null : f.imagem_verso} onArquivo={(a) => { setArquivos({ ...arquivos, imagem_verso: a }); setRemover({ ...remover, imagem_verso: false }) }} onRemover={() => { setArquivos({ ...arquivos, imagem_verso: null }); setRemover({ ...remover, imagem_verso: true }) }} />
        </div>

        <div className="p-grade2">
          <label className="p-campo">Cor da peça <small>(prévia sem foto)</small>
            <span className="p-cor"><input type="color" value={f.cor} onChange={muda('cor')} /><code>{f.cor}</code></span>
          </label>
          <label className="p-campo">Posição na store<input type="number" min="0" value={f.ordem} onChange={muda('ordem')} /></label>
        </div>

        <div className="p-chaves">
          <Chave rotulo="Visível na store" marcado={f.ativo} onChange={muda('ativo')} />
          <Chave rotulo="Destaque" marcado={f.destaque} onChange={muda('destaque')} />
          <Chave rotulo="Esgotado" marcado={f.esgotado} onChange={muda('esgotado')} />
        </div>
        {erro && <p className="p-erro">{erro}</p>}
      </form>
    </Gaveta>
  )
}

export function Chave({ rotulo, marcado, onChange }) {
  return (
    <label className="p-chave">
      <input type="checkbox" checked={marcado} onChange={onChange} />
      <span className="p-chave__trilho" aria-hidden="true" />
      {rotulo}
    </label>
  )
}

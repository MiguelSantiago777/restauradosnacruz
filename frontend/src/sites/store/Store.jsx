import { useEffect, useMemo, useState } from 'react'
import Header from '../../components/Header'
import Footer from '../../components/Footer'
import { api, brl } from '../../lib/api'
import { useCarrinho } from './useCarrinho'
import ArteProduto from './ArteProduto'
import './store.css'

export default function Store() {
  const [dados, setDados] = useState({ produtos: [], categorias: [] })
  const [estado, setEstado] = useState('carregando')
  const [filtro, setFiltro] = useState('todos')
  const [aberto, setAberto] = useState(null)
  const [carrinhoAberto, setCarrinhoAberto] = useState(false)
  const carrinho = useCarrinho()

  useEffect(() => {
    document.title = 'Store — Restaurados na Cruz'
    api.produtos().then((d) => { setDados(d); setEstado('ok') }).catch(() => setEstado('erro'))
  }, [])

  const visiveis = useMemo(
    () => dados.produtos.filter((p) => filtro === 'todos' || p.categoria === filtro),
    [dados, filtro],
  )
  const categoriasUsadas = dados.categorias.filter((c) => dados.produtos.some((p) => p.categoria === c.id))

  const botaoSacola = (
    <button className="sacola-btn" onClick={() => setCarrinhoAberto(true)} aria-label={`Sacola, ${carrinho.qtdTotal} itens`}>
      <IconeSacola />
      {carrinho.qtdTotal > 0 && <span className="sacola-btn__qtd">{carrinho.qtdTotal}</span>}
    </button>
  )

  return (
    <>
      <Header atual="store" extra={botaoSacola} />
      <main className="loja">
        <section className="pagina-topo grao">
          <img className="pagina-topo__marca" src="/brand/marca.png" alt="" aria-hidden="true" />
          <div className="container">
            <p className="rotulo rotulo--claro">Store oficial</p>
            <h1>Vista a<br /><em>Palavra</em></h1>
            <p className="sub">Camisas e itens da Restaurados na Cruz. Cada peça ajuda a sustentar nossos encontros, retiros e missões.</p>
          </div>
        </section>

        <section className="container loja__corpo">
          {categoriasUsadas.length > 1 && (
            <div className="filtros" role="tablist" aria-label="Categorias">
              {[{ id: 'todos', nome: 'Tudo' }, ...categoriasUsadas].map((c) => (
                <button key={c.id} role="tab" aria-selected={filtro === c.id} className="filtro" onClick={() => setFiltro(c.id)}>{c.nome}</button>
              ))}
            </div>
          )}

          {estado === 'carregando' && <div className="grade">{Array.from({ length: 6 }, (_, i) => <div key={i} className="card card--esqueleto" />)}</div>}
          {estado === 'erro' && <div className="vazio"><h3>A store está fora do ar agora</h3><p>Tente de novo em alguns minutos.</p></div>}
          {estado === 'ok' && visiveis.length === 0 && <div className="vazio"><h3>Novidades em breve</h3><p>Ainda não há produtos nesta categoria.</p></div>}

          {estado === 'ok' && visiveis.length > 0 && (
            <div className="grade">
              {visiveis.map((p) => (
                <button key={p.id} className={`card ${p.esgotado ? 'card--esgotado' : ''}`} onClick={() => setAberto(p)}>
                  <div className="card__img">
                    <ArteProduto produto={p} />
                    {p.imagem_verso && <img className="card__verso" src={p.imagem_verso} alt="" loading="lazy" />}
                    {p.destaque && !p.esgotado && <span className="etiqueta">Destaque</span>}
                    {p.esgotado && <span className="etiqueta etiqueta--escura">Esgotado</span>}
                  </div>
                  <div className="card__info">
                    <div>
                      <h3>{p.nome}</h3>
                      <p>{p.categoria_nome}{p.tamanhos.length > 0 && ` · ${p.tamanhos[0]}–${p.tamanhos.at(-1)}`}</p>
                    </div>
                    <span className="card__preco">{brl(p.preco)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="loja__faixa">
          <div className="container">
            <p>Pedidos fechados pelo WhatsApp da comunidade · Retirada nos encontros ou envio combinado</p>
          </div>
        </section>
      </main>
      <Footer />

      {aberto && (
        <ModalProduto
          produto={aberto}
          onFechar={() => setAberto(null)}
          onAdicionar={(item) => { carrinho.adicionar(item); setAberto(null); setCarrinhoAberto(true) }}
        />
      )}
      <Gaveta aberta={carrinhoAberto} onFechar={() => setCarrinhoAberto(false)} carrinho={carrinho} />
    </>
  )
}

function useEsc(onFechar) {
  useEffect(() => {
    const f = (e) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', f)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', f); document.body.style.overflow = '' }
  }, [onFechar])
}

function ModalProduto({ produto: p, onFechar, onAdicionar }) {
  const [tamanho, setTamanho] = useState(p.tamanhos.length === 1 ? p.tamanhos[0] : '')
  const [qtd, setQtd] = useState(1)
  const [aviso, setAviso] = useState('')
  useEsc(onFechar)

  const adicionar = () => {
    if (p.tamanhos.length && !tamanho) return setAviso('Escolha um tamanho')
    onAdicionar({ produto: p, tamanho, quantidade: qtd })
  }

  return (
    <div className="sobreposicao" onClick={onFechar}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={p.nome} onClick={(e) => e.stopPropagation()}>
        <button className="fechar" onClick={onFechar} aria-label="Fechar">×</button>
        <div className="modal__img"><ArteProduto produto={p} grande /></div>
        <div className="modal__info">
          <p className="rotulo">{p.categoria_nome}</p>
          <h2>{p.nome}</h2>
          <p className="modal__preco">{brl(p.preco)}</p>
          {p.descricao && <p className="modal__desc">{p.descricao}</p>}

          {p.tamanhos.length > 0 && (
            <fieldset className="tamanhos">
              <legend>Tamanho {aviso && <span className="aviso">— {aviso}</span>}</legend>
              {p.tamanhos.map((t) => (
                <label key={t} className={tamanho === t ? 'ativo' : ''}>
                  <input type="radio" name="tamanho" value={t} checked={tamanho === t} onChange={() => { setTamanho(t); setAviso('') }} />
                  {t}
                </label>
              ))}
            </fieldset>
          )}

          <div className="modal__acoes">
            <Contador valor={qtd} onChange={setQtd} />
            <button className="btn btn--escuro btn--bloco" disabled={p.esgotado} onClick={adicionar}>
              {p.esgotado ? 'Esgotado' : 'Adicionar à sacola'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Contador({ valor, onChange, min = 1, max = 20 }) {
  return (
    <div className="contador">
      <button onClick={() => onChange(Math.max(min, valor - 1))} aria-label="Diminuir">−</button>
      <span aria-live="polite">{valor}</span>
      <button onClick={() => onChange(Math.min(max, valor + 1))} aria-label="Aumentar">+</button>
    </div>
  )
}

function Gaveta({ aberta, onFechar, carrinho }) {
  const [etapa, setEtapa] = useState('itens')
  const [form, setForm] = useState({ nome: '', telefone: '', observacao: '' })
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [pedido, setPedido] = useState(null)

  useEffect(() => {
    if (aberta) return
    const t = setTimeout(() => { setPedido(null); setErro(''); setEtapa('itens') }, 400) // depois da animação de saída
    return () => clearTimeout(t)
  }, [aberta])

  const finalizar = async (e) => {
    e.preventDefault()
    setEnviando(true); setErro('')
    try {
      const r = await api.criarPedido({
        ...form,
        itens: carrinho.itens.map((i) => ({ produto_id: i.produto.id, tamanho: i.tamanho, quantidade: i.quantidade })),
      })
      setPedido(r)
      carrinho.limpar()
      setEtapa('itens')
      window.open(r.whatsapp_url, '_blank', 'noopener')
    } catch (err) {
      setErro(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className={`gaveta-wrap ${aberta ? 'aberta' : ''}`} aria-hidden={!aberta}>
      <div className="gaveta-fundo" onClick={onFechar} />
      <aside className="gaveta" role="dialog" aria-label="Sacola">
        <header className="gaveta__topo">
          <h2>{etapa === 'dados' ? 'Seus dados' : 'Sacola'}</h2>
          <button className="fechar fechar--claro" onClick={onFechar} aria-label="Fechar">×</button>
        </header>

        {pedido ? (
          <div className="gaveta__ok">
            <img src="/brand/marca.png" alt="" />
            <h3>Pedido #{pedido.pedido_id} registrado</h3>
            <p>Abrimos o WhatsApp da comunidade com o resumo do pedido. É só enviar a mensagem para combinar pagamento e entrega.</p>
            <a className="btn btn--claro" href={pedido.whatsapp_url} target="_blank" rel="noreferrer">Abrir WhatsApp de novo</a>
          </div>
        ) : carrinho.itens.length === 0 ? (
          <div className="gaveta__vazia"><p>Sua sacola está vazia.</p><button className="btn btn--linha" onClick={onFechar}>Ver produtos</button></div>
        ) : etapa === 'itens' ? (
          <>
            <ul className="gaveta__itens">
              {carrinho.itens.map((i) => (
                <li key={i.chave} className="item">
                  <div className="item__img"><ArteProduto produto={i.produto} /></div>
                  <div className="item__info">
                    <h4>{i.produto.nome}</h4>
                    {i.tamanho && <p>Tamanho {i.tamanho}</p>}
                    <div className="item__linha">
                      <Contador valor={i.quantidade} onChange={(q) => carrinho.alterar(i.chave, q)} />
                      <button className="item__remover" onClick={() => carrinho.remover(i.chave)}>Remover</button>
                    </div>
                  </div>
                  <span className="item__preco">{brl(i.produto.preco * i.quantidade)}</span>
                </li>
              ))}
            </ul>
            <footer className="gaveta__rodape">
              <div className="gaveta__total"><span>Total</span><strong>{brl(carrinho.total)}</strong></div>
              <button className="btn btn--claro btn--bloco" onClick={() => setEtapa('dados')}>Continuar</button>
            </footer>
          </>
        ) : (
          <form className="gaveta__form" onSubmit={finalizar}>
            <div className="gaveta__campos">
              <label>Nome<input required maxLength={120} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} autoComplete="name" /></label>
              <label>WhatsApp<input required maxLength={30} inputMode="tel" placeholder="(00) 00000-0000" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} autoComplete="tel" /></label>
              <label>Observação <small>(opcional)</small><textarea rows={3} maxLength={1000} value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} placeholder="Ex.: retiro no próximo encontro" /></label>
              {erro && <p className="erro-caixa">{erro}</p>}
            </div>
            <footer className="gaveta__rodape">
              <div className="gaveta__total"><span>Total</span><strong>{brl(carrinho.total)}</strong></div>
              <button className="btn btn--claro btn--bloco" disabled={enviando}>{enviando ? 'Enviando…' : 'Finalizar pelo WhatsApp'}</button>
              <button type="button" className="gaveta__voltar" onClick={() => setEtapa('itens')}>← Voltar à sacola</button>
            </footer>
          </form>
        )}
      </aside>
    </div>
  )
}

function IconeSacola() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  )
}

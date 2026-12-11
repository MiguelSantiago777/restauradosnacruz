import { useEffect, useState } from 'react'
import { brl, dataHora, req } from './painelApi'
import { Cabecalho, Carregando, useAviso } from './Painel'

const NOMES = { NOVO: 'Novo', PAGO: 'Pago', ENTREGUE: 'Entregue', CANCELADO: 'Cancelado' }

export function StatusPedido({ status }) {
  return <span className={`p-status p-status--${status.toLowerCase()}`}>{NOMES[status] || status}</span>
}

function linkWhats(tel) {
  let n = tel.replace(/\D/g, '')
  if (n.length <= 11) n = `55${n}`
  return `https://wa.me/${n}`
}

export default function Pedidos() {
  const [lista, setLista] = useState(null)
  const [filtro, setFiltro] = useState('')
  const [busca, setBusca] = useState('')
  const [aberto, setAberto] = useState(null)
  const avisar = useAviso()

  useEffect(() => {
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ ...(filtro && { status: filtro }), ...(busca && { q: busca }) })
      req(`/pedidos/?${qs}`).then((d) => setLista(d.pedidos)).catch((e) => avisar(e.message, 'erro'))
    }, 250)
    return () => clearTimeout(t)
  }, [filtro, busca, avisar])

  const mudarStatus = async (p, status) => {
    try {
      const d = await req(`/pedidos/${p.id}/`, { metodo: 'POST', json: { status } })
      setLista((l) => (filtro && filtro !== status ? l.filter((x) => x.id !== p.id) : l.map((x) => (x.id === p.id ? d.pedido : x))))
      avisar(`Pedido #${p.id} marcado como ${NOMES[status].toLowerCase()}.`)
    } catch (e) { avisar(e.message, 'erro') }
  }

  return (
    <>
      <Cabecalho titulo="Pedidos" sub="Pedidos feitos na store. Combine pagamento e entrega pelo WhatsApp e atualize o status aqui." />
      <div className="p-filtros">
        <div className="p-abas">
          {[['', 'Todos'], ...Object.entries(NOMES)].map(([id, nome]) => (
            <button key={id} className={filtro === id ? 'ativo' : ''} onClick={() => setFiltro(id)}>{nome}</button>
          ))}
        </div>
        <input className="p-busca" placeholder="Buscar por nome, telefone ou nº" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      {!lista ? <Carregando /> : lista.length === 0 ? <p className="p-vazio">Nenhum pedido encontrado.</p> : (
        <div className="p-tabela">
          <div className="p-tabela__cab"><span>Pedido</span><span>Cliente</span><span>Data</span><span>Total</span><span>Status</span></div>
          {lista.map((p) => (
            <div key={p.id} className={`p-pedido ${aberto === p.id ? 'aberto' : ''}`}>
              <button className="p-tabela__linha" onClick={() => setAberto(aberto === p.id ? null : p.id)} aria-expanded={aberto === p.id}>
                <span className="p-num">#{p.id}</span>
                <span>{p.nome}<small>{p.telefone}</small></span>
                <span className="p-mudo">{dataHora(p.criado_em)}</span>
                <strong>{brl(p.total)}</strong>
                <StatusPedido status={p.status} />
              </button>
              {aberto === p.id && (
                <div className="p-pedido__detalhe">
                  <ul>
                    {p.itens.map((i, k) => (
                      <li key={k}><span>{i.quantidade}× {i.produto}{i.tamanho && <em> · {i.tamanho}</em>}</span><span>{brl(i.preco_unitario * i.quantidade)}</span></li>
                    ))}
                  </ul>
                  {p.observacao && <p className="p-obs">“{p.observacao}”</p>}
                  <div className="p-pedido__acoes">
                    <a className="p-btn" href={linkWhats(p.telefone)} target="_blank" rel="noreferrer">Abrir WhatsApp</a>
                    <label className="p-select">Status
                      <select value={p.status} onChange={(e) => mudarStatus(p, e.target.value)}>
                        {Object.entries(NOMES).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                      </select>
                    </label>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

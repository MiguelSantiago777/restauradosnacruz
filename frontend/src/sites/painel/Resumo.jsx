import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { brl, dataHora, req } from './painelApi'
import { Cabecalho, Carregando } from './Painel'
import { StatusPedido } from './Pedidos'

export default function Resumo() {
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  useEffect(() => { req('/resumo/').then(setD).catch((e) => setErro(e.message)) }, [])

  const hora = new Date().getHours()
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <>
      <Cabecalho titulo="Resumo" sub={`${saudacao}! Paz e bem. Aqui está como andam a store e a galeria.`} />
      {erro && <p className="p-erro">{erro}</p>}
      {!d && !erro && <Carregando />}
      {d && (
        <>
          <section className="p-numeros">
            <Numero rotulo="Pedidos novos" valor={d.pedidos_novos} destaque={d.pedidos_novos > 0} link="/pedidos" extra={`${brl(d.faturamento_aberto)} a receber`} />
            <Numero rotulo="Recebido" valor={brl(d.faturamento_pago)} extra={`${d.pedidos_total} pedidos no total`} />
            <Numero rotulo="Produtos ativos" valor={d.produtos_ativos} link="/produtos" extra={d.produtos_esgotados ? `${d.produtos_esgotados} esgotado(s)` : 'nenhum esgotado'} />
            <Numero rotulo="Fotos na galeria" valor={d.fotos} link="/eventos" extra={`${d.eventos} eventos · ${d.rostos} rostos`} />
          </section>

          {(!d.busca_facial_disponivel || d.fotos_erro > 0) && (
            <section className="p-alertas">
              {!d.busca_facial_disponivel && <p className="p-alerta">O reconhecimento facial (DeepFace) não está instalado neste servidor. As fotos sobem, mas ficam com erro de indexação e a busca por selfie fica desligada.</p>}
              {d.fotos_erro > 0 && <p className="p-alerta">{d.fotos_erro} foto(s) com erro de indexação. Abra o evento e use “Reprocessar”.</p>}
            </section>
          )}

          <section className="p-bloco">
            <header className="p-bloco__topo"><h2>Últimos pedidos</h2><Link to="/pedidos" className="p-link">Ver todos →</Link></header>
            {d.ultimos_pedidos.length === 0 ? <p className="p-vazio">Nenhum pedido ainda.</p> : (
              <ul className="p-lista">
                {d.ultimos_pedidos.map((p) => (
                  <li key={p.id}>
                    <span className="p-num">#{p.id}</span>
                    <span className="p-lista__nome">{p.nome}<small>{p.itens.map((i) => `${i.quantidade}× ${i.produto}`).join(', ')}</small></span>
                    <span className="p-mudo">{dataHora(p.criado_em)}</span>
                    <StatusPedido status={p.status} />
                    <strong>{brl(p.total)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  )
}

function Numero({ rotulo, valor, extra, link, destaque }) {
  const corpo = (
    <>
      <span className="p-numero__rotulo">{rotulo}</span>
      <span className="p-numero__valor">{valor}</span>
      {extra && <span className="p-numero__extra">{extra}</span>}
    </>
  )
  return link
    ? <Link to={link} className={`p-numero ${destaque ? 'p-numero--destaque' : ''}`}>{corpo}</Link>
    : <div className="p-numero">{corpo}</div>
}

import { useEffect, useMemo, useState } from 'react'

const CHAVE = 'rnc-sacola-v1'

function ler() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || [] } catch { return [] }
}

/** Sacola salva no navegador. Os preços exibidos vêm do produto; o servidor recalcula tudo no pedido. */
export function useCarrinho() {
  const [itens, setItens] = useState(ler)

  useEffect(() => { localStorage.setItem(CHAVE, JSON.stringify(itens)) }, [itens])

  return useMemo(() => ({
    itens,
    qtdTotal: itens.reduce((s, i) => s + i.quantidade, 0),
    total: itens.reduce((s, i) => s + Number(i.produto.preco) * i.quantidade, 0),
    adicionar: ({ produto, tamanho, quantidade }) => setItens((atual) => {
      const chave = `${produto.id}:${tamanho}`
      const existe = atual.find((i) => i.chave === chave)
      if (existe) return atual.map((i) => i.chave === chave ? { ...i, quantidade: Math.min(20, i.quantidade + quantidade) } : i)
      return [...atual, { chave, produto, tamanho, quantidade }]
    }),
    alterar: (chave, quantidade) => setItens((a) => a.map((i) => i.chave === chave ? { ...i, quantidade } : i)),
    remover: (chave) => setItens((a) => a.filter((i) => i.chave !== chave)),
    limpar: () => setItens([]),
  }), [itens])
}

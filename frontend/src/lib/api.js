const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function req(caminho, opcoes = {}) {
  const r = await fetch(`${BASE}${caminho}`, opcoes)
  let dados = null
  try { dados = await r.json() } catch { /* resposta sem corpo */ }
  if (!r.ok) throw new Error(dados?.erro || 'Não foi possível falar com o servidor. Tente de novo.')
  return dados
}

export const api = {
  produtos: () => req('/api/loja/produtos/'),
  criarPedido: (pedido) => req('/api/loja/pedidos/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(pedido),
  }),
  eventos: () => req('/api/galeria/eventos/'),
  evento: (slug) => req(`/api/galeria/eventos/${encodeURIComponent(slug)}/`),
  buscarSelfie: (slug, arquivo) => {
    const fd = new FormData()
    fd.append('selfie', arquivo)
    return req(`/api/galeria/eventos/${encodeURIComponent(slug)}/buscar-selfie/`, { method: 'POST', body: fd })
  },
}

export const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

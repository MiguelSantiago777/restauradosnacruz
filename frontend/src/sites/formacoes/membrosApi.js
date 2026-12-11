// Cliente da API da área de membros (formacoes.restauradosnacruz.com).
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const CHAVE = 'rnc-membro-token'

export const sessao = {
  token: () => localStorage.getItem(CHAVE),
  salvar: (t) => localStorage.setItem(CHAVE, t),
  sair: () => localStorage.removeItem(CHAVE),
}

let aoExpirar = () => {}
export const quandoExpirar = (fn) => { aoExpirar = fn }

export async function req(caminho, { metodo = 'GET', json } = {}) {
  const headers = {}
  const t = sessao.token()
  if (t) headers.Authorization = `Token ${t}`
  let body
  if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json) }
  const r = await fetch(`${BASE}/api/formacoes${caminho}`, { method: metodo, headers, body })
  let dados = null
  try { dados = await r.json() } catch { /* sem corpo */ }
  if (r.status === 401 && caminho !== '/login/') { sessao.sair(); aoExpirar() }
  if (!r.ok) throw new Error(dados?.erro || 'Algo deu errado. Tente de novo.')
  return dados
}

export const tamanho = (b) => {
  if (!b) return ''
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++ }
  return `${b.toLocaleString('pt-BR', { maximumFractionDigits: i > 1 ? 1 : 0 })} ${u[i]}`
}

export const duracao = (min) => {
  if (!min) return ''
  const h = Math.floor(min / 60), m = min % 60
  return h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m} min`
}

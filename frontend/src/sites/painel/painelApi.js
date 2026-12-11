// Cliente da API do painel: guarda o token do login e avisa quando a sessão expira.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const CHAVE = 'rnc-painel-token'

export const sessao = {
  token: () => localStorage.getItem(CHAVE),
  salvar: (t) => localStorage.setItem(CHAVE, t),
  sair: () => localStorage.removeItem(CHAVE),
}

let aoExpirar = () => {}
export const quandoExpirar = (fn) => { aoExpirar = fn }

export async function req(caminho, { metodo = 'GET', json, form } = {}) {
  const headers = {}
  const t = sessao.token()
  if (t) headers.Authorization = `Token ${t}`
  let body
  if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json) }
  if (form) body = form
  const r = await fetch(`${BASE}/api/painel${caminho}`, { method: metodo, headers, body })
  let dados = null
  try { dados = await r.json() } catch { /* sem corpo */ }
  if (r.status === 401 && caminho !== '/login/') { sessao.sair(); aoExpirar() }
  if (!r.ok) throw new Error(dados?.erro || 'Algo deu errado. Tente de novo.')
  return dados
}

/** Monta FormData a partir de um objeto, ignorando null/undefined. */
export function paraForm(obj) {
  const fd = new FormData()
  Object.entries(obj).forEach(([k, v]) => {
    if (v === null || v === undefined) return
    fd.append(k, typeof v === 'boolean' ? String(v) : v)
  })
  return fd
}

export const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const dataCurta = (iso) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
export const dataHora = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

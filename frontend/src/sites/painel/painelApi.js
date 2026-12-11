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

/** Upload com barra de progresso (vídeos grandes). onProgresso recebe 0–1. */
export function enviar(caminho, form, onProgresso = () => {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${BASE}/api/painel${caminho}`)
    const t = sessao.token()
    if (t) xhr.setRequestHeader('Authorization', `Token ${t}`)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgresso(e.loaded / e.total)
    xhr.onload = () => {
      let dados = null
      try { dados = JSON.parse(xhr.responseText) } catch { /* sem corpo */ }
      if (xhr.status === 401) { sessao.sair(); aoExpirar() }
      if (xhr.status === 413) return reject(new Error('Arquivo grande demais para o servidor.'))
      if (xhr.status >= 200 && xhr.status < 300) resolve(dados)
      else reject(new Error(dados?.erro || 'Falha no envio. Tente de novo.'))
    }
    xhr.onerror = () => reject(new Error('A conexão caiu durante o envio. Tente de novo.'))
    xhr.send(form)
  })
}

export const tamanho = (b) => {
  if (!b) return ''
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++ }
  return `${b.toLocaleString('pt-BR', { maximumFractionDigits: i > 1 ? 1 : 0 })} ${u[i]}`
}
